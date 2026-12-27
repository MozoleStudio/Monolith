import { M } from './constants.ts';

/**
 * Foveolar visual angle θ_M = 1.25° = 75 arcminutes (Curcio et al., 1990).
 * One Monolith unit is `1 / M` of this angle.
 */
export const FOVEOLAR_ANGLE_DEG = 1.25;

/** Angular subtense of a single Monolith unit: θ_u = θ_M / M = 1.25′ = 1°/48. */
export const UNIT_ANGLE_DEG = FOVEOLAR_ANGLE_DEG / M;

/**
 * Anatomical touch floor `L_hand = 9.6 mm` — empirical serial thumb target floor
 * (Parhi, Karlson & Bederson, 2006). Invariant across viewing distances.
 */
export const HAND_FLOOR_MM = 9.6;

/**
 * Spatial gaze angular floor `72 u = 6M/5 = 1.50°` to clear typical `~1°` headset eye-tracker error.
 */
export const GAZE_FLOOR_UNITS = (6 * M) / 5;

/** Reference desktop viewing distance D = 711.2 mm = 28 in (W3C CSS reference pixel). */
export const REFERENCE_DISTANCE_MM = 711.2;

/** Dual Scaling Theorem modalities: direct touch, eye-gaze / spatial, or indirect pointer. */
export type PointerModality = 'touch' | 'gaze' | 'indirect';

/**
 * Physical projection (mm) of 1 Monolith unit at viewing distance `D` (mm):
 * `1 u(D) = 2·D·tan(θ_u / 2)`. Returns 0 when `D <= 0`.
 */
export function unitProjectionMm(distanceMm: number): number {
  if (!(distanceMm > 0)) return 0;
  return 2 * distanceMm * Math.tan(((UNIT_ANGLE_DEG / 2) * Math.PI) / 180);
}

/** Angular visual scale `S_visual(D) = s_u · 1u(D)` (mm) without anatomical touch clamping. */
export function visualSizeMm(distanceMm: number, units: number = M): number {
  return units * unitProjectionMm(distanceMm);
}

/**
 * Dual Scaling Theorem: `max(s_u · 1u(D), L_hand)` for direct touch, or pure angular `S_visual`
 * otherwise. Touch targets grow with distance while never falling below the 9.6 mm hand floor.
 */
export function targetSizeMm(
  distanceMm: number,
  units: number = M,
  modality: PointerModality = 'touch',
): number {
  const visual = visualSizeMm(distanceMm, units);
  if (modality === 'touch') return Math.max(visual, HAND_FLOOR_MM);
  if (modality === 'gaze') return visualSizeMm(distanceMm, Math.max(units, GAZE_FLOOR_UNITS));
  return visual;
}
