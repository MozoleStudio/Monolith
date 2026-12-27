import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent } from 'react';
import { cn } from '../utils/cn.ts';
import { useIsoLayoutEffect } from '../utils/iso-layout-effect.ts';
import { controlType } from '../utils/typography.ts';
import { useMonolith } from '../context/MonolithProvider.tsx';
import { ScrollArea } from './wave6-data-feedback/ScrollArea.tsx';

/** How a wheel selection happened: a settled scroll, or an explicit press on a row. */
export type TimeWheelSource = 'scroll' | 'press';

export interface TimeWheelItem {
  value: number;
  label: string;
}

export interface TimeWheelColumnProps {
  items: readonly TimeWheelItem[];
  /** Index of the selected item, or null while no value exists yet. */
  selectedIndex: number | null;
  onSelect: (index: number, source: TimeWheelSource) => void;
  /** Row height in px; the wheel shows exactly three rows. */
  rowHeight: number;
  label: string;
  /** Side of the vertical scrollbar, or `none` for a column without one. */
  scrollbar?: 'start' | 'end' | 'none';
  /**
   * Track offset from the column edge in px. A negative value places the track outside the column,
   * for example centered in the popup's interior padding beside the band.
   */
  trackOffset?: number;
  className?: string;
}

/** Delay after the last scroll event before the row under the center band is taken as the value. */
const SETTLE_MS = 120;
/** Safety upper bound for suppressing scroll-settle commits during a smooth programmatic scroll. */
const PROGRAMMATIC_SMOOTH_TIMEOUT_MS = 650;
/** Brief suppression window for the scroll event fired by an instant programmatic scroll. */
const PROGRAMMATIC_INSTANT_TIMEOUT_MS = 50;

/**
 * One column of the dial. The viewport scrolls natively and snaps row by row; the row on the center
 * band is the value. Rows tilt away from the band through a scroll-linked animation
 * (`.monolith-wheel-item`), so the column reads as a turning cylinder with one row visible above
 * and below the selection. Native scrolling is never intercepted.
 */
export function TimeWheelColumn({
  items,
  selectedIndex,
  onSelect,
  rowHeight,
  label,
  scrollbar = 'none',
  trackOffset,
  className,
}: TimeWheelColumnProps) {
  const { density } = useMonolith();
  const listboxId = useId();
  const viewportRef = useRef<HTMLElement | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmaticScrollRef = useRef<{
    targetTop: number;
    timer: ReturnType<typeof setTimeout> | null;
  } | null>(null);
  /** Index last synced from `selectedIndex`, kept aligned when controlled parents reject updates. */
  const lastIndexRef = useRef<number | null>(selectedIndex);
  const [syncTick, setSyncTick] = useState(0);

  const clearProgrammaticScroll = useCallback(() => {
    const active = programmaticScrollRef.current;
    if (active) {
      if (active.timer !== null) clearTimeout(active.timer);
      programmaticScrollRef.current = null;
    }
  }, []);

  const scrollToIndex = useCallback(
    (index: number, smooth: boolean) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      clearProgrammaticScroll();
      const targetTop = index * rowHeight;
      if (Math.abs(viewport.scrollTop - targetTop) > 1) {
        const timeoutMs = smooth ? PROGRAMMATIC_SMOOTH_TIMEOUT_MS : PROGRAMMATIC_INSTANT_TIMEOUT_MS;
        programmaticScrollRef.current = {
          targetTop,
          timer: setTimeout(() => {
            programmaticScrollRef.current = null;
          }, timeoutMs),
        };
      }
      viewport.scrollTo({ top: targetTop, behavior: smooth ? 'smooth' : 'instant' });
    },
    [clearProgrammaticScroll, rowHeight],
  );

  // Follow external value changes, initial open, and controlled parent rejections without animating.
  useIsoLayoutEffect(() => {
    const viewport = viewportRef.current;
    lastIndexRef.current = selectedIndex;
    if (!viewport) return;
    const target = selectedIndex ?? 0;
    const targetTop = target * rowHeight;
    const prog = programmaticScrollRef.current;
    // Allow an in-flight smooth scroll toward the accepted target to finish uninterrupted.
    if (prog && Math.abs(prog.targetTop - targetTop) <= 1) {
      return;
    }
    if (Math.round(viewport.scrollTop / rowHeight) !== target) {
      scrollToIndex(target, false);
    }
  }, [selectedIndex, syncTick, rowHeight, scrollToIndex]);

  useEffect(
    () => () => {
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
      clearProgrammaticScroll();
    },
    [clearProgrammaticScroll],
  );

  const commit = useCallback(
    (index: number, source: TimeWheelSource) => {
      if (items.length === 0) return;
      const clamped = Math.min(items.length - 1, Math.max(0, index));
      if (source === 'press' || lastIndexRef.current !== clamped) {
        onSelect(clamped, source);
      }
      setSyncTick((n) => n + 1);
    },
    [items.length, onSelect],
  );

  const handleScroll = () => {
    const prog = programmaticScrollRef.current;
    if (prog) {
      const viewport = viewportRef.current;
      if (viewport && Math.abs(viewport.scrollTop - prog.targetTop) <= 1) {
        clearProgrammaticScroll();
      }
      return;
    }
    if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      const viewport = viewportRef.current;
      if (viewport) commit(Math.round(viewport.scrollTop / rowHeight), 'scroll');
    }, SETTLE_MS);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (items.length === 0) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const target = Math.min(items.length - 1, Math.max(0, lastIndexRef.current ?? 0));
      scrollToIndex(target, true);
      commit(target, 'press');
      return;
    }
    const current = lastIndexRef.current ?? 0;
    let next: number | null = null;
    if (event.key === 'ArrowDown') next = current + 1;
    else if (event.key === 'ArrowUp') next = current - 1;
    else if (event.key === 'PageDown') next = current + 3;
    else if (event.key === 'PageUp') next = current - 3;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    if (next === null) return;
    event.preventDefault();
    const clamped = Math.min(items.length - 1, Math.max(0, next));
    scrollToIndex(clamped, true);
    commit(clamped, 'scroll');
  };

  let activeIndex: number | null = null;
  if (selectedIndex !== null && selectedIndex >= 0 && selectedIndex < items.length) {
    activeIndex = selectedIndex;
  } else if (items.length > 0) {
    activeIndex = 0;
  }
  const activeOptionId = activeIndex !== null ? `${listboxId}-option-${activeIndex}` : undefined;
  const rowStyle = { height: `${rowHeight}px` } as CSSProperties;

  return (
    <div
      role="group"
      aria-label={label}
      data-slot="time-wheel"
      className={cn('relative', className)}
      style={{ height: `${rowHeight * 3}px` }}
    >
      <ScrollArea
        flush
        reserveGutter={false}
        scrollbarVisibility="hover"
        {...(trackOffset !== undefined ? { trackEdgeOffset: trackOffset } : null)}
        verticalScrollbarSide={scrollbar === 'start' ? 'start' : 'end'}
        viewportRef={viewportRef}
        viewportTabIndex={0}
        viewportProps={{
          role: 'listbox',
          'aria-label': label,
          'aria-activedescendant': activeOptionId,
          onScroll: handleScroll,
          onKeyDown: handleKeyDown,
          onWheel: clearProgrammaticScroll,
          onPointerDown: clearProgrammaticScroll,
          onTouchStart: clearProgrammaticScroll,
        }}
        viewportClassName="snap-y snap-mandatory [scrollbar-width:none]"
        viewportStyle={{ height: `${rowHeight * 3}px`, maxHeight: `${rowHeight * 3}px` }}
        contentStyle={{ paddingBlock: `${rowHeight}px` }}
        className={cn(
          'relative h-full',
          trackOffset !== undefined && trackOffset < 0 && 'overflow-visible',
          scrollbar === 'none' && '[&_[data-orientation=vertical]]:hidden',
        )}
      >
        {items.map((item, index) => {
          const isSelected = selectedIndex === index;
          return (
            <button
              key={item.value}
              id={`${listboxId}-option-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={isSelected}
              onClick={() => {
                scrollToIndex(index, true);
                commit(index, 'press');
              }}
              style={rowStyle}
              className={cn(
                'monolith-wheel-item flex w-full cursor-pointer snap-center items-center justify-center tabular-nums select-none',
                controlType[density].primary,
                isSelected ? 'font-medium text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </ScrollArea>
    </div>
  );
}
