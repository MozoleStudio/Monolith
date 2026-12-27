import { M, MENISCUS_FLAT_CORE, N } from './constants.ts';
import { easeC2 } from './motion.ts';

export const GLASS_CONFIG = {
  meniscusThreshold: MENISCUS_FLAT_CORE, // ρ0 = 2(1 - 2^(-1/n)) ≈ 0.4126
  displacementScalePx: M / N, // 20px
  preBlurPx: 1.6,
  clearBlurPx: 2,
  fallbackClearBlurPx: 8,
  frostedPreBlurPx: 6,
  frostedPostBlurPx: 2,
  fallbackFrostedBlurPx: 12,
  frostedDarkAlpha: 44,
  frostedLightAlpha: 54,
  maxActiveFrostedPerStack: 1,
} as const;

/** Cubic norm: rho(x, y) = (|x|^3 + |y|^3)^(1/3). */
/**
 * Dielectric optical glass constants (`docs/03-physics/light-materials-and-elevation.md`).
 *
 * `n_glass = 1.50` (Class II optical crown glass, numerically matching `n / 2`) yields
 * normal-incidence reflectance `F0 = ((n_glass - 1) / (n_glass + 1))^2 = 0.04` via Schlick (1994).
 */
export const GLASS_IOR = N / 2;
export const FRESNEL_F0 = ((GLASS_IOR - 1) / (GLASS_IOR + 1)) ** 2;

/**
 * Schlick Fresnel reflectance ratio: `F(θ) = F0 + (1 - F0)(1 - cos θ)^5`.
 *
 * θ is in degrees (0° head-on transmission, 90° grazing tangent). Keeps center text clear
 * at 4% reflectance while producing crisp grazing catchlights toward the rim.
 */
export function fresnelReflectance(angleDeg: number, f0: number = FRESNEL_F0): number {
  const safeAngle = Number.isFinite(angleDeg) ? angleDeg : 0;
  const clamped = Math.min(90, Math.max(0, safeAngle));
  const cos = Math.cos((clamped * Math.PI) / 180);
  return f0 + (1 - f0) * Math.pow(1 - cos, 5);
}

/** Incidence angles tabulated in `light-materials-and-elevation.md`. */
export const FRESNEL_TABLE_ANGLES = [0, 45, 60, 75, 85, 90] as const;

/** Grazing bevel specular rim angle (85°). */
export const SPECULAR_RIM_ANGLE_DEG = 85;

/** Outer meniscus ambient bottom bevel angle (60°). */
export const SPECULAR_BASE_ANGLE_DEG = 60;

export function cubicNorm(x: number, y: number): number {
  return Math.cbrt(Math.pow(Math.abs(x), N) + Math.pow(Math.abs(y), N));
}

/**
 * Meniscus refraction intensity `m(t)`.
 * Remains flat (0) inside the reading center (`rho <= ρ0 ≈ 0.4126`), then ramps smoothly via C2.
 */
export function meniscusIntensity(x: number, y: number): number {
  const rho = cubicNorm(x, y);
  if (rho <= GLASS_CONFIG.meniscusThreshold) return 0;
  const t = Math.min(
    1,
    (rho - GLASS_CONFIG.meniscusThreshold) / (1 - GLASS_CONFIG.meniscusThreshold),
  );
  return easeC2(t);
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Builds a synchronous 24-bit BMP cubic meniscus displacement map URI (zero Canvas / DOM dependency).
 */
export function buildCubicMeniscusMapUri(
  size: number = 96,
  n: number = N,
  coreRadius: number = GLASS_CONFIG.meniscusThreshold,
): string {
  const safeSize = Number.isFinite(size) ? Math.max(2, Math.floor(size)) : 96;
  const safeN = Number.isFinite(n) && n > 0 ? n : N;
  const safeCore = Number.isFinite(coreRadius)
    ? Math.min(1 - 1e-6, Math.max(0, coreRadius))
    : GLASS_CONFIG.meniscusThreshold;

  const rowStride = Math.ceil((safeSize * 3) / 4) * 4;
  const pixelBytes = rowStride * safeSize;
  const fileSize = 54 + pixelBytes;
  const bytes = new Uint8Array(fileSize);
  const view = new DataView(bytes.buffer);

  // 24-bit BMP header with top-down rows.
  bytes[0] = 0x42;
  bytes[1] = 0x4d;
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, safeSize, true);
  view.setInt32(22, -safeSize, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelBytes, true);

  const encodeChannel = (d: number) =>
    Math.max(0, Math.min(255, Math.round(128 + 127 * d)));

  for (let py = 0; py < safeSize; py++) {
    const y = (py / (safeSize - 1)) * 2 - 1;

    for (let px = 0; px < safeSize; px++) {
      const x = (px / (safeSize - 1)) * 2 - 1;
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      const rho = Math.pow(Math.pow(ax, safeN) + Math.pow(ay, safeN), 1 / safeN);

      let dx = 0;
      let dy = 0;

      if (rho > safeCore) {
        const t = Math.min(1, (rho - safeCore) / (1 - safeCore));
        const strength = easeC2(t);
        const nx = Math.sign(x) * Math.pow(ax, safeN - 1);
        const ny = Math.sign(y) * Math.pow(ay, safeN - 1);
        const length = Math.hypot(nx, ny) || 1;

        dx = -(nx / length) * strength;
        dy = -(ny / length) * strength;
      }

      // BMP pixels are stored in B, G, R channel order.
      const offset = 54 + py * rowStride + px * 3;
      bytes[offset] = 128;
      bytes[offset + 1] = encodeChannel(dy);
      bytes[offset + 2] = encodeChannel(dx);
    }
  }

  return `data:image/bmp;base64,${bytesToBase64(bytes)}`;
}

export function createPrismRefractionConfig(mapUri: string) {
  return {
    coreRadius: GLASS_CONFIG.meniscusThreshold,
    scalePx: GLASS_CONFIG.displacementScalePx,
    preBlurPx: GLASS_CONFIG.preBlurPx,
    exponent: N,
    mapUri,
  } as const;
}
