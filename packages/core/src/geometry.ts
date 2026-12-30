import { GAMMA, N, profileCap } from './constants.ts';
import type { Density } from './constants.ts';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Unified hyperbolic corner radius formula (Editorial and Dense) for a full-span inner box
 * `S_inner = max(0, S0 - 2 * P)`. Because `R'(S) <= 0.5` and `gamma > 1`, `R(S0) - gamma * P`
 * never exceeds `R(S_inner) <= S_inner / 2`. Independent smaller children must clamp against
 * their own `R(S_child)` (handled by `useConcentricRadius`).
 */
export function cornerRadius(
  shortSide: number,
  padding: number = 0,
  density: Density = 'editorial',
): number {
  if (!(shortSide > 0)) return 0;
  const mp = profileCap(density);
  const safePadding = Number.isFinite(padding) ? Math.max(0, padding) : 0;
  const outer = Number.isFinite(shortSide) ? (mp * shortSide) / (shortSide + 2 * mp) : mp;
  const innerShort = Number.isFinite(shortSide) ? Math.max(0, shortSide - 2 * safePadding) : Infinity;
  return clamp(outer - GAMMA * safePadding, 0, innerShort * 0.5);
}

/**
 * Border-aware concentric inner corner radius accounting for stroke width `b`.
 * Subtracts γ·P from the inner border wall radius (R_outer - b) to preserve 45° diagonal parity.
 */
export function innerCornerRadius(
  outerShortSide: number,
  padding: number = 0,
  density: Density = 'editorial',
  borderWidth: number = 0,
): number {
  if (!(outerShortSide > 0)) return 0;
  const safePadding = Number.isFinite(padding) ? Math.max(0, padding) : 0;
  const safeBorder = Number.isFinite(borderWidth) ? Math.max(0, borderWidth) : 0;
  const outer = cornerRadius(outerShortSide, 0, density);
  const innerBorderRadius = Math.max(0, outer - safeBorder);
  const innerShort = Number.isFinite(outerShortSide)
    ? Math.max(0, outerShortSide - 2 * (safePadding + safeBorder))
    : Infinity;
  return clamp(innerBorderRadius - GAMMA * safePadding, 0, innerShort * 0.5);
}

/** Circular fallback radius for browsers without `corner-shape: superellipse()`. */
export function fallbackCornerRadius(radius: number): number {
  return radius / GAMMA;
}

/** Concentric shell padding preserving ~64.5% of the outer corner radius (`R / 4`, docs/02-mathematics/geometry-and-continuity.md). */
export function bentoShellPadding(outerRadius: number): number {
  return outerRadius / 4;
}

/**
 * Tight concentric shell padding for menus, lists, trees, and accordion shells.
 * Returns the larger of `bentoShellPadding(R)` and the exact child-matching concentric inset.
 */
export function concentricShellPadding(
  outerRadius: number,
  childRadius: number,
  borderWidth: number = 1,
): number {
  const safeShell = bentoShellPadding(outerRadius);
  const exactConcentric = (outerRadius - borderWidth - childRadius) / GAMMA;
  return Math.max(1, Math.round(Math.max(safeShell, exactConcentric)));
}

/**
 * Fixed-point shell padding (`bentoShellPadding(R_outer) = R_outer / 4`) for horizontal control
 * strips such as Tabs, ToggleGroup, Toolbar, Menubar, and TagInput.
 */
export function stripShellPadding(
  itemHeight: number,
  density: Density = 'editorial',
  borderWidth: number = 1,
): number {
  const estR = cornerRadius(itemHeight, 0, density);
  const estPad = bentoShellPadding(estR);
  const outerR = cornerRadius(itemHeight + 2 * (estPad + borderWidth), 0, density);
  return Math.max(1, Math.round(bentoShellPadding(outerR)));
}

/**
 * Dense multi-control cramping guard (ColorPicker, Calendar):
 * When back-solved concentric padding falls narrower than the inner control's card padding (R_child / γ),
 * promotes to Card-Panel padding (`ceil(R_outer / γ)`, docs/02-mathematics/geometry-and-continuity.md).
 */
export function panelShellPadding(
  outerRadius: number,
  innerControlRadius: number,
  borderWidth: number = 1,
): { padding: number; spacious: boolean } {
  // Evaluate the tight-vs-spacious boundary on the unrounded concentric solve
  // P_* = (R_outer - b - R_child) / gamma < R_child / gamma <=> R_outer - b < 2 * R_child.
  if (outerRadius - borderWidth < 2 * innerControlRadius) {
    return {
      padding: Math.ceil(cardPadding(outerRadius).md),
      spacious: true,
    };
  }
  return {
    padding: concentricShellPadding(outerRadius, innerControlRadius, borderWidth),
    spacious: false,
  };
}

/**
 * Determines from exact boundary math whether a shell lies in the tight concentric regime
 * or the Card-Panel regime (`P >= (R - b) / γ`).
 */
export function isTightShellPadding(
  padding: number,
  outerRadius: number,
  borderWidth: number = 0,
): boolean {
  return padding > 0 && outerRadius - borderWidth - GAMMA * padding > 0;
}

/** Corner-derived Card-Panel interior padding presets. */
export function cardPadding(radius: number): { md: number; lg: number } {
  return {
    md: radius / GAMMA,
    lg: radius,
  };
}

/** Minimum axial corner clearance keeping sharp-cornered content clear of the superellipse bow. */
export function cornerClearance(radius: number): number {
  return radius * (1 - Math.pow(2, -1 / N));
}

/** Outward superellipse focus ring radius (exact inverse of concentric nesting). */
export function focusRadius(elementRadius: number, offset: number = 2): number {
  return elementRadius + GAMMA * offset;
}

/**
 * Samples `(x, y)` points along an n=3 cubic superellipse corner curve (Canvas / SVG / native).
 * Uses endpoint-concentrated angular sampling to avoid chord facets near straight tangents.
 */
export function superellipseCornerPoints(
  cx: number,
  cy: number,
  r: number,
  sx: number,
  sy: number,
  segments: number = 16,
): Array<[number, number]> {
  const safeSegments = Number.isFinite(segments) ? Math.max(1, Math.floor(segments)) : 16;
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= safeSegments; i++) {
    const u = i / safeSegments;
    // Cosine-concentrated sampling produces shorter chords near straight-edge tangent joins.
    const easedU = 0.5 - 0.5 * Math.cos(Math.PI * u);
    const theta = easedU * (Math.PI / 2);
    const cosT = Math.max(0, Math.cos(theta));
    const sinT = Math.max(0, Math.sin(theta));
    const px = cx + sx * r * Math.pow(cosT, 2 / N);
    const py = cy + sy * r * Math.pow(sinT, 2 / N);
    points.push([px, py]);
  }
  return points;
}
