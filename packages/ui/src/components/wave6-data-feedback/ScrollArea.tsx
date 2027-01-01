import { DirectionProvider, useDirection } from '@base-ui/react/direction-provider';
import { ScrollArea as BaseScrollArea } from '@base-ui/react/scroll-area';
import { useCallback, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactElement, ReactNode, Ref } from 'react';
import { cornerClearance, cornerRadius } from '@mozole/monolith-core';
import {
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';

/** Smallest distance between a scrollbar track and the edge of its host, in px. */
export const SCROLLBAR_MIN_EDGE = 4;
/** Track thickness in px (the `w-1.5` / `h-1.5` utility on the Base UI scrollbar). */
export const SCROLLBAR_TRACK_PX = 6;

/** Height of the cubic superellipse arc of radius `radius` at distance `along` from the edge. */
function arcHeight(radius: number, along: number): number {
  if (!(radius > 0) || along >= radius) return 0;
  return radius - Math.cbrt(Math.max(0, radius ** 3 - (radius - Math.max(0, along)) ** 3));
}

/** Nearest rounded ancestor shape (`start` defaults to `el.parentElement`). */
export function findRoundedHost(el: HTMLElement | null): HTMLElement | null {
  for (let node = el; node; node = node.parentElement) {
    if (node.classList.contains('monolith-shape')) return node;
  }
  return null;
}

/** Safe wall offset for a scrollbar track inside a surface of radius `radius`. */
export function scrollbarEdgeOffset(radius: number): number {
  if (!(radius > 0)) return SCROLLBAR_MIN_EDGE;
  return Math.max(SCROLLBAR_MIN_EDGE, Math.ceil(cornerClearance(radius)));
}

/**
 * Minimum distance from a rounded host's outer edge for a track end whose outer edge lies
 * `distFromOuterEdge` px inside the perpendicular edge. Clears the inner border curve by at least
 * `SCROLLBAR_MIN_EDGE`, returning 0 once the track sits past the corner arc (`dist >= radius`).
 */
function cornerTrackInset(
  radius: number,
  distFromOuterEdge: number,
  borderAlong = 0,
  borderPerp = 0,
): number {
  if (!(radius > 0) || distFromOuterEdge >= radius) return 0;
  const border = Math.max(borderAlong, borderPerp);
  const innerR = Math.max(0, radius - border);
  const innerEdge = Math.max(0, distFromOuterEdge - borderAlong);
  const clear = borderPerp + Math.ceil(arcHeight(innerR, innerEdge)) + SCROLLBAR_MIN_EDGE;
  return Math.min(Math.ceil(radius), Math.max(Math.ceil(cornerClearance(radius)), clear));
}

/**
 * Smallest end inset for a track sitting `edgeOffset` px from a standalone rounded host's edges,
 * clearing both the diagonal `ceil(C(R))` and the steep inner corner curve by `SCROLLBAR_MIN_EDGE`.
 */
export function trackEndInset(radius: number, edgeOffset: number, borderWidth = 0): number {
  if (!(radius > 0)) return 0;
  return Math.max(
    Math.ceil(cornerClearance(radius)),
    cornerTrackInset(radius, edgeOffset, borderWidth, borderWidth),
  );
}

export interface HostCornerInsets {
  top: number;
  bottom: number;
  start: number;
  end: number;
}

const NO_HOST_INSETS: HostCornerInsets = { top: 0, bottom: 0, start: 0, end: 0 };

/**
 * Computes the top/bottom/start/end insets required on `targetEl` so vertical and horizontal
 * tracks placed at `edgeInline` / `edgeBlock` inside `targetEl` stay clear of `hostEl`'s corners.
 */
export function measureHostCornerInsets(
  targetEl: HTMLElement,
  hostEl: HTMLElement,
  edgeInline: number,
  edgeBlock: number,
  verticalSide: 'start' | 'end',
  rtl: boolean,
): { hostRadius: number; insets: HostCornerInsets } {
  const hs = getComputedStyle(hostEl);
  const hostRadius = Number.parseFloat(hs.getPropertyValue('--r')) || 0;
  if (!(hostRadius > 0)) return { hostRadius: 0, insets: NO_HOST_INSETS };

  const bTop = Number.parseFloat(hs.borderTopWidth) || 0;
  const bBottom = Number.parseFloat(hs.borderBottomWidth) || 0;
  const bLeft = Number.parseFloat(hs.borderLeftWidth) || 0;
  const bRight = Number.parseFloat(hs.borderRightWidth) || 0;
  const r = targetEl.getBoundingClientRect();
  const h = hostEl.getBoundingClientRect();

  const onLeft = (verticalSide === 'start' && !rtl) || (verticalSide === 'end' && rtl);
  const distSide = onLeft ? r.left - h.left + edgeInline : h.right - r.right + edgeInline;
  const bSide = onLeft ? bLeft : bRight;
  const reqTop = cornerTrackInset(hostRadius, distSide, bSide, bTop);
  const reqBottom = cornerTrackInset(hostRadius, distSide, bSide, bBottom);

  const distBottom = h.bottom - r.bottom + edgeBlock;
  const reqLeft = cornerTrackInset(hostRadius, distBottom, bBottom, bLeft);
  const reqRight = cornerTrackInset(hostRadius, distBottom, bBottom, bRight);

  return {
    hostRadius,
    insets: {
      top: Math.max(0, Math.ceil(reqTop - (r.top - h.top))),
      bottom: Math.max(0, Math.ceil(reqBottom - (h.bottom - r.bottom))),
      start: Math.max(0, Math.ceil(reqLeft - (r.left - h.left))),
      end: Math.max(0, Math.ceil(reqRight - (h.right - r.right))),
    },
  };
}

/** Gutter a scroll viewport reserves for a track: the track plus the edge offset on both sides. */
function scrollbarGutter(edgeOffset: number): number {
  return SCROLLBAR_TRACK_PX + 2 * edgeOffset;
}

export type ScrollbarVisibility = 'hover' | 'present';

export interface ScrollAreaProps {
  children: ReactNode;
  orientation?: 'vertical' | 'horizontal' | 'both';
  /** Disables outer superellipse corner clipping for borderless sidebars and edge-aligned panels. */
  flush?: boolean;
  /** Optional vertical height constraint (numeric px or CSS length) applied to the scroll root and viewport. */
  maxHeight?: number | string;
  /** Optional ref forwarded to the internal Base UI scroll viewport element. */
  viewportRef?: Ref<HTMLElement>;
  /** Inline style applied to the scroll viewport element. */
  viewportStyle?: CSSProperties;
  /** Overrides the Base UI viewport tabIndex (for example `-1` inside roving-focus composite widgets). */
  viewportTabIndex?: number;
  /** Optional render element passed to Base UI ScrollArea.Viewport (for example `<pre />`). */
  viewportRender?: ReactElement;
  /** Additional HTML attributes forwarded to the scroll viewport element. */
  viewportProps?: HTMLAttributes<HTMLElement>;
  /** Optional render element passed to Base UI ScrollArea.Content. */
  contentRender?: ReactElement;
  /** Optional class name applied to Base UI ScrollArea.Content. */
  contentClassName?: string;
  /** Optional inline style applied to Base UI ScrollArea.Content. */
  contentStyle?: CSSProperties;
  /** Explicit track corner inset in px when an outer rounded host owns the radius. */
  cornerInset?: number;
  /**
   * Distance in px between each scrollbar track and its outer edge. Defaults to the corner-safe
   * edge: never below `SCROLLBAR_MIN_EDGE`, and at least half the corner clearance of the host.
   */
  trackEdgeOffset?: number;
  /**
   * Reserves a gutter beside the scrolling content while it overflows, so the track never sits on
   * top of content. Disable only when the caller already pads the content past the track.
   */
  reserveGutter?: boolean | 'vertical';
  /** Resting track visibility when overflow exists: 'hover' (hidden at rest) or 'present' (calmly visible at rest). */
  scrollbarVisibility?: ScrollbarVisibility;
  /** Side of the vertical track: `end` (default) follows the reading direction, `start` mirrors it. */
  verticalScrollbarSide?: 'start' | 'end';
  className?: string;
  viewportClassName?: string;
  style?: CSSProperties;
}

export function ScrollArea({
  children,
  orientation = 'vertical',
  flush = false,
  maxHeight,
  viewportRef,
  viewportStyle,
  viewportTabIndex,
  viewportRender,
  viewportProps,
  contentRender,
  contentClassName,
  contentStyle,
  cornerInset: cornerInsetProp,
  trackEdgeOffset: trackEdgeOffsetProp,
  reserveGutter = true,
  scrollbarVisibility = 'hover',
  verticalScrollbarSide = 'end',
  className,
  viewportClassName,
  style,
}: ScrollAreaProps) {
  const { density } = useMonolith();
  const contextDir = useDirection();
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 200, 0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [rootEl, setRootEl] = useState<HTMLDivElement | null>(null);
  const viewportElRef = useRef<HTMLElement | null>(null);
  const { dir: localDir } = useLocalDirection(undefined, rootRef);
  const resolvedDir: 'ltr' | 'rtl' =
    localDir === 'rtl' || localDir === 'ltr' ? localDir : contextDir;
  const [hostInsets, setHostInsets] = useState<HostCornerInsets>(NO_HOST_INSETS);
  const [hostRadius, setHostRadius] = useState(0);
  const [hostWallGap, setHostWallGap] = useState(0);
  const [ownBorder, setOwnBorder] = useState(0);
  const [hasOverflowX, setHasOverflowX] = useState(false);
  const [hasOverflowY, setHasOverflowY] = useState(false);
  const [existingPad, setExistingPad] = useState({ top: 0, bottom: 0, start: 0, end: 0 });
  const assignRoot = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      setRootEl(node);
      measureRef(node);
    },
    [measureRef],
  );
  const assignViewport = useCallback(
    (node: HTMLDivElement | null) => {
      viewportElRef.current = node;
      if (typeof viewportRef === 'function') {
        viewportRef(node);
      } else if (viewportRef && 'current' in viewportRef) {
        (viewportRef as { current: HTMLElement | null }).current = node;
      }
    },
    [viewportRef],
  );
  const trackRadius = cornerRadius(6, 0, density);
  const effectiveCornerRadius = flush ? hostRadius : radius;
  const defaultEdgeOffset =
    flush && hostRadius > 0
      ? Math.max(SCROLLBAR_MIN_EDGE, scrollbarEdgeOffset(hostRadius) - hostWallGap)
      : scrollbarEdgeOffset(effectiveCornerRadius);
  const trackEdgeOffset = trackEdgeOffsetProp ?? defaultEdgeOffset;
  const defaultCornerInset = flush
    ? SCROLLBAR_MIN_EDGE
    : trackEndInset(radius, trackEdgeOffset, ownBorder);
  const cornerInset = cornerInsetProp ?? defaultCornerInset;
  const gutterPx = scrollbarGutter(trackEdgeOffset);

  // Measure the enclosing rounded surface (flush mode) or own border (standalone mode) so tracks
  // always clear the inner corner curve and respect the host's geometry.
  useIsoLayoutEffect(() => {
    if (!rootEl) {
      setHostInsets((prev) => (prev === NO_HOST_INSETS ? prev : NO_HOST_INSETS));
      setHostRadius(0);
      setHostWallGap(0);
      setOwnBorder(0);
      return;
    }
    const host = flush ? findRoundedHost(rootEl.parentElement) : null;
    const measureHost = () => {
      const rtl = getComputedStyle(rootEl).direction === 'rtl';
      if (!flush) {
        const rs = getComputedStyle(rootEl);
        const maxB = Math.max(
          Number.parseFloat(rs.borderTopWidth) || 0,
          Number.parseFloat(rs.borderRightWidth) || 0,
          Number.parseFloat(rs.borderBottomWidth) || 0,
          Number.parseFloat(rs.borderLeftWidth) || 0,
        );
        setOwnBorder((prev) => (prev === maxB ? prev : maxB));
        setHostRadius(0);
        setHostWallGap(0);
        setHostInsets((prev) => (prev === NO_HOST_INSETS ? prev : NO_HOST_INSETS));
        return;
      }
      if (!host) {
        setHostRadius(0);
        setHostWallGap(0);
        setHostInsets((prev) => (prev === NO_HOST_INSETS ? prev : NO_HOST_INSETS));
        return;
      }
      const hs = getComputedStyle(host);
      const nextRadius = Number.parseFloat(hs.getPropertyValue('--r')) || 0;
      const rRect = rootEl.getBoundingClientRect();
      const hRect = host.getBoundingClientRect();
      const onLeft =
        (verticalScrollbarSide === 'start' && !rtl) ||
        (verticalScrollbarSide === 'end' && rtl);
      const bSide = onLeft
        ? Number.parseFloat(hs.borderLeftWidth) || 0
        : Number.parseFloat(hs.borderRightWidth) || 0;
      const nextWallGap = Math.max(
        0,
        Math.round((onLeft ? rRect.left - hRect.left : hRect.right - rRect.right) - bSide),
      );
      const edge =
        trackEdgeOffsetProp ??
        Math.max(SCROLLBAR_MIN_EDGE, scrollbarEdgeOffset(nextRadius) - nextWallGap);
      const { insets } = measureHostCornerInsets(
        rootEl,
        host,
        edge,
        edge,
        verticalScrollbarSide,
        rtl,
      );
      setHostRadius((prev) => (prev === nextRadius ? prev : nextRadius));
      setHostWallGap((prev) => (prev === nextWallGap ? prev : nextWallGap));
      setHostInsets((prev) =>
        prev.top === insets.top &&
        prev.bottom === insets.bottom &&
        prev.start === insets.start &&
        prev.end === insets.end
          ? prev
          : insets,
      );
    };
    measureHost();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureHost);
    observer.observe(rootEl);
    if (host) observer.observe(host);
    return () => observer.disconnect();
  }, [flush, rootEl, trackEdgeOffsetProp, verticalScrollbarSide]);
  const showVertical = orientation === 'vertical' || orientation === 'both';
  const showHorizontal = orientation === 'horizontal' || orientation === 'both';

  useIsoLayoutEffect(() => {
    if (!rootEl || !showHorizontal) {
      setHasOverflowX(false);
      return;
    }
    const syncOverflowX = () => {
      const vp = viewportElRef.current;
      const next =
        rootEl.hasAttribute('data-has-overflow-x') ||
        Boolean(vp && vp.scrollWidth > vp.clientWidth + 1);
      setHasOverflowX((prev) => (prev === next ? prev : next));
    };
    syncOverflowX();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncOverflowX) : null;
    if (ro) {
      ro.observe(rootEl);
      const vp = viewportElRef.current;
      if (vp) {
        ro.observe(vp);
        if (vp.firstElementChild) ro.observe(vp.firstElementChild);
      }
    }
    const mo =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(syncOverflowX) : null;
    mo?.observe(rootEl, { attributes: true, attributeFilter: ['data-has-overflow-x'] });
    return () => {
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [rootEl, showHorizontal]);

  useIsoLayoutEffect(() => {
    if (!rootEl) {
      setHasOverflowY(false);
      setExistingPad({ top: 0, bottom: 0, start: 0, end: 0 });
      return;
    }
    const syncContentMetrics = () => {
      const vp = viewportElRef.current;
      const overflowing = showVertical
        ? rootEl.hasAttribute('data-has-overflow-y') ||
          Boolean(vp && vp.scrollHeight > vp.clientHeight + 1)
        : false;
      setHasOverflowY((prev) => (prev === overflowing ? prev : overflowing));
      if (vp) {
        const vs = getComputedStyle(vp);
        let top = Number.parseFloat(vs.paddingBlockStart) || 0;
        let bottom = Number.parseFloat(vs.paddingBlockEnd) || 0;
        let start = Number.parseFloat(vs.paddingInlineStart) || 0;
        let end = Number.parseFloat(vs.paddingInlineEnd) || 0;
        // When the viewport itself is unpadded and wraps a single padded container (e.g. a
        // <Stack> or listbox wrapper), count that child's inset toward the shell clearance and
        // track gutter floors so ScrollArea never stacks double padding onto consumer layouts.
        const contentEl = vp.firstElementChild;
        const singleChild =
          contentEl && contentEl.children.length === 1 ? contentEl.firstElementChild : null;
        if (singleChild instanceof HTMLElement) {
          const cs = getComputedStyle(singleChild);
          top += Number.parseFloat(cs.paddingBlockStart) || 0;
          bottom += Number.parseFloat(cs.paddingBlockEnd) || 0;
          start += Number.parseFloat(cs.paddingInlineStart) || 0;
          end += Number.parseFloat(cs.paddingInlineEnd) || 0;
        }
        setExistingPad((prev) =>
          Math.abs(prev.top - top) < 0.5 &&
          Math.abs(prev.bottom - bottom) < 0.5 &&
          Math.abs(prev.start - start) < 0.5 &&
          Math.abs(prev.end - end) < 0.5
            ? prev
            : { top, bottom, start, end },
        );
      } else {
        setExistingPad((prev) =>
          prev.top === 0 && prev.bottom === 0 && prev.start === 0 && prev.end === 0
            ? prev
            : { top: 0, bottom: 0, start: 0, end: 0 },
        );
      }
    };
    syncContentMetrics();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncContentMetrics) : null;
    if (ro) {
      ro.observe(rootEl);
      const vp = viewportElRef.current;
      if (vp) {
        ro.observe(vp);
        if (vp.firstElementChild) {
          ro.observe(vp.firstElementChild);
          if (vp.firstElementChild.children.length === 1 && vp.firstElementChild.firstElementChild) {
            ro.observe(vp.firstElementChild.firstElementChild);
          }
        }
      }
    }
    const mo =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(syncContentMetrics) : null;
    mo?.observe(rootEl, { attributes: true, attributeFilter: ['data-has-overflow-y'] });
    return () => {
      ro?.disconnect();
      mo?.disconnect();
    };
  }, [rootEl, showVertical, reserveGutter, verticalScrollbarSide]);

  // A standalone rounded host keeps its content off the corner curve (docs: Corner Clearance).
  const shellInset = flush ? 0 : Math.ceil(cornerClearance(radius));
  const needsVerticalGutter = Boolean(reserveGutter && showVertical && hasOverflowY);
  const startFloorPx = Math.max(
    flush ? 0 : shellInset,
    needsVerticalGutter && verticalScrollbarSide === 'start' ? gutterPx : 0,
  );
  const endFloorPx = Math.max(
    flush ? 0 : shellInset,
    needsVerticalGutter && verticalScrollbarSide === 'end' ? gutterPx : 0,
  );
  const padTopPx = flush ? 0 : Math.max(0, shellInset - existingPad.top);
  const padBottomPx = flush ? 0 : Math.max(0, shellInset - existingPad.bottom);
  const padStartPx = Math.max(0, startFloorPx - existingPad.start);
  const padEndPx = Math.max(0, endFloorPx - existingPad.end);
  const effectiveOverflowX = Boolean(rootEl && showHorizontal && reserveGutter === true && hasOverflowX);
  const bottomGutterPx = effectiveOverflowX
    ? Math.max(flush ? 0 : shellInset, gutterPx)
    : 0;
  const effectivePadBottomPx = bottomGutterPx === 0 ? padBottomPx : 0;
  const shellInsetStyle: CSSProperties | undefined =
    padTopPx === 0 && effectivePadBottomPx === 0 && padStartPx === 0 && padEndPx === 0
      ? undefined
      : {
          ...(padTopPx > 0 ? { paddingBlockStart: `${padTopPx}px` } : undefined),
          ...(effectivePadBottomPx > 0
            ? { paddingBlockEnd: `${effectivePadBottomPx}px` }
            : undefined),
          ...(padStartPx > 0 ? { paddingInlineStart: `${padStartPx}px` } : undefined),
          ...(padEndPx > 0 ? { paddingInlineEnd: `${padEndPx}px` } : undefined),
        };
  const resolvedMaxHeight =
    typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight;
  const baseViewportMaxHeight = style?.maxHeight ?? resolvedMaxHeight;
  const normalizedViewportMaxHeight =
    typeof baseViewportMaxHeight === 'number'
      ? `${baseViewportMaxHeight}px`
      : baseViewportMaxHeight;
  const effectiveViewportMaxHeight =
    normalizedViewportMaxHeight !== undefined && bottomGutterPx > 0
      ? `calc(${normalizedViewportMaxHeight} - ${bottomGutterPx}px)`
      : normalizedViewportMaxHeight;
  const rootStyle: CSSProperties | undefined =
    flush && resolvedMaxHeight === undefined && bottomGutterPx === 0 && !style
      ? undefined
      : ({
          ...(!flush ? { '--r': `${radius.toFixed(2)}px` } : undefined),
          ...(resolvedMaxHeight !== undefined ? { maxHeight: resolvedMaxHeight } : undefined),
          ...(bottomGutterPx > 0 ? { paddingBottom: `${bottomGutterPx}px` } : undefined),
          ...style,
        } as CSSProperties);

  const {
    className: viewportPropsClassName,
    style: viewportPropsStyle,
    tabIndex: viewportPropsTabIndex,
    ...restViewportProps
  } = viewportProps ?? {};
  const mergedViewportTabIndex = viewportTabIndex ?? viewportPropsTabIndex;
  const focusRadius =
    flush && hostRadius > 0 ? Math.min(radius, Math.max(0, hostRadius - 1)) : radius;
  const overscrollStyle: CSSProperties =
    orientation === 'horizontal'
      ? { overscrollBehaviorX: hasOverflowX ? 'contain' : 'auto', overscrollBehaviorY: 'auto' }
      : orientation === 'vertical'
        ? {
            overscrollBehaviorX: 'auto',
            overscrollBehaviorY: hasOverflowY ? 'contain' : 'auto',
          }
        : {
            overscrollBehaviorX: hasOverflowX ? 'contain' : 'auto',
            overscrollBehaviorY: hasOverflowY ? 'contain' : 'auto',
          };
  const overflowStyle: CSSProperties =
    orientation === 'vertical'
      ? { overflowX: 'hidden', overflowY: 'scroll' }
      : orientation === 'horizontal'
        ? { overflowX: 'scroll', overflowY: 'hidden' }
        : { overflowX: 'scroll', overflowY: 'scroll' };
  const mergedViewportStyle: CSSProperties = {
    '--r': `${focusRadius.toFixed(2)}px`,
    ...overflowStyle,
    ...overscrollStyle,
    ...(effectiveViewportMaxHeight !== undefined
      ? { maxHeight: effectiveViewportMaxHeight }
      : undefined),
    ...viewportPropsStyle,
    ...viewportStyle,
  } as CSSProperties;

  const trackVisibilityClass =
    scrollbarVisibility === 'present'
      ? 'opacity-100'
      : 'opacity-0 data-[hovering]:opacity-100 data-[scrolling]:opacity-100';

  const hasBothTracks = showVertical && showHorizontal && hasOverflowX && hasOverflowY;
  const dualCornerMargin = hasBothTracks ? trackEdgeOffset + SCROLLBAR_MIN_EDGE : 0;
  const verticalOnLeft =
    (verticalScrollbarSide === 'start' && resolvedDir !== 'rtl') ||
    (verticalScrollbarSide === 'end' && resolvedDir === 'rtl');
  const horizLeftMargin = Math.max(
    cornerInset,
    hostInsets.start,
    verticalOnLeft ? dualCornerMargin : 0,
  );
  const horizRightMargin = Math.max(
    cornerInset,
    hostInsets.end,
    !verticalOnLeft ? dualCornerMargin : 0,
  );

  return (
    <DirectionProvider direction={resolvedDir}>
      <BaseScrollArea.Root
        data-slot="scroll-area"
        ref={assignRoot}
        className={cn(
          'group/scroll isolate relative flex flex-col overflow-hidden',
          !flush && 'monolith-shape',
          className,
        )}
        style={rootStyle}
      >
        <BaseScrollArea.Viewport
          data-slot="scroll-area-viewport"
          {...restViewportProps}
          {...(viewportRender ? { render: viewportRender } : undefined)}
          {...(mergedViewportTabIndex !== undefined
            ? { tabIndex: mergedViewportTabIndex }
            : undefined)}
          ref={assignViewport}
          className={cn(
            'monolith-focusable-inset static min-h-0 flex-1 w-full',
            viewportPropsClassName,
            viewportClassName,
          )}
          style={mergedViewportStyle}
        >
          <BaseScrollArea.Content
            {...(contentRender ? { render: contentRender } : undefined)}
            className={cn(contentClassName)}
            style={{
              '--scroll-gutter': `${gutterPx}px`,
              '--shell-inset': `${shellInset}px`,
              ...(orientation === 'vertical'
                ? { minWidth: 0, maxWidth: '100%', overflowX: 'clip' }
                : undefined),
              ...shellInsetStyle,
              ...contentStyle,
            } as CSSProperties}
          >
            {children}
          </BaseScrollArea.Content>
        </BaseScrollArea.Viewport>

        {showVertical && (
          <BaseScrollArea.Scrollbar
            orientation="vertical"
            style={
              {
                '--r': `${trackRadius.toFixed(2)}px`,
                marginTop: `${Math.max(cornerInset, hostInsets.top)}px`,
                marginBottom: `${Math.max(cornerInset, hostInsets.bottom, bottomGutterPx, dualCornerMargin)}px`,
                ...(verticalScrollbarSide === 'start'
                  ? {
                      insetInlineStart: 0,
                      insetInlineEnd: 'auto',
                      marginInlineStart: `${trackEdgeOffset}px`,
                    }
                  : { marginInlineEnd: `${trackEdgeOffset}px` }),
              } as unknown as CSSProperties
            }
            className={cn(
              'group/scrollbar monolith-shape flex w-1.5 touch-none select-none bg-transparent transition-opacity duration-[var(--dur-micro)]',
              trackVisibilityClass,
            )}
          >
            <BaseScrollArea.Thumb
              data-slot="scroll-area-thumb"
              style={{ '--r': `${trackRadius.toFixed(2)}px` } as CSSProperties}
              className="monolith-shape w-full bg-[var(--border-strong)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--ink-muted)] group-data-[scrolling]/scrollbar:bg-[var(--ink-muted)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:bg-[CanvasText]"
            />
          </BaseScrollArea.Scrollbar>
        )}

        {showHorizontal && (
          <BaseScrollArea.Scrollbar
            orientation="horizontal"
            style={
              {
                '--r': `${trackRadius.toFixed(2)}px`,
                ...(verticalScrollbarSide === 'start'
                  ? {
                      insetInlineStart: 'var(--scroll-area-corner-width)',
                      insetInlineEnd: 0,
                    }
                  : undefined),
                marginLeft: `${horizLeftMargin}px`,
                marginRight: `${horizRightMargin}px`,
                marginBottom: `${trackEdgeOffset}px`,
              } as CSSProperties
            }
            className={cn(
              'group/scrollbar monolith-shape flex h-1.5 touch-none select-none bg-transparent transition-opacity duration-[var(--dur-micro)]',
              trackVisibilityClass,
            )}
          >
            <BaseScrollArea.Thumb
              data-slot="scroll-area-thumb"
              style={{ '--r': `${trackRadius.toFixed(2)}px` } as CSSProperties}
              className="monolith-shape h-full bg-[var(--border-strong)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--ink-muted)] group-data-[scrolling]/scrollbar:bg-[var(--ink-muted)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:bg-[CanvasText]"
            />
          </BaseScrollArea.Scrollbar>
        )}

        {showVertical && showHorizontal && <BaseScrollArea.Corner />}
      </BaseScrollArea.Root>
    </DirectionProvider>
  );
}
