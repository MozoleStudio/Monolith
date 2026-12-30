import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  CONTROL_HEIGHTS,
  M,
  concentricShellPadding,
  cornerRadius,
  innerCornerRadius,
  rubberBand,
  springMass,
  springStep,
} from '@mozole/monolith-core';
import {
  FlushClipProvider,
  useFrostedSurface,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import {
  readAnimatedOffset,
  recordDragSample,
  releaseVelocity,
  springKeyframes,
} from '../../utils/spring-settle.ts';
import type { PointerSample } from '../../utils/spring-settle.ts';
import { resolveCarouselIndex } from './helpers.ts';

export interface CarouselSlide {
  id: string;
  content: ReactNode;
  label?: string;
}

export interface CarouselProps {
  slides: readonly CarouselSlide[];
  activeIndex?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  loop?: boolean;
  showControls?: boolean;
  showDots?: boolean;
  /**
   * Where the previous/next buttons sit. `bar` (default) puts them in a control row under the
   * viewport so they can never cover slide content; `overlay` floats them over full-bleed media.
   */
  controlsPlacement?: 'bar' | 'overlay';
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

/** Dead zone before a horizontal swipe arms: `M / 15` (4 u). */
const DRAG_ACTIVATION_PX = M / 15;

/** Settle animation handle, so a grab mid-settle can suspend the spring instead of racing it. */
const SETTLE_ANIMATION_ID = 'monolith-spring-settle';

interface CarouselOverlayControlsProps {
  canPrev: boolean;
  canNext: boolean;
  onStep: (delta: number) => void;
  btnInsetPx: number;
  btnSize: number;
  btnRadius: number;
  isDense: boolean;
}

function CarouselOverlayControls({
  canPrev,
  canNext,
  onStep,
  btnInsetPx,
  btnSize,
  btnRadius,
  isDense,
}: CarouselOverlayControlsProps) {
  const { surfaceClass } = useFrostedSurface({ globalCheck: true });

  return (
    <>
      <button
        type="button"
        disabled={!canPrev}
        onClick={() => onStep(-1)}
        aria-label="Previous slide"
        className={withHitArea(
          'monolith-shape monolith-focusable',
          surfaceClass,
          '[--glass-elevation:var(--shadow-1)] absolute top-1/2 flex -translate-y-1/2 items-center justify-center transition-[opacity,color,border-color] duration-[var(--dur-micro)] active:duration-0 hover:border-[var(--border-hover)] disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] disabled:shadow-none',
        )}
        style={
          {
            insetInlineStart: `${btnInsetPx}px`,
            width: `${btnSize}px`,
            height: `${btnSize}px`,
            '--r': `${btnRadius.toFixed(2)}px`,
          } as CSSProperties
        }
      >
        <ChevronLeft size={isDense ? 12 : 15} className="rtl:-scale-x-100" aria-hidden="true" />
      </button>

      <button
        type="button"
        disabled={!canNext}
        onClick={() => onStep(1)}
        aria-label="Next slide"
        className={withHitArea(
          'monolith-shape monolith-focusable',
          surfaceClass,
          '[--glass-elevation:var(--shadow-1)] absolute top-1/2 flex -translate-y-1/2 items-center justify-center transition-[opacity,color,border-color] duration-[var(--dur-micro)] active:duration-0 hover:border-[var(--border-hover)] disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] disabled:shadow-none',
        )}
        style={
          {
            insetInlineEnd: `${btnInsetPx}px`,
            width: `${btnSize}px`,
            height: `${btnSize}px`,
            '--r': `${btnRadius.toFixed(2)}px`,
          } as CSSProperties
        }
      >
        <ChevronRight size={isDense ? 12 : 15} className="rtl:-scale-x-100" aria-hidden="true" />
      </button>
    </>
  );
}

/** Only the tail of the gesture predicts the release; older samples cannot change `v0`. */
export function Carousel({
  slides,
  activeIndex,
  defaultIndex = 0,
  onIndexChange,
  loop = false,
  showControls = true,
  showDots = true,
  controlsPlacement = 'bar',
  ariaLabel = 'Carousel',
  className,
  style,
}: CarouselProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const prefersReducedMotion = useReducedMotion();
  const viewportRef = useRef<HTMLDivElement>(null);
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(
    viewportRef,
    120,
    0,
  );
  const btnSize = isDense ? CONTROL_HEIGHTS.dense.md : CONTROL_HEIGHTS.editorial.sm;
  const btnOwnRadius = cornerRadius(btnSize, 0, density);
  const dotRadius = cornerRadius(8, 0, density);
  const btnInsetPx = concentricShellPadding(radius, btnOwnRadius, 1);
  const nestedBtnR = innerCornerRadius(shortSide, btnInsetPx, density, 1);
  const btnRadius = nestedBtnR > 0 ? Math.min(btnOwnRadius, nestedBtnR) : btnOwnRadius;

  const total = slides.length;
  const [internalIndex, setInternalIndex] = useState(() =>
    resolveCarouselIndex(defaultIndex, 0, total, loop),
  );
  const rawCurrent = activeIndex !== undefined ? activeIndex : internalIndex;
  const current = resolveCarouselIndex(rawCurrent, 0, total, loop);

  const trackRef = useRef<HTMLDivElement>(null);
  // True while a pointer drag owns the track offset; the offset itself is written straight to the
  // track style on every move, so only the arm and the release render.
  const [dragging, setDragging] = useState(false);
  // True while Engine 1 owns the track, which keeps the C2 transition off the release path.
  const [settling, setSettling] = useState(false);
  // Reading direction, resolved post-mount so neither render nor pointermove forces style recalc;
  // starts LTR on initial client render.
  const [rtl, setRtl] = useState(false);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    dragging: boolean;
  }>({ pointerId: null, startX: 0, startY: 0, dragging: false });
  // A grab during a settle adopts the offset the spring had reached, so the track stays where the
  // eye left it instead of snapping to a slide base before it follows the pointer.
  const dragBaseRef = useRef(0);
  const dragOffsetRef = useRef(0);
  const dragRtlRef = useRef<boolean | null>(null);
  const dragSamplesRef = useRef<PointerSample[]>([]);
  const settleRef = useRef<Animation | null>(null);
  const settleMetaRef = useRef<{
    from: number;
    to: number;
    v0: number;
    mass: number;
    toIndex: number;
  } | null>(null);

  const isRtl = (): boolean => {
    const el = viewportRef.current;
    if (!el || typeof window === 'undefined') return false;
    return window.getComputedStyle(el).direction === 'rtl';
  };

  useIsoLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el || typeof window === 'undefined') return;
    const syncRtl = () => {
      const next = window.getComputedStyle(el).direction === 'rtl';
      setRtl((prev) => (prev === next ? prev : next));
    };
    syncRtl();
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(syncRtl);
    for (let node: HTMLElement | null = el; node; node = node.parentElement) {
      observer.observe(node, { attributes: true, attributeFilter: ['dir', 'style', 'class'] });
    }
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      const settle = settleRef.current;
      if (!settle) return;
      settleRef.current = null;
      settleMetaRef.current = null;
      try {
        settle.cancel();
      } catch {
        // Already collected with the track.
      }
    };
  }, []);

  const goTo = (nextIndex: number) => {
    const resolved = resolveCarouselIndex(nextIndex, 0, total, loop);
    if (activeIndex === undefined) {
      setInternalIndex(resolved);
    }
    onIndexChange?.(resolved);
  };

  const step = (delta: number) => {
    const resolved = resolveCarouselIndex(current, delta, total, loop);
    if (resolved !== current) {
      if (activeIndex === undefined) {
        setInternalIndex(resolved);
      }
      onIndexChange?.(resolved);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.defaultPrevented) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    const dirEl = viewportRef.current ?? e.currentTarget;
    const dir =
      typeof window !== 'undefined' && window.getComputedStyle(dirEl).direction === 'rtl'
        ? -1
        : 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1 * dir);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1 * dir);
    }
  };

  /** Rest position of slide `index`, in px, matching the percentage the track renders with. */
  const slideBasePx = (width: number, index: number, rtlOverride?: boolean): number =>
    ((rtlOverride ?? dragRtlRef.current ?? isRtl()) ? 1 : -1) * index * width;

  const cancelActiveSettle = () => {
    const settle = settleRef.current;
    if (!settle) return;
    settleRef.current = null;
    settleMetaRef.current = null;
    try {
      settle.cancel();
    } catch {
      // Already collected with the track.
    }
  };

  /**
   * Settles the track on Engine 1 of `docs/03-physics/motion-and-kinematics.md`.
   *
   * The frames come from the shared solver, so the swipe velocity `v0` bends the snap instead of
   * being reset the way a `transition-…` resets it, and the animation is played `linear` — the
   * curve is already in the frames. Mass is the track's own footprint through the bounded
   * cube-root area law. Reduced motion never runs the spring: the paging commits instantly.
   */
  const startSettleFromPx = (from: number, toIndex: number, v0: number, rtlOverride?: boolean) => {
    const track = trackRef.current;
    if (!track || prefersReducedMotion) return;
    const width = track.clientWidth;
    if (!width) return;

    const to = slideBasePx(width, toIndex, rtlOverride);
    if (from === to && v0 === 0) return;

    const mass = springMass(width * track.clientHeight);
    const plan = springKeyframes({
      from,
      to,
      v0,
      mass,
    });
    const animation = track.animate(plan.keyframes, {
      duration: plan.durationMs,
      easing: 'linear',
      fill: 'forwards',
    });
    animation.id = SETTLE_ANIMATION_ID;
    settleRef.current = animation;
    settleMetaRef.current = { from, to, v0, mass, toIndex };
    setSettling(true);
    animation.addEventListener('finish', () => {
      if (settleRef.current !== animation) return;
      settleRef.current = null;
      settleMetaRef.current = null;
      try {
        // Hand the position back to the style so the slide base owns the resting offset.
        animation.cancel();
      } catch {
        // The track may have unmounted while the spring was running.
      }
      setSettling(false);
    });
  };

  const startSettle = (
    fromIndex: number,
    fromDelta: number,
    toIndex: number,
    v0: number,
    rtlOverride?: boolean,
  ) => {
    const track = trackRef.current;
    if (!track || prefersReducedMotion) return;
    if (fromDelta === 0 && fromIndex === toIndex && v0 === 0) return;
    const width = track.clientWidth;
    if (!width) return;
    startSettleFromPx(slideBasePx(width, fromIndex, rtlOverride) + fromDelta, toIndex, v0, rtlOverride);
  };

  // Mid-flight retarget (e.g. clicking a slide dot or Next/Prev while an Engine 1 spring is
  // running) preserves live position and velocity so the track arcs to the new target with C1
  // continuity instead of completing the stale spring and snapping in one frame.
  useIsoLayoutEffect(() => {
    const settle = settleRef.current;
    const meta = settleMetaRef.current;
    if (!settle || !meta || prefersReducedMotion) return;
    if (meta.toIndex === current) return;

    const track = trackRef.current;
    if (!track) return;
    const liveX = readAnimatedOffset(track);
    const elapsedMs = typeof settle.currentTime === 'number' ? Math.max(0, settle.currentTime) : 0;
    const liveV = springStep({ x: meta.from, v: meta.v0 }, meta.to, { mass: meta.mass }, elapsedMs).v;

    cancelActiveSettle();
    startSettleFromPx(liveX, current, liveV);
  }, [current, prefersReducedMotion]);

  // The preference can arrive while either Engine 1 (WAAPI spring) or Engine 2 (CSS transition)
  // is still in the air. Finish every running transform animation immediately and flush style
  // so spatial interpolation halts on the spot.
  useIsoLayoutEffect(() => {
    if (!prefersReducedMotion) return;
    const settle = settleRef.current;
    if (settle) {
      try {
        settle.finish();
      } catch {
        // The track may have been collected with the slide.
      }
    }
    const track = trackRef.current;
    if (track) {
      for (const anim of track.getAnimations()) {
        if (anim.playState !== 'running') continue;
        try {
          anim.finish();
        } catch {
          anim.cancel();
        }
      }
      if (dragStateRef.current.dragging) {
        const liveRtl = isRtl();
        // A preference flip mid-gesture drops the captured pointer offset and returns the track
        // to the active slide base.
        track.style.transform = `translate3d(${liveRtl ? current * 100 : -current * 100}%, 0, 0)`;
      }
      void getComputedStyle(track).transform;
    }
  }, [prefersReducedMotion, rtl, current]);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (total <= 1 || e.button !== 0 || dragStateRef.current.pointerId !== null) return;
    if ((e.target as HTMLElement | null)?.closest('button, a, input, textarea, select')) {
      return;
    }
    const liveRtl = isRtl();
    dragRtlRef.current = liveRtl;
    setRtl((prev) => (prev === liveRtl ? prev : liveRtl));
    dragBaseRef.current = 0;
    dragOffsetRef.current = 0;
    dragSamplesRef.current = [];
    // Settling springs and Engine 2 CSS transitions suspend completely under a new grab
    // (§ Hyperbolic Rubber-Band Overscroll) so the track adopts the live visual offset.
    const settle = settleRef.current;
    const track = trackRef.current;
    const runningCssTransition =
      !settle &&
      Boolean(
        track?.getAnimations().some(
          (anim) => anim.playState === 'running' && anim.id !== SETTLE_ANIMATION_ID,
        ),
      );
    if (settle || runningCssTransition) {
      const live = track ? readAnimatedOffset(track) : 0;
      if (settle) {
        cancelActiveSettle();
        setSettling(false);
      }
      if (track) {
        const offset = live - slideBasePx(track.clientWidth, current, liveRtl);
        if (offset !== 0) {
          // Adopt the live visual offset into the style before any paint can show the slide base.
          track.style.transition = 'none';
          track.style.transform = `translate3d(${live.toFixed(1)}px, 0, 0)`;
          if (runningCssTransition) {
            for (const anim of track.getAnimations()) {
              if (anim.playState === 'running' && anim.id !== SETTLE_ANIMATION_ID) {
                anim.cancel();
              }
            }
          }
          dragBaseRef.current = offset;
          dragOffsetRef.current = offset;
        }
      }
    }
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
    };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (!state.dragging) {
      if (Math.abs(dx) <= DRAG_ACTIVATION_PX && Math.abs(dy) <= DRAG_ACTIVATION_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        state.pointerId = null;
        return;
      }
      state.dragging = true;
      setDragging(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      // 1:1 tracking means no transition during contact; the release hands the transition back.
      if (trackRef.current) trackRef.current.style.transition = 'none';
    }
    // Reduced motion never enters the rubber-band curve or any position update: the swipe still
    // pages on release, so the state change lands as an instantaneous commit instead of a slide.
    if (prefersReducedMotion) return;
    const activeRtl = dragRtlRef.current ?? rtl;
    const pushingPastStart = !loop && current === 0 && (activeRtl ? dx < 0 : dx > 0);
    const pushingPastEnd = !loop && current === total - 1 && (activeRtl ? dx > 0 : dx < 0);
    // 1:1 with the pointer inside the track; the hyperbolic asymptote only bites past the ends.
    const draggedPx =
      pushingPastStart || pushingPastEnd
        ? (dx >= 0 ? 1 : -1) * rubberBand(Math.abs(dx), 2 * M)
        : dx;
    const offset = dragBaseRef.current + draggedPx;
    recordDragSample(dragSamplesRef.current, offset);
    dragOffsetRef.current = offset;
    const track = trackRef.current;
    if (track) {
      const basePct = activeRtl ? current * 100 : -current * 100;
      track.style.transform =
        basePct === 0
          ? `translate3d(${offset.toFixed(1)}px, 0, 0)`
          : `translate3d(${basePct}%, 0, 0) translate3d(${offset.toFixed(1)}px, 0, 0)`;
    }
  };

  const handlePointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    const activeRtl = dragRtlRef.current ?? isRtl();
    dragRtlRef.current = null;
    setRtl((prev) => (prev === activeRtl ? prev : activeRtl));
    const fromIndex = current;
    let targetIndex = current;
    if (state.dragging) {
      const dx = e.clientX - state.startX;
      const threshold = M;
      const dir = activeRtl ? -1 : 1;
      let pageDelta = 0;
      if (dx <= -threshold) {
        pageDelta = 1 * dir;
      } else if (dx >= threshold) {
        pageDelta = -1 * dir;
      }
      if (pageDelta !== 0) {
        targetIndex = resolveCarouselIndex(current + pageDelta, 0, total, loop);
        step(pageDelta);
      }
    }
    const releasedDelta = dragOffsetRef.current;
    const v0 = releaseVelocity(dragSamplesRef.current);
    dragStateRef.current = { pointerId: null, startX: 0, startY: 0, dragging: false };
    dragBaseRef.current = 0;
    dragOffsetRef.current = 0;
    dragSamplesRef.current = [];
    setDragging(false);
    const track = trackRef.current;
    if (track) {
      track.style.removeProperty('transition');
      // Hand the track back to the resting slide base on every release, even when the gesture
      // never armed: a grab that adopted a live offset must not leave the track stranded there.
      // A running spring overrides this write until it finishes and cancel returns the style.
      track.style.transform = `translate3d(${activeRtl ? current * 100 : -current * 100}%, 0, 0)`;
    }
    // The spring takes over exactly where the finger let go, carrying the finger's own velocity.
    startSettle(fromIndex, releasedDelta, targetIndex, v0, activeRtl);
  };

  const canPrev = loop || current > 0;
  const canNext = loop || current < total - 1;
  // The render owns only the resting slide base. The drag offset lives in the track's inline
  // style while the pointer moves, so a re-render mid-drag never fights the gesture: the base
  // percentage is unchanged and React skips the write.
  const baseTranslatePct = rtl ? current * 100 : -current * 100;
  const trackTransform = `translate3d(${baseTranslatePct}%, 0, 0)`;

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow-key paging is the ARIA carousel pattern
    <section
      data-slot="carousel"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the carousel is a focusable region so keyboard users can page it
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className={cn(
        'monolith-focusable relative flex max-w-full min-w-0 flex-col gap-[var(--space-sibling)] outline-none',
        className,
      )}
      style={style}
    >
      <div
        ref={measureRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className="monolith-shape isolate relative overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)] touch-pan-y"
        style={{ '--r': `${radius.toFixed(2)}px` } as CSSProperties}
      >
        <div
          ref={trackRef}
          className={cn(
            'flex',
            // Programmatic paging is an anchor-to-anchor slide (Engine 2); the release belongs to
            // Engine 1, so the transition steps aside while the spring owns the track.
            !dragging &&
              !settling &&
              !prefersReducedMotion &&
              'transition-transform duration-[var(--dur-md)] ease-[var(--ease-c2)]',
          )}
          style={{
            transform: trackTransform,
          }}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              role="group"
              aria-roledescription="slide"
              aria-label={slide.label ?? `Slide ${idx + 1} of ${total}`}
              aria-hidden={idx !== current}
              inert={idx !== current}
              className="w-full shrink-0"
            >
              <FlushClipProvider value={true}>{slide.content}</FlushClipProvider>
            </div>
          ))}
        </div>

        {showControls && total > 1 && controlsPlacement === 'overlay' && (
          <CarouselOverlayControls
            canPrev={canPrev}
            canNext={canNext}
            onStep={step}
            btnInsetPx={btnInsetPx}
            btnSize={btnSize}
            btnRadius={btnRadius}
            isDense={isDense}
          />
        )}
      </div>

      {total > 1 && ((showControls && controlsPlacement === 'bar') || showDots) && (
        <div
          data-slot="carousel-controls"
          className="flex max-w-full items-center justify-center gap-[var(--space-sibling)] pointer-coarse:gap-[var(--touch-min)]"
        >
          {showControls && controlsPlacement === 'bar' && (
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => step(-1)}
              aria-label="Previous slide"
              className={withHitArea(
                'monolith-shape monolith-focusable flex shrink-0 items-center justify-center border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-primary)] transition-colors duration-[var(--dur-micro)] active:duration-0 hover:bg-[var(--surface-2-hover)] disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]',
              )}
              style={
                {
                  width: `${btnSize}px`,
                  height: `${btnSize}px`,
                  '--r': `${btnOwnRadius.toFixed(2)}px`,
                } as CSSProperties
              }
            >
              <ChevronLeft size={isDense ? 12 : 15} className="rtl:-scale-x-100" aria-hidden="true" />
            </button>
          )}
          {showDots && (
            <div
              role="group"
              aria-label="Slide pagination"
              className="flex max-w-full flex-wrap items-center justify-center gap-[var(--precision-min)] pointer-coarse:gap-[var(--touch-min)]"
            >
              {slides.map((slide, idx) => {
                const active = idx === current;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    aria-label={`Go to slide ${idx + 1}`}
                    onClick={() => goTo(idx)}
                    className={withHitArea(
                      'monolith-shape monolith-focusable h-2 transition-[width,background-color] duration-[var(--dur-sm)] ease-[var(--ease-c2)] active:duration-0',
                      active
                        ? 'w-6 bg-[var(--accent-focus)]'
                        : 'w-2 bg-[var(--border-strong)] hover:bg-[var(--ink-muted)]',
                    )}
                    style={{ '--r': `${dotRadius.toFixed(2)}px` } as CSSProperties}
                  />
                );
              })}
            </div>
          )}
          {showControls && controlsPlacement === 'bar' && (
            <button
              type="button"
              disabled={!canNext}
              onClick={() => step(1)}
              aria-label="Next slide"
              className={withHitArea(
                'monolith-shape monolith-focusable flex shrink-0 items-center justify-center border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-primary)] transition-colors duration-[var(--dur-micro)] active:duration-0 hover:bg-[var(--surface-2-hover)] disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]',
              )}
              style={
                {
                  width: `${btnSize}px`,
                  height: `${btnSize}px`,
                  '--r': `${btnOwnRadius.toFixed(2)}px`,
                } as CSSProperties
              }
            >
              <ChevronRight size={isDense ? 12 : 15} className="rtl:-scale-x-100" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
