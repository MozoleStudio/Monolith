import { GAMMA, INV_CUBIC_QUANTUM, SQRT_GAMMA } from './constants.ts';
import { easeC2 } from './motion.ts';

export const ROOT_COLORS = {
  dark: '#0d0a07',
  light: '#f4f1ea',
  accent: '#9046cf',
} as const;

export const STATUS_COLORS = {
  success: { l: 0.58, c: 0.145, h: 152 },
  warning: { l: 0.72, c: 0.135, h: 82 },
  danger: { l: 0.565, c: 0.195, h: 24 },
} as const satisfies Record<'success' | 'warning' | 'danger', Oklch>;

/**
 * Surface lightness step: `+ΔL0·γ` (+0.0592) in dark polarity, `-ΔL0/√γ` (-0.0350) in light polarity.
 * Constricted pupils resolve small steps on light grounds, whereas dilated pupils and halation
 * require a wider step on dark grounds without relying on heavy borders.
 */
export const SURFACE_STEP_DELTA_L = {
  dark: INV_CUBIC_QUANTUM * GAMMA,
  light: -INV_CUBIC_QUANTUM / SQRT_GAMMA,
} as const;

/** APCA `|Lc|` baseline floors (`docs/03-physics/color-and-perception.md` Ink Hierarchy). */
export const APCA_THRESHOLDS = {
  primary: 75,
  secondary: 60,
  muted: 45,
  focusDark: 48,
  focusLight: 58,
  borderSubtle: 15,
  borderControl: 30,
} as const;

/** APCA `|Lc|` preferred targets. */
export const APCA_PREFERRED = {
  primary: 90,
  secondary: 70,
  muted: 50,
  focus: 60,
  borderControl: 30,
} as const;

export interface Rgb {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
}

export interface Oklch {
  l: number; // 0..1
  c: number; // >= 0
  h: number; // degrees [0, 360)
}

function srgbToLinear(c8: number): number {
  const c = c8 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const clamped = Math.min(Math.max(c, 0), 1);
  const v =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(v * 255);
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.trim().replace(/^#/, '');
  let expanded: string;
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    expanded = clean[0]! + clean[0]! + clean[1]! + clean[1]! + clean[2]! + clean[2]!;
  } else if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    expanded = clean;
  } else if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    expanded = clean.slice(0, 6);
  } else {
    throw new RangeError(`Invalid hex color: "${hex}"`);
  }
  const num = parseInt(expanded, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const toHex = (v: number) =>
    Math.min(255, Math.max(0, Math.round(Number.isFinite(v) ? v : 0)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** sRGB -> OKLCH (Björn Ottosson Oklab transform). */
export function rgbToOklch(rgb: Rgb): Oklch {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const b_ = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.hypot(a, b_);
  let H = (Math.atan2(b_, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return { l: L, c: C, h: C < 1e-6 ? 0 : H };
}

function oklchToLinearRgb({ l, c, h }: Oklch): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const r = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const g = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bl = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  return [r, g, bl];
}

function isInSrgbGamut([r, g, b]: [number, number, number]): boolean {
  const eps = 1e-6;
  return (
    r >= -eps &&
    r <= 1 + eps &&
    g >= -eps &&
    g <= 1 + eps &&
    b >= -eps &&
    b <= 1 + eps
  );
}

/** Maximum in-gamut sRGB chroma for a given `(L, H)` solved via binary search. */
export function maxSrgbChroma(l: number, h: number): number {
  if (!Number.isFinite(l) || !Number.isFinite(h) || l <= 0 || l >= 1) return 0;
  let lo = 0;
  let hi = 0.4;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) * 0.5;
    if (isInSrgbGamut(oklchToLinearRgb({ l, c: mid, h }))) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/** OKLCH -> sRGB hex. Passing precomputed `maxC` avoids re-solving `maxSrgbChroma`. */
export function oklchToHex(color: Oklch, maxC?: number): string {
  const l = Number.isFinite(color.l) ? Math.min(1, Math.max(0, color.l)) : 0;
  const h = Number.isFinite(color.h) ? color.h : 0;
  const rawC = Number.isFinite(color.c) ? Math.max(0, color.c) : 0;
  const gamutMax =
    maxC !== undefined && Number.isFinite(maxC) ? Math.max(0, maxC) : maxSrgbChroma(l, h);
  const clampedC = Math.min(rawC, gamutMax);
  const [r, g, b] = oklchToLinearRgb({ l, c: clampedC, h });
  return rgbToHex({
    r: linearToSrgb(r),
    g: linearToSrgb(g),
    b: linearToSrgb(b),
  });
}

export function formatOklchCss({ l, c, h }: Oklch): string {
  return `oklch(${(l * 100).toFixed(2)}% ${c.toFixed(4)} ${h.toFixed(2)})`;
}

function buildSurfaceLadder(rootHex: string, deltaL: number): { 1: string; 2: string; 3: string } {
  const base = rgbToOklch(hexToRgb(rootHex));
  return {
    1: rootHex,
    2: oklchToHex({ l: Math.min(1, Math.max(0, base.l + deltaL)), c: base.c, h: base.h }),
    3: oklchToHex({ l: Math.min(1, Math.max(0, base.l + 2 * deltaL)), c: base.c, h: base.h }),
  };
}

/** Polarity-balanced surface tiers derived from root polarity anchors via `ΔL0·γ` / `-ΔL0/√γ`. */
export const SURFACE_COLORS = {
  dark: buildSurfaceLadder(ROOT_COLORS.dark, SURFACE_STEP_DELTA_L.dark),
  light: buildSurfaceLadder(ROOT_COLORS.light, SURFACE_STEP_DELTA_L.light),
} as const;

export interface AccentStop {
  step: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  oklch: Oklch;
  hex: string;
}

/**
 * Canonical brand mid-band (`docs/03-physics/color-and-perception.md` → Algorithmic Brand Accent Synthesis):
 * seeds with `L ∈ [0.49, 0.59]` keep their exact stop `500`; out-of-band seeds synthesize `500`
 * from the target profile unless an `--on-accent` candidate reaches `|Lc| >= 75` directly.
 */
export const ACCENT_FILL_BAND = { min: 0.49, max: 0.59 } as const;

/** Lightness darken step (`<= 0.005`) applied when locking stop `500` to `--on-accent`. */
export const ACCENT_FILL_LOCK_STEP = 0.005;

/** `--on-accent` ink candidates: warm light ground, pure white, warm dark ground (pure black excluded). */
export const ON_ACCENT_CANDIDATES = [ROOT_COLORS.light, '#ffffff', ROOT_COLORS.dark] as const;

/** Perceptual target lightness profile preventing bright/dark accent seeds from collapsing. */
export const ACCENT_TARGET_LIGHTNESS = {
  100: 0.90,
  200: 0.81,
  300: 0.72,
  400: 0.63,
  500: 0.54,
  600: 0.45,
  700: 0.36,
  800: 0.27,
  900: 0.19,
} as const;

/**
 * 9-stop brand accent ramp (`100..900`) using target lightness stops and the trigonometric
 * chroma envelope `C(L) = min(Cref · sin(π·L), Cmax_gamut(L, H))`.
 */
export function buildAccentScale(baseHex: string = ROOT_COLORS.accent): AccentStop[] {
  const base = rgbToOklch(hexToRgb(baseHex));
  const sinBase = Math.sin(Math.PI * Math.min(0.95, Math.max(0.05, base.l)));
  const cRef = sinBase > 1e-6 ? base.c / sinBase : base.c;
  const steps = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;
  const normalizedBaseHex = rgbToHex(hexToRgb(baseHex));

  const inBand = base.l >= ACCENT_FILL_BAND.min && base.l <= ACCENT_FILL_BAND.max;
  const outOfBandPassesPrimary =
    !inBand &&
    Math.abs(
      apcaContrast(chooseOnAccent(normalizedBaseHex, APCA_THRESHOLDS.primary), normalizedBaseHex),
    ) >= APCA_THRESHOLDS.primary;

  // Preserve exact stop 500 when the seed is in-band or clears |Lc| >= 75 against `--on-accent`.
  const preserveExact500 = inBand || outOfBandPassesPrimary;

  return steps.map((step) => {
    if (preserveExact500 && step === 500) {
      return {
        step,
        oklch: base,
        hex: normalizedBaseHex,
      };
    }
    const targetL = ACCENT_TARGET_LIGHTNESS[step];
    const l = Math.min(0.96, Math.max(0.12, targetL));
    const envelope = cRef * Math.sin(Math.PI * l);
    const maxC = maxSrgbChroma(l, base.h);
    const c = Math.min(envelope, maxC);
    const oklch: Oklch = { l, c, h: base.h };
    return {
      step,
      oklch,
      hex: oklchToHex(oklch, maxC),
    };
  });
}

export interface ResolvedAccentTokens {
  scale: AccentStop[];
  /** Emitted `--accent` fill: stop 500 (fill-locked if needed) or qualifying out-of-band seed. */
  baseHex: string;
  onAccent: string;
  darkFocus: string;
  lightFocus: string;
}

/**
 * Selects `--on-accent` ink for the given fill color. Prefers warm `light-1` or `dark-1`
 * whenever `|Lc| >= thresholdLc`, falling back to the highest-contrast candidate in `ON_ACCENT_CANDIDATES`.
 */
export function chooseOnAccent(
  fillHex: string,
  thresholdLc: number = APCA_THRESHOLDS.primary,
): string {
  const light1Lc = Math.abs(apcaContrast(ROOT_COLORS.light, fillHex));
  const dark1Lc = Math.abs(apcaContrast(ROOT_COLORS.dark, fillHex));
  if (dark1Lc >= thresholdLc && dark1Lc >= light1Lc) return ROOT_COLORS.dark;
  if (light1Lc >= thresholdLc) return ROOT_COLORS.light;

  let best: string = '#ffffff';
  let bestLc = -1;
  for (const candidate of ON_ACCENT_CANDIDATES) {
    const lc = Math.abs(apcaContrast(candidate, fillHex));
    if (lc > bestLc) {
      bestLc = lc;
      best = candidate;
    }
  }
  return best;
}

export interface AccentFillLock {
  /** Emitted stop (unchanged input stop when lock is not triggered). */
  stop: AccentStop;
  /** Resolved foreground ink on this stop. */
  onAccent: string;
  /** Number of 0.005 lightness steps applied (`0` when lock is not triggered). */
  steps: number;
  /** Pre-lock `|Lc|`. */
  initialLc: number;
  /** Post-lock `|Lc|` (`initialLc` when lock is not triggered). */
  lockedLc: number;
}

/**
 * Locks stop `500` to satisfy `--on-accent` contrast (`|Lc| >= thresholdLc`).
 * When light ink fails contrast (`signed Lc < 0`), darkens in-band by `ACCENT_FILL_LOCK_STEP`
 * along the seed's chroma envelope until the threshold holds; leaves positive-signed stops untouched.
 */
export function lockAccentFill(
  stop: AccentStop,
  thresholdLc: number = APCA_THRESHOLDS.primary,
): AccentFillLock {
  const initialInk = chooseOnAccent(stop.hex, thresholdLc);
  const initialSigned = apcaContrast(initialInk, stop.hex);
  const initialLc = Math.abs(initialSigned);
  const unchanged: AccentFillLock = {
    stop,
    onAccent: initialInk,
    steps: 0,
    initialLc,
    lockedLc: initialLc,
  };
  if (initialLc >= thresholdLc) return unchanged;
  if (initialSigned > 0) return unchanged;

  const { h } = stop.oklch;
  // The document asks the stop to darken **along the seed's own chroma envelope**. The brand ramp
  // follows C(L) = C_ref·sin(πL) with C_ref fixed by the seed, so the darkened stop must take its
  // chroma from that curve: holding C constant leaves the fill off the ramp it belongs to (a seed
  // at 0.19870 stays there while its own envelope asks for 0.19954 at the lower lightness).
  const envelopeRef = stop.oklch.c / Math.max(1e-6, Math.sin(Math.PI * stop.oklch.l));
  for (let steps = 1; ; steps++) {
    const l = stop.oklch.l - steps * ACCENT_FILL_LOCK_STEP;
    if (l < ACCENT_FILL_BAND.min - 1e-9) return unchanged;

    const envelope = envelopeRef * Math.sin(Math.PI * l);
    const maxC = maxSrgbChroma(l, h);
    const c = Math.min(envelope, maxC);
    const oklch: Oklch = { l, c, h };
    const hex = oklchToHex(oklch, maxC);
    const onAccent = chooseOnAccent(hex, thresholdLc);
    const lockedLc = Math.abs(apcaContrast(onAccent, hex));
    if (lockedLc >= thresholdLc) {
      return { stop: { step: stop.step, oklch, hex }, onAccent, steps, initialLc, lockedLc };
    }
  }
}

/**
 * Automatically resolves APCA-verified `--accent`, `--on-accent`, and dark/light `--accent-focus`
 * tokens for any brand accent seed, darkening stop `500` inside the mid-band if needed.
 */
export function resolveAccentTokens(baseHex: string = ROOT_COLORS.accent): ResolvedAccentTokens {
  const scale = buildAccentScale(baseHex);
  const fillIndex = scale.findIndex((s) => s.step === 500);

  // Solve ink against the emitted fill (500 stop after target-profile synthesis / in-band lock).
  const stop500 = scale[fillIndex];
  if (!stop500) {
    throw new Error('Accent scale is missing stop 500.');
  }
  const locked = lockAccentFill(stop500);
  const stop400 = scale[fillIndex - 1];
  const stop600 = scale[fillIndex + 1];
  const keepsMonotonicRamp =
    stop400 !== undefined &&
    stop600 !== undefined &&
    locked.stop.oklch.l < stop400.oklch.l &&
    locked.stop.oklch.l > stop600.oklch.l;
  const rampStop500: AccentStop = keepsMonotonicRamp
    ? locked.stop
    : (() => {
        const base = rgbToOklch(hexToRgb(baseHex));
        const sinBase = Math.sin(Math.PI * Math.min(0.95, Math.max(0.05, base.l)));
        const cRef = sinBase > 1e-6 ? base.c / sinBase : base.c;
        const l = ACCENT_TARGET_LIGHTNESS[500];
        const maxC = maxSrgbChroma(l, base.h);
        const c = Math.min(cRef * Math.sin(Math.PI * l), maxC);
        const oklch: Oklch = { l, c, h: base.h };
        return { step: 500, oklch, hex: oklchToHex(oklch, maxC) };
      })();
  const resolvedScale = scale.map((stop) => (stop.step === 500 ? rampStop500 : stop));
  const fillHex = locked.stop.hex;
  const onAccent = locked.onAccent;

  // Dark focus stop: first stop along 300 -> 200 -> 100 clearing focusDark on Surface 3.
  const darkCheckBg = SURFACE_COLORS.dark[3];
  const darkOrder = [300, 200, 100] as const;
  let darkFocus = resolvedScale.find((s) => s.step === 300)!.hex;
  for (const step of darkOrder) {
    const stop = resolvedScale.find((s) => s.step === step)!;
    if (Math.abs(apcaContrast(stop.hex, darkCheckBg)) >= APCA_THRESHOLDS.focusDark) {
      darkFocus = stop.hex;
      break;
    }
  }

  // Light focus stop: first stop along 600 -> 700 -> 800 -> 900 clearing focusLight on Surface 3.
  const lightCheckBg = SURFACE_COLORS.light[3];
  const lightOrder = [600, 700, 800, 900] as const;
  let lightFocus = resolvedScale.find((s) => s.step === 600)!.hex;
  for (const step of lightOrder) {
    const stop = resolvedScale.find((s) => s.step === step)!;
    if (Math.abs(apcaContrast(stop.hex, lightCheckBg)) >= APCA_THRESHOLDS.focusLight) {
      lightFocus = stop.hex;
      break;
    }
  }

  return {
    scale: resolvedScale,
    baseHex: fillHex,
    onAccent,
    darkFocus,
    lightFocus,
  };
}

/**
 * APCA-W3 (0.0.98G-4g) perceptual lightness contrast.
 * Positive: dark ink on light ground. Negative: light ink on dark ground.
 */
export function apcaContrast(textHex: string, bgHex: string): number {
  const toY = (hex: string) => {
    const { r, g, b } = hexToRgb(hex);
    const Y =
      0.2126729 * Math.pow(r / 255, 2.4) +
      0.7151522 * Math.pow(g / 255, 2.4) +
      0.072175 * Math.pow(b / 255, 2.4);
    return Y > 0.022 ? Y : Y + Math.pow(0.022 - Y, 1.414);
  };

  const txtY = toY(textHex);
  const bgY = toY(bgHex);

  if (Math.abs(bgY - txtY) < 0.0005) return 0;

  let sapc = 0;
  let outputContrast = 0;

  if (bgY > txtY) {
    sapc = (Math.pow(bgY, 0.56) - Math.pow(txtY, 0.57)) * 1.14;
    outputContrast = sapc < 0.1 ? 0 : sapc - 0.027;
  } else {
    sapc = (Math.pow(bgY, 0.65) - Math.pow(txtY, 0.62)) * 1.14;
    outputContrast = sapc > -0.1 ? 0 : sapc + 0.027;
  }

  return outputContrast * 100;
}

/**
 * Composites `color-mix(in oklab, fg α, transparent)` over an opaque surface (`bg`).
 */
export function compositeOver(fgHex: string, alpha: number, bgHex: string): string {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  const a = Number.isFinite(alpha) ? Math.min(1, Math.max(0, alpha)) : 0;
  const channel = (front: number, back: number) => front * a + back * (1 - a);
  return rgbToHex({ r: channel(fg.r, bg.r), g: channel(fg.g, bg.g), b: channel(fg.b, bg.b) });
}

/** Alpha resolution grid (0.01% step in emitted CSS, `1e-4` in alpha). */
const BORDER_ALPHA_GRID = 1e-4;

/** Small APCA buffer absorbing 8-bit sRGB and browser oklab quantization around thresholds. */
const STATUS_APCA_BUFFER_LC = 1;

export interface BorderContour {
  /** Smallest alpha (0..1) satisfying the threshold across Surface 1, 2, and 3. */
  alpha: number;
  /** Emitted CSS percentage rounded up to the `0.01%` grid. */
  percent: number;
}

/**
 * Solves via binary search for the smallest alpha clearing `thresholdLc` against the
 * worst-case surface tier (`Surface 1`, `Surface 2`, or `Surface 3`).
 */
export function solveBorderAlpha(theme: 'dark' | 'light', thresholdLc: number): BorderContour {
  const fg = theme === 'dark' ? ROOT_COLORS.light : ROOT_COLORS.dark;
  const surfaces = [SURFACE_COLORS[theme][1], SURFACE_COLORS[theme][2], SURFACE_COLORS[theme][3]];
  const lcAt = (alpha: number, bg: string) => Math.abs(apcaContrast(compositeOver(fg, alpha, bg), bg));

  const solveOn = (bg: string): number => {
    const solidLc = lcAt(1, bg);
    if (solidLc < thresholdLc) {
      throw new Error(
        `border contour: solid ${fg} only reaches |Lc| ${solidLc.toFixed(2)} < ${thresholdLc} on ${bg}`,
      );
    }
    const targetLc = Math.min(solidLc, thresholdLc + STATUS_APCA_BUFFER_LC);
    let lo = 0;
    let hi = 1;
    while (hi - lo > BORDER_ALPHA_GRID) {
      const mid = (lo + hi) / 2;
      if (lcAt(mid, bg) >= targetLc) {
        hi = mid;
      } else {
        lo = mid;
      }
    }
    return hi;
  };

  const alpha = Math.max(...surfaces.map(solveOn));
  const percent = Number((Math.ceil(alpha / BORDER_ALPHA_GRID) * BORDER_ALPHA_GRID * 100).toFixed(2));
  return { alpha, percent };
}

export type StatusRole = keyof typeof STATUS_COLORS;

export interface ResolvedStatusRole {
  ink: Oklch;
  inkHex: string;
  bgAlpha: number;
  borderAlpha: number;
}

export type ResolvedStatusTokens = Record<StatusRole, ResolvedStatusRole>;

export interface InteractiveStateFills {
  hoverHex: string;
  activeHex: string;
  hoverDeltaL: number;
  activeDeltaL: number;
  hoverPreservedStandard: boolean;
  activePreservedStandard: boolean;
}

function solveStateFillShift(
  base: Oklch,
  onFillHex: string,
  standardDeltaL: number,
  thresholdLc: number,
): { hex: string; deltaL: number; preservedStandard: boolean } {
  const clampL = (l: number) => Math.min(1, Math.max(0, l));
  const evalAt = (l: number) => {
    const clampedL = clampL(l);
    const maxC = maxSrgbChroma(clampedL, base.h);
    const c = Math.min(base.c, maxC);
    const hex = oklchToHex({ l: clampedL, c, h: base.h }, maxC);
    return {
      hex,
      lc: Math.abs(apcaContrast(onFillHex, hex)),
      l: clampedL,
    };
  };

  const standard = evalAt(base.l + standardDeltaL);
  if (standard.lc >= thresholdLc) {
    return { hex: standard.hex, deltaL: standard.l - base.l, preservedStandard: true };
  }

  const flipped = evalAt(base.l - standardDeltaL);
  if (flipped.lc >= thresholdLc) {
    return { hex: flipped.hex, deltaL: flipped.l - base.l, preservedStandard: false };
  }

  // Step toward the contrast-maximizing pole (0 for light ink, 1 for dark ink) until threshold holds.
  const baseSigned = apcaContrast(onFillHex, oklchToHex(base));
  const dir =
    baseSigned < 0
      ? -1
      : baseSigned > 0
        ? 1
        : rgbToOklch(hexToRgb(onFillHex)).l > 0.5
          ? -1
          : 1;
  const stepSize = Math.max(0.005, Math.abs(standardDeltaL) * 0.25);
  let best = flipped.lc >= standard.lc ? flipped : standard;
  for (let i = 1; i <= 40; i += 1) {
    const probe = evalAt(base.l + dir * i * stepSize);
    if (probe.lc > best.lc) best = probe;
    if (probe.lc >= thresholdLc) {
      return { hex: probe.hex, deltaL: probe.l - base.l, preservedStandard: false };
    }
  }
  return { hex: best.hex, deltaL: best.l - base.l, preservedStandard: false };
}

/**
 * Resolves hover and active fill colors for a solid fill + foreground ink pair in the given
 * polarity, keeping the standard ΔL0 / -ΔL0/√γ shifts when |Lc| >= 75 holds and reversing or
 * stepping away from the ink when a bright/edge fill would otherwise drop below threshold.
 */
export function solveInteractiveStateFills(
  fillHex: string,
  onFillHex: string,
  theme: 'dark' | 'light',
  thresholdLc: number = APCA_THRESHOLDS.primary,
): InteractiveStateFills {
  const base = rgbToOklch(hexToRgb(fillHex));
  const hoverStandard = theme === 'dark' ? INV_CUBIC_QUANTUM : -INV_CUBIC_QUANTUM;
  const activeStandard =
    theme === 'dark' ? -INV_CUBIC_QUANTUM / SQRT_GAMMA : INV_CUBIC_QUANTUM / SQRT_GAMMA;

  const hover = solveStateFillShift(base, onFillHex, hoverStandard, thresholdLc);
  const active = solveStateFillShift(base, onFillHex, activeStandard, thresholdLc);

  return {
    hoverHex: hover.hex,
    activeHex: active.hex,
    hoverDeltaL: hover.deltaL,
    activeDeltaL: active.deltaL,
    hoverPreservedStandard: hover.preservedStandard,
    activePreservedStandard: active.preservedStandard,
  };
}

/**
 * Resolves the primary-contrast foreground ink (`|Lc| >= 75`) for solid `--status-danger` fills.
 */
export function solveOnDanger(thresholdLc: number = APCA_THRESHOLDS.primary): string {
  return chooseOnAccent(oklchToHex(STATUS_COLORS.danger), thresholdLc);
}

/**
 * Solves APCA-calibrated status ink (`|Lc| >= 60` on S1/S2/S3 and composited tint backgrounds,
 * plus S3 focus floors) and status border alpha (`|Lc| >= 30` on S1/S2/S3) for a polarity while
 * keeping canonical `STATUS_COLORS` seeds untouched.
 */
export function solveStatusTokens(theme: 'dark' | 'light'): ResolvedStatusTokens {
  const surfaces = [SURFACE_COLORS[theme][1], SURFACE_COLORS[theme][2], SURFACE_COLORS[theme][3]];
  const focusFloor = theme === 'dark' ? APCA_THRESHOLDS.focusDark : APCA_THRESHOLDS.focusLight;
  const inkTarget = Math.max(APCA_THRESHOLDS.secondary, focusFloor) + STATUS_APCA_BUFFER_LC;
  const borderTarget = APCA_THRESHOLDS.borderControl + STATUS_APCA_BUFFER_LC;

  const solveRole = (role: StatusRole): ResolvedStatusRole => {
    const seed = STATUS_COLORS[role];
    const seedHex = oklchToHex(seed);
    const bgAlpha = theme === 'dark' ? 0.16 : role === 'warning' ? 0.14 : 0.12;
    const backgrounds = [
      ...surfaces,
      ...surfaces.map((surface) => compositeOver(seedHex, bgAlpha, surface)),
    ];

    const minInkLc = (l: number): number => {
      const maxC = maxSrgbChroma(l, seed.h);
      const c = Math.min(seed.c, maxC);
      const hex = oklchToHex({ l, c, h: seed.h }, maxC);
      return Math.min(...backgrounds.map((bg) => Math.abs(apcaContrast(hex, bg))));
    };

    let solvedL: number;
    if (theme === 'dark') {
      let lo: number = seed.l;
      let hi = 0.98;
      if (minInkLc(lo) >= inkTarget) {
        hi = lo;
      } else {
        for (let i = 0; i < 32; i += 1) {
          const mid = (lo + hi) / 2;
          if (minInkLc(mid) >= inkTarget) hi = mid;
          else lo = mid;
        }
      }
      solvedL = Math.min(0.98, Math.ceil(hi * 10000) / 10000);
    } else {
      let lo = 0.05;
      let hi: number = seed.l;
      if (minInkLc(hi) >= inkTarget) {
        lo = hi;
      } else {
        for (let i = 0; i < 32; i += 1) {
          const mid = (lo + hi) / 2;
          if (minInkLc(mid) >= inkTarget) lo = mid;
          else hi = mid;
        }
      }
      solvedL = Math.max(0.05, Math.floor(lo * 10000) / 10000);
    }

    const maxC = maxSrgbChroma(solvedL, seed.h);
    const solvedC = Math.floor(Math.min(seed.c, maxC) * 10000) / 10000;
    const ink: Oklch = { l: solvedL, c: solvedC, h: seed.h };
    const inkHex = oklchToHex(ink, maxC);

    const minBorderLc = (alpha: number): number =>
      Math.min(
        ...surfaces.map((surface) =>
          Math.abs(apcaContrast(compositeOver(inkHex, alpha, surface), surface)),
        ),
      );

    let blo = 0;
    let bhi = 1;
    for (let i = 0; i < 24; i += 1) {
      const mid = (blo + bhi) / 2;
      if (minBorderLc(mid) >= borderTarget) bhi = mid;
      else blo = mid;
    }
    const borderAlpha = Math.min(1, Math.ceil(bhi * 100) / 100);

    return { ink, inkHex, bgAlpha, borderAlpha };
  };

  return {
    success: solveRole('success'),
    warning: solveRole('warning'),
    danger: solveRole('danger'),
  };
}

export interface GradientStop {
  positionPercent: number;
  opacity: number;
}

/** C2 Mach-band-free 9-stop scrim opacity curve. */
export function c2GradientStops(segments: number = 8): GradientStop[] {
  const count = Number.isFinite(segments) ? Math.max(1, Math.floor(segments)) : 8;
  const stops: GradientStop[] = [];
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    stops.push({
      positionPercent: t * 100,
      opacity: Number((1 - easeC2(t)).toFixed(4)),
    });
  }
  return stops;
}
