import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CONTROL_HEIGHTS, TOUCH_MIN_PX, cornerRadius, panelShellPadding } from '@mozole/monolith-core';
import { mergeAriaIds } from '../../utils/aria.ts';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import {
  ConcentricProvider,
  FrostedOverlayScope,
  useFrostedAncestorSurface,
  useMonolith,
  useMeasuredRadius,
} from '../../context/MonolithProvider.tsx';
import {
  addDays,
  addMonths,
  compareDays,
  formatMonthYear,
  getMonthGrid,
  getWeekdayLabels,
  intlTag,
  isDateDisabled,
  isDateInRange,
  isSameDay,
  isValidDate,
  resolveWeekStart,
  shapeStyle,
  startOfDay,
} from './helpers.ts';
import type { CalendarLocale, DateRange, WeekStart } from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';
import { useFieldScope } from '../wave2-core-forms/Field.tsx';

function findCalendarHost(calEl: HTMLElement): HTMLElement | null {
  let host = calEl.parentElement;
  while (host) {
    const display = getComputedStyle(host).display;
    if (display !== 'contents' && display !== 'inline') {
      return host;
    }
    host = host.parentElement;
  }
  return null;
}

function measureCalendarAvailableWidth(_calEl: HTMLElement, host: HTMLElement | null): number {
  if (!host) return document.documentElement.clientWidth;
  const cs = getComputedStyle(host);
  const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  const maxWidthRaw = cs.maxWidth;
  const slot = host.getAttribute('data-slot');
  const isShrinkPopup =
    slot === 'date-picker-content' || slot === 'date-range-picker-content';
  const isShrinkBox =
    isShrinkPopup ||
    cs.position === 'fixed' ||
    cs.position === 'absolute' ||
    cs.display === 'inline-flex' ||
    cs.display === 'inline-block';

  if (isShrinkBox) {
    const clientW = host.clientWidth;
    const rectW = host.getBoundingClientRect().width;
    const scrollbarW = rectW > 0 && clientW > 0 ? Math.max(0, rectW - padX - clientW) : 0;
    if (maxWidthRaw.endsWith('px')) {
      const mw = parseFloat(maxWidthRaw);
      if (Number.isFinite(mw) && mw > 0) return Math.max(0, mw - padX - scrollbarW);
    }
    return Math.max(0, document.documentElement.clientWidth - scrollbarW);
  }

  let width = Math.max(0, host.clientWidth - padX);
  if (maxWidthRaw.endsWith('px')) {
    const mw = parseFloat(maxWidthRaw);
    if (Number.isFinite(mw) && mw > 0) width = Math.min(width, mw);
  }
  return width;
}

export interface CalendarLabels {
  previousMonth?: string;
  nextMonth?: string;
  calendar?: string;
}

export interface CalendarProps {
  mode?: 'single' | 'range';
  selected?: Date | null;
  onSelect?: (date: Date) => void;
  selectedRange?: DateRange;
  onSelectRange?: (range: DateRange) => void;
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  locale?: CalendarLocale;
  weekStartsOn?: WeekStart;
  labels?: CalendarLabels;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: (date: Date) => boolean;
  disabled?: boolean;
  invalid?: boolean;
  'aria-describedby'?: string;
  surface?: 'solid' | 'frosted';
  className?: string;
}

/** Deterministic initial date anchor so SSR and client hydration agree before mount syncs local today. */
const SSR_FALLBACK_DATE = new Date(2025, 0, 1);

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function Calendar({
  mode = 'single',
  selected,
  onSelect,
  selectedRange,
  onSelectRange,
  month,
  defaultMonth,
  onMonthChange,
  locale = 'en',
  weekStartsOn: requestedWeekStart,
  labels,
  minDate,
  maxDate,
  disabledDates,
  disabled = false,
  invalid = false,
  'aria-describedby': ariaDescribedBy,
  surface = 'solid',
  className,
}: CalendarProps) {
  const { density } = useMonolith();
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const mergedDescribedBy = mergeAriaIds(ariaDescribedBy, fieldDescribedBy);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const isDense = density === 'dense';

  const validMonth = isValidDate(month) ? month : undefined;
  const validDefaultMonth = isValidDate(defaultMonth) ? defaultMonth : undefined;
  const validSelected = isValidDate(selected) ? selected : null;
  const validRangeStart = isValidDate(selectedRange?.start) ? selectedRange.start : null;
  const validRangeEnd = isValidDate(selectedRange?.end) ? selectedRange.end : null;
  const validMinDate = isValidDate(minDate) ? minDate : undefined;
  const validMaxDate = isValidDate(maxDate) ? maxDate : undefined;

  const hasExplicitAnchor = Boolean(
    validMonth || validDefaultMonth || validSelected || validRangeStart,
  );
  const hasExplicitAnchorRef = useRef(hasExplicitAnchor);
  const hasNavigatedRef = useRef(false);

  const [today, setToday] = useState<Date | null>(null);

  const initialAnchor =
    validMonth ??
    validDefaultMonth ??
    validSelected ??
    validRangeStart ??
    SSR_FALLBACK_DATE;

  const [internalMonth, setInternalMonth] = useState<Date>(
    () => new Date(initialAnchor.getFullYear(), initialAnchor.getMonth(), 1),
  );
  const [focusedDate, setFocusedDate] = useState<Date>(
    () => validSelected ?? validRangeStart ?? SSR_FALLBACK_DATE,
  );

  useEffect(() => {
    const now = startOfDay(new Date());
    setToday(now);
    if (!hasExplicitAnchorRef.current && !hasNavigatedRef.current) {
      setInternalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
      setFocusedDate(now);
    }
  }, []);

  const [hoveredDate, setHoveredDate] = useState<Date | null>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const focusRafRef = useRef<number | null>(null);
  const calendarElRef = useRef<HTMLDivElement | null>(null);
  const scrollportRef = useRef<HTMLDivElement | null>(null);
  const nudgedInitialScrollRef = useRef(false);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const [hostLayout, setHostLayout] = useState<{ isCoarse: boolean; availableWidth: number | null }>({
    isCoarse: false,
    availableWidth: null,
  });
  const [scrollCue, setScrollCue] = useState<{
    hasOverflow: boolean;
    canScrollLeft: boolean;
    canScrollRight: boolean;
    isRtl: boolean;
    progress: number;
    overflowPx: number;
  }>({
    hasOverflow: false,
    canScrollLeft: false,
    canScrollRight: false,
    isRtl: false,
    progress: 0,
    overflowPx: 0,
  });

  useEffect(
    () => () => {
      if (focusRafRef.current !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(focusRafRef.current);
      }
    },
    [],
  );

  useIsoLayoutEffect(() => {
    const calEl = calendarElRef.current;
    if (!calEl || typeof window === 'undefined') return;
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    const host = findCalendarHost(calEl);

    const sync = () => {
      const coarse = Boolean(mql?.matches);
      const width = measureCalendarAvailableWidth(calEl, host);
      setHostLayout((prev) =>
        prev.isCoarse === coarse &&
        prev.availableWidth !== null &&
        Math.abs(prev.availableWidth - width) < 0.5
          ? prev
          : { isCoarse: coarse, availableWidth: width },
      );
    };

    sync();
    const rafId = window.requestAnimationFrame(sync);

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(sync);
      ro.observe(calEl);
      if (host) ro.observe(host);
      ro.observe(document.documentElement);
    }
    if (mql) {
      if (typeof mql.addEventListener === 'function') mql.addEventListener('change', sync);
      else mql.addListener(sync);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      if (mql) {
        if (typeof mql.removeEventListener === 'function') mql.removeEventListener('change', sync);
        else mql.removeListener(sync);
      }
    };
  }, []);

  const activeMonth = validMonth
    ? new Date(validMonth.getFullYear(), validMonth.getMonth(), 1)
    : internalMonth;
  const viewYear = activeMonth.getFullYear();
  const viewMonth = activeMonth.getMonth();

  const fullEditorialWidth = (CONTROL_HEIGHTS.editorial.sm + 4) * 7 + 38;
  const isCompactEditorialFine =
    !isDense &&
    !hostLayout.isCoarse &&
    hostLayout.availableWidth !== null &&
    hostLayout.availableWidth < fullEditorialWidth;
  const baseCellSize = isDense
    ? CONTROL_HEIGHTS.dense.md
    : isCompactEditorialFine
      ? CONTROL_HEIGHTS.editorial.chip
      : CONTROL_HEIGHTS.editorial.sm;
  const cellSize = hostLayout.isCoarse
    ? Math.max(baseCellSize, TOUCH_MIN_PX)
    : baseCellSize;
  const navBtnSize = cellSize;
  const cellRadius = cornerRadius(cellSize, 0, density);
  const navBtnRadius = cornerRadius(navBtnSize, 0, density);
  const cellGapInset = hostLayout.isCoarse ? 1 : 2; // td p-0.5 (fine) vs >=1px inset / >=2px gap (coarse)
  const estShortSide = (cellSize + cellGapInset * 2) * 7 + (isDense ? 16 : 36);
  const {
    measureRef,
    radius: outerRadius,
    shortSide: measuredShortSide,
  } = useMeasuredRadius<HTMLDivElement>(calendarElRef, estShortSide, 0);
  const panelShell = panelShellPadding(outerRadius, cellRadius, 1);
  const isSpaciousPanel = panelShell.spacious;
  const containerPad = isSpaciousPanel
    ? panelShell.padding
    : Math.max(1, panelShell.padding - cellGapInset);
  const gridMinWidth = (cellSize + cellGapInset * 2) * 7;
  const maxFittingPadX =
    hostLayout.availableWidth !== null
      ? Math.max(0, Math.floor((hostLayout.availableWidth - gridMinWidth - 4) / 2))
      : containerPad;
  const containerPadX = Math.min(containerPad, maxFittingPadX);

  const syncScrollCue = useCallback(() => {
    const sp = scrollportRef.current;
    const tbl = tableRef.current;
    if (!sp || !tbl) return;
    const spRect = sp.getBoundingClientRect();
    const tblRect = tbl.getBoundingClientRect();
    const scrollablePx = Math.max(0, sp.scrollWidth - sp.clientWidth);
    const overflowPx = Math.max(
      scrollablePx,
      tblRect.width - spRect.width,
    );
    const hasOverflow = spRect.width > 0 && overflowPx > 0.5;
    const isRtl = getComputedStyle(sp).direction === 'rtl';
    if (!hasOverflow) {
      nudgedInitialScrollRef.current = false;
    } else if (
      hostLayout.isCoarse &&
      !nudgedInitialScrollRef.current &&
      overflowPx <= 20 &&
      scrollablePx > 0.5
    ) {
      // Coarse small overflow (e.g. 309px): start scrolled a few px toward the
      // trailing edge so the partially visible trailing digits sit fully inside
      // the scrollport for wide-script fonts. The leading glyphs sit ~13px inside
      // their buttons, so this never clips leading digits; large overflow and
      // fine pointers keep the previous start position.
      const nudgePx = cellGapInset * 4;
      sp.scrollLeft += isRtl ? -nudgePx : nudgePx;
      // Only latch once the browser actually applied the scroll offset (hidden->revealed
      // layout passes can report rect overflow before the scrollport becomes scrollable).
      if (Math.abs(sp.scrollLeft) > 0) {
        nudgedInitialScrollRef.current = true;
      }
    }
    const canScrollLeft = hasOverflow && tblRect.left < spRect.left - 0.5;
    const canScrollRight = hasOverflow && tblRect.right > spRect.right + 0.5;
    const maxScroll = Math.max(0, sp.scrollWidth - sp.clientWidth);
    const progress =
      maxScroll > 0 ? Math.min(1, Math.max(0, Math.abs(sp.scrollLeft) / maxScroll)) : 0;
    setScrollCue((prev) =>
      prev.hasOverflow === hasOverflow &&
      prev.canScrollLeft === canScrollLeft &&
      prev.canScrollRight === canScrollRight &&
      prev.isRtl === isRtl &&
      Math.abs(prev.progress - progress) < 0.02 &&
      Math.abs(prev.overflowPx - overflowPx) < 0.5
        ? prev
        : { hasOverflow, canScrollLeft, canScrollRight, isRtl, progress, overflowPx },
    );
  }, [cellGapInset, hostLayout.isCoarse]);

  const ensureCellVisible = useCallback(
    (el: HTMLElement) => {
      const sp = scrollportRef.current;
      if (!sp || sp.scrollWidth - sp.clientWidth <= 0.5) return;
      const spRect = sp.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      if (elRect.right > spRect.right) {
        sp.scrollLeft += elRect.right - spRect.right;
      } else if (elRect.left < spRect.left) {
        sp.scrollLeft -= spRect.left - elRect.left;
      }
      syncScrollCue();
    },
    [syncScrollCue],
  );

  const scheduleScrollCue = useRafSchedule(syncScrollCue);

  useIsoLayoutEffect(() => {
    const sp = scrollportRef.current;
    const tbl = tableRef.current;
    if (!sp || !tbl || typeof window === 'undefined') return;
    syncScrollCue();
    scheduleScrollCue();
    sp.addEventListener('scroll', scheduleScrollCue, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncScrollCue);
      ro.observe(sp);
      ro.observe(tbl);
    }
    return () => {
      scheduleScrollCue.cancel();
      sp.removeEventListener('scroll', scheduleScrollCue);
      ro?.disconnect();
    };
  }, [cellSize, containerPadX, hostLayout.availableWidth, locale, scheduleScrollCue, syncScrollCue, viewMonth, viewYear]);

  // The document wants the locale's own week start; an explicit prop still wins.
  const weekStartsOn = requestedWeekStart ?? resolveWeekStart(locale);
  const days = useMemo(
    () => getMonthGrid(viewYear, viewMonth, weekStartsOn),
    [viewYear, viewMonth, weekStartsOn],
  );
  const weekdays = useMemo(
    () => getWeekdayLabels(locale, weekStartsOn),
    [locale, weekStartsOn],
  );
  // Coarse columns are a fixed 46px pitch at the 12u token size: show the locale's
  // narrow weekday glyph there and keep the full name as the header's accessible name,
  // so wide-script labels fit their column without shrinking type or losing content.
  const coarseWeekdays = useMemo(
    () =>
      hostLayout.isCoarse
        ? {
            narrow: getWeekdayLabels(locale, weekStartsOn, 'narrow'),
            long: getWeekdayLabels(locale, weekStartsOn, 'long'),
          }
        : null,
    [hostLayout.isCoarse, locale, weekStartsOn],
  );

  const effectiveTabKey = useMemo(() => {
    const focusedKey = toDateKey(focusedDate);
    const hasFocusedInGrid = days.some(
      (d) => toDateKey(d) === focusedKey && !isDateDisabled(d, validMinDate, validMaxDate, disabledDates),
    );
    if (hasFocusedInGrid) return focusedKey;

    const firstEnabledInMonth = days.find(
      (d) =>
        d.getMonth() === viewMonth &&
        !isDateDisabled(d, validMinDate, validMaxDate, disabledDates),
    );
    if (firstEnabledInMonth) return toDateKey(firstEnabledInMonth);

    const firstInMonth = days.find((d) => d.getMonth() === viewMonth);
    return toDateKey(firstInMonth ?? days[0] ?? SSR_FALLBACK_DATE);
  }, [days, disabledDates, focusedDate, validMaxDate, validMinDate, viewMonth]);

  const dayLabelFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(intlTag(locale), {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    [locale],
  );

  const changeMonth = useCallback(
    (next: Date) => {
      if (!isValidDate(next)) return;
      hasNavigatedRef.current = true;
      const normalized = new Date(next.getFullYear(), next.getMonth(), 1);
      if (!validMonth) {
        setInternalMonth(normalized);
      }
      onMonthChange?.(normalized);
    },
    [onMonthChange, validMonth],
  );

  const moveFocusTo = useCallback(
    (target: Date, stepDays = 0) => {
      let clean = startOfDay(target);
      if (isDateDisabled(clean, validMinDate, validMaxDate, disabledDates)) {
        if (stepDays === 0) return;
        let found: Date | null = null;
        for (let i = 0; i < 42; i++) {
          clean = addDays(clean, stepDays);
          if (stepDays > 0 && validMaxDate && compareDays(clean, validMaxDate) > 0) break;
          if (stepDays < 0 && validMinDate && compareDays(clean, validMinDate) < 0) break;
          if (!isDateDisabled(clean, validMinDate, validMaxDate, disabledDates)) {
            found = clean;
            break;
          }
        }
        if (found) {
          clean = found;
        } else if (
          stepDays > 0 &&
          validMaxDate &&
          !isDateDisabled(validMaxDate, validMinDate, validMaxDate, disabledDates)
        ) {
          clean = startOfDay(validMaxDate);
        } else if (
          stepDays < 0 &&
          validMinDate &&
          !isDateDisabled(validMinDate, validMinDate, validMaxDate, disabledDates)
        ) {
          clean = startOfDay(validMinDate);
        } else {
          return;
        }
      }
      hasNavigatedRef.current = true;
      setFocusedDate(clean);
      if (
        clean.getFullYear() !== viewYear ||
        clean.getMonth() !== viewMonth
      ) {
        changeMonth(clean);
      }
      if (typeof window !== 'undefined') {
        if (focusRafRef.current !== null) {
          window.cancelAnimationFrame(focusRafRef.current);
        }
        focusRafRef.current = window.requestAnimationFrame(() => {
          focusRafRef.current = null;
          const targetBtn = buttonRefs.current.get(toDateKey(clean));
          targetBtn?.focus();
          if (targetBtn && typeof targetBtn.scrollIntoView === 'function') {
            targetBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          }
        });
      }
    },
    [changeMonth, disabledDates, validMaxDate, validMinDate, viewMonth, viewYear],
  );

  const handleSelectDay = useCallback(
    (day: Date) => {
      if (isDisabled || isDateDisabled(day, validMinDate, validMaxDate, disabledDates)) {
        return;
      }
      const clean = startOfDay(day);
      hasNavigatedRef.current = true;
      setFocusedDate(clean);

      if (mode === 'single') {
        onSelect?.(clean);
        return;
      }

      if (!validRangeStart || validRangeEnd) {
        onSelectRange?.({ start: clean, end: null });
      } else if (compareDays(clean, validRangeStart) < 0) {
        onSelectRange?.({ start: clean, end: validRangeStart });
      } else {
        onSelectRange?.({ start: validRangeStart, end: clean });
      }
    },
    [disabledDates, isDisabled, mode, onSelect, onSelectRange, validMaxDate, validMinDate, validRangeEnd, validRangeStart],
  );

  const handleDayKeyDown = (day: Date, e: KeyboardEvent<HTMLButtonElement>) => {
    const isRtl =
      typeof getComputedStyle === 'function' &&
      getComputedStyle(e.currentTarget).direction === 'rtl';
    const horizontalStep = isRtl ? -1 : 1;

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        moveFocusTo(addDays(day, -horizontalStep), -horizontalStep);
        break;
      case 'ArrowRight':
        e.preventDefault();
        moveFocusTo(addDays(day, horizontalStep), horizontalStep);
        break;
      case 'ArrowUp':
        e.preventDefault();
        moveFocusTo(addDays(day, -7), -7);
        break;
      case 'ArrowDown':
        e.preventDefault();
        moveFocusTo(addDays(day, 7), 7);
        break;
      case 'PageUp':
        e.preventDefault();
        moveFocusTo(addMonths(day, -1), -1);
        break;
      case 'PageDown':
        e.preventDefault();
        moveFocusTo(addMonths(day, 1), 1);
        break;
      case 'Home': {
        e.preventDefault();
        const dow = (day.getDay() - weekStartsOn + 7) % 7;
        moveFocusTo(addDays(day, -dow), 1);
        break;
      }
      case 'End': {
        e.preventDefault();
        const dow = (day.getDay() - weekStartsOn + 7) % 7;
        moveFocusTo(addDays(day, 6 - dow), -1);
        break;
      }
      default:
        break;
    }
  };

  const previewEnd =
    mode === 'range' && validRangeStart && !validRangeEnd
      ? hoveredDate
      : validRangeEnd;

  const weeks = useMemo(() => {
    const chunked: Date[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      chunked.push(days.slice(i, i + 7));
    }
    return chunked;
  }, [days]);

  const localeLang = locale.toLowerCase().split(/[-_]/)[0];
  const isTurkish = localeLang === 'tr';
  const isArabic = localeLang === 'ar';
  const prevLabel = labels?.previousMonth ?? (isTurkish ? 'Önceki ay' : 'Previous month');
  const nextLabel = labels?.nextMonth ?? (isTurkish ? 'Sonraki ay' : 'Next month');
  const scrollHintLabel = isTurkish
    ? 'Yatay kaydır'
    : isArabic
      ? 'مرر أفقياً'
      : 'Scroll horizontally';
  const gridAriaLabel = labels?.calendar ?? formatMonthYear(viewYear, viewMonth, locale);
  // Coarse fade derives from the existing cell-gap geometry (twice the td inset,
  // the inter-cell gap); fine pointers keep the previous 14px fade. The mask is
  // only for large overflow, where the trailing glyph is far off-edge: for small
  // overflow (309px) the independent scroll hint carries the cue and no mask may
  // fade the partially visible trailing digits.
  const fadePx = hostLayout.isCoarse ? cellGapInset * 2 : 14;
  const scrollMaskImage =
    !hostLayout.isCoarse || scrollCue.overflowPx > 20
      ? scrollCue.canScrollLeft && scrollCue.canScrollRight
        ? `linear-gradient(to right, transparent 0px, black ${fadePx}px, black calc(100% - ${fadePx}px), transparent 100%)`
        : scrollCue.canScrollRight
          ? `linear-gradient(to right, black 0px, black calc(100% - ${fadePx}px), transparent 100%)`
          : scrollCue.canScrollLeft
            ? `linear-gradient(to right, transparent 0px, black ${fadePx}px, black 100%)`
            : undefined
      : undefined;

  const calendarContent = (
    <>
          <div
            style={{
              paddingInline: containerPadX < 4 ? 'var(--space-inline)' : undefined,
            }}
            className={cn(
              'flex items-center justify-between gap-[var(--space-tight)]',
              !isSpaciousPanel && !hostLayout.isCoarse && 'px-0.5 pt-0.5',
            )}
          >
          <button
            type="button"
            disabled={isDisabled}
            aria-label={prevLabel}
            onClick={() => changeMonth(addMonths(activeMonth, -1))}
            style={shapeStyle(navBtnRadius, {
              width: `${navBtnSize}px`,
              height: `${navBtnSize}px`,
            })}
            className={withHitArea(
              'monolith-shape monolith-focusable inline-flex items-center justify-center',
              'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)]',
              'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
            )}
          >
            <ChevronLeft size={15} className="rtl:-scale-x-100" aria-hidden="true" />
          </button>

          <div
            aria-live="polite"
            className={cn(
              'font-medium text-[var(--ink-primary)] tracking-tight leading-none',
              controlType[density].primary,
            )}
          >
            {formatMonthYear(viewYear, viewMonth, locale)}
          </div>

          <button
            type="button"
            disabled={isDisabled}
            aria-label={nextLabel}
            onClick={() => changeMonth(addMonths(activeMonth, 1))}
            style={shapeStyle(navBtnRadius, {
              width: `${navBtnSize}px`,
              height: `${navBtnSize}px`,
            })}
            className={withHitArea(
              'monolith-shape monolith-focusable inline-flex items-center justify-center',
              'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)]',
              'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
            )}
          >
            <ChevronRight size={15} className="rtl:-scale-x-100" aria-hidden="true" />
          </button>
        </div>

        <div className="relative w-full min-w-0 max-w-full">
          <div
            ref={scrollportRef}
            data-slot="calendar-scrollport"
            data-scroll-overflow={scrollCue.hasOverflow ? 'true' : 'false'}
            data-can-scroll-left={scrollCue.canScrollLeft ? 'true' : 'false'}
            data-can-scroll-right={scrollCue.canScrollRight ? 'true' : 'false'}
            style={
              scrollMaskImage
                ? { maskImage: scrollMaskImage, WebkitMaskImage: scrollMaskImage }
                : undefined
            }
            className="w-full min-w-0 max-w-full overflow-x-auto"
          >
            <table
              ref={tableRef}
              role="grid"
              aria-label={gridAriaLabel}
              aria-multiselectable={mode === 'range' ? true : undefined}
              style={
                hostLayout.isCoarse ? { tableLayout: 'fixed', width: gridMinWidth } : undefined
              }
              className="border-collapse"
            >
          <thead>
            <tr>
              {weekdays.map((dayLabel, weekdayIndex) => (
                <th
                  key={`${weekdayIndex}:${dayLabel}`}
                  scope="col"
                  aria-label={coarseWeekdays ? coarseWeekdays.long[weekdayIndex] : undefined}
                  style={{
                    width: hostLayout.isCoarse
                      ? `${cellSize + cellGapInset * 2}px`
                      : `${cellSize}px`,
                  }}
                  className={`pb-[var(--space-micro)] text-center font-mono ${pinnedControl.denseSecondary} font-normal text-[var(--ink-muted)]`}
                >
                  {coarseWeekdays ? coarseWeekdays.narrow[weekdayIndex] : dayLabel}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, weekIdx) => (
              <tr key={weekIdx}>
                {week.map((day) => {
                  const key = toDateKey(day);
                  const outside = day.getMonth() !== viewMonth;
                  const isToday = Boolean(today && isSameDay(day, today));
                  const individualDisabled = isDateDisabled(
                    day,
                    validMinDate,
                    validMaxDate,
                    disabledDates,
                  );
                  const dayDisabled = isDisabled || individualDisabled;

                  const isSingleSelected =
                    mode === 'single' && isSameDay(day, validSelected);
                  const isRangeStart =
                    mode === 'range' && isSameDay(day, validRangeStart);
                  const isRangeEnd =
                    mode === 'range' && isSameDay(day, validRangeEnd);
                  const inRange =
                    mode === 'range' &&
                    isDateInRange(day, validRangeStart, previewEnd);
                  const isSelected = isSingleSelected || isRangeStart || isRangeEnd;
                  const isTabTarget = key === effectiveTabKey;
                  const dayParts = dayLabelFormatter.formatToParts(day);
                  const visibleDay =
                    dayParts.find((part) => part.type === 'day')?.value ?? String(day.getDate());
                  const dayAriaLabel = dayParts.map((part) => part.value).join('');

                  return (
                    <td
                      key={key}
                      role="gridcell"
                      aria-selected={isSelected || undefined}
                      style={
                        hostLayout.isCoarse
                          ? { padding: 'max(1px, calc(var(--space-hairline) / 2))' }
                          : undefined
                      }
                      className="p-0.5 pointer-coarse:p-[max(1px,calc(var(--space-hairline)/2))] text-center"
                    >
                      <button
                        ref={(node) => {
                          if (node) {
                            buttonRefs.current.set(key, node);
                          } else {
                            buttonRefs.current.delete(key);
                          }
                        }}
                        type="button"
                        disabled={isDisabled}
                        aria-disabled={dayDisabled || undefined}
                        tabIndex={isTabTarget ? 0 : -1}
                        aria-label={dayAriaLabel}
                        aria-current={isToday ? 'date' : undefined}
                        onClick={() => handleSelectDay(day)}
                        onFocus={(e) => ensureCellVisible(e.currentTarget)}
                        onKeyDown={(e) => handleDayKeyDown(day, e)}
                        onMouseEnter={() => {
                          if (mode === 'range' && validRangeStart && !validRangeEnd) {
                            setHoveredDate(day);
                          }
                        }}
                        onMouseLeave={() => {
                          if (hoveredDate) setHoveredDate(null);
                        }}
                        style={shapeStyle(cellRadius, {
                          width: `${cellSize}px`,
                          height: `${cellSize}px`,
                        })}
                        className={cn(
                          'monolith-shape monolith-focusable-inset inline-flex items-center justify-center tabular-nums',
                          // Coarse pointers get a real 44 u cell: the seven-day grid is adjacent by
                          // design, so a wider hit band would take the neighbour's tap.
                          'pointer-coarse:min-h-[var(--touch-min)] pointer-coarse:min-w-[var(--touch-min)]',
                          controlType[density].primary,
                          'leading-none',
                          'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                          isSelected
                            ? 'bg-[var(--accent)] text-[var(--on-accent)] font-semibold'
                            : inRange
                              ? 'bg-[color-mix(in_oklab,var(--accent)_20%,transparent)] text-[var(--ink-primary)]'
                              : outside
                                ? 'text-[var(--ink-muted)] hover:bg-[var(--surface-3)]'
                                : 'text-[var(--ink-primary)] hover:bg-[var(--surface-3)]',
                          isToday &&
                            !isSelected &&
                            'border border-[var(--border-strong)] font-medium',
                          individualDisabled &&
                            !isDisabled &&
                            'opacity-[var(--disabled-opacity)] cursor-not-allowed hover:bg-transparent',
                        )}
                      >
                        {visibleDay}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
          </div>
          {scrollCue.hasOverflow ? (
            <div
              data-slot="calendar-scroll-hint"
              data-can-scroll-left={scrollCue.canScrollLeft ? 'true' : 'false'}
              data-can-scroll-right={scrollCue.canScrollRight ? 'true' : 'false'}
              aria-hidden="true"
              style={{
                marginTop: 'var(--space-micro)',
                paddingInline: 'var(--space-inline)',
              }}
              className={cn(
                'flex items-center justify-between gap-[var(--space-tight)]',
                pinnedControl.denseSecondary,
                'text-[var(--ink-secondary)]',
              )}
            >
              <span className="inline-flex items-center gap-[var(--space-inline)] whitespace-nowrap">
                <ChevronLeft
                  size={12}
                  style={{
                    opacity: (scrollCue.isRtl ? scrollCue.canScrollRight : scrollCue.canScrollLeft)
                      ? 1
                      : 0.3,
                  }}
                  className="shrink-0 rtl:-scale-x-100 transition-opacity duration-[var(--dur-micro)]"
                />
                <span>{scrollHintLabel}</span>
                <ChevronRight
                  size={12}
                  style={{
                    opacity: (scrollCue.isRtl ? scrollCue.canScrollLeft : scrollCue.canScrollRight)
                      ? 1
                      : 0.3,
                  }}
                  className="shrink-0 rtl:-scale-x-100 transition-opacity duration-[var(--dur-micro)]"
                />
              </span>
              <span
                style={{ height: '4px', minWidth: '48px' }}
                className="relative flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]"
              >
                <span
                  data-slot="calendar-scroll-thumb"
                  className="absolute inset-y-0 rounded-full bg-[var(--ink-muted)] transition-all duration-[var(--dur-micro)]"
                  style={{
                    width: '50%',
                    insetInlineStart: `${(scrollCue.progress * 50).toFixed(1)}%`,
                  }}
                />
              </span>
            </div>
          ) : null}
        </div>
    </>
  );

  const innerCalendar = (
    <ConcentricProvider
      reset={isSpaciousPanel}
      outerShortSide={measuredShortSide}
      accumulatedPadding={containerPadX + cellGapInset}
      borderWidth={1}
    >
      {calendarContent}
    </ConcentricProvider>
  );

  return (
    <div
      data-slot="calendar"
      ref={measureRef}
      aria-invalid={isInvalid || undefined}
      aria-describedby={mergedDescribedBy}
      data-invalid={isInvalid ? '' : undefined}
      style={shapeStyle(
        outerRadius,
        containerPadX === containerPad
          ? { padding: `${containerPad}px` }
          : { paddingBlock: `${containerPad}px`, paddingInline: `${containerPadX}px` },
      )}
      className={cn(
        'monolith-shape inline-flex w-fit max-w-full min-w-0 shrink self-start flex-col overflow-hidden select-none box-border',
        surface === 'frosted'
          ? `${surfaceClass} [--glass-elevation:var(--shadow-2)]`
          : isInvalid
            ? 'bg-[var(--surface-2)] border border-[var(--status-danger-border)] [transition:none]'
            : 'bg-[var(--surface-2)] border border-[var(--border-strong)]',
        isDense ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-sibling)]',
        isDisabled && 'opacity-[var(--disabled-opacity)] pointer-events-none',
        className,
      )}
    >
      {surface === 'frosted' ? (
        <FrostedOverlayScope steppedDown={isSteppedDown}>
          {innerCalendar}
        </FrostedOverlayScope>
      ) : (
        innerCalendar
      )}
    </div>
  );
}
