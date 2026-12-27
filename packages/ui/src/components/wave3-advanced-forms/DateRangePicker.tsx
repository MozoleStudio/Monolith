import { useCallback, useState } from 'react';
import { ConcentricReset } from '../../context/MonolithProvider.tsx';
import { Calendar } from './Calendar.tsx';
import type { CalendarLabels } from './Calendar.tsx';
import { CONSTRAINED_CALENDAR_CLASS, DatePickerShell } from '../date-picker-shell.tsx';
import { formatDateRangeDisplay, isValidDate } from './helpers.ts';
import type { CalendarLocale, DateRange, WeekStart } from './helpers.ts';

export interface DateRangePickerLabels extends CalendarLabels {
  placeholder?: string;
  clearRange?: string;
}

export interface DateRangePickerProps {
  value?: DateRange;
  defaultValue?: DateRange;
  onChange?: (range: DateRange) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  closeOnComplete?: boolean;
  locale?: CalendarLocale;
  weekStartsOn?: WeekStart;
  labels?: DateRangePickerLabels;
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
  disabledDates?: (date: Date) => boolean;
  clearable?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  className?: string;
}

const EMPTY_RANGE: DateRange = { start: null, end: null };

export function DateRangePicker({
  value,
  defaultValue = EMPTY_RANGE,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
  closeOnComplete = true,
  locale = 'en',
  weekStartsOn,
  labels,
  placeholder,
  minDate,
  maxDate,
  disabledDates,
  clearable = false,
  disabled = false,
  invalid = false,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  className,
}: DateRangePickerProps) {
  const [internalRange, setInternalRange] = useState<DateRange>(defaultValue);
  const isRangeControlled = value !== undefined;
  const selectedRange = isRangeControlled ? value : internalRange;

  const handleClear = useCallback(() => {
    if (!isRangeControlled) {
      setInternalRange(EMPTY_RANGE);
    }
    onChange?.(EMPTY_RANGE);
  }, [isRangeControlled, onChange]);

  const isTurkish = locale.toLowerCase().split(/[-_]/)[0] === 'tr';
  const resolvedPlaceholder =
    labels?.placeholder ??
    placeholder ??
    (isTurkish ? 'Tarih aralığı seçin' : 'Select date range');
  const clearRangeLabel =
    labels?.clearRange ??
    (isTurkish ? 'Tarih aralığını temizle' : 'Clear date range');

  return (
    <DatePickerShell
      rootSlot="date-range-picker"
      popupSlot="date-range-picker-content"
      minWidthClass="min-w-[min(100%,var(--panel-range-min))]"
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      locale={locale}
      displayValue={formatDateRangeDisplay(selectedRange, locale)}
      hasSelection={isValidDate(selectedRange.start) || isValidDate(selectedRange.end)}
      placeholderLabel={resolvedPlaceholder}
      clearLabel={clearRangeLabel}
      clearable={clearable}
      onClear={handleClear}
      disabled={disabled}
      invalid={invalid}
      id={id}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      className={className}
      renderCalendar={({ constrained, closePopup }) => (
        <ConcentricReset>
          <Calendar
            mode="range"
            selectedRange={selectedRange}
            onSelectRange={(nextRange) => {
              if (!isRangeControlled) {
                setInternalRange(nextRange);
              }
              onChange?.(nextRange);
              if (closeOnComplete && nextRange.start && nextRange.end) {
                closePopup();
              }
            }}
            locale={locale}
            weekStartsOn={weekStartsOn}
            labels={labels}
            minDate={minDate}
            maxDate={maxDate}
            disabledDates={disabledDates}
            surface="frosted"
            className={constrained ? CONSTRAINED_CALENDAR_CLASS : undefined}
          />
        </ConcentricReset>
      )}
    />
  );
}
