import {
  SURFACE_COLORS,
  hexToRgb,
  maxSrgbChroma,
  oklchToHex,
  rgbToOklch,
} from './color.ts';
import type { Oklch } from './color.ts';
import type { ThemePolarity } from './constants.ts';

export type ChartSeriesIndex = 1 | 2 | 3 | 4 | 5 | 6;

export type ChartTokenName = `--chart-${ChartSeriesIndex}`;

export type ChartMarkerShape =
  | 'circle'
  | 'square'
  | 'diamond'
  | 'triangle'
  | 'cross'
  | 'ring';

export interface ChartSeriesColor {
  readonly index: ChartSeriesIndex;
  readonly token: ChartTokenName;
  readonly oklch: Oklch;
  readonly hex: string;
}

export interface ChartSeriesChannel {
  readonly index: ChartSeriesIndex;
  readonly dashArray: string;
  readonly marker: ChartMarkerShape;
}

export interface SequentialChartScaleOptions {
  theme?: ThemePolarity;
  hue?: number;
  chroma?: number;
  hueDrift?: number;
}

export interface DivergingChartScaleOptions {
  theme?: ThemePolarity;
  negativeHue?: number;
  positiveHue?: number;
  chroma?: number;
}

function normalizeHue(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Six CVD-safe OKLCH hue anchors with pairwise separation >= 34° and zero overlap
 * with red-green deuteranopia confusion zones ([12°, 35°] vs [125°, 165°]).
 */
const CATEGORICAL_HUE_ANCHORS: readonly [number, number, number, number, number, number] = [
  252, // Blue
  76, // Amber / Ochre
  192, // Teal / Cyan
  334, // Magenta
  42, // Terracotta / Orange
  294, // Violet
];

function buildCategoricalThemePalette(
  targetL: number,
  targetC: number,
): readonly ChartSeriesColor[] {
  return CATEGORICAL_HUE_ANCHORS.map((hue, idx) => {
    const index = (idx + 1) as ChartSeriesIndex;
    const clampedC = Math.min(targetC, maxSrgbChroma(targetL, hue) * 0.94);
    const oklch: Oklch = {
      l: targetL,
      c: Number(clampedC.toFixed(4)),
      h: hue,
    };
    return {
      index,
      token: `--chart-${index}` as ChartTokenName,
      oklch,
      hex: oklchToHex(oklch),
    };
  });
}

/**
 * Harmonized 6-hue OKLCH categorical palettes for dark (L ≈ 0.715) and light (L ≈ 0.54)
 * surfaces. Every swatch achieves APCA |Lc| >= 45 against Surface 2 while keeping equal
 * perceptual weight and avoiding red-green CVD confusion pairs.
 */
export const CHART_CATEGORICAL: {
  readonly dark: readonly ChartSeriesColor[];
  readonly light: readonly ChartSeriesColor[];
} = {
  dark: buildCategoricalThemePalette(0.715, 0.132),
  light: buildCategoricalThemePalette(0.54, 0.138),
} as const;

/**
 * Non-chromatic redundant encoding channels paired 1:1 with `--chart-1`..`--chart-6`
 * so multi-series charts remain legible under monochrome printing and complete CVD.
 */
export const CHART_SERIES_CHANNELS: readonly [
  ChartSeriesChannel,
  ChartSeriesChannel,
  ChartSeriesChannel,
  ChartSeriesChannel,
  ChartSeriesChannel,
  ChartSeriesChannel,
] = [
  { index: 1, dashArray: '', marker: 'circle' },
  { index: 2, dashArray: '6 3', marker: 'square' },
  { index: 3, dashArray: '2 3', marker: 'diamond' },
  { index: 4, dashArray: '8 3 2 3', marker: 'triangle' },
  { index: 5, dashArray: '12 3', marker: 'cross' },
  { index: 6, dashArray: '4 2 1 2', marker: 'ring' },
] as const;

/**
 * Generates an ordered sequential ramp varying strictly monotonically along OKLCH lightness L
 * with bounded analogous hue drift (<= 90° total span; rainbow/jet reversals forbidden).
 */
export function sequentialChartScale(
  steps: number,
  options: SequentialChartScaleOptions = {},
): readonly string[] {
  if (!Number.isFinite(steps)) return [];
  const count = Math.floor(steps);
  if (!(count > 0)) return [];

  const theme: ThemePolarity = options.theme ?? 'dark';
  const baseHue = normalizeHue(options.hue ?? 252);
  const targetChroma =
    options.chroma !== undefined && Number.isFinite(options.chroma)
      ? Math.max(0, options.chroma)
      : 0.135;
  const hueDrift =
    options.hueDrift !== undefined && Number.isFinite(options.hueDrift)
      ? clamp(options.hueDrift, -90, 90)
      : -28;

  const startL = theme === 'dark' ? 0.3 : 0.86;
  const endL = theme === 'dark' ? 0.86 : 0.3;

  const stops: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const l = startL + (endL - startL) * t;
    const h = normalizeHue(baseHue + hueDrift * t);
    const envelope = targetChroma * (0.58 + 0.42 * Math.sin(Math.PI * l));
    const c = Math.min(envelope, maxSrgbChroma(l, h) * 0.94);
    stops.push(oklchToHex({ l, c, h }));
  }

  return stops;
}

/**
 * Generates a symmetric diverging ramp anchored to a neutral Surface 3 midpoint and
 * branching symmetrically in OKLCH lightness toward two separated CVD-safe hues.
 */
export function divergingChartScale(
  steps: number,
  options: DivergingChartScaleOptions = {},
): readonly string[] {
  if (!Number.isFinite(steps)) return [];
  const count = Math.floor(steps);
  if (!(count > 0)) return [];

  const theme: ThemePolarity = options.theme ?? 'dark';
  const negativeHue = normalizeHue(options.negativeHue ?? 42);
  const positiveHue = normalizeHue(options.positiveHue ?? 248);
  const targetChroma =
    options.chroma !== undefined && Number.isFinite(options.chroma)
      ? Math.max(0, options.chroma)
      : 0.14;

  const midAnchor = rgbToOklch(hexToRgb(SURFACE_COLORS[theme][3]));
  const midL = midAnchor.l;
  const midC = Math.min(midAnchor.c, 0.010);
  const midH = midAnchor.h;
  const endL = theme === 'dark' ? 0.74 : 0.44;

  const stops: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const u = count === 1 ? 0 : (2 * i) / (count - 1) - 1;
    const mag = Math.abs(u);
    if (mag < 1e-6) {
      stops.push(oklchToHex({ l: midL, c: midC, h: midH }));
      continue;
    }
    const l = midL + (endL - midL) * mag;
    const h = u < 0 ? negativeHue : positiveHue;
    const c = Math.min(targetChroma * Math.pow(mag, 0.85), maxSrgbChroma(l, h) * 0.94);
    stops.push(oklchToHex({ l, c, h }));
  }

  return stops;
}
