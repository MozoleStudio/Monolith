import type { CSSProperties } from 'react';
import {
  APCA_THRESHOLDS,
  maxSrgbChroma,
} from '@mozole/monolith-core';
import type { Oklch } from '@mozole/monolith-core';

export type CalendarLocale = string;
export type WeekStart = 0 | 1 | 6;

export interface DateRange {
  start: Date | null;
  end: Date | null;
}

export function shapeStyle(
  radius: number,
  extra?: CSSProperties,
): CSSProperties {
  return {
    ...extra,
    ['--r' as string]: `${radius.toFixed(2)}px`,
  };
}

export function sanitizeOtpInput(
  raw: string,
  pattern: 'numeric' | 'alphanumeric',
  maxLength: number,
): string {
  const regex = pattern === 'numeric' ? /[^0-9]/g : /[^0-9a-zA-Z]/g;
  return raw.replace(regex, '').slice(0, Math.max(0, maxLength));
}

export function applyOtpPaste(
  current: string,
  startIndex: number,
  pasted: string,
  length: number,
  pattern: 'numeric' | 'alphanumeric',
): { nextValue: string; nextFocusIndex: number } {
  const cleaned = sanitizeOtpInput(pasted, pattern, length);
  if (!cleaned) {
    return { nextValue: current.slice(0, length), nextFocusIndex: startIndex };
  }

  const chars = Array.from({ length }, (_, idx) => current[idx] ?? '');
  const insertAt = cleaned.length >= length ? 0 : Math.min(Math.max(0, startIndex), length - 1);

  for (let i = 0; i < cleaned.length && insertAt + i < length; i++) {
    chars[insertAt + i] = cleaned[i] ?? '';
  }

  const nextValue = chars.join('');
  const nextFocusIndex = Math.min(insertAt + cleaned.length, length - 1);
  return { nextValue, nextFocusIndex };
}

export function normalizeTag(raw: string): string {
  return raw.trim().replaceAll(/\s+/g, ' ');
}

export function canAddTag(
  tags: readonly string[],
  candidate: string,
  options?: { allowDuplicates?: boolean; maxTags?: number },
): boolean {
  const normalized = normalizeTag(candidate);
  if (!normalized) return false;
  if (
    options?.maxTags !== undefined &&
    tags.length >= options.maxTags
  ) {
    return false;
  }
  if (!options?.allowDuplicates) {
    const lower = normalized.toLowerCase();
    if (tags.some((t) => t.toLowerCase() === lower)) {
      return false;
    }
  }
  return true;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const;
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx++;
  }
  const decimals = unitIdx === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unitIdx]}`;
}

export interface FileLike {
  name: string;
  size: number;
  type: string;
}

export function matchesAccept(file: FileLike, accept?: string): boolean {
  if (!accept || !accept.trim()) return true;
  const tokens = accept
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const fileName = file.name.toLowerCase();
  const mime = (file.type.split(';', 1)[0] ?? '').trim().toLowerCase();

  return tokens.some((token) => {
    if (token === '*/*') return true;
    if (token.startsWith('.')) {
      return fileName.endsWith(token);
    }
    if (token.endsWith('/*')) {
      const prefix = token.slice(0, -1);
      return mime.startsWith(prefix);
    }
    return mime === token;
  });
}

export interface FileValidationMessages {
  invalidTypeError?: (fileName: string, accept: string) => string;
  maxSizeError?: (fileName: string, formattedMaxSize: string) => string;
  maxFilesError?: (maxFiles: number) => string;
}

export function validateFiles(
  files: readonly FileLike[],
  options?: {
    accept?: string;
    maxSizeBytes?: number;
    maxFiles?: number;
    existingCount?: number;
    messages?: FileValidationMessages;
  },
): { acceptedIndices: number[]; errors: string[] } {
  const acceptedIndices: number[] = [];
  const errors: string[] = [];
  const existingCount = options?.existingCount ?? 0;
  const messages = options?.messages;

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!file) continue;

    if (options?.accept && !matchesAccept(file, options.accept)) {
      errors.push(
        messages?.invalidTypeError
          ? messages.invalidTypeError(file.name, options.accept)
          : `"${file.name}" does not match accepted types (${options.accept}).`,
      );
      continue;
    }

    if (
      options?.maxSizeBytes !== undefined &&
      file.size > options.maxSizeBytes
    ) {
      const formattedMaxSize = formatFileSize(options.maxSizeBytes);
      errors.push(
        messages?.maxSizeError
          ? messages.maxSizeError(file.name, formattedMaxSize)
          : `"${file.name}" exceeds maximum size of ${formattedMaxSize}.`,
      );
      continue;
    }

    if (
      options?.maxFiles !== undefined &&
      existingCount + acceptedIndices.length >= options.maxFiles
    ) {
      errors.push(
        messages?.maxFilesError
          ? messages.maxFilesError(options.maxFiles)
          : `Maximum of ${options.maxFiles} ${options.maxFiles === 1 ? 'file' : 'files'} allowed.`,
      );
      break;
    }

    acceptedIndices.push(i);
  }

  return { acceptedIndices, errors };
}

export function isValidHex(hex: string): boolean {
  return /^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex.trim());
}

export function normalizeHex(hex: string): string | null {
  const trimmed = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    const expanded = trimmed
      .split('')
      .map((c) => c + c)
      .join('');
    return `#${expanded.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toLowerCase()}`;
  }
  return null;
}

export interface ApcaEvaluation {
  lc: number;
  absLc: number;
  passesMuted: boolean;
  passesSecondary: boolean;
  passesPrimary: boolean;
  label: 'Primary' | 'Secondary' | 'Muted' | 'Low';
}

export function evaluateApca(lc: number): ApcaEvaluation {
  const absLc = Math.abs(lc);
  const passesPrimary = absLc >= APCA_THRESHOLDS.primary;
  const passesSecondary = absLc >= APCA_THRESHOLDS.secondary;
  const passesMuted = absLc >= APCA_THRESHOLDS.muted;
  const label: ApcaEvaluation['label'] = passesPrimary
    ? 'Primary'
    : passesSecondary
      ? 'Secondary'
      : passesMuted
        ? 'Muted'
        : 'Low';
  return { lc, absLc, passesMuted, passesSecondary, passesPrimary, label };
}

export function clampOklchToSrgb(color: Oklch): Oklch {
  const l = Math.min(1, Math.max(0, color.l));
  const h = ((color.h % 360) + 360) % 360;
  const maxC = maxSrgbChroma(l, h);
  const c = Math.min(Math.max(0, color.c), maxC);
  return { l, c, h };
}

export function isValidDate(date: Date | null | undefined): date is Date {
  return date instanceof Date && !Number.isNaN(date.getTime());
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isSameDay(
  a: Date | null | undefined,
  b: Date | null | undefined,
): boolean {
  if (!isValidDate(a) || !isValidDate(b)) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function compareDays(a: Date, b: Date): number {
  if (!isValidDate(a) || !isValidDate(b)) return 0;
  const ta = startOfDay(a).getTime();
  const tb = startOfDay(b).getTime();
  return ta === tb ? 0 : ta < tb ? -1 : 1;
}

export function isDateInRange(
  date: Date,
  start: Date | null | undefined,
  end: Date | null | undefined,
): boolean {
  if (!isValidDate(date) || !isValidDate(start) || !isValidDate(end)) return false;
  const t = startOfDay(date).getTime();
  const s = startOfDay(start).getTime();
  const e = startOfDay(end).getTime();
  const lo = Math.min(s, e);
  const hi = Math.max(s, e);
  return t >= lo && t <= hi;
}

export function isDateDisabled(
  date: Date,
  minDate?: Date,
  maxDate?: Date,
  disabledDates?: (date: Date) => boolean,
): boolean {
  if (!isValidDate(date)) return true;
  if (isValidDate(minDate) && compareDays(date, minDate) < 0) return true;
  if (isValidDate(maxDate) && compareDays(date, maxDate) > 0) return true;
  if (disabledDates && disabledDates(date)) return true;
  return false;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function addMonths(date: Date, months: number): Date {
  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const day = date.getDate();
  const lastDayOfTarget = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDayOfTarget));
}

export function getMonthGrid(
  year: number,
  month: number,
  weekStartsOn: WeekStart = 1,
): Date[] {
  const firstOfMonth = new Date(year, month, 1);
  const firstDow = firstOfMonth.getDay();
  const offset = (firstDow - weekStartsOn + 7) % 7;
  const gridStart = new Date(year, month, 1 - offset);
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    days.push(new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
  }
  return days;
}

/**
 * Locale formatting.
 *
 * `docs/05-communication/internationalization-and-continuity.md` requires dates, week starts and
 * numbers to come from the locale's own rules. Hand-written month and weekday tables are a second
 * copy of the calendar that goes stale the first time a locale is added, so the labels and the week
 * start are asked from `Intl` instead.
 */

/** Maps shorthand aliases ('tr', 'en') and forwards any valid BCP 47 locale tag to Intl. */
export function intlTag(locale: CalendarLocale): string {
  const trimmed = locale.trim();
  if (!trimmed) return 'en-US';
  if (trimmed === 'tr') return 'tr-TR';
  if (trimmed === 'en') return 'en-US';
  try {
    const [canonical] = Intl.getCanonicalLocales(trimmed);
    return canonical ?? 'en-US';
  } catch {
    return 'en-US';
  }
}

/**
 * First day of the week for a locale (`0` = Sunday, `1` = Monday, `6` = Saturday).
 * Reads `Intl.Locale.getWeekInfo()` / `weekInfo` where supported and falls back cleanly.
 */
export function resolveWeekStart(locale: CalendarLocale): WeekStart {
  const tag = intlTag(locale);
  try {
    const loc = new Intl.Locale(tag) as Intl.Locale & {
      getWeekInfo?: () => { firstDay?: number };
      weekInfo?: { firstDay?: number };
    };
    const info = typeof loc.getWeekInfo === 'function' ? loc.getWeekInfo() : loc.weekInfo;
    if (typeof info?.firstDay === 'number') {
      if (info.firstDay === 7) return 0;
      if (info.firstDay === 6) return 6;
      return 1;
    }
  } catch {
    // Engines without Intl.Locale week info fall through to the language default.
  }
  const primary = tag.split(/[-_]/)[0]?.toLowerCase() ?? 'en';
  if (primary === 'en' || primary === 'ja' || primary === 'he') return 0;
  if (primary === 'fa') return 6;
  return 1;
}

/** Weekday labels in the locale's own words, rotated to the locale's first day. */
export function getWeekdayLabels(
  locale: CalendarLocale,
  weekStartsOn: WeekStart = resolveWeekStart(locale),
  width: Intl.DateTimeFormatOptions['weekday'] = 'short',
): readonly string[] {
  const format = new Intl.DateTimeFormat(intlTag(locale), { weekday: width, timeZone: 'UTC' });
  // 2024-01-07 is a Sunday, so index 0 is always the first day of a Sunday-start week.
  const sunday = Date.UTC(2024, 0, 7);
  const labels = Array.from({ length: 7 }, (_, index) =>
    format.format(new Date(sunday + index * 86_400_000)),
  );
  return [...labels.slice(weekStartsOn), ...labels.slice(0, weekStartsOn)];
}

export function formatMonthYear(
  year: number,
  month: number,
  locale: CalendarLocale,
): string {
  if (!Number.isFinite(year) || !Number.isFinite(month)) return '';
  const yearOffset = Math.floor(month / 12);
  const normalizedMonth = ((month % 12) + 12) % 12;
  const resolvedYear = Math.trunc(year) + yearOffset;
  const utcDate = new Date(Date.UTC(resolvedYear, normalizedMonth, 1));
  if (resolvedYear >= 0 && resolvedYear < 100) {
    utcDate.setUTCFullYear(resolvedYear);
  }
  if (!isValidDate(utcDate)) return '';
  return new Intl.DateTimeFormat(intlTag(locale), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

export function formatDateDisplay(
  date: Date | null | undefined,
  locale: CalendarLocale,
): string {
  if (!isValidDate(date)) return '';
  return new Intl.DateTimeFormat(intlTag(locale), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateRangeDisplay(
  range: DateRange | undefined,
  locale: CalendarLocale,
): string {
  const start = isValidDate(range?.start) ? range.start : null;
  const end = isValidDate(range?.end) ? range.end : null;
  if (!start && !end) return '';
  if (start && !end) {
    return `${formatDateDisplay(start, locale)} — …`;
  }
  if (!start && end) {
    return `… — ${formatDateDisplay(end, locale)}`;
  }
  return `${formatDateDisplay(start, locale)} — ${formatDateDisplay(end, locale)}`;
}
