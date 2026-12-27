import { SPRING, springAngularFrequency, springSettleMs, springStep } from '@mozole/monolith-core';
import type { SpringOptions } from '@mozole/monolith-core';

/**
 * Glue between Engine 1 of `docs/03-physics/motion-and-kinematics.md` and the Web Animations API.
 *
 * The solver itself lives in `@mozole/monolith-core` (`springStep`, RK4) and is not duplicated here: this
 * module only *samples* it into a keyframe list that `element.animate` can play, so a gesture
 * release can inherit the pointer velocity `v0` instead of restarting from rest the way a
 * `transition-…` does.
 *
 * The result is a sampled trajectory on purpose. `linear` easing over frames produced by the
 * oscillator carries the initial velocity, the target crossing and the settle inside one
 * animation, and a retarget is just another call seeded with the current position and velocity —
 * the C¹ continuity the document requires.
 */

/** Position/time pair recorded from a pointer stream, in px and ms. */
export interface PointerSample {
  /** Position along the travel axis; the same space as `from`/`to`. */
  x: number;
  /** Timestamp in ms, from `performance.now()`. */
  t: number;
}

export interface SpringKeyframeInput {
  /** Release position (px) — where the surface was let go. */
  from: number;
  /** Resting position (px) the spring is asked to reach. */
  to: number;
  /** Inherited release velocity (px/s); positive along the increasing axis. */
  v0?: number;
  /** Inertial mass from the bounded cube-root area law; `springMass()` resolves it. */
  mass?: number;
  /** Damping ratio ζ: `SPRING.structural` (1) or `SPRING.tactile`. */
  damping?: number;
  /** Travel axis the transform is written on. */
  axis?: 'x' | 'y';
  /** Sampling step in ms. */
  frameMs?: number;
}

export interface SpringKeyframePlan {
  keyframes: Array<{ transform: string }>;
  durationMs: number;
}

/**
 * Sampling step. A pointer stream arrives at 120–240 Hz, and the step has to stay well under the
 * window in which the inherited velocity bends: over one step the trajectory is `v0·t` plus the
 * spring's own `½·a·t²`, so at 120 Hz the retrograde release (surface still travelling away from
 * its target) reconstructs only ~79 % of `v0·dt` — a visible velocity loss at the handoff. At
 * 240 Hz the same frame carries ~88 %, and the heaviest surface still needs only ~94 frames.
 */
const DEFAULT_FRAME_MS = 1000 / 240;

function springTransform(px: number, axis: 'x' | 'y'): string {
  const value = `${px.toFixed(2)}px`;
  return axis === 'y' ? `translate3d(0, ${value}, 0)` : `translate3d(${value}, 0, 0)`;
}

const SETTLE_EPSILON = 0.02;
const MAX_RELEASE_VELOCITY_PX_S = 6000;
const MIN_SAMPLE_DT_MS = 1;

function resolveInheritedSettleMs(
  from: number,
  to: number,
  v0: number,
  options: SpringOptions,
  baseDurationMs: number,
  frameMs: number,
): number {
  if (v0 === 0) return baseDurationMs;
  const omega = springAngularFrequency(options.mass ?? SPRING.massMax);
  const displacement = Math.abs(from - to);
  const scale = displacement > 0 ? displacement : Math.max(1, Math.abs(v0) / (omega * Math.E));
  const threshold = SETTLE_EPSILON * scale;
  const probeStepMs = Math.max(1, frameMs);
  const maxDurationMs = Math.min(Math.max(baseDurationMs * 4, 1400), 1490);

  let state = { x: from, v: v0 };
  let elapsedMs = 0;
  while (elapsedMs < baseDurationMs) {
    const dt = Math.min(probeStepMs, baseDurationMs - elapsedMs);
    state = springStep(state, to, options, dt);
    elapsedMs += dt;
  }

  while (
    elapsedMs < maxDurationMs &&
    (Math.abs(state.x - to) > threshold || Math.abs(state.v) / omega > threshold)
  ) {
    state = springStep(state, to, options, probeStepMs);
    elapsedMs += probeStepMs;
  }

  return elapsedMs;
}

/**
 * Samples the damped oscillator into keyframes for `element.animate(keyframes, { duration,
 * easing: 'linear', fill: 'forwards' })`.
 *
 * `springSettleMs(mass, damping)` is the 2 % envelope of a step from rest, which is the floor a
 * release can never shorten. When a gesture imparts nonzero release velocity `v0` (especially a
 * retrograde flick moving away from `to`), the duration extends until both displacement and
 * scaled velocity re-enter the 2 % envelope before the final frame commits the resting position.
 */
export function springKeyframes({
  from,
  to,
  v0 = 0,
  mass = SPRING.massMax,
  damping = SPRING.structural,
  axis = 'x',
  frameMs = DEFAULT_FRAME_MS,
}: SpringKeyframeInput): SpringKeyframePlan {
  const options: SpringOptions = { mass, dampingRatio: damping };
  const baseDurationMs = springSettleMs(mass, damping);
  const durationMs = resolveInheritedSettleMs(from, to, v0, options, baseDurationMs, frameMs);
  // The keyframe timeline spreads whatever count it is handed evenly across `durationMs`, so the
  // step is the duration divided by the count; the count only has to be dense enough to be smooth.
  const frames = Math.max(2, Math.round(durationMs / Math.max(1, frameMs)));
  const stepMs = durationMs / frames;

  // The timeline starts at the release position itself. Without that anchor the animation's
  // offset 0 already carries the first integration step (`from + v0·dt`), so the surface jumps
  // forward by one frame the instant the finger leaves — a C⁰ discontinuity the solver never asks
  // for. Frames after the anchor keep the same step, so the settle time does not change.
  const keyframes: Array<{ transform: string; offset: number }> = [
    { transform: springTransform(from, axis), offset: 0 },
  ];
  let state = { x: from, v: v0 };
  for (let frame = 1; frame <= frames; frame++) {
    state = springStep(state, to, options, stepMs);
    keyframes.push({
      transform: springTransform(frame === frames ? to : state.x, axis),
      offset: frame / frames,
    });
  }

  return { keyframes, durationMs };
}

const SAMPLE_WINDOW_MS = 100;
const liveSampleStreams = new WeakSet<readonly PointerSample[]>();

function resolveEffectiveNow(
  samples: readonly PointerSample[],
  explicitNow: number | undefined,
): number | undefined {
  if (explicitNow !== undefined) return explicitNow;
  if (liveSampleStreams.has(samples) && typeof performance !== 'undefined') {
    return performance.now();
  }
  return undefined;
}

function findPriorSample(
  samples: readonly PointerSample[],
  last: PointerSample,
): { previous: PointerSample; dtMs: number } | null {
  for (let i = samples.length - 3; i >= 0; i -= 1) {
    const candidate = samples[i]!;
    const candidateDt = last.t - candidate.t;
    if (candidateDt >= MIN_SAMPLE_DT_MS) {
      return { previous: candidate, dtMs: candidateDt };
    }
  }
  return null;
}

/**
 * Release velocity `v0` in px/s from the tail of the pointer stream.
 *
 * The sign belongs to the tail of the gesture, not to the gesture's history, so a flick that
 * reverses just before the pointer lifts settles the way the finger was actually travelling. A
 * stationary, stale (> `SAMPLE_WINDOW_MS` old), or unmeasurable tail returns 0.
 */
export function releaseVelocity(samples: readonly PointerSample[], now?: number): number {
  if (samples.length < 2) return 0;
  const last = samples.at(-1)!;
  const effectiveNow = resolveEffectiveNow(samples, now);
  if (effectiveNow !== undefined && effectiveNow - last.t > SAMPLE_WINDOW_MS) {
    return 0;
  }

  let previous = samples.at(-2)!;
  let dtMs = last.t - previous.t;
  if (dtMs < 0) return 0;
  if (dtMs < MIN_SAMPLE_DT_MS) {
    const prior = findPriorSample(samples, last);
    if (prior) {
      previous = prior.previous;
      dtMs = prior.dtMs;
    } else if (dtMs <= 0) {
      return 0;
    }
  }
  const raw = ((last.x - previous.x) / Math.max(dtMs, MIN_SAMPLE_DT_MS)) * 1000;
  return Math.max(-MAX_RELEASE_VELOCITY_PX_S, Math.min(MAX_RELEASE_VELOCITY_PX_S, raw));
}

/** Offset a settling element currently holds, in px along `axis`; 0 when nothing is animating it. */
export function readAnimatedOffset(element: HTMLElement, axis: 'x' | 'y' = 'x'): number {
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === 'none') return 0;
  const matrix3d = transform.match(/matrix3d\(([^)]+)\)/);
  if (matrix3d?.[1]) return Number(matrix3d[1].split(',')[axis === 'x' ? 12 : 13]);
  const matrix = transform.match(/matrix\(([^)]+)\)/);
  return matrix?.[1] ? Number(matrix[1].split(',')[axis === 'x' ? 4 : 5]) : 0;
}

/** Records a drag position, keeping only the tail window that release velocity reads from. */
export function recordDragSample(samples: PointerSample[], x: number): void {
  liveSampleStreams.add(samples);
  const t = performance.now();
  samples.push({ x, t });
  while (samples.length > 2 && samples[0] && t - samples[0].t > SAMPLE_WINDOW_MS) {
    samples.shift();
  }
}
