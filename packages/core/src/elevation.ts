import { ROOT_COLORS, hexToRgb } from './color.ts';
import { INV_CUBIC_QUANTUM, GAMMA, M, N, SQRT_GAMMA } from './constants.ts';

/** Octave elevation series: z_k = (M / 12) · 2^(k-1) -> 5, 10, 20, 40 u. */
export const ELEVATION_Z = {
  1: (M / 12) * Math.pow(2, 0),
  2: (M / 12) * Math.pow(2, 1),
  3: (M / 12) * Math.pow(2, 2),
  4: (M / 12) * Math.pow(2, 3),
} as const;

export type ElevationLevel = keyof typeof ELEVATION_Z;

export interface ElevationShadow {
  level: ElevationLevel;
  zPx: number;
  keyY: number;
  keyBlur: number;
  keyAlpha: number;
  contactY: number;
  contactBlur: number;
  contactAlpha: number;
}

/**
 * Dual-pass area-light shadow under a single overhead area light.
 * Key shadow: y = z/2, b = (n/2)·z, α = 2⁻²/(1 + z/(M/2)).
 * Contact shadow: y = 1, b = 1 + z/4, α = 2⁻ⁿ/(1 + z/(M/4)).
 */
export function elevationShadow(level: ElevationLevel): ElevationShadow {
  const z = ELEVATION_Z[level];
  return {
    level,
    zPx: z,
    keyY: z / 2,
    keyBlur: (N / 2) * z,
    keyAlpha: Math.pow(2, -2) / (1 + z / (M / 2)),
    contactY: 1,
    contactBlur: 1 + z / 4,
    contactAlpha: Math.pow(2, -N) / (1 + z / (M / 4)),
  };
}

export function formatElevationCss(
  level: ElevationLevel,
  polarity: 'dark' | 'light',
): string {
  const s = elevationShadow(level);
  const key = `0 ${s.keyY}px ${s.keyBlur}px rgba(0, 0, 0, ${s.keyAlpha.toFixed(3)})`;
  const contact = `0 ${s.contactY}px ${s.contactBlur}px rgba(0, 0, 0, ${s.contactAlpha.toFixed(3)})`;
  if (polarity === 'dark') {
    const light = hexToRgb(ROOT_COLORS.light);
    return `${key}, ${contact}, inset 0 1px 0 rgba(${light.r}, ${light.g}, ${light.b}, 0.08)`;
  }
  return `${key}, ${contact}`;
}

/**
 * Interactive state shifts: OKLCH lightness shifts derive from ΔL0 = 1/(n·2ⁿ).
 * Hover ±ΔL0, active/pressed ∓ΔL0/√γ, disabled opacity ceiling γ⁻ⁿ.
 */
export const INTERACTION_STATES = {
  hoverDeltaL: { dark: INV_CUBIC_QUANTUM, light: -INV_CUBIC_QUANTUM },
  activeDeltaL: { dark: -INV_CUBIC_QUANTUM / SQRT_GAMMA, light: INV_CUBIC_QUANTUM / SQRT_GAMMA },
  disabledOpacity: Math.pow(GAMMA, -N),
  focusRingWidthPx: 2,
  focusRingOffsetPx: 2,
} as const;
