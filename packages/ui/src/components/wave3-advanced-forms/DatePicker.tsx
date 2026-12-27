import { useCallback, useState } from 'react';
import { ConcentricReset } from '../../context/MonolithProvider.tsx';
import { Calendar } from './Calendar.tsx';
import type { CalendarLabels } from './Calendar.tsx';
import { CONSTRAINED_CALENDAR_CLASS, DatePickerShell } from '../date-picker-shell.tsx';
import { formatDateDisplay, isValidDate } from './helpers.ts';
import type { CalendarLocale, WeekStart } from './helpers.ts';

export interface DatePickerLabels extends CalendarLabels {
  placeholder?: string;
  clearDate?: string;
}

export interface DatePickerProps {
  value?: Date | null;
  defaultValue?: Date | null;
  onChange?: (date: Date | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  locale?: CalendarLocale;
  weekStartsOn?: WeekStart;
  labels?: DatePickerLabels;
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

export function DatePicker({
  value,
  defaultValue = null,
  onChange,
  open,
  defaultOpen = false,
  onOpenChange,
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
}: DatePickerProps) {
  const [internalDate, setInternalDate] = useState<Date | null>(defaultValue);
  const isDateControlled = value !== undefined;
  const selectedDate = isDateControlled ? value : internalDate;

  const handleClear = useCallback(() => {
    if (!isDateControlled) {
      setInternalDate(null);
    }
    onChange?.(null);
  }, [isDateControlled, onChange]);

  const isTurkish = locale.toLowerCase().split(/[-_]/)[0] === 'tr';
  const resolvedPlaceholder =
    labels?.placeholder ?? placeholder ?? (isTurkish ? 'Tarih seçin' : 'Select date');
  const clearDateLabel =
    labels?.clearDate ?? (isTurkish ? 'Tarihi temizle' : 'Clear date');

  return (
    <DatePickerShell
      rootSlot="date-picker"
      popupSlot="date-picker-content"
      minWidthClass="min-w-[min(100%,var(--panel-date-min))]"
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      locale={locale}
      displayValue={formatDateDisplay(selectedDate, locale)}
      hasSelection={isValidDate(selectedDate)}
      placeholderLabel={resolvedPlaceholder}
      clearLabel={clearDateLabel}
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
            mode="single"
            selected={selectedDate}
            onSelect={(date) => {
              if (!isDateControlled) {
                setInternalDate(date);
              }
              onChange?.(date);
              closePopup();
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
