import { useCallback, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { Popover } from '@base-ui/react/popover';
import { Clock, X } from 'lucide-react';
import { CONTROL_HEIGHTS, cornerRadius } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  FrostedOverlayScope,
  MonolithPortalScope,
  useFrostedAncestorSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { mergeAriaIds } from '../../utils/aria.ts';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { controlType } from '../../utils/typography.ts';
import {
  blockInteriorPadding,
  inlineInteriorPadding,
  interiorPaddingStyle,
} from '../interior-padding.ts';
import { useFieldScope } from '../wave2-core-forms/Field.tsx';
import { useModalLayerState, usePopupClearancePx, zLayer } from '../wave5-overlays/helpers.ts';
import { TimeWheelColumn } from '../time-wheel.tsx';
import { SCROLLBAR_MIN_EDGE, SCROLLBAR_TRACK_PX } from '../wave6-data-feedback/ScrollArea.tsx';
import type { TimeWheelItem, TimeWheelSource } from '../time-wheel.tsx';
import { shapeStyle } from './helpers.ts';

export type TimeFormat = '24h' | '12h';

export interface TimePickerLabels {
  placeholder?: string;
  clearTime?: string;
  hours?: string;
  minutes?: string;
  period?: string;
}

export interface TimePickerProps {
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  format?: TimeFormat;
  minuteStep?: number;
  clearable?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  placeholder?: string;
  labels?: TimePickerLabels;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  className?: string;
  style?: CSSProperties;
}

interface ParsedTime {
  hours: number;
  minutes: number;
}

function parseCanonicalTime(raw: string | null | undefined): ParsedTime | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }
  return { hours, minutes };
}

function formatCanonicalTime(hours: number, minutes: number): string {
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function formatDisplayTime(parsed: ParsedTime | null, format: TimeFormat): string {
  if (!parsed) return '';
  if (format === '24h') {
    return formatCanonicalTime(parsed.hours, parsed.minutes);
  }
  const period = parsed.hours >= 12 ? 'PM' : 'AM';
  const hour12 = parsed.hours % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(parsed.minutes).padStart(2, '0')} ${period}`;
}

const PERIOD_ITEMS: readonly TimeWheelItem[] = [
  { value: 0, label: 'AM' },
  { value: 1, label: 'PM' },
];

const padTwo = (n: number): string => String(n).padStart(2, '0');

function estimateTimePickerShortSide(
  format: TimeFormat,
  density: 'editorial' | 'dense',
): number {
  const wheelRowHeight = CONTROL_HEIGHTS[density].sm;
  const colCount = format === '12h' ? 3 : 2;
  const colGap = density === 'dense' ? 6 : 8;
  const contentH = wheelRowHeight * 3;
  const contentW = colCount * (wheelRowHeight * 2) + (colCount - 1) * colGap;
  let shortSide = contentH + (density === 'dense' ? 20 : 48);
  for (let i = 0; i < 3; i++) {
    const r = cornerRadius(shortSide, 0, density);
    const pad = blockInteriorPadding(r);
    shortSide = Math.min(contentW + pad * 2 + 2, contentH + pad * 2 + 2);
  }
  return Math.max(80, Math.round(shortSide));
}

export function TimePicker({
  value,
  defaultValue = null,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  format = '24h',
  minuteStep = 5,
  clearable = false,
  disabled = false,
  invalid = false,
  placeholder,
  labels,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  className,
  style,
}: TimePickerProps) {
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    labelId: fieldLabelId,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const valueId = useId();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const mergedDescribedBy = mergeAriaIds(ariaDescribedBy, fieldDescribedBy);
  const { open: insideModal } = useModalLayerState();
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const isDense = density === 'dense';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { dir: portalDir } = useLocalDirection(undefined, rootRef);

  const [internalValue, setInternalValue] = useState<string | null>(defaultValue);
  const [internalOpen, setInternalOpen] = useState<boolean>(defaultOpen);

  const isValueControlled = value !== undefined;
  const isOpenControlled = open !== undefined;
  if (isDisabled && !isOpenControlled && internalOpen) {
    setInternalOpen(false);
  }
  const selectedValue = isValueControlled ? value : internalValue;
  const isOpen = isOpenControlled ? open : internalOpen;

  const parsed = useMemo(() => parseCanonicalTime(selectedValue), [selectedValue]);

  const setOpenState = useCallback(
    (nextOpen: boolean) => {
      if (!isOpenControlled) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isOpenControlled, onOpenChange],
  );

  const emitTime = useCallback(
    (next: string | null) => {
      if (!isValueControlled) {
        setInternalValue(next);
      }
      onChange?.(next);
    },
    [isValueControlled, onChange],
  );

  const hoursList = useMemo(() => {
    if (format === '12h') {
      return Array.from({ length: 12 }, (_, idx) => idx + 1);
    }
    return Array.from({ length: 24 }, (_, idx) => idx);
  }, [format]);

  const minutesList = useMemo(() => {
    const safeStep =
      Number.isFinite(minuteStep) && minuteStep > 0
        ? Math.max(1, Math.min(60, Math.floor(minuteStep)))
        : 5;
    const list: number[] = [];
    for (let m = 0; m < 60; m += safeStep) {
      list.push(m);
    }
    return list;
  }, [minuteStep]);

  const currentPeriod: 'AM' | 'PM' = parsed && parsed.hours >= 12 ? 'PM' : 'AM';
  const currentDisplayHour = parsed
    ? format === '12h'
      ? parsed.hours % 12 || 12
      : parsed.hours
    : null;
  const currentMinute = parsed ? parsed.minutes : null;

  const effectiveMinutesList = useMemo(() => {
    if (currentMinute === null || minutesList.includes(currentMinute)) {
      return minutesList;
    }
    const next = [...minutesList];
    const insertIdx = next.findIndex((m) => m > currentMinute);
    if (insertIdx === -1) {
      next.push(currentMinute);
    } else {
      next.splice(insertIdx, 0, currentMinute);
    }
    return next;
  }, [currentMinute, minutesList]);

  const defaultHourForEmpty = format === '12h' ? 1 : 0;

  const selectHour = (hourToken: number) => {
    const minutes = parsed?.minutes ?? 0;
    let resolved24h = hourToken;
    if (format === '12h') {
      const normalized = hourToken % 12;
      resolved24h = currentPeriod === 'PM' ? normalized + 12 : normalized;
    }
    emitTime(formatCanonicalTime(resolved24h, minutes));
  };

  const selectMinute = (minuteToken: number, source: TimeWheelSource = 'press') => {
    // Match the first centered hour in the wheel when starting from an empty value (01 in 12h, 00 in 24h).
    const hours = parsed ? parsed.hours : defaultHourForEmpty;
    emitTime(formatCanonicalTime(hours, minuteToken));
    // Pressing a row confirms and closes the 24-hour dial; turning it only updates the value.
    if (format === '24h' && source === 'press') {
      setOpenState(false);
    }
  };

  const selectPeriod = (nextPeriod: 'AM' | 'PM', source: TimeWheelSource = 'press') => {
    const baseHours = parsed ? parsed.hours : defaultHourForEmpty;
    const minutes = parsed?.minutes ?? 0;
    const mod12 = baseHours % 12;
    const nextHours = nextPeriod === 'PM' ? mod12 + 12 : mod12;
    emitTime(formatCanonicalTime(nextHours, minutes));
    if (source === 'press') setOpenState(false);
  };

  const triggerHeight = isDense
    ? CONTROL_HEIGHTS.dense.md
    : CONTROL_HEIGHTS.editorial.md;
  const { radius: triggerRadius, measureRef: triggerMeasureRef } =
    useMeasuredRadius<HTMLDivElement>(rootRef, triggerHeight, 0);
  const { radius: clearBtnRadius, measureRef: clearBtnRef } =
    useMeasuredRadius<HTMLButtonElement>(null, CONTROL_HEIGHTS[density].xs, 0);
  const estPopupShortSide = estimateTimePickerShortSide(format, density);
  const {
    radius: popupRadius,
    shortSide: popupShortSide,
    measureRef: popupMeasureRef,
  } = useMeasuredRadius<HTMLDivElement>(null, estPopupShortSide, 0, { standalone: true });
  const popupPad = blockInteriorPadding(popupRadius);
  const wheelRowHeight = CONTROL_HEIGHTS[density].sm;
  // The outer tracks sit centered in the popup's interior padding, clear of the band, when that
  // padding can hold a track plus its safe edge on both sides; otherwise they stay inside the column.
  const [wheelGroupEl, setWheelGroupEl] = useState<HTMLDivElement | null>(null);
  const [minutesColEl, setMinutesColEl] = useState<HTMLDivElement | null>(null);
  const [minutesEndGap, setMinutesEndGap] = useState(0);

  useIsoLayoutEffect(() => {
    if (format !== '12h' || !wheelGroupEl || !minutesColEl) {
      setMinutesEndGap(0);
      return;
    }
    const syncGap = () => {
      const groupRect = wheelGroupEl.getBoundingClientRect();
      const minutesRect = minutesColEl.getBoundingClientRect();
      const isRtl = getComputedStyle(wheelGroupEl).direction === 'rtl';
      const gap = isRtl
        ? Math.max(0, minutesRect.left - groupRect.left)
        : Math.max(0, groupRect.right - minutesRect.right);
      setMinutesEndGap((prev) => (Math.abs(prev - gap) < 0.5 ? prev : gap));
    };
    syncGap();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncGap);
    ro.observe(wheelGroupEl);
    ro.observe(minutesColEl);
    return () => ro.disconnect();
  }, [format, wheelGroupEl, minutesColEl]);

  const outerTrackOffset =
    popupPad >= SCROLLBAR_TRACK_PX + 2 * SCROLLBAR_MIN_EDGE
      ? -(popupPad + SCROLLBAR_TRACK_PX) / 2
      : undefined;
  const minutesTrackOffset =
    format === '24h'
      ? outerTrackOffset
      : outerTrackOffset !== undefined
        ? -(minutesEndGap + (popupPad + SCROLLBAR_TRACK_PX) / 2)
        : SCROLLBAR_MIN_EDGE;
  const cellRadius = cornerRadius(wheelRowHeight, 0, density);
  const hourItems = useMemo(() => hoursList.map((h) => ({ value: h, label: padTwo(h) })), [hoursList]);
  const minuteItems = useMemo(
    () => effectiveMinutesList.map((m) => ({ value: m, label: padTwo(m) })),
    [effectiveMinutesList],
  );
  const hourIndex = currentDisplayHour === null ? -1 : hoursList.indexOf(currentDisplayHour);
  const minuteIndex = currentMinute === null ? -1 : effectiveMinutesList.indexOf(currentMinute);

  const resolvedPlaceholder = labels?.placeholder ?? placeholder ?? 'Select time';
  const clearTimeLabel = labels?.clearTime ?? 'Clear time';
  const hoursLabel = labels?.hours ?? 'Hours';
  const minutesLabel = labels?.minutes ?? 'Minutes';
  const periodLabel = labels?.period ?? 'Period';
  const displayValue = formatDisplayTime(parsed, format);
  const visibleText = displayValue || resolvedPlaceholder;
  const triggerLabelledBy = fieldLabelId ? `${valueId} ${fieldLabelId}` : undefined;
  const triggerAriaLabel =
    !fieldLabelId && ariaLabel ? `${visibleText}: ${ariaLabel}` : undefined;
  const showClear = Boolean(clearable && parsed && !isDisabled);

  return (
    <Popover.Root
      open={isDisabled ? false : isOpen}
      onOpenChange={(nextOpen) => {
        if (!isDisabled) setOpenState(nextOpen);
      }}
    >
      <div
        ref={triggerMeasureRef}
        data-slot="time-picker"
        style={style}
        className={cn('relative inline-flex max-w-full items-center', className)}
      >
        <BaseField.Control
          {...(id !== undefined ? { id } : {})}
          disabled={isDisabled}
          aria-invalid={isInvalid || undefined}
          data-invalid={isInvalid ? '' : undefined}
          aria-describedby={mergedDescribedBy}
          render={
            <Popover.Trigger
              disabled={isDisabled}
              aria-label={triggerAriaLabel}
              {...(triggerLabelledBy ? { 'aria-labelledby': triggerLabelledBy } : {})}
              style={
                {
                  '--tp-h': `${triggerHeight}px`,
                  ...shapeStyle(triggerRadius, {
                    ...(showClear
                      ? {
                          paddingInlineStart: inlineInteriorPadding(triggerRadius),
                          paddingInlineEnd: 'var(--ctrl-sm)',
                        }
                      : interiorPaddingStyle(triggerRadius)),
                  }),
                } as CSSProperties
              }
              className={cn(
                'monolith-shape monolith-focusable inline-flex w-full min-w-[min(100%,11rem)] items-center justify-between gap-[var(--space-snug)]',
                'min-h-[var(--tp-h)] pointer-coarse:min-h-[max(var(--tp-h),var(--touch-min))]',
                controlType[density].primary,
                'leading-tight',
                'border bg-[var(--surface-2)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                'data-[popup-open]:[transition:none] aria-[expanded=true]:[transition:none]',
                isInvalid
                  ? 'border-[var(--status-danger-border)] [transition:none]'
                  : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] data-[popup-open]:border-[var(--accent-focus)] aria-[expanded=true]:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
                isDisabled
                  ? 'cursor-not-allowed opacity-[var(--disabled-opacity)]'
                  : 'cursor-pointer',
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-[var(--space-tight)]">
                <Clock
                  size={isDense ? 12 : 15}
                  className="shrink-0 text-[var(--ink-secondary)]"
                  aria-hidden="true"
                />
                <span
                  id={valueId}
                  className={cn(
                    'min-w-0 tabular-nums [overflow-wrap:anywhere]',
                    displayValue
                      ? 'text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]',
                  )}
                >
                  {displayValue || resolvedPlaceholder}
                </span>
              </span>
            </Popover.Trigger>
          }
        />

        {showClear ? (
          <button
            ref={clearBtnRef}
            type="button"
            onClick={() => emitTime(null)}
            aria-label={clearTimeLabel}
            style={shapeStyle(clearBtnRadius, interiorPaddingStyle(clearBtnRadius, 'block'))}
            className={withHitArea(
              'monolith-shape monolith-focusable absolute end-[var(--space-tight)] inline-flex items-center justify-center',
              'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
              'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] cursor-pointer',
            )}
          >
            <X size={12} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <Popover.Portal>
        <MonolithPortalScope dir={portalDir}>
          <Popover.Positioner
            sideOffset={6}
            align="start"
            collisionPadding={clearance}
            style={{ zIndex: zLayer('modal', insideModal) }}
            className="z-[var(--z-modal)] max-w-[calc(100vw-2*max(8px,var(--space-tight)))]"
          >
            <FrostedOverlayScope steppedDown={isSteppedDown}>
              <ConcentricProvider
                standalone
                outerShortSide={popupShortSide}
                accumulatedPadding={popupPad}
                borderWidth={1}
              >
                <Popover.Popup
                  data-slot="time-picker-content"
                  ref={popupMeasureRef}
                  style={shapeStyle(popupRadius, interiorPaddingStyle(popupRadius, 'block'))}
                  className={cn(
                    'monolith-shape [--glass-elevation:var(--shadow-2)] outline-none',
                    surfaceClass,
                    'monolith-popup-motion',
                  )}
                >
                  <div
                    ref={setWheelGroupEl}
                    className="monolith-wheel relative flex items-stretch gap-[var(--space-tight)]"
                    style={{ '--wheel-row': `${wheelRowHeight}px` } as CSSProperties}
                  >
                    {/* One band across every column: the row resting here is the value. */}
                    <div
                      aria-hidden="true"
                      data-slot="time-wheel-band"
                      className="monolith-shape pointer-events-none absolute inset-x-0 bg-[var(--surface-3)]"
                      style={{
                        top: `${wheelRowHeight}px`,
                        height: `${wheelRowHeight}px`,
                        '--r': `${cellRadius.toFixed(2)}px`,
                      } as CSSProperties}
                    />
                    <TimeWheelColumn
                      label={hoursLabel}
                      items={hourItems}
                      selectedIndex={hourIndex >= 0 ? hourIndex : null}
                      onSelect={(index) => selectHour(hoursList[index]!)}
                      rowHeight={wheelRowHeight}
                      scrollbar="start"
                      trackOffset={outerTrackOffset}
                      className="relative min-w-[var(--wheel-col)]"
                    />
                    <div ref={setMinutesColEl} className="relative">
                      <TimeWheelColumn
                        label={minutesLabel}
                        items={minuteItems}
                        selectedIndex={minuteIndex >= 0 ? minuteIndex : null}
                        onSelect={(index, source) => selectMinute(effectiveMinutesList[index]!, source)}
                        rowHeight={wheelRowHeight}
                        scrollbar="end"
                        trackOffset={minutesTrackOffset}
                        className="relative min-w-[var(--wheel-col)]"
                      />
                    </div>
                    {format === '12h' && (
                      <TimeWheelColumn
                        label={periodLabel}
                        items={PERIOD_ITEMS}
                        selectedIndex={parsed ? (currentPeriod === 'PM' ? 1 : 0) : null}
                        onSelect={(index, source) => selectPeriod(index === 1 ? 'PM' : 'AM', source)}
                        rowHeight={wheelRowHeight}
                        scrollbar="none"
                        className="relative min-w-[var(--wheel-col)]"
                      />
                    )}
                  </div>
                </Popover.Popup>
              </ConcentricProvider>
            </FrostedOverlayScope>
          </Popover.Positioner>
        </MonolithPortalScope>
      </Popover.Portal>
    </Popover.Root>
  );
}
