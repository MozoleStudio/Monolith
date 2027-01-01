import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { MOTION_DURATIONS } from '@mozole/monolith-core';
import { cn } from '../utils/cn.ts';
import { useRafSchedule } from '../utils/raf-schedule.ts';
import { useReducedMotion } from '../utils/reduced-motion.ts';

type MarqueePhase = 'idle' | 'sliding' | 'settled' | 'resetting';

interface MarqueeState {
  phase: MarqueePhase;
  shiftPx: number;
  durationMs: number;
  rtl: boolean;
}

const IDLE_STATE: MarqueeState = {
  phase: 'idle',
  shiftPx: 0,
  durationMs: 0,
  rtl: false,
};

/**
 * Directional edge mask applied only while text is displaced past its container width.
 * Using `mask-image` keeps the soft fade seamless over opaque surfaces, hover tints,
 * active states, and frosted glass drawers without hardcoding a background color.
 */
function marqueeMaskImage(phase: MarqueePhase, rtl: boolean): string | undefined {
  if (phase === 'idle') return undefined;
  const dir = rtl ? 'to left' : 'to right';
  if (phase === 'sliding') {
    return `linear-gradient(${dir}, transparent 0px, currentColor 18px, currentColor calc(100% - 12px), transparent 100%)`;
  }
  if (phase === 'settled') {
    return `linear-gradient(${dir}, transparent 0px, currentColor 18px, currentColor 100%)`;
  }
  return `linear-gradient(${dir}, currentColor 0px, currentColor calc(100% - 18px), transparent 100%)`;
}

export interface OverflowMarqueeTextProps {
  children: ReactNode;
  /** External trigger (e.g. parent row hover or focus). When omitted, hover on this span triggers the slide. */
  active?: boolean;
  /** Disable overflow measurement and motion (e.g. while an enclosing rail is collapsed). */
  enabled?: boolean;
  className?: string;
  textClassName?: string;
  'aria-hidden'?: boolean;
}

export function OverflowMarqueeText({
  children,
  active,
  enabled = true,
  className,
  textClassName,
  'aria-hidden': ariaHidden,
}: OverflowMarqueeTextProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selfHovered, setSelfHovered] = useState(false);
  const [state, setState] = useState<MarqueeState>(IDLE_STATE);
  const viewportRef = useRef<HTMLSpanElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const engaged = active ?? selfHovered;
  const engagedRef = useRef(engaged);
  engagedRef.current = engaged;

  const clearTimers = useCallback(() => {
    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const measureOverflow = useCallback((): { delta: number; rtl: boolean } => {
    const viewport = viewportRef.current;
    const text = textRef.current;
    if (!viewport || !text) return { delta: 0, rtl: false };
    const delta = Math.ceil(text.scrollWidth - viewport.clientWidth);
    const rtl =
      typeof getComputedStyle === 'function' &&
      getComputedStyle(viewport).direction === 'rtl';
    return { delta: delta > 1 ? delta : 0, rtl };
  }, []);

  const resetImmediately = useRafSchedule(() => {
    setState((prev) => (prev.phase === 'idle' ? prev : IDLE_STATE));
  });

  useEffect(() => {
    clearTimers();
    if (!enabled || prefersReducedMotion) {
      resetImmediately();
      return () => {
        clearTimers();
        resetImmediately.cancel();
      };
    }

    if (engaged) {
      const { delta } = measureOverflow();
      if (delta <= 1) return clearTimers;
      dwellTimerRef.current = setTimeout(() => {
        dwellTimerRef.current = null;
        if (!engagedRef.current) return;
        const fresh = measureOverflow();
        if (fresh.delta <= 1) return;
        const shiftPx = fresh.rtl ? fresh.delta : -fresh.delta;
        const durationMs = Math.max(900, Math.round(fresh.delta * 18));
        setState({ phase: 'sliding', shiftPx, durationMs, rtl: fresh.rtl });
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null;
          if (!engagedRef.current) return;
          setState((prev) =>
            prev.phase === 'sliding' ? { ...prev, phase: 'settled', durationMs: 0 } : prev,
          );
        }, durationMs);
      }, MOTION_DURATIONS.md);
    } else {
      setState((prev) => {
        if (prev.phase === 'idle') return prev;
        return { phase: 'resetting', shiftPx: 0, durationMs: MOTION_DURATIONS.sm, rtl: prev.rtl };
      });
      resetTimerRef.current = setTimeout(() => {
        resetTimerRef.current = null;
        if (!engagedRef.current) {
          setState(IDLE_STATE);
        }
      }, MOTION_DURATIONS.sm);
    }

    return () => {
      clearTimers();
      resetImmediately.cancel();
    };
  }, [engaged, enabled, prefersReducedMotion, children, clearTimers, measureOverflow, resetImmediately]);

  const effectiveState = !enabled || prefersReducedMotion ? IDLE_STATE : state;
  const displaced = effectiveState.phase !== 'idle';
  const mask = marqueeMaskImage(effectiveState.phase, effectiveState.rtl);

  const viewportStyle: CSSProperties | undefined = mask
    ? { maskImage: mask, WebkitMaskImage: mask }
    : undefined;

  const textStyle: CSSProperties | undefined = displaced
    ? {
        transform: `translate3d(${effectiveState.shiftPx}px, 0, 0)`,
        transition:
          effectiveState.durationMs > 0
            ? `transform ${effectiveState.durationMs}ms ${
                effectiveState.phase === 'sliding' ? 'linear' : 'var(--ease-n3)'
              }`
            : undefined,
        willChange: 'transform',
      }
    : undefined;

  return (
    <span
      ref={viewportRef}
      data-slot="overflow-marquee"
      data-marquee-phase={effectiveState.phase}
      aria-hidden={ariaHidden}
      onMouseEnter={active === undefined ? () => setSelfHovered(true) : undefined}
      onMouseLeave={active === undefined ? () => setSelfHovered(false) : undefined}
      className={cn('block min-w-0 flex-1 overflow-hidden text-start', className)}
      style={viewportStyle}
    >
      <span
        ref={textRef}
        data-marquee-text=""
        className={cn('block whitespace-nowrap text-start', !displaced && 'truncate', textClassName)}
        style={textStyle}
      >
        {children}
      </span>
    </span>
  );
}
