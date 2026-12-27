import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import type { MonolithCSSProperties } from './_internal.ts';

export interface ScrollStageProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Total vertical runway height in viewport-height units while motion is enabled (defaults to 260). */
  runwayVh?: number;
  /** Sizes the stage and pinned viewport relative to the parent container instead of `100dvh` / `runwayVh`. */
  contained?: boolean;
  /** Invoked whenever normalized scroll progress (0..1) changes. */
  onProgressChange?: (progress: number) => void;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode | ((progress: number) => ReactNode);
}

function findScrollContainer(el: HTMLElement): HTMLElement | null {
  let node = el.parentElement;
  while (node && node !== document.body && node !== document.documentElement) {
    const overflowY = getComputedStyle(node).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

export function ScrollStage({
  runwayVh = 260,
  contained = false,
  onProgressChange,
  className,
  style,
  ref,
  children,
  ...rest
}: ScrollStageProps) {
  const prefersReducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLElement | null>(null);
  const lastProgressRef = useRef(0);
  const onProgressChangeRef = useRef(onProgressChange);
  const renderPropRef = useRef(false);

  useIsoLayoutEffect(() => {
    onProgressChangeRef.current = onProgressChange;
    renderPropRef.current = typeof children === 'function';
    // Progress state exists only to feed the children(progress) render prop; re-sync it when
    // that path (re)activates so it never reads a value committed while children was a plain node.
    if (typeof children === 'function') {
      setProgress(lastProgressRef.current);
    }
  }, [onProgressChange, children]);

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

  const safeRunwayVh = Number.isFinite(runwayVh) && runwayVh > 0 ? runwayVh : 260;

  const commitProgress = useCallback((next: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const clamped = Math.min(1, Math.max(0, next));
    if (Math.abs(clamped - lastProgressRef.current) < 0.0001) return;
    lastProgressRef.current = clamped;
    const formatted = clamped.toFixed(4);
    stage.style.setProperty('--scroll-progress', formatted);
    stage.setAttribute('data-scroll-progress', formatted);
    // Plain-node children already reflect progress through the imperative writes above, so
    // only the render-prop path may schedule a React render per scroll frame.
    if (renderPropRef.current) setProgress(clamped);
    onProgressChangeRef.current?.(clamped);
  }, []);

  const syncProgress = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const scrollContainer = scrollContainerRef.current;
    if (scrollContainer) {
      const containerRect = scrollContainer.getBoundingClientRect();
      const viewportHeight = scrollContainer.clientHeight;
      setContainerHeight((prev) => (prev !== viewportHeight ? viewportHeight : prev));
      const scrollable = rect.height - viewportHeight;
      const offset = containerRect.top - rect.top;
      const next = scrollable > 0 ? offset / scrollable : 0;
      commitProgress(next);
      return;
    }
    const viewportHeight = window.innerHeight;
    const scrollable = rect.height - viewportHeight;
    const next = scrollable > 0 ? -rect.top / scrollable : 0;
    commitProgress(next);
  }, [commitProgress]);

  const scheduleSync = useRafSchedule(syncProgress);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stage = stageRef.current;
    if (!stage) return;

    const scrollContainer = contained ? findScrollContainer(stage) : null;
    scrollContainerRef.current = scrollContainer;

    if (prefersReducedMotion) {
      commitProgress(0);
      return;
    }

    syncProgress();
    const scrollTarget: EventTarget = scrollContainer ?? window;
    scrollTarget.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });

    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(scheduleSync);
      ro.observe(stage);
      if (scrollContainer) ro.observe(scrollContainer);
    }

    return () => {
      scheduleSync.cancel();
      scrollTarget.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('resize', scheduleSync);
      ro?.disconnect();
    };
  }, [contained, prefersReducedMotion, safeRunwayVh, commitProgress, syncProgress, scheduleSync]);

  const progressText = progress.toFixed(4);
  const activeContainerHeight = contained ? containerHeight : 0;
  let outerMinHeight: string | undefined;
  let outerHeight: string | undefined;
  if (!prefersReducedMotion) {
    if (!contained) {
      outerMinHeight = `${safeRunwayVh}vh`;
    } else if (activeContainerHeight > 0) {
      outerMinHeight = `${(activeContainerHeight * safeRunwayVh) / 100}px`;
    } else {
      outerHeight = '100%';
    }
  }
  const outerStyle: MonolithCSSProperties = {
    minHeight: outerMinHeight,
    height: outerHeight,
    overflowX: 'clip',
    '--scroll-progress': progressText,
    ...style,
  };

  let stickyViewportHeight = '100dvh';
  if (contained) {
    stickyViewportHeight = activeContainerHeight > 0 ? `${activeContainerHeight}px` : '100%';
  }
  const viewportStyle: CSSProperties = prefersReducedMotion
    ? {
        position: 'static',
        height: 'auto',
      }
    : {
        position: 'sticky',
        top: 0,
        height: stickyViewportHeight,
        overflow: 'clip',
      };

  return (
    <div
      data-slot="scroll-stage"
      data-scroll-progress={progressText}
      ref={setStageNode}
      className={cn('relative w-full max-w-full min-w-0', className)}
      style={outerStyle}
      {...rest}
    >
      <div
        data-slot="scroll-stage-viewport"
        className="w-full max-w-full min-w-0"
        style={viewportStyle}
      >
        {typeof children === 'function' ? children(progress) : children}
      </div>
    </div>
  );
}
