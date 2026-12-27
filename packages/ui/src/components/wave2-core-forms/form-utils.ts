import { controlType } from '../../utils/typography.ts';
import { createContext, useContext } from 'react';
import type { CSSProperties } from 'react';
import { CONTROL_HEIGHTS, cornerRadius } from '@mozole/monolith-core';
import type { Density } from '@mozole/monolith-core';

export type ControlSize = 'xs' | 'sm' | 'md' | 'lg';

export const InputGroupSizeContext = createContext<ControlSize | null>(null);

export function useInputGroupSize(): ControlSize | null {
  return useContext(InputGroupSizeContext);
}

export const InputGroupDisabledContext = createContext<boolean>(false);

export function useInputGroupDisabled(): boolean {
  return useContext(InputGroupDisabledContext);
}

export type MonolithCSSProperties = CSSProperties & {
  [key: `--${string}`]: string | number | undefined;
};

export function getControlHeight(
  size: ControlSize,
  density: Density,
): number {
  return CONTROL_HEIGHTS[density][size];
}

export function getControlPaddingX(
  size: ControlSize,
  density: Density,
): number {
  return Math.round(cornerRadius(getControlHeight(size, density), 0, density));
}

export function getControlFontSize(
  _size: ControlSize,
  density: Density,
): string {
  return controlType[density].primary;
}

export function withRadiusStyle(
  radius: number,
  style?: CSSProperties,
): MonolithCSSProperties {
  return {
    ...style,
    '--r': `${radius.toFixed(2)}px`,
  };
}

export type FormStyleProp<TState> =
  | CSSProperties
  | ((state: TState) => CSSProperties | undefined)
  | undefined;

export function mergeFormStyle<TState>(
  base: MonolithCSSProperties,
  style: FormStyleProp<TState>,
): MonolithCSSProperties | ((state: TState) => MonolithCSSProperties) {
  if (typeof style === 'function') {
    return (state: TState) => ({ ...base, ...style(state) });
  }
  return style ? { ...base, ...style } : base;
}

export function mergeRadiusFormStyle<TState>(
  radius: number,
  base: MonolithCSSProperties,
  style: FormStyleProp<TState>,
): MonolithCSSProperties | ((state: TState) => MonolithCSSProperties) {
  const withR = withRadiusStyle(radius, base);
  if (typeof style === 'function') {
    return (state: TState) => ({ ...withR, ...style(state) });
  }
  return style ? { ...withR, ...style } : withR;
}

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function filterComboboxOptions(
  options: readonly ComboboxOption[],
  query: string,
): ComboboxOption[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return [...options];
  }
  return options.filter((option) => {
    const labelMatch = option.label.toLowerCase().includes(normalized);
    const descMatch = option.description?.toLowerCase().includes(normalized) ?? false;
    return labelMatch || descMatch;
  });
}

const UNICODE_MINUS_RE = /[\u2212\uFF0D\u2012\u2013\u2014\uFE63-]/g;
const UNICODE_PLUS_RE = /[\uFF0B\uFE62+]/g;
const LEADING_SIGN_RE = /^([+-])/;
const GROUPING_NOISE_RE = /[\s\u00A0\u2007\u2009\u202F_'’-]/;
const STRIP_BODY_RE = /[\s\u00A0\u2007\u2009\u202F_'’+-]/gu;
const SCIENTIFIC_RE = /^([0-9.,\s_'’]+)[eE]([+-]?\d+)$/;
const MAX_SCIENTIFIC_EXPONENT = 24;

// Unicode decimal digit block zero-points (Arabic-Indic, Extended Arabic-Indic, Devanagari, Bengali, Fullwidth, etc.).
const DIGIT_ZERO_CODEPOINTS = [
  0x0660, 0x06f0, 0x07c0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6,
  0x0c66, 0x0ce6, 0x0d66, 0x0de6, 0x0e50, 0x0ed0, 0x0f20, 0x1040, 0x1090,
  0x17e0, 0x1810, 0xff10,
] as const;

function normalizeUnicodeDigits(input: string): string {
  let out = '';
  for (const ch of input) {
    const code = ch.codePointAt(0);
    let mapped = false;
    if (code !== undefined) {
      for (const zero of DIGIT_ZERO_CODEPOINTS) {
        if (code >= zero && code <= zero + 9) {
          out += String.fromCodePoint(48 + (code - zero));
          mapped = true;
          break;
        }
      }
    }
    if (!mapped) {
      out += ch;
    }
  }
  return out;
}

function resolveLocaleDecimal(locale?: Intl.LocalesArgument): '.' | ',' | null {
  if (locale === undefined) return null;
  try {
    const dec = new Intl.NumberFormat(locale)
      .formatToParts(1.1)
      .find((entry) => entry.type === 'decimal')?.value;
    if (dec === ',' || dec === '.') return dec;
    return null;
  } catch {
    return null;
  }
}

function normalizeSingleComma(
  body: string,
  localeDecimal: '.' | ',' | null,
  hadExplicitGrouping: boolean,
): string {
  const commaCount = body.split(',').length - 1;
  if (commaCount > 1) return body.replaceAll(',', '');
  if (localeDecimal === ',') return body.replace(',', '.');
  if (!hadExplicitGrouping && /^[1-9]\d{0,2},\d{3}$/.test(body)) {
    return body.replace(',', '');
  }
  return body.replace(',', '.');
}

function normalizeSingleDot(
  body: string,
  localeDecimal: '.' | ',' | null,
  hadExplicitGrouping: boolean,
): string {
  const dotCount = body.split('.').length - 1;
  if (dotCount > 1) return body.replaceAll('.', '');
  if (localeDecimal === ',' && !hadExplicitGrouping && /^[1-9]\d{0,2}\.\d{3}$/.test(body)) {
    return body.replace('.', '');
  }
  return body;
}

function normalizeDecimalBody(
  rest: string,
  localeDecimal: '.' | ',' | null,
): string {
  const hadExplicitGrouping = GROUPING_NOISE_RE.test(rest);
  const body = rest.replaceAll(STRIP_BODY_RE, '').replaceAll(/[^0-9.,]/g, '');

  const lastDot = body.lastIndexOf('.');
  const lastComma = body.lastIndexOf(',');

  if (lastDot !== -1 && lastComma !== -1) {
    const splitAt = Math.max(lastDot, lastComma);
    return `${body.slice(0, splitAt).replaceAll(/[.,]/g, '')}.${body.slice(splitAt + 1).replaceAll(/[.,]/g, '')}`;
  }
  if (lastComma !== -1) {
    return normalizeSingleComma(body, localeDecimal, hadExplicitGrouping);
  }
  if (lastDot !== -1) {
    return normalizeSingleDot(body, localeDecimal, hadExplicitGrouping);
  }
  return body;
}

function trimLeadingZeros(str: string): string {
  let i = 0;
  while (i < str.length - 1 && str[i] === '0') {
    i += 1;
  }
  return str.slice(i);
}

function trimTrailingZeros(str: string): string {
  let end = str.length;
  while (end > 0 && str[end - 1] === '0') {
    end -= 1;
  }
  return str.slice(0, end);
}

function expandScientificMantissa(mantissa: string, exponent: number): string {
  if (exponent === 0) return mantissa;
  if (Math.abs(exponent) > MAX_SCIENTIFIC_EXPONENT) {
    return mantissa;
  }
  const dotIdx = mantissa.indexOf('.');
  const intPart = dotIdx === -1 ? mantissa : mantissa.slice(0, dotIdx);
  const fracPart = dotIdx === -1 ? '' : mantissa.slice(dotIdx + 1);
  const digits = `${intPart}${fracPart}`;
  if (!/\d/.test(digits)) return '';

  const newPos = intPart.length + exponent;
  if (newPos <= 0) {
    const trimmed = trimTrailingZeros(`${'0'.repeat(-newPos)}${digits}`);
    return trimmed ? `0.${trimmed}` : '0';
  }
  if (newPos >= digits.length) {
    const expanded = trimLeadingZeros(`${digits}${'0'.repeat(newPos - digits.length)}`);
    return expanded || '0';
  }
  const left = trimLeadingZeros(digits.slice(0, newPos)) || '0';
  const right = trimTrailingZeros(digits.slice(newPos));
  return right ? `${left}.${right}` : left;
}

/**
 * Normalizes clipboard text pasted into numeric inputs.
 * Preserves an optional leading sign (mapping unicode minus signs and accounting parentheses
 * to ASCII `-`), normalizes Unicode decimal numerals and scientific notation, removes whitespace,
 * internal hyphens/dashes, underscores, and thousands separators, and normalizes a single decimal
 * separator (`.` or `,`) to `.` using the provided `locale` when available.
 */
export function sanitizeNumericPaste(
  raw: string,
  locale?: Intl.LocalesArgument,
): string {
  let trimmed = normalizeUnicodeDigits(raw)
    .replaceAll(/\p{Cf}/gu, '')
    .trim()
    .replaceAll(UNICODE_MINUS_RE, '-')
    .replaceAll(UNICODE_PLUS_RE, '+');

  if (!trimmed) {
    return '';
  }

  let sign = '';
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    sign = '-';
    trimmed = trimmed.slice(1, -1).trim();
  }

  trimmed = trimmed.replace(/^[\s\p{Sc}]+/u, '');
  if (!trimmed) {
    return '';
  }

  let rest = trimmed;
  const signMatch = LEADING_SIGN_RE.exec(rest);
  if (signMatch) {
    if (signMatch[1] === '-') {
      sign = '-';
    }
    rest = rest.slice(1).trimStart();
  }

  rest = rest.replaceAll(/[．٫]/g, '.').replaceAll(/[，٬]/g, ',');

  const localeDecimal = resolveLocaleDecimal(locale);
  const sciMatch = SCIENTIFIC_RE.exec(rest.trim());
  if (sciMatch) {
    const mantissa = normalizeDecimalBody(sciMatch[1]!, localeDecimal);
    const exp = Number.parseInt(sciMatch[2]!, 10);
    if (!/\d/.test(mantissa) || !Number.isFinite(exp)) {
      return '';
    }
    const expanded = expandScientificMantissa(mantissa, exp);
    if (!/\d/.test(expanded)) {
      return '';
    }
    return `${sign}${expanded}`;
  }

  const body = normalizeDecimalBody(rest, localeDecimal);
  if (!/\d/.test(body)) {
    return '';
  }

  return `${sign}${body}`;
}
