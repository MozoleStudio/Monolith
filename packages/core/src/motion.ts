import { M, N, ZETA_TACTILE } from './constants.ts';

/** Perceptual processor cycle floor τp = 100 ms (Card, Moran & Newell, 1983). */
export const TAU_P = 100;

/** Doherty cognitive flow ceiling T_Doherty = 400 ms (Doherty & Thadani, 1982). */
export const T_DOHERTY = 400;

/** Hyperbolic distance-based transition duration: `τp + (T_Doherty - τp) · d / (d + 4M)`. */
export function motionDurationMs(distancePx: number): number {
  if (!Number.isFinite(distancePx)) return distancePx === Infinity ? T_DOHERTY : TAU_P;
  const d = Math.max(0, distancePx);
  return TAU_P + (T_DOHERTY - TAU_P) * (d / (d + 4 * M));
}

/** Sequential stagger delay: `20%` of parent duration, capped at `M = 60 ms`. */
export function staggerMs(parentDurationMs: number): number {
  if (!Number.isFinite(parentDurationMs) || parentDurationMs <= 0) return 0;
  return Math.min(M, parentDurationMs * 0.2);
}

/** One-way cubic deceleration curve (`n = 3` ease-out). */
export function easeN3(t: number): number {
  const u = 1 - Math.min(Math.max(t, 0), 1);
  return 1 - u * u * u;
}

/** Point-to-point C2 minimum-jerk curve (quintic smootherstep). */
export function easeC2(t: number): number {
  const x = Math.min(Math.max(t, 0), 1);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/** Hyperbolic rubber-band boundary resistance (`D = 2M = 120 px`). */
export function rubberBand(overscrollPx: number, limitPx: number = 2 * M): number {
  if (!Number.isFinite(limitPx) || limitPx <= 0 || Number.isNaN(overscrollPx) || overscrollPx === 0) {
    return 0;
  }
  const sign = Math.sign(overscrollPx);
  if (!Number.isFinite(overscrollPx)) return sign * limitPx;
  const x = Math.abs(overscrollPx);
  return sign * ((limitPx * x) / (x + limitPx));
}

export const MOTION_DURATIONS = {
  micro: Math.trunc(motionDurationMs(0)), // 100ms
  sm: Math.trunc(motionDurationMs(M)), // 160ms
  md: Math.trunc(motionDurationMs(4 * M)), // 250ms
  lg: Math.trunc(motionDurationMs(12 * M)), // 325ms
  cap: T_DOHERTY,
} as const;

export const EASE_N3_CSS = 'cubic-bezier(0.3333, 1, 0.6667, 1)';

export function buildEaseC2Css(samples: number = 20): string {
  const count = Number.isFinite(samples) ? Math.max(1, Math.floor(samples)) : 20;
  const values: string[] = [];
  for (let i = 0; i <= count; i++) {
    const v = easeC2(i / count);
    values.push(v === 0 || v === 1 ? String(v) : Number(v.toFixed(4)).toString());
  }
  return `linear(${values.join(', ')})`;
}

export const EASE_C2_CSS = buildEaseC2Css(20);

export const Z_INDEX = {
  sticky: 10,
  header: 20,
  drawer: 30,
  modal: 40,
  toast: 50,
} as const;

/* ---------------------------------------------------------------------------
   Engine 1 — interruptible damped harmonic oscillator (direct spatial motion).
   Mass scales as the cube root of superellipse footprint area clamped to [0.5, 4]
   so small badges feel crisp while full-screen sheets stay inside the Doherty bound.
   Mid-flight retargeting updates only the target, preserving position and velocity
   for C¹ continuity.
   --------------------------------------------------------------------------- */

/** 2% settling envelope — perceptual rest threshold. */
const SETTLE_ENVELOPE = 0.02;

/**
 * Solves `(1 + x)·e^(-x) = 0.02 → x ≈ 5.8333` for critically damped 2% settling
 * directly from `SETTLE_ENVELOPE` rather than hardcoding a table literal.
 */
function criticallyDampedSettleQuantum(): number {
  let lo = 1;
  let hi = 50;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if ((1 + mid) * Math.exp(-mid) > SETTLE_ENVELOPE) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}

/** Solved once on module load so `springSettleMs` avoids repeating bisection per call. */
const CRITICALLY_DAMPED_SETTLE_QUANTUM = criticallyDampedSettleQuantum();

export const SPRING = {
  omegaRef: M / 2, // 30 rad/s reference natural frequency
  stiffnessRef: Math.pow(M / 2, 2), // 900 unit-mass stiffness
  massMin: 0.5,
  massMax: 4,
  structural: 1, // zero overshoot from rest
  tactile: ZETA_TACTILE, // ~0.78% peak overshoot from rest
} as const;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Bounded cube-root inertial mass: `m(A) = clamp(1/2, (A / M²)^(1/n), 4)`. */
export function springMass(areaU2: number): number {
  const area = Math.max(0, areaU2);
  return clamp(Math.pow(area / (M * M), 1 / N), SPRING.massMin, SPRING.massMax);
}

/** Natural angular frequency: `ω0 = ω_ref / √m`. */
export function springAngularFrequency(mass: number): number {
  return SPRING.omegaRef / Math.sqrt(Math.max(mass, SPRING.massMin));
}

/** Critical damping coefficient: `c_crit = 2·√(k_ref·m)`. */
export function springCriticalDamping(mass: number): number {
  return 2 * Math.sqrt(SPRING.stiffnessRef * Math.max(mass, SPRING.massMin));
}

/** Effective damping: `c = ζ · c_crit`. */
export function springDamping(mass: number, dampingRatio: number = SPRING.structural): number {
  return dampingRatio * springCriticalDamping(mass);
}

/** 2% settling time (ms) from rest (exact for critically/overdamped; envelope for underdamped). */
export function springSettleMs(
  mass: number,
  dampingRatio: number = SPRING.structural,
): number {
  if (!Number.isFinite(dampingRatio) || dampingRatio <= 0) {
    return Infinity;
  }
  const omega = springAngularFrequency(mass);
  if (Math.abs(dampingRatio - 1) <= 1e-9) {
    return (1000 * CRITICALLY_DAMPED_SETTLE_QUANTUM) / omega;
  }
  if (dampingRatio > 1) {
    const root = Math.sqrt(dampingRatio * dampingRatio - 1);
    const r1 = omega * (dampingRatio - root);
    const r2 = omega * (dampingRatio + root);
    const denom = r2 - r1;
    let lo = 0;
    let hi = (-Math.log(SETTLE_ENVELOPE) + Math.log(r2 / denom)) / r1;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      const value = (r2 * Math.exp(-r1 * mid) - r1 * Math.exp(-r2 * mid)) / denom;
      if (value > SETTLE_ENVELOPE) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    return 1000 * ((lo + hi) / 2);
  }
  return (1000 * -Math.log(SETTLE_ENVELOPE)) / (dampingRatio * omega);
}

/** Upper integration window (ms) per `springStep` call to bound synchronous RK4 work after tab suspension. */
const SPRING_MAX_FRAME_MS = 10_000;
const SPRING_MAX_SUBSTEPS = 10_000;

export interface SpringState {
  /** Absolute position (px) in the same coordinate frame as `target`. */
  x: number;
  /** Instantaneous velocity (px/s). */
  v: number;
}

export interface SpringOptions {
  mass: number;
  dampingRatio?: number;
  /** Fixed integration sub-step (ms); larger `dt` frames subdivide cleanly. */
  maxStepMs?: number;
}

/**
 * Advances the damped oscillator via fixed-step RK4.
 * Integrates `m·ẍ + c·ẋ + k·x = 0` relative to `target` while storing absolute `(x, v)`
 * so retargeting preserves velocity with C¹ continuity.
 */
export function springStep(
  state: SpringState,
  target: number,
  options: SpringOptions,
  dtMs: number,
): SpringState {
  const mass = Number.isFinite(options.mass) ? Math.max(options.mass, SPRING.massMin) : SPRING.massMin;
  const dampingRatio =
    options.dampingRatio !== undefined && Number.isFinite(options.dampingRatio)
      ? Math.max(0, options.dampingRatio)
      : SPRING.structural;

  if (dtMs === Infinity && dampingRatio > 0) {
    return { x: target, v: 0 };
  }
  if (!Number.isFinite(dtMs) || dtMs <= 0) {
    return { x: state.x, v: state.v };
  }

  const stiffness = SPRING.stiffnessRef;
  const damping = springDamping(mass, dampingRatio);
  const rawMaxStep = options.maxStepMs !== undefined && Number.isFinite(options.maxStepMs) ? options.maxStepMs : 4;
  const maxStep = Math.max(0.1, rawMaxStep);

  let x = state.x - target;
  let v = state.v;
  let remaining = Math.min(dtMs, SPRING_MAX_FRAME_MS) / 1000;

  const acceleration = (pos: number, vel: number) =>
    (-stiffness * pos - damping * vel) / mass;

  let steps = 0;
  while (remaining > 0 && steps < SPRING_MAX_SUBSTEPS) {
    const h = Math.min(maxStep / 1000, remaining);
    const ax1 = acceleration(x, v);
    const ax2 = acceleration(x + (h / 2) * v, v + (h / 2) * ax1);
    const ax3 = acceleration(x + (h / 2) * (v + (h / 2) * ax1), v + (h / 2) * ax2);
    const ax4 = acceleration(x + h * (v + (h / 2) * ax2), v + h * ax3);

    const vx1 = v;
    const vx2 = v + (h / 2) * ax1;
    const vx3 = v + (h / 2) * ax2;
    const vx4 = v + h * ax3;

    x += (h / 6) * (vx1 + 2 * vx2 + 2 * vx3 + vx4);
    v += (h / 6) * (ax1 + 2 * ax2 + 2 * ax3 + ax4);
    remaining -= h;
    steps += 1;
  }

  // Convert target-relative displacement back to absolute coordinates.
  return { x: x + target, v };
}
