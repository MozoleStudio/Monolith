import {
  BODY_GROWTH_RATIO,
  FOURTH_ROOT_GAMMA,
  GAMMA,
  INV_CUBIC_QUANTUM,
  M,
  N,
  SQRT_GAMMA,
} from './constants.ts';
import type { Density } from './constants.ts';

export const VIEWPORT_MIN = 6 * M; // 360px
export const VIEWPORT_MAX = 24 * M; // 1440px
export const MIN_LABEL_PX = M / 5; // 12px

/** Cube-root fluid container progress `t(W) ∈ [0, 1]`. */
export function fluidProgress(viewportWidth: number): number {
  if (!Number.isFinite(viewportWidth)) return viewportWidth === Infinity ? 1 : 0;
  const minCbrt = Math.cbrt(VIEWPORT_MIN);
  const maxCbrt = Math.cbrt(VIEWPORT_MAX);
  const raw = (Math.cbrt(Math.max(0, viewportWidth)) - minCbrt) / (maxCbrt - minCbrt);
  return Math.min(Math.max(raw, 0), 1);
}

/**
 * Profile body size `B(t)` — Editorial `B(0) = M/4` with 12.5% fluid growth;
 * Dense sits one modular step below: `B_ed(t) / √γ`.
 */
export function bodySize(t: number, density: Density = 'editorial'): number {
  const clamped = Number.isFinite(t) ? Math.min(Math.max(t, 0), 1) : t === Infinity ? 1 : 0;
  const editorial = (M / 4) * (1 + BODY_GROWTH_RATIO * clamped);
  return density === 'editorial' ? editorial : editorial / SQRT_GAMMA;
}

/**
 * Profile geometric ladder ratio `r(t) = γ^((1 + t)/exponent)`.
 * Editorial spans `√γ..γ`; Dense spans `γ^(1/4)..√γ` (exact square-root compression).
 */
export function scaleRatio(t: number, density: Density = 'editorial'): number {
  const clamped = Number.isFinite(t) ? Math.min(Math.max(t, 0), 1) : t === Infinity ? 1 : 0;
  return Math.pow(GAMMA, (1 + clamped) / (density === 'editorial' ? 2 : 4));
}

/** Profile negative-step divisor (`r(0)`), preventing negative steps from shrinking on widen. */
export function negativeScaleRatio(density: Density = 'editorial'): number {
  return density === 'editorial' ? SQRT_GAMMA : FOURTH_ROOT_GAMMA;
}

/**
 * Modular typographic step: `Size(k, t) = B(t) * r(t)^k` (`k < 0` uses the fixed base ratio).
 * Negative steps clamp at the `M / 5` (12 u) legibility floor per `typography-and-reading.md`.
 */
export function stepSize(
  step: number,
  t: number,
  density: Density = 'editorial',
): number {
  const ratio = step < 0 ? negativeScaleRatio(density) : scaleRatio(t, density);
  const size = bodySize(t, density) * Math.pow(ratio, step);
  return step < 0 ? Math.max(M / 5, size) : size;
}

/** Zero-constant inverse line-height: `1 + (M / 2^n) / s`. */
export function lineHeight(fontPx: number): number {
  return 1 + M / Math.pow(2, N) / Math.max(1, fontPx);
}

/** Line box height: `lineBox(s) = s · lineHeight(s) = s + M / 2^n`. */
export function lineBox(fontPx: number): number {
  return fontPx * lineHeight(fontPx);
}

/** Bouma-balanced letter-spacing: `Δ0 · (B(0)/s - 1)` em. */
export function letterSpacingEm(fontPx: number): number {
  return INV_CUBIC_QUANTUM * (M / 4 / Math.max(1, fontPx) - 1);
}

export interface TypographyMetrics {
  fontSizePx: number;
  lineHeight: number;
  letterSpacingEm: number;
}

export function typographyStep(
  step: number,
  viewportWidth: number,
  density: Density = 'editorial',
  clampMinLabel: boolean = false,
): TypographyMetrics {
  const t = fluidProgress(viewportWidth);
  let fontSizePx = stepSize(step, t, density);
  if (clampMinLabel) {
    fontSizePx = Math.max(MIN_LABEL_PX, fontSizePx);
  }
  return {
    fontSizePx,
    lineHeight: lineHeight(fontSizePx),
    letterSpacingEm: letterSpacingEm(fontSizePx),
  };
}

export interface SpacingScale {
  gap: number;
  gutter: number;
  section: number;
}

export interface LayoutSteps {
  hairline: number;
  inline: number;
  micro: number;
  tight: number;
  snug: number;
  sibling: number;
  loose: number;
  block: number;
  gutter: number;
  section: number;
}

export interface LayoutLevels {
  level1: number;
  level2: number;
  level3: number;
  level4: number;
}

/**
 * Computes all 10 derived spacing steps for the active container width and density profile.
 *
 * `snug = B/r_neg²` is profile-invariant: Dense body size drops by `1/√γ` and `r_neg²` drops by
 * the same factor, making `snug` the exact fixed point of the modular shift.
 */
export function layoutSteps(
  viewportWidth: number,
  density: Density = 'editorial',
): LayoutSteps {
  const t = fluidProgress(viewportWidth);
  const base = bodySize(t, density);
  const ratio = scaleRatio(t, density);
  const block = lineBox(base);

  const gutter =
    density === 'editorial'
      ? base * Math.pow(ratio, 3)
      : block * ratio;
  const rawSection =
    density === 'editorial'
      ? base * Math.pow(ratio, 6)
      : block * Math.pow(ratio, 3);
  const sectionCap = (density === 'editorial' ? M / 12 : N) * block;

  return {
    hairline: Math.pow(2, -N) * base,
    inline: 0.25 * base,
    micro: 0.375 * base,
    tight: 0.5 * base,
    snug: base / Math.pow(negativeScaleRatio(density), 2),
    sibling: base / negativeScaleRatio(density),
    loose: base,
    block,
    gutter,
    section: Math.min(rawSection, sectionCap),
  };
}

/** Four perceptual containment levels (`Level_1 < Level_2 < Level_3 < Level_4`). */
export function layoutLevels(
  viewportWidth: number,
  density: Density = 'editorial',
): LayoutLevels {
  const steps = layoutSteps(viewportWidth, density);
  return {
    level1: steps.micro,
    level2: steps.sibling,
    level3: steps.block,
    level4: steps.section,
  };
}

export function spacingScale(
  viewportWidth: number,
  density: Density = 'editorial',
): SpacingScale {
  const steps = layoutSteps(viewportWidth, density);
  return {
    gap: steps.sibling,
    gutter: steps.gutter,
    section: steps.section,
  };
}

/** Viewport-independent ergonomic control heights (px — exact fractions of M). */
export const CONTROL_HEIGHTS = {
  editorial: {
    xs: M / 3, // 20
    chip: M / 2, // 30
    row: (3 * M) / 5, // 36
    sm: (2 * M) / 3, // 40
    md: (3 * M) / 4, // 45
    lg: (4 * M) / 5, // 48
  },
  dense: {
    xs: M / 3, // 20
    chip: (2 * M) / 5, // 24
    row: (2 * M) / 5, // 24
    sm: (2 * M) / 5, // 24
    md: M / 2, // 30
    lg: (3 * M) / 5, // 36
  },
} as const;

/** Minimum coarse-pointer touch target height (px, Web WCAG/HIG proxy). */
export const TOUCH_MIN_PX = 44;

/** Precision-pointer minimum target floor (2M/5 = 24 px, WCAG 2.2 SC 2.5.8). */
export const PRECISION_MIN_PX = (2 * M) / 5;

/** Harmonic `row` height (px) for menu, option, and tree items. */
export function rowHeight(density: Density = 'editorial'): number {
  return CONTROL_HEIGHTS[density].row;
}

export const ROW_HEIGHTS = {
  editorial: rowHeight('editorial'),
  dense: rowHeight('dense'),
} as const;

export const LAYOUT_LIMITS = {
  editorialCardMinCh: 26,
  denseCardMinCh: 22,
  measureMinCh: 60,
  measureMaxCh: 72,
  regionMaxCh: 132,
  maxGridColumns: 4,
  asymmetricMainFlex: GAMMA,
  asymmetricMainMinPx: 360,
  asymmetricSideMinPx: 270,
  asymmetricMainMinCh: 38,
  asymmetricSideMinCh: 28,
  panelWidthCh: {
    menuMin: 20,
    datePickerMin: 22,
    dateRangeMin: 28,
    tooltipMax: 30,
    popover: 32,
    pickerMax: 38,
    drawer: 46,
    dialogSm: 46,
    dialogMd: 60,
    dialogLg: 72,
    command: 64,
  },
} as const;

/** Intrinsic column count derived from live container width, card min width, and grid gap (`1..maxColumns`). */
export function computeBentoColumns(
  containerWidthPx: number,
  cardMinPx: number,
  gapPx: number,
  maxColumns: number = LAYOUT_LIMITS.maxGridColumns,
): number {
  const cappedMax = Number.isFinite(maxColumns)
    ? Math.max(1, Math.trunc(maxColumns))
    : LAYOUT_LIMITS.maxGridColumns;
  if (!(containerWidthPx > 0) || !(cardMinPx > 0)) return 1;
  if (!Number.isFinite(containerWidthPx)) return cappedMax;
  if (!Number.isFinite(cardMinPx)) return 1;
  const safeGap = Number.isFinite(gapPx) ? Math.max(0, gapPx) : 0;
  const cols = Math.floor((containerWidthPx + safeGap) / (cardMinPx + safeGap));
  return Math.min(Math.max(1, cols), cappedMax);
}
