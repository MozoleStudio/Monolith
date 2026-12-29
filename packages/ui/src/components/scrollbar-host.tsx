import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { PRECISION_MIN_PX, cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../context/MonolithProvider.tsx';
import { cn } from '../utils/cn.ts';
import {
  SCROLLBAR_MIN_EDGE,
  SCROLLBAR_TRACK_PX,
  findRoundedHost,
  measureHostCornerInsets,
  scrollbarEdgeOffset,
  trackEndInset,
} from './wave6-data-feedback/ScrollArea.tsx';

/**
 * One Monolith scrollbar for every native scroller on the page.
 *
 * With `scrollbars="monolith"` the provider hides the native bar (`scrollbar-width: none`) and
 * mounts this host once. Native scrolling is untouched: wheel, touch, keyboard, anchors and
 * `window` scroll APIs keep working. The host only observes scrolling and draws the track and
 * thumb of whichever scroller is active, following the Scrollbar Safe Zone rule.
 */

type Axis = 'y' | 'x';
type Target = HTMLElement | 'page';

/** Pointer proximity to a scroller's end edge that reveals its track, in px. */
const REVEAL_ZONE_PX = PRECISION_MIN_PX;
/** Time the track stays after the last scroll or pointer activity, in ms. */
const LINGER_MS = 900;

interface AxisGeometry {
  axis: Axis;
  rtl: boolean;
  left: number;
  top: number;
  trackLength: number;
  thumbLength: number;
  thumbOffset: number;
  scrollRange: number;
}

interface ClipBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function isClippingOverflow(value: string): boolean {
  return value === 'hidden' || value === 'clip' || value === 'auto' || value === 'scroll';
}

function visibleClipBounds(scroller: HTMLElement): ClipBounds {
  let left = 0;
  let top = 0;
  let right = document.documentElement.clientWidth;
  let bottom = window.innerHeight;
  let anc = scroller.parentElement;
  while (anc && anc !== document.documentElement) {
    const cs = getComputedStyle(anc);
    const clipX = isClippingOverflow(cs.overflowX);
    const clipY = isClippingOverflow(cs.overflowY);
    if (clipX || clipY) {
      const ar = anc.getBoundingClientRect();
      if (clipX) {
        left = Math.max(left, ar.left);
        right = Math.min(right, ar.right);
      }
      if (clipY) {
        top = Math.max(top, ar.top);
        bottom = Math.min(bottom, ar.bottom);
      }
    }
    anc = anc.parentElement;
  }
  return { left, top, right, bottom };
}

function suspendScrollConstraints(scroller: HTMLElement, target: Target): () => void {
  const elements: HTMLElement[] = [scroller];
  if (target === 'page' && document.documentElement !== scroller) {
    elements.push(document.documentElement);
  }
  const saved = elements.map((el) => ({
    el,
    scrollBehavior: el.style.scrollBehavior,
    scrollSnapType: el.style.scrollSnapType,
  }));
  for (const { el } of saved) {
    el.style.scrollBehavior = 'auto';
    el.style.scrollSnapType = 'none';
  }
  return () => {
    for (const item of saved) {
      item.el.style.scrollBehavior = item.scrollBehavior;
      item.el.style.scrollSnapType = item.scrollSnapType;
    }
  };
}

function scrollingElement(target: Target): HTMLElement {
  return target === 'page'
    ? ((document.scrollingElement as HTMLElement | null) ?? document.documentElement)
    : target;
}

const noopSubscribe = () => () => {};

/** Scrollers that own a Monolith track already, or opt out, are not drawn by the host. */
function isExcluded(el: HTMLElement): boolean {
  return el.closest('[data-slot="scroll-area"], [data-native-scrollbar]') !== null;
}

function isScrollable(el: HTMLElement, axis: Axis): boolean {
  const style = getComputedStyle(el);
  const overflow = axis === 'y' ? style.overflowY : style.overflowX;
  if (overflow !== 'auto' && overflow !== 'scroll' && overflow !== 'overlay') return false;
  return axis === 'y' ? el.scrollHeight - el.clientHeight > 1 : el.scrollWidth - el.clientWidth > 1;
}

function pageScrollable(axis: Axis): boolean {
  const el = scrollingElement('page');
  return axis === 'y' ? el.scrollHeight - el.clientHeight > 1 : el.scrollWidth - el.clientWidth > 1;
}

/** Nearest ancestor of `start` that scrolls on `axis` and is not excluded. */
function findScroller(start: EventTarget | null, axis: Axis): Target | null {
  let node = start instanceof Element ? (start as HTMLElement) : null;
  while (node && node !== document.body && node !== document.documentElement) {
    if (!isExcluded(node) && isScrollable(node, axis)) return node;
    node = node.parentElement;
  }
  return pageScrollable(axis) ? 'page' : null;
}

function measure(target: Target, axis: Axis): AxisGeometry | null {
  const scroller = scrollingElement(target);
  const page = target === 'page';
  const client = page
    ? axis === 'y' ? window.innerHeight : document.documentElement.clientWidth
    : axis === 'y' ? scroller.clientHeight : scroller.clientWidth;
  const size = axis === 'y' ? scroller.scrollHeight : scroller.scrollWidth;
  const range = size - client;
  if (range <= 1) return null;
  const box = page
    ? { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: window.innerHeight }
    : scroller.getBoundingClientRect();
  const rtl = getComputedStyle(page ? document.documentElement : scroller).direction === 'rtl';

  const host = page ? null : findRoundedHost(scroller);
  const hostStyles = host ? getComputedStyle(host) : null;
  const hostRadius = hostStyles ? Number.parseFloat(hostStyles.getPropertyValue('--r')) || 0 : 0;
  const edgeOffset = page ? SCROLLBAR_MIN_EDGE : scrollbarEdgeOffset(hostRadius);

  let topInset = SCROLLBAR_MIN_EDGE;
  let bottomInset = SCROLLBAR_MIN_EDGE;
  let startInset = SCROLLBAR_MIN_EDGE;
  let endInset = SCROLLBAR_MIN_EDGE;

  if (host && hostRadius > 0) {
    if (host === scroller) {
      const maxB = Math.max(
        Number.parseFloat(hostStyles!.borderTopWidth) || 0,
        Number.parseFloat(hostStyles!.borderRightWidth) || 0,
        Number.parseFloat(hostStyles!.borderBottomWidth) || 0,
        Number.parseFloat(hostStyles!.borderLeftWidth) || 0,
      );
      const inset = Math.max(SCROLLBAR_MIN_EDGE, trackEndInset(hostRadius, edgeOffset, maxB));
      topInset = bottomInset = startInset = endInset = inset;
    } else {
      const { insets } = measureHostCornerInsets(scroller, host, edgeOffset, edgeOffset, 'end', rtl);
      topInset = Math.max(SCROLLBAR_MIN_EDGE, insets.top);
      bottomInset = Math.max(SCROLLBAR_MIN_EDGE, insets.bottom);
      startInset = Math.max(SCROLLBAR_MIN_EDGE, insets.start);
      endInset = Math.max(SCROLLBAR_MIN_EDGE, insets.end);
    }
  }

  const otherAxis: Axis = axis === 'y' ? 'x' : 'y';
  const hasOrthogonalScroll = page ? pageScrollable(otherAxis) : isScrollable(scroller, otherAxis);
  if (hasOrthogonalScroll) {
    const cornerClearancePx = edgeOffset + SCROLLBAR_TRACK_PX + SCROLLBAR_MIN_EDGE;
    if (axis === 'y') {
      bottomInset = Math.max(bottomInset, cornerClearancePx);
    } else if (rtl) {
      startInset = Math.max(startInset, cornerClearancePx);
    } else {
      endInset = Math.max(endInset, cornerClearancePx);
    }
  }

  if (axis === 'y') {
    const left = rtl ? box.left + edgeOffset : box.right - edgeOffset - SCROLLBAR_TRACK_PX;
    let top = box.top + topInset;
    let bottom = box.bottom - bottomInset;
    if (!page) {
      const clip = visibleClipBounds(scroller);
      if (left < clip.left || left + SCROLLBAR_TRACK_PX > clip.right) return null;
      if (clip.top > box.top) top = Math.max(top, clip.top + SCROLLBAR_MIN_EDGE);
      if (clip.bottom < box.bottom) bottom = Math.min(bottom, clip.bottom - SCROLLBAR_MIN_EDGE);
    }
    const length = bottom - top;
    if (length <= PRECISION_MIN_PX) return null;
    const thumb = Math.min(length, Math.max(PRECISION_MIN_PX, (length * client) / size));
    const offset = scroller.scrollTop;
    const thumbOffset = ((length - thumb) * Math.min(range, Math.max(0, offset))) / range;
    return {
      axis,
      rtl,
      left,
      top,
      trackLength: length,
      thumbLength: thumb,
      thumbOffset,
      scrollRange: range,
    };
  }
  const top = box.bottom - edgeOffset - SCROLLBAR_TRACK_PX;
  let left = box.left + startInset;
  let right = box.right - endInset;
  if (!page) {
    const clip = visibleClipBounds(scroller);
    if (top < clip.top || top + SCROLLBAR_TRACK_PX > clip.bottom) return null;
    if (clip.left > box.left) left = Math.max(left, clip.left + SCROLLBAR_MIN_EDGE);
    if (clip.right < box.right) right = Math.min(right, clip.right - SCROLLBAR_MIN_EDGE);
  }
  const length = right - left;
  if (length <= PRECISION_MIN_PX) return null;
  const thumb = Math.min(length, Math.max(PRECISION_MIN_PX, (length * client) / size));
  const offset = Math.abs(scroller.scrollLeft);
  const rawThumbOffset = ((length - thumb) * Math.min(range, Math.max(0, offset))) / range;
  const thumbOffset = rtl ? length - thumb - rawThumbOffset : rawThumbOffset;
  return {
    axis,
    rtl,
    left,
    top,
    trackLength: length,
    thumbLength: thumb,
    thumbOffset,
    scrollRange: range,
  };
}

function sameGeometry(a: AxisGeometry | null, b: AxisGeometry | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.rtl === b.rtl &&
    a.left === b.left &&
    a.top === b.top &&
    a.trackLength === b.trackLength &&
    a.thumbLength === b.thumbLength &&
    a.thumbOffset === b.thumbOffset
  );
}

/**
 * Cheap per-frame probe of the scroller state `measure` derives geometry from: scroll offsets,
 * scroll/client sizes, the border box and the active axes. Style-only inputs (direction, host
 * radius and insets, overflow) are not probed; a change limited to those is picked up on the next
 * scroll, resize or density change rather than within the same frame.
 */
interface ScrollSignature {
  target: Target;
  axes: { y: boolean; x: boolean };
  values: number[];
}

function scrollSignature(target: Target): number[] {
  const scroller = scrollingElement(target);
  const values = [
    scroller.scrollTop,
    scroller.scrollLeft,
    scroller.scrollHeight,
    scroller.scrollWidth,
    scroller.clientHeight,
    scroller.clientWidth,
  ];
  if (target === 'page') {
    values.push(
      window.innerWidth,
      window.innerHeight,
      document.documentElement.clientWidth,
      document.documentElement.clientHeight,
    );
    return values;
  }
  const box = scroller.getBoundingClientRect();
  values.push(box.left, box.top, box.right, box.bottom);
  return values;
}

function sameSignature(a: ScrollSignature | null, b: ScrollSignature): boolean {
  if (a === null || a.target !== b.target || a.values.length !== b.values.length) return false;
  if (a.axes.y !== b.axes.y || a.axes.x !== b.axes.x) return false;
  for (let i = 0; i < b.values.length; i += 1) {
    if (a.values[i] !== b.values[i]) return false;
  }
  return true;
}

export function ScrollbarHost() {
  const { density } = useMonolith();
  const [target, setTarget] = useState<Target | null>(null);
  const [geometry, setGeometry] = useState<{ y: AxisGeometry | null; x: AxisGeometry | null }>({ y: null, x: null });
  const [engaged, setEngaged] = useState(false);
  const targetRef = useRef<Target | null>(null);
  const lingerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdRef = useRef(false);
  const draggingRef = useRef(false);
  const activeDragCleanupRef = useRef<(() => void) | null>(null);
  const lastScroll = useRef(new WeakMap<Element, { top: number; left: number }>());
  const lastSignatureRef = useRef<ScrollSignature | null>(null);
  /** Axes that moved for the active scroller; only those tracks are drawn. */
  const axesRef = useRef<{ y: boolean; x: boolean }>({ y: false, x: false });
  const trackRadius = cornerRadius(SCROLLBAR_TRACK_PX, 0, density);

  const hideSoon = useCallback(() => {
    if (lingerRef.current !== null) clearTimeout(lingerRef.current);
    const arm = () => {
      lingerRef.current = setTimeout(() => {
        lingerRef.current = null;
        if (holdRef.current) arm();
        else setEngaged(false);
      }, LINGER_MS);
    };
    arm();
  }, []);

  const reveal = useCallback(
    (next: Target, axis: Axis) => {
      if (targetRef.current !== next) axesRef.current = { y: false, x: false };
      axesRef.current[axis] = true;
      targetRef.current = next;
      const axes = axesRef.current;
      const y = axes.y ? measure(next, 'y') : null;
      const x = axes.x ? measure(next, 'x') : null;
      lastSignatureRef.current = {
        target: next,
        axes: { y: axes.y, x: axes.x },
        values: scrollSignature(next),
      };
      setTarget(next);
      setGeometry((old) => (sameGeometry(old.y, y) && sameGeometry(old.x, x) ? old : { y, x }));
      setEngaged(true);
      hideSoon();
    },
    [hideSoon],
  );

  useEffect(() => {
    const onScroll = (event: Event) => {
      const raw = event.target;
      const isDoc = raw === document || raw === document.documentElement || raw === document.body;
      const el = isDoc ? null : raw instanceof HTMLElement ? raw : null;
      if (el && isExcluded(el)) return;
      const next: Target | null = isDoc ? 'page' : el && (isScrollable(el, 'y') || isScrollable(el, 'x')) ? el : null;
      if (next) {
        const scroller = scrollingElement(next);
        const prev = lastScroll.current.get(scroller);
        lastScroll.current.set(scroller, { top: scroller.scrollTop, left: scroller.scrollLeft });
        const movedX =
          prev === undefined
            ? Math.abs(scroller.scrollLeft) > 0
            : prev.left !== scroller.scrollLeft;
        const movedY =
          prev === undefined
            ? scroller.scrollTop !== 0 || scroller.scrollLeft === 0
            : prev.top !== scroller.scrollTop;
        if (movedY) reveal(next, 'y');
        if (movedX) reveal(next, 'x');
      }
    };
    let pointerFrame = 0;
    // findScroller walks ancestors with computed-style and scroll-size reads; reuse the last
    // result while the pointer stays over the same element and only re-resolve when the event
    // target changes.
    let lastMoveTarget: Element | null = null;
    let lastMoveScrollerY: Target | null = null;
    let lastMoveScrollerX: Target | null = null;
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || pointerFrame) return;
      pointerFrame = requestAnimationFrame(() => {
        pointerFrame = 0;
        if (draggingRef.current) return;
        const el = event.target instanceof Element ? event.target : null;
        if (el?.closest('[data-slot="scrollbar-host"]')) {
          holdRef.current = true;
          return;
        }
        holdRef.current = false;
        if (el !== lastMoveTarget) {
          lastMoveTarget = el;
          lastMoveScrollerY = findScroller(el, 'y');
          lastMoveScrollerX = findScroller(el, 'x');
        }
        if (lastMoveScrollerY) {
          const box =
            lastMoveScrollerY === 'page'
              ? { right: document.documentElement.clientWidth, left: 0 }
              : lastMoveScrollerY.getBoundingClientRect();
          const rtl = getComputedStyle(lastMoveScrollerY === 'page' ? document.documentElement : lastMoveScrollerY).direction === 'rtl';
          const near = rtl ? event.clientX - box.left : box.right - event.clientX;
          if (near >= 0 && near <= REVEAL_ZONE_PX) reveal(lastMoveScrollerY, 'y');
        }
        if (lastMoveScrollerX) {
          const box =
            lastMoveScrollerX === 'page'
              ? { bottom: window.innerHeight }
              : lastMoveScrollerX.getBoundingClientRect();
          const nearBottom = box.bottom - event.clientY;
          if (nearBottom >= 0 && nearBottom <= REVEAL_ZONE_PX) reveal(lastMoveScrollerX, 'x');
        }
      });
    };
    const releaseHold = () => {
      if (!holdRef.current || draggingRef.current) return;
      holdRef.current = false;
      hideSoon();
    };
    const onWindowBlur = () => {
      activeDragCleanupRef.current?.();
      if (!holdRef.current) return;
      holdRef.current = false;
      hideSoon();
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', releaseHold);
    document.documentElement.addEventListener('mouseleave', releaseHold);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', releaseHold);
      document.documentElement.removeEventListener('mouseleave', releaseHold);
      window.removeEventListener('blur', onWindowBlur);
      activeDragCleanupRef.current?.();
      if (pointerFrame) cancelAnimationFrame(pointerFrame);
      if (lingerRef.current !== null) clearTimeout(lingerRef.current);
    };
  }, [reveal, hideSoon]);

  // While engaged, follow the scroller (it may move, resize or be removed) every frame. A cheap
  // signature gates the full measure, so an idle linger costs a few property reads per frame;
  // dragging moves the scroll offset every frame, so the thumb still tracks frame-perfect.
  useEffect(() => {
    if (!engaged) return;
    lastSignatureRef.current = null;
    let frame = 0;
    const tick = () => {
      const current = targetRef.current;
      if (current && (current === 'page' || document.contains(current))) {
        const axes = axesRef.current;
        const next: ScrollSignature = {
          target: current,
          axes: { y: axes.y, x: axes.x },
          values: scrollSignature(current),
        };
        if (!sameSignature(lastSignatureRef.current, next)) {
          lastSignatureRef.current = next;
          const y = axes.y ? measure(current, 'y') : null;
          const x = axes.x ? measure(current, 'x') : null;
          setGeometry((old) => (sameGeometry(old.y, y) && sameGeometry(old.x, x) ? old : { y, x }));
        }
      } else {
        setEngaged(false);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [engaged, density]);

  const beginDrag = (
    axis: Axis,
    geo: AxisGeometry,
    captureEl: HTMLDivElement,
    event: ReactPointerEvent<HTMLDivElement>,
    startScrollOverride?: number,
    restoreOverride?: () => void,
  ) => {
    const current = targetRef.current;
    if (!current) {
      restoreOverride?.();
      return;
    }
    const travel = geo.trackLength - geo.thumbLength;
    if (travel <= 0) {
      restoreOverride?.();
      return;
    }
    activeDragCleanupRef.current?.();
    try {
      captureEl.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without an active pointer.
    }
    draggingRef.current = true;
    holdRef.current = true;
    const scroller = scrollingElement(current);
    const restoreScroll = restoreOverride ?? suspendScrollConstraints(scroller, current);
    const startPointer = axis === 'y' ? event.clientY : event.clientX;
    const startScroll = startScrollOverride ?? (axis === 'y' ? scroller.scrollTop : scroller.scrollLeft);
    const move = (e: PointerEvent) => {
      const delta = ((axis === 'y' ? e.clientY : e.clientX) - startPointer) * (geo.scrollRange / travel);
      if (axis === 'y') scroller.scrollTop = startScroll + delta;
      else scroller.scrollLeft = startScroll + delta;
    };
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      captureEl.removeEventListener('pointermove', move);
      captureEl.removeEventListener('pointerup', end);
      captureEl.removeEventListener('pointercancel', end);
      captureEl.removeEventListener('lostpointercapture', end);
      restoreScroll();
      if (activeDragCleanupRef.current === end) {
        activeDragCleanupRef.current = null;
      }
      draggingRef.current = false;
      holdRef.current = false;
      hideSoon();
    };
    activeDragCleanupRef.current = end;
    captureEl.addEventListener('pointermove', move);
    captureEl.addEventListener('pointerup', end);
    captureEl.addEventListener('pointercancel', end);
    captureEl.addEventListener('lostpointercapture', end);
  };

  const startDrag = (axis: Axis, geo: AxisGeometry) => (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    beginDrag(axis, geo, event.currentTarget, event);
  };

  const onTrackPointerDown = (axis: Axis, geo: AxisGeometry) => (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('[data-slot="scrollbar-overlay-thumb"]')) {
      return;
    }
    const current = targetRef.current;
    if (!current) return;
    const travel = geo.trackLength - geo.thumbLength;
    if (travel <= 0) return;
    event.preventDefault();
    const clickPos = (axis === 'y' ? event.clientY - geo.top : event.clientX - geo.left) - geo.thumbLength / 2;
    const clampedThumb = Math.min(travel, Math.max(0, clickPos));
    const ratio = clampedThumb / travel;
    const nextScroll =
      axis === 'y'
        ? ratio * geo.scrollRange
        : geo.rtl
          ? -(1 - ratio) * geo.scrollRange
          : ratio * geo.scrollRange;
    const scroller = scrollingElement(current);
    const restoreScroll = suspendScrollConstraints(scroller, current);
    if (axis === 'y') scroller.scrollTop = nextScroll;
    else scroller.scrollLeft = nextScroll;
    const updated = measure(current, axis);
    if (updated) {
      setGeometry((old) => (axis === 'y' ? { ...old, y: updated } : { ...old, x: updated }));
    }
    beginDrag(axis, updated ?? geo, event.currentTarget, event, axis === 'y' ? scroller.scrollTop : scroller.scrollLeft, restoreScroll);
  };

  const pageTrack = (axis: Axis, geo: AxisGeometry | null) => {
    if (!geo) return null;
    const vertical = axis === 'y';
    const style = {
      left: `${geo.left}px`,
      top: `${geo.top}px`,
      width: vertical ? `${SCROLLBAR_TRACK_PX}px` : `${geo.trackLength}px`,
      height: vertical ? `${geo.trackLength}px` : `${SCROLLBAR_TRACK_PX}px`,
      '--r': `${trackRadius.toFixed(2)}px`,
    } as CSSProperties;
    return (
      <div
        key={axis}
        data-slot="scrollbar-overlay"
        data-orientation={vertical ? 'vertical' : 'horizontal'}
        data-visible={engaged ? '' : undefined}
        onPointerDown={onTrackPointerDown(axis, geo)}
        style={style}
        className={cn(
          'monolith-shape fixed touch-none select-none bg-transparent transition-opacity duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          engaged ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
        )}
      >
        <div
          data-slot="scrollbar-overlay-thumb"
          onPointerDown={startDrag(axis, geo)}
          className="monolith-shape absolute cursor-default touch-none bg-[var(--border-strong)] hover:bg-[var(--ink-muted)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:bg-[CanvasText]"
          style={
            {
              '--r': `${trackRadius.toFixed(2)}px`,
              ...(vertical
                ? { insetInline: 0, top: `${geo.thumbOffset}px`, height: `${geo.thumbLength}px` }
                : { insetBlock: 0, left: `${geo.thumbOffset}px`, width: `${geo.thumbLength}px` }),
            } as unknown as CSSProperties
          }
        />
      </div>
    );
  };

  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div
      data-slot="scrollbar-host"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[var(--z-toast)]"
    >
      {target ? pageTrack('y', geometry.y) : null}
      {target ? pageTrack('x', geometry.x) : null}
    </div>,
    document.body,
  );
}
