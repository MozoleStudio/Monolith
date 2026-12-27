import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, HTMLAttributes, ReactNode, Ref } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import type { MonolithCSSProperties } from './_internal.ts';

export type ScrollTrackGap = 'tight' | 'snug' | 'sibling' | 'loose';

const SCROLL_TRACK_GAP_TOKENS: Record<ScrollTrackGap, string> = {
  tight: 'var(--space-tight)',
  snug: 'var(--space-snug)',
  sibling: 'var(--space-sibling)',
  loose: 'var(--space-loose)',
};

export interface ScrollTrackProps extends HTMLAttributes<HTMLDivElement> {
  /** Displays a tokenized scroll-progress bar inside the pinned viewport (defaults to false). */
  showProgress?: boolean;
  /** Accessible label for the progressbar when showProgress is true (defaults to 'Scroll progress'). */
  progressLabel?: string;
  /** Gap spacing step between items on the horizontal rail (defaults to 'loose'). */
  gap?: ScrollTrackGap;
  /** Multiplier applied to horizontal overflow distance when deriving runway height (defaults to 1). */
  runwayScale?: number;
  /** Invoked whenever normalized scroll progress (0..1) changes. */
  onProgressChange?: (progress: number) => void;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export interface ScrollTrackItemProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

interface TrackMetrics {
  maxShift: number;
  viewportHeight: number;
  isRtl: boolean;
}

export function ScrollTrack({
  showProgress = false,
  progressLabel,
  gap = 'loose',
  runwayScale = 1,
  onProgressChange,
  className,
  style,
  role,
  ref,
  children,
  ...rest
}: ScrollTrackProps) {
  const { density } = useMonolith();
  const prefersReducedMotion = useReducedMotion();
  const safeRunwayScale = Number.isFinite(runwayScale) && runwayScale > 0 ? runwayScale : 1;
  const [metrics, setMetrics] = useState<TrackMetrics>({
    maxShift: 0,
    viewportHeight: 0,
    isRtl: false,
  });
  const [progress, setProgress] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);

  const metricsRef = useRef<TrackMetrics>(metrics);
  const lastProgressRef = useRef(0);
  const lastTransformRef = useRef<string>('');
  const prefersReducedMotionRef = useRef(prefersReducedMotion);
  const onProgressChangeRef = useRef(onProgressChange);
  const showProgressRef = useRef(showProgress);

  useIsoLayoutEffect(() => {
    prefersReducedMotionRef.current = prefersReducedMotion;
    onProgressChangeRef.current = onProgressChange;
    showProgressRef.current = showProgress;
    // The progress indicator is the only render consumer of progress state; re-sync it when
    // showProgress (re)activates so it never reads a value committed while it was hidden.
    if (showProgress) {
      setProgress(lastProgressRef.current);
    }
  }, [prefersReducedMotion, onProgressChange, showProgress]);

  const setStageNode = useCallback(
    (el: HTMLDivElement | null) => {
      stageRef.current = el;
      if (typeof ref === 'function') {
        ref(el);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLDivElement | null }).current = el;
      }
    },
    [ref],
  );

  const applyProgress = useCallback((next: number) => {
    const clamped = Math.min(1, Math.max(0, next));
    const progressChanged = Math.abs(clamped - lastProgressRef.current) >= 0.0001;
    if (progressChanged) {
      lastProgressRef.current = clamped;
      const formatted = clamped.toFixed(4);
      const stage = stageRef.current;
      if (stage) {
        stage.style.setProperty('--scroll-progress', formatted);
        stage.setAttribute('data-scroll-progress', formatted);
      }
    }

    const rail = railRef.current;
    if (rail) {
      if (prefersReducedMotionRef.current) {
        if (lastTransformRef.current !== 'none') {
          lastTransformRef.current = 'none';
          rail.style.transform = 'none';
        }
      } else {
        const { maxShift, isRtl } = metricsRef.current;
        const shiftPx = (isRtl ? 1 : -1) * clamped * maxShift;
        const nextTransform = `translate3d(${shiftPx.toFixed(2)}px, 0, 0)`;
        if (nextTransform !== lastTransformRef.current) {
          lastTransformRef.current = nextTransform;
          rail.style.transform = nextTransform;
        }
      }
    }

    if (progressChanged) {
      // Without the progress indicator nothing in the render output consumes progress state;
      // the attribute, CSS variable and rail transform above are already written imperatively.
      if (showProgressRef.current) setProgress(clamped);
      onProgressChangeRef.current?.(clamped);
    }
  }, []);

  const syncNativeHorizontal = useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const maxScroll = viewport.scrollWidth - viewport.clientWidth;
    const next = maxScroll > 0 ? Math.abs(viewport.scrollLeft) / maxScroll : 0;
    applyProgress(next);
  }, [applyProgress]);

  const syncFromScroll = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const vh = window.innerHeight || metricsRef.current.viewportHeight;
    const scrollable = rect.height - vh;
    const next =
      scrollable > 0 && metricsRef.current.maxShift > 0
        ? -rect.top / scrollable
        : 0;
    applyProgress(next);
  }, [applyProgress]);

  const scheduleHorizontal = useRafSchedule(syncNativeHorizontal);
  const scheduleSync = useRafSchedule(syncFromScroll);

  // Measure horizontal rail overflow and viewport geometry via ResizeObserver.
  useIsoLayoutEffect(() => {
    if (typeof window === 'undefined') return;
    const viewport = viewportRef.current;
    const rail = railRef.current;
    if (!viewport || !rail) return;

    const measure = () => {
      const vpWidth = viewport.clientWidth;
      const railWidth = rail.scrollWidth;
      const vh = window.innerHeight || viewport.clientHeight;
      const nextMaxShift = Math.max(0, Math.ceil(railWidth - vpWidth));
      const nextIsRtl = getComputedStyle(viewport).direction === 'rtl';

      const prev = metricsRef.current;
      if (
        prev.maxShift !== nextMaxShift ||
        prev.viewportHeight !== vh ||
        prev.isRtl !== nextIsRtl
      ) {
        const nextMetrics: TrackMetrics = {
          maxShift: nextMaxShift,
          viewportHeight: vh,
          isRtl: nextIsRtl,
        };
        metricsRef.current = nextMetrics;
        setMetrics(nextMetrics);
      }
    };

    measure();
    window.addEventListener('resize', measure, { passive: true });

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(viewport);
      ro.observe(rail);
    }

    return () => {
      window.removeEventListener('resize', measure);
      ro?.disconnect();
    };
  }, [gap, prefersReducedMotion]);

  // Passive scroll-linked translation (normal motion) or native horizontal scroll tracking (reduced motion).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    const rail = railRef.current;
    if (!stage || !viewport || !rail) return;

    if (prefersReducedMotion) {
      // applyProgress (via syncNativeHorizontal) is the single transform writer and clears the
      // rail transform itself while the reduced-motion ref is set.
      syncNativeHorizontal();
      viewport.addEventListener('scroll', scheduleHorizontal, { passive: true });
      return () => {
        scheduleHorizontal.cancel();
        viewport.removeEventListener('scroll', scheduleHorizontal);
      };
    }

    syncFromScroll();
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    return () => {
      scheduleSync.cancel();
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
    };
  }, [
    applyProgress,
    metrics.isRtl,
    metrics.maxShift,
    metrics.viewportHeight,
    prefersReducedMotion,
    safeRunwayScale,
    scheduleHorizontal,
    scheduleSync,
    syncNativeHorizontal,
    syncFromScroll,
  ]);

  const handleFocusCapture = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (prefersReducedMotionRef.current || typeof window === 'undefined') return;
      const stage = stageRef.current;
      const viewport = viewportRef.current;
      const rail = railRef.current;
      if (!stage || !viewport || !rail) return;

      const target = event.target as HTMLElement | null;
      if (!target) return;
      const item =
        target.closest<HTMLElement>('[data-slot="scroll-track-item"]') ?? target;

      const vpRect = viewport.getBoundingClientRect();
      const maxShift = Math.max(0, Math.ceil(rail.scrollWidth - vpRect.width));
      if (maxShift <= 0) return;

      const targetRect = target.getBoundingClientRect();
      const itemRect = item.getBoundingClientRect();
      const visibleLeft = Math.max(0, vpRect.left);
      const visibleRight = Math.min(window.innerWidth, vpRect.right);

      const targetVisible =
        targetRect.left >= visibleLeft && targetRect.right <= visibleRight;
      const itemVisible =
        itemRect.left >= visibleLeft && itemRect.right <= visibleRight;
      if (targetVisible && itemVisible) return;

      const railRect = rail.getBoundingClientRect();
      const rtl = getComputedStyle(viewport).direction === 'rtl';
      const itemFromStart = rtl
        ? railRect.right - itemRect.right
        : itemRect.left - railRect.left;

      // Place the focused item comfortably inside the viewport (15% leading inset on desktop,
      // tightening only when an item is nearly as wide as the viewport itself).
      const leadMargin = Math.max(
        0,
        Math.min(vpRect.width * 0.15, (vpRect.width - itemRect.width) / 2),
      );
      const targetShift = Math.min(
        maxShift,
        Math.max(0, itemFromStart - leadMargin),
      );

      const stageRect = stage.getBoundingClientRect();
      const runwayDocTop = stageRect.top + window.scrollY;
      const vh = window.innerHeight || vpRect.height;
      const scrollable = stageRect.height - vh;
      const nextProgress = maxShift > 0 ? targetShift / maxShift : 0;
      const targetScrollTop =
        scrollable > 0
          ? runwayDocTop + nextProgress * scrollable
          : runwayDocTop + targetShift;

      metricsRef.current = {
        ...metricsRef.current,
        maxShift,
        isRtl: rtl,
      };
      window.scrollTo({ top: targetScrollTop, behavior: 'instant' });
      applyProgress(nextProgress);
    },
    [applyProgress],
  );

  const progressText = progress.toFixed(4);
  const hasRunway = !prefersReducedMotion && metrics.maxShift > 0 && metrics.viewportHeight > 0;
  const barHeightPx = density === 'dense' ? 4 : 6;
  const barRadius = cornerRadius(barHeightPx, 0, density);
  const resolvedRole =
    role ?? (rest['aria-label'] || rest['aria-labelledby'] ? 'region' : undefined);

  const outerStyle: MonolithCSSProperties = {
    height: prefersReducedMotion
      ? 'auto'
      : hasRunway
        ? `${metrics.viewportHeight + metrics.maxShift * safeRunwayScale}px`
        : 'auto',
    overflowX: 'clip',
    '--scroll-progress': progressText,
    ...style,
  };

  const viewportStyle: CSSProperties = prefersReducedMotion
    ? {
        position: 'static',
        height: 'auto',
        overflowX: 'auto',
      }
    : {
        position: 'sticky',
        top: 0,
        height: hasRunway ? '100dvh' : 'auto',
        overflow: 'clip',
      };

  // Rail transform is written imperatively in applyProgress; declaring it here as well would
  // let any re-render overwrite a newer frame with a stale state value.
  const railStyle: CSSProperties = {
    gap: SCROLL_TRACK_GAP_TOKENS[gap],
    willChange: prefersReducedMotion ? undefined : 'transform',
  };

  return (
    <div
      data-slot="scroll-track"
      data-scroll-progress={progressText}
      role={resolvedRole}
      ref={setStageNode}
      className={cn('relative w-full max-w-full min-w-0', className)}
      style={outerStyle}
      {...rest}
    >
      <div
        data-slot="scroll-track-viewport"
        ref={viewportRef}
        className="flex w-full max-w-full min-w-0 flex-col justify-center gap-[var(--space-block)]"
        style={viewportStyle}
      >
        <div
          data-slot="scroll-track-rail"
          ref={railRef}
          onFocusCapture={handleFocusCapture}
          className="flex w-max items-stretch px-[var(--space-tight)] py-[var(--space-tight)]"
          style={railStyle}
        >
          {children}
        </div>

        {showProgress && (
          <div className="sticky start-0 w-full px-[var(--space-tight)]">
            <div
              data-slot="scroll-track-progress"
              role="progressbar"
              aria-label={progressLabel ?? 'Scroll progress'}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="monolith-shape relative w-full overflow-hidden bg-[var(--surface-3)]"
              style={
                {
                  height: `${barHeightPx}px`,
                  '--r': `${barRadius.toFixed(2)}px`,
                } as MonolithCSSProperties
              }
            >
              <div
                data-slot="scroll-track-progress-indicator"
                className="h-full w-full bg-[var(--accent-focus)]"
                style={{
                  transform: `scaleX(${progress.toFixed(4)})`,
                  transformOrigin: metrics.isRtl ? '100% 50%' : '0% 50%',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ScrollTrackItem({
  className,
  style,
  ref,
  children,
  ...rest
}: ScrollTrackItemProps) {
  return (
    <div
      data-slot="scroll-track-item"
      ref={ref}
      className={cn('min-w-0 shrink-0', className)}
      style={style}
      {...rest}
    >
      {children}
    </div>
  );
}
