export type Density = 'editorial' | 'dense';
export type ThemePolarity = 'dark' | 'light';

/** Base measure in Monolith units (u). Divisible evenly by 1, 2, 3, 4, 5, 6, 10, 12, 15, 20, and 30. */
export const M = 60;

/** Cubic superellipse exponent; smallest integer achieving zero-start linear curvature continuity (G2). */
export const N = 3;

/** CSS `corner-shape: superellipse(k)` exponent: log2(n). */
export const K_SUPERELLIPSE = Math.log2(N);

/** Concentric 45-degree corner factor: (2 - sqrt(2)) / (2 - 2^(1 - 1/n)). */
export const GAMMA = (2 - Math.SQRT2) / (2 - Math.pow(2, 1 - 1 / N));

/** Mobile Editorial and wide Dense typographic step ratio: sqrt(gamma). */
export const SQRT_GAMMA = Math.sqrt(GAMMA);

/** Narrow Dense typographic step ratio: gamma^(1/4). */
export const FOURTH_ROOT_GAMMA = Math.pow(GAMMA, 0.25);

/** Fluid body growth allowance from min to max container width: 2^(-n) = 0.125. */
export const BODY_GROWTH_RATIO = Math.pow(2, -N);

/** 45-degree diagonal corner intrusion: 1 - 2^(-1/n) = 0.20630. */
export const CORNER_CLEARANCE_RATIO = 1 - Math.pow(2, -1 / N);

/** Optical glass flat reading core boundary: 2(1 - 2^(-1/n)) = 0.41260. */
export const MENISCUS_FLAT_CORE = 2 * CORNER_CLEARANCE_RATIO;

/** Inverse cubic quantum Δ0 = 1/(n·2^n) = 1/24 — tracking coefficient and OKLCH ΔL0 base step. */
export const INV_CUBIC_QUANTUM = 1 / (N * Math.pow(2, N));

/** Tactile spring damping ratio ζ = 1/√γ = 0.83926 (~0.78% peak overshoot). */
export const ZETA_TACTILE = 1 / Math.sqrt(GAMMA);

export function profileCap(density: Density): number {
  return density === 'editorial' ? M : M / N;
}
