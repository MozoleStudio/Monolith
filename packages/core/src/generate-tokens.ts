import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  BODY_GROWTH_RATIO,
  FOURTH_ROOT_GAMMA,
  GAMMA,
  INV_CUBIC_QUANTUM,
  K_SUPERELLIPSE,
  M,
  N,
  SQRT_GAMMA,
} from './constants.ts';
import {
  APCA_PREFERRED,
  APCA_THRESHOLDS,
  apcaContrast,
  c2GradientStops,
  compositeOver,
  hexToRgb,
  oklchToHex,
  resolveAccentTokens,
  rgbToOklch,
  ROOT_COLORS,
  solveBorderAlpha,
  solveInteractiveStateFills,
  solveOnDanger,
  solveStatusTokens,
  STATUS_COLORS,
  SURFACE_COLORS,
  WCAG_THRESHOLDS,
} from './color.ts';
import type { Oklch, ResolvedAccentTokens, ResolvedStatusRole, StatusRole } from './color.ts';
import { CHART_CATEGORICAL } from './charts.ts';
import { formatElevationCss, INTERACTION_STATES } from './elevation.ts';
import { CONTROL_HEIGHTS, LAYOUT_LIMITS, PRECISION_MIN_PX, ROW_HEIGHTS, TOUCH_MIN_PX } from './scale.ts';
import {
  EASE_C2_CSS,
  EASE_N3_CSS,
  MOTION_DURATIONS,
  Z_INDEX,
} from './motion.ts';
import {
  buildCubicMeniscusMapUri,
  fresnelReflectance,
  GLASS_CONFIG,
  SPECULAR_BASE_ANGLE_DEG,
  SPECULAR_RIM_ANGLE_DEG,
} from './glass.ts';

/* Glass specular intensity derived from Schlick Fresnel: 85° grazing rim, 60° lower bevel. */
const SPECULAR_RIM_ALPHA = fresnelReflectance(SPECULAR_RIM_ANGLE_DEG).toFixed(4);
const SPECULAR_BASE_ALPHA = fresnelReflectance(SPECULAR_BASE_ANGLE_DEG).toFixed(4);

function buildScrimGradient(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const stops = c2GradientStops(8)
    .map((s) => {
      const rounded = Math.round(s.opacity * 1000) / 1000;
      return `    rgba(${r}, ${g}, ${b}, ${rounded.toFixed(3)}) ${s.positionPercent}%`;
    })
    .join(',\n');
  return `radial-gradient(\n    circle at var(--scrim-origin-x, 50%) var(--scrim-origin-y, 50%),\n${stops}\n  )`;
}

/**
 * Structural border contours: thresholds derive from `docs/03-physics/color-and-perception.md`
 * (`>= 15` subtle / `>= 30` control), with control contours also satisfying WCAG 2.2 SC 1.4.11
 * (`>= 3:1`) across all three surface tiers in both polarities and hover stepping cleanly above.
 */
function solveBorderTokens(theme: 'dark' | 'light'): { subtle: number; control: number; hover: number } {
  const subtle = solveBorderAlpha(theme, APCA_THRESHOLDS.borderSubtle).percent;
  const control = solveBorderAlpha(
    theme,
    APCA_THRESHOLDS.borderControl,
    WCAG_THRESHOLDS.nonTextAA,
  ).percent;
  const hoverFloor = theme === 'light' ? APCA_THRESHOLDS.secondary : APCA_THRESHOLDS.muted;
  const hover = Math.max(control, solveBorderAlpha(theme, hoverFloor).percent);
  return { subtle, control, hover };
}

/**
 * Thresholds for `prefers-contrast: more` derived directly from the spec APCA tables:
 *  · text: `APCA_PREFERRED.primary` (= 90) per Ink Hierarchy (`docs/03-physics/color-and-perception.md`)
 *    and "raise primary text toward |Lc| >= 90" (`docs/04-human/universal-accessibility.md`).
 *  · contour: `APCA_THRESHOLDS.muted` (= 45) per "strengthen subtle structural borders to |Lc| >= 45".
 *  · focus: falls back to opaque polarity ink when the extreme brand stop stays below 90 on S1..S3.
 */
export const PREFERS_CONTRAST_TARGETS = {
  text: APCA_PREFERRED.primary,
  contour: APCA_THRESHOLDS.muted,
  focus: APCA_PREFERRED.primary,
} as const;

/**
 * Integer percentage mix grid for emitted CSS: rounding up leaves readable tokens and gives a
 * small margin above 8-bit sRGB / browser oklab quantization (< 0.05 |Lc| delta).
 */
const INK_MIX_GRID = 1;

/** Browser `color-mix(in oklab, hexA percentA%, hexB)` interpolation model. */
function mixInOklab(hexA: string, percentA: number, hexB: string): string {
  const a = rgbToOklch(hexToRgb(hexA));
  const b = rgbToOklch(hexToRgb(hexB));
  const weight = percentA / 100;
  const vector = (color: Oklch) => ({
    x: color.c * Math.cos((color.h * Math.PI) / 180),
    y: color.c * Math.sin((color.h * Math.PI) / 180),
  });
  const va = vector(a);
  const vb = vector(b);
  const x = weight * va.x + (1 - weight) * vb.x;
  const y = weight * va.y + (1 - weight) * vb.y;
  const c = Math.hypot(x, y);
  let h = (Math.atan2(y, x) * 180) / Math.PI;
  if (h < 0) h += 360;
  return oklchToHex({ l: weight * a.l + (1 - weight) * b.l, c, h: c < 1e-6 ? 0 : h });
}

/** Minimum `|Lc|` across Surface 1, 2, and 3 so every token holds across all surface tiers. */
function worstSurfaceLc(hex: string, theme: 'dark' | 'light'): number {
  const surfaces = [SURFACE_COLORS[theme][1], SURFACE_COLORS[theme][2], SURFACE_COLORS[theme][3]];
  return Math.min(...surfaces.map((surface) => Math.abs(apcaContrast(hex, surface))));
}

/**
 * Binary-searches for the smallest oklab mix percentage lifting secondary ink to `thresholdLc`
 * (or 100% if the ground ink itself sits below `thresholdLc`, e.g. sRGB black on light Surface 3).
 */
function solveInkMixPercent(theme: 'dark' | 'light', thresholdLc: number): number {
  const pole = theme === 'dark' ? ROOT_COLORS.light : ROOT_COLORS.dark;
  const opposite = theme === 'dark' ? ROOT_COLORS.dark : ROOT_COLORS.light;
  const lcAt = (percent: number) => worstSurfaceLc(mixInOklab(pole, percent, opposite), theme);
  if (lcAt(100) < thresholdLc) return 100;

  let lo = 0;
  let hi = 100;
  while (hi - lo > INK_MIX_GRID) {
    const mid = (lo + hi) / 2;
    if (lcAt(mid) >= thresholdLc) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi / INK_MIX_GRID) * INK_MIX_GRID;
}

/**
 * Resolves the focus ring color for `prefers-contrast: more`: preserves the extreme accent stop
 * (`100` dark / `900` light) when it reaches `PREFERS_CONTRAST_TARGETS.focus`, otherwise steps
 * to opaque polarity ink.
 */
function solveFocusContour(theme: 'dark' | 'light', accent: ResolvedAccentTokens): string {
  const extreme = theme === 'dark' ? accent.scale[0]! : accent.scale[8]!;
  if (worstSurfaceLc(extreme.hex, theme) >= PREFERS_CONTRAST_TARGETS.focus) {
    return `var(--color-accent-${extreme.step})`;
  }
  return `var(--color-${theme === 'dark' ? 'light' : 'dark'}-1)`;
}

/**
 * Builds the `prefers-contrast: more` overrides: keeps surfaces and accent ramp unchanged while
 * raising primary/secondary inks, subtle/control borders, and the focus contour.
 */
function buildPrefersContrastTier(theme: 'dark' | 'light', accent: ResolvedAccentTokens): string {
  const pole = theme === 'dark' ? 'light' : 'dark';
  const inkPercent = solveInkMixPercent(theme, PREFERS_CONTRAST_TARGETS.text);
  const inkSecondary =
    inkPercent >= 100
      ? `var(--color-${pole}-1)`
      : `color-mix(in oklab, var(--color-${pole}-1) ${inkPercent}%, var(--color-${theme}-1))`;
  const mutedPercent = solveInkMixPercent(theme, APCA_THRESHOLDS.primary);
  const inkMuted =
    mutedPercent >= 100
      ? `var(--color-${pole}-1)`
      : `color-mix(in oklab, var(--color-${pole}-1) ${mutedPercent}%, var(--color-${theme}-1))`;
  const borderPercent = solveBorderAlpha(theme, PREFERS_CONTRAST_TARGETS.contour).percent;

  return `    --ink-primary: var(--color-${pole}-1);
    --ink-secondary: ${inkSecondary};
    --ink-muted: ${inkMuted};
    --border-subtle: color-mix(in oklab, var(--color-${pole}-1) ${borderPercent}%, transparent);
    --border-strong: var(--color-${pole}-1);
    --border-hover: var(--color-${pole}-1);
    --accent-focus: ${solveFocusContour(theme, accent)};`;
}

function buildPrefersContrastLayer(accent: ResolvedAccentTokens): string {
  return `@media (prefers-contrast: more) {
  /* Increased contrast (docs/04-human/universal-accessibility.md — User-Preference Adaptation
     Invariants): text |Lc| >= ${PREFERS_CONTRAST_TARGETS.text}, structural borders >= ${PREFERS_CONTRAST_TARGETS.contour}
     (limited by sRGB gamut on light Surface 3), and opaque focus contours. Surface tiers and the
     accent 100..900 ramp stay unchanged. */
  :root,
  [data-theme="dark"] {
${buildPrefersContrastTier('dark', accent)}
  }

  [data-theme="light"] {
${buildPrefersContrastTier('light', accent)}
  }
}`;
}

function solveDangerBorderAlpha(inkHex: string, theme: 'dark' | 'light'): number {
  const targetLc = (theme === 'dark' ? APCA_THRESHOLDS.focusDark : APCA_THRESHOLDS.focusLight) + 1;
  const surfaces = [SURFACE_COLORS[theme][1], SURFACE_COLORS[theme][2], SURFACE_COLORS[theme][3]];
  for (let step = 1; step <= 100; step += 1) {
    const alpha = step / 100;
    const minLc = Math.min(
      ...surfaces.map((bg) => Math.abs(apcaContrast(compositeOver(inkHex, alpha, bg), bg))),
    );
    if (minLc >= targetLc) return alpha;
  }
  return 1;
}

function formatStatusRoleVars(
  role: StatusRole,
  resolved: ResolvedStatusRole,
  theme: 'dark' | 'light',
): string {
  const l = resolved.ink.l.toFixed(4);
  const c = resolved.ink.c.toFixed(4);
  const h = resolved.ink.h;
  const borderAlpha =
    role === 'danger' ? solveDangerBorderAlpha(resolved.inkHex, theme) : resolved.borderAlpha;
  return `  --status-${role}-ink: oklch(${l} ${c} ${h});
  --status-${role}-bg: oklch(from var(--status-${role}) l c h / ${resolved.bgAlpha});
  --status-${role}-border: oklch(${l} ${c} ${h} / ${borderAlpha.toFixed(2)});`;
}

function formatChartPaletteVars(theme: 'dark' | 'light'): string {
  return CHART_CATEGORICAL[theme]
    .map((entry) => `  ${entry.token}: ${entry.hex};`)
    .join('\n');
}

export function generateMonolithCss(): string {
  const accentResolved = resolveAccentTokens(ROOT_COLORS.accent);
  const onDanger = solveOnDanger();
  const dangerRestHex = oklchToHex(STATUS_COLORS.danger);
  const darkAccentStates = solveInteractiveStateFills(accentResolved.baseHex, accentResolved.onAccent, 'dark');
  const lightAccentStates = solveInteractiveStateFills(accentResolved.baseHex, accentResolved.onAccent, 'light');
  const darkDangerStates = solveInteractiveStateFills(dangerRestHex, onDanger, 'dark');
  const lightDangerStates = solveInteractiveStateFills(dangerRestHex, onDanger, 'light');
  const darkBorders = solveBorderTokens('dark');
  const lightBorders = solveBorderTokens('light');
  const darkStatus = solveStatusTokens('dark');
  const lightStatus = solveStatusTokens('light');
  const darkBaseRgb = hexToRgb(ROOT_COLORS.dark);
  const lightBaseRgb = hexToRgb(ROOT_COLORS.light);
  const accentStop500 = accentResolved.scale.find((s) => s.step === 500)?.hex;
  const accentVars = accentResolved.scale
    .map((s) => `  --color-accent-${s.step}: ${s.hex};`)
    .concat(
      accentStop500 && accentResolved.baseHex !== accentStop500
        ? [`  --accent-base: ${accentResolved.baseHex};`]
        : [],
    )
    .join('\n');

  const darkThemeVars = `  --surface-1: var(--color-dark-1);
  --surface-2: var(--color-dark-2);
  --surface-3: var(--color-dark-3);
  --ink-primary: var(--color-light-1);
  --ink-secondary: color-mix(in oklab, var(--color-light-1) 84%, var(--color-dark-1));
  --ink-muted: color-mix(in oklab, var(--color-light-1) 68%, var(--color-dark-1));
  --ink-muted-on-surface-3-hover: var(--ink-secondary);
  --border-subtle: color-mix(in oklab, var(--color-light-1) ${darkBorders.subtle}%, transparent);
  --border-strong: color-mix(in oklab, var(--color-light-1) ${darkBorders.control}%, transparent);
  --border-hover: color-mix(in oklab, var(--color-light-1) ${darkBorders.hover}%, transparent);
  --accent: var(--accent-base, var(--color-accent-500));
  --on-accent: ${accentResolved.onAccent};
  --accent-focus: ${accentResolved.darkFocus};
  --accent-indicator: ${accentResolved.darkIndicator};

  /* Interactive OKLCH lightness shifts (docs/05-communication/states-and-affordances.md — Dark) */
  --hover-delta-l: ${Number(INTERACTION_STATES.hoverDeltaL.dark.toFixed(6))};
  --active-delta-l: ${Number(INTERACTION_STATES.activeDeltaL.dark.toFixed(6))};
  --accent-hover: ${darkAccentStates.hoverPreservedStandard ? 'oklch(from var(--accent) calc(l + var(--hover-delta-l)) c h)' : darkAccentStates.hoverHex};
  --accent-active: ${darkAccentStates.activePreservedStandard ? 'oklch(from var(--accent) calc(l + var(--active-delta-l)) c h)' : darkAccentStates.activeHex};
  --surface-2-hover: oklch(from var(--surface-2) calc(l + var(--hover-delta-l)) c h);
  --surface-2-active: oklch(from var(--surface-2) calc(l + var(--active-delta-l)) c h);
  --surface-3-hover: oklch(from var(--surface-3) calc(l + var(--hover-delta-l)) c h);
  --surface-3-active: oklch(from var(--surface-3) calc(l + var(--active-delta-l)) c h);

  --glass-frost-bg: color-mix(in oklab, var(--color-dark-1) ${GLASS_CONFIG.frostedDarkAlpha}%, transparent);
  --glass-specular-top: rgba(${lightBaseRgb.r}, ${lightBaseRgb.g}, ${lightBaseRgb.b}, ${SPECULAR_RIM_ALPHA});
  --glass-specular-bottom: rgba(${lightBaseRgb.r}, ${lightBaseRgb.g}, ${lightBaseRgb.b}, ${SPECULAR_BASE_ALPHA});

  /* Semantic status tokens (OKLCH — APCA calibrated) */
  --on-danger: ${onDanger};
  --danger-hover: ${darkDangerStates.hoverPreservedStandard ? 'oklch(from var(--status-danger) calc(l + var(--hover-delta-l)) c h)' : darkDangerStates.hoverHex};
  --danger-active: ${darkDangerStates.activePreservedStandard ? 'oklch(from var(--status-danger) calc(l + var(--active-delta-l)) c h)' : darkDangerStates.activeHex};
${formatStatusRoleVars('success', darkStatus.success, 'dark')}
${formatStatusRoleVars('warning', darkStatus.warning, 'dark')}
${formatStatusRoleVars('danger', darkStatus.danger, 'dark')}

  /* OKLCH Data Visualization Categorical Palette (docs/06-patterns/data-visualization.md) */
${formatChartPaletteVars('dark')}

  --scrim-c2: ${buildScrimGradient(ROOT_COLORS.dark)};

  --shadow-1: ${formatElevationCss(1, 'dark')};
  --shadow-2: ${formatElevationCss(2, 'dark')};
  --shadow-3: ${formatElevationCss(3, 'dark')};
  --shadow-4: ${formatElevationCss(4, 'dark')};`;

  const sharedFluidStepsCss = `  /* Layout Law · ten monotone steps derived from four anchors (docs/02-mathematics/rhythm-and-spacing.md) */
  --space-hairline: calc(var(--type-base) * 0.125);
  --space-inline: calc(var(--type-base) * 0.25);
  --space-micro: calc(var(--type-base) * 0.375); /* 3/8 em, n=3 binary subdivision */
  --space-tight: calc(var(--type-base) * 0.5);
  --space-snug: calc(var(--type-base) / (var(--type-ratio-neg) * var(--type-ratio-neg))); /* B/r_neg² — fixed point across profiles */
  --space-sibling: calc(var(--type-base) / var(--type-ratio-neg));
  --space-loose: var(--type-base);
  --space-block: var(--rhythm);
  --space-gutter: var(--gutter-x);

  /* Four perceptual containment levels (Level_1 < Level_2 < Level_3 < Level_4) */
  --space-level-1: var(--space-micro);
  --space-level-2: var(--space-sibling);
  --space-level-3: var(--space-block);
  --space-level-4: var(--space-section);`;

  const sharedContainerMeasuresCss = `  /* Container Ownership & Typographic Measure (docs/02-mathematics/composition-and-grids.md) */
  --measure-min: ${LAYOUT_LIMITS.measureMinCh}ch;
  --measure-max: ${LAYOUT_LIMITS.measureMaxCh}ch;
  --region-max: ${LAYOUT_LIMITS.regionMaxCh}ch;
  --split-main-min: ${LAYOUT_LIMITS.asymmetricMainMinCh}ch;
  --split-side-min: ${LAYOUT_LIMITS.asymmetricSideMinCh}ch;
  --panel-menu-min: ${LAYOUT_LIMITS.panelWidthCh.menuMin}ch;
  --panel-date-min: ${LAYOUT_LIMITS.panelWidthCh.datePickerMin}ch;
  --panel-range-min: ${LAYOUT_LIMITS.panelWidthCh.dateRangeMin}ch;
  --panel-tooltip-max: ${LAYOUT_LIMITS.panelWidthCh.tooltipMax}ch;
  --panel-popover: ${LAYOUT_LIMITS.panelWidthCh.popover}ch;
  --panel-picker-max: ${LAYOUT_LIMITS.panelWidthCh.pickerMax}ch;
  --panel-drawer: ${LAYOUT_LIMITS.panelWidthCh.drawer}ch;
  --panel-dialog-sm: ${LAYOUT_LIMITS.panelWidthCh.dialogSm}ch;
  --panel-dialog-md: ${LAYOUT_LIMITS.panelWidthCh.dialogMd}ch;
  --panel-dialog-lg: ${LAYOUT_LIMITS.panelWidthCh.dialogLg}ch;
  --panel-command: ${LAYOUT_LIMITS.panelWidthCh.command}ch;
  --panel-list-max: calc(9 * var(--ctrl-row));`;

  const sharedLayoutStepsCss = `${sharedFluidStepsCss}

${sharedContainerMeasuresCss}`;

  const editorialContainerFluidVars = `  --type-base-px: calc(var(--m) / 4 * (1 + var(--body-growth-ratio) * var(--fluid-t)));
  --type-base: calc(var(--type-base-px) * var(--type-unit));
  --type-ratio: calc(pow(var(--gamma), calc((1 + var(--fluid-t)) / 2)));
  --type-ratio-neg: var(--sqrt-gamma);
  --text-label: calc(max(calc(var(--m) / 5), calc(var(--type-base-px) / var(--type-ratio-neg))) * var(--type-unit));
  --rhythm: calc(var(--type-base) + var(--m) * var(--type-unit) / pow(2, var(--n)));
  --grid-gap: var(--space-sibling);
  --gutter-x: calc(var(--type-base) * pow(var(--type-ratio), 3));
  --section-cap: calc(5 * var(--rhythm));
  --section-y: calc(var(--type-base) * pow(var(--type-ratio), 6));
  --space-section: min(var(--section-y), calc(5 * var(--rhythm)));
${sharedFluidStepsCss}`;

  const denseContainerFluidVars = `  --type-base-px: calc(var(--m) / 4 / var(--sqrt-gamma) * (1 + var(--body-growth-ratio) * var(--fluid-t)));
  --type-base: calc(var(--type-base-px) * var(--type-unit));
  --type-ratio: calc(pow(var(--gamma), calc((1 + var(--fluid-t)) / 4)));
  --type-ratio-neg: var(--fourth-root-gamma);
  --text-label: calc(max(calc(var(--m) / 5), calc(var(--type-base-px) / var(--type-ratio-neg))) * var(--type-unit));
  --rhythm: calc(var(--type-base) + var(--m) * var(--type-unit) / pow(2, var(--n)));
  --grid-gap: var(--space-sibling);
  --gutter-x: calc(var(--rhythm) * var(--type-ratio));
  --section-cap: calc(3 * var(--rhythm));
  --section-y: calc(var(--rhythm) * pow(var(--type-ratio), 3));
  --space-section: min(var(--section-y), calc(3 * var(--rhythm)));
${sharedFluidStepsCss}`;

  const editorialDensityVars = `  --mp: ${M};
  --ctrl-xs: ${CONTROL_HEIGHTS.editorial.xs}px;
  --ctrl-chip: ${CONTROL_HEIGHTS.editorial.chip}px;
  --ctrl-row: ${ROW_HEIGHTS.editorial}px;
  --ctrl-sm: ${CONTROL_HEIGHTS.editorial.sm}px;
  --ctrl-md: ${CONTROL_HEIGHTS.editorial.md}px;
  --ctrl-lg: ${CONTROL_HEIGHTS.editorial.lg}px;
  --touch-min: ${TOUCH_MIN_PX}px;
  --precision-min: ${PRECISION_MIN_PX}px;
  --grid-card-min: ${LAYOUT_LIMITS.editorialCardMinCh}ch;
  --type-base-px: calc(var(--m) / 4 * (1 + var(--body-growth-ratio) * var(--fluid-t)));
  --type-base: calc(var(--type-base-px) * var(--type-unit));
  --type-ratio: calc(pow(var(--gamma), calc((1 + var(--fluid-t)) / 2)));
  --type-ratio-neg: var(--sqrt-gamma);
  --text-label: calc(max(calc(var(--m) / 5), calc(var(--type-base-px) / var(--type-ratio-neg))) * var(--type-unit));
  --rhythm: calc(var(--type-base) + var(--m) * var(--type-unit) / pow(2, var(--n)));
  --grid-gap: var(--space-sibling);
  --gutter-x: calc(var(--type-base) * pow(var(--type-ratio), 3));
  --section-cap: calc(5 * var(--rhythm));
  --section-y: calc(var(--type-base) * pow(var(--type-ratio), 6));
  --space-section: min(var(--section-y), calc(5 * var(--rhythm)));
${sharedLayoutStepsCss}`;

  const denseDensityVars = `  --mp: ${M / 3};
  --ctrl-xs: ${CONTROL_HEIGHTS.dense.xs}px;
  --ctrl-chip: ${CONTROL_HEIGHTS.dense.chip}px;
  --ctrl-row: ${ROW_HEIGHTS.dense}px;
  --ctrl-sm: ${CONTROL_HEIGHTS.dense.sm}px;
  --ctrl-md: ${CONTROL_HEIGHTS.dense.md}px;
  --ctrl-lg: ${CONTROL_HEIGHTS.dense.lg}px;
  --touch-min: ${TOUCH_MIN_PX}px;
  --precision-min: ${PRECISION_MIN_PX}px;
  --grid-card-min: ${LAYOUT_LIMITS.denseCardMinCh}ch;
  --type-base-px: calc(var(--m) / 4 / var(--sqrt-gamma) * (1 + var(--body-growth-ratio) * var(--fluid-t)));
  --type-base: calc(var(--type-base-px) * var(--type-unit));
  --type-ratio: calc(pow(var(--gamma), calc((1 + var(--fluid-t)) / 4)));
  --type-ratio-neg: var(--fourth-root-gamma);
  --text-label: calc(max(calc(var(--m) / 5), calc(var(--type-base-px) / var(--type-ratio-neg))) * var(--type-unit));
  --rhythm: calc(var(--type-base) + var(--m) * var(--type-unit) / pow(2, var(--n)));
  --grid-gap: var(--space-sibling);
  --gutter-x: calc(var(--rhythm) * var(--type-ratio));
  --section-cap: calc(3 * var(--rhythm));
  --section-y: calc(var(--rhythm) * pow(var(--type-ratio), 3));
  --space-section: min(var(--section-y), calc(3 * var(--rhythm)));
${sharedLayoutStepsCss}`;

  return `/* ==========================================================================
   Monolith Design Law — Generated CSS Tokens & Component Primitives
   Source: @mozole/monolith-core (do not edit manually; run pnpm run tokens:build)
   ========================================================================== */

:root {
  /* Root Constants (docs/01-axioms/root-constants-and-units.md) */
  --m: ${M};
  --n: ${N};
  --k-superellipse: ${K_SUPERELLIPSE.toFixed(4)};
  --gamma: ${GAMMA.toFixed(5)};
  --sqrt-gamma: ${SQRT_GAMMA.toFixed(5)};
  --fourth-root-gamma: ${FOURTH_ROOT_GAMMA.toFixed(5)};
  --body-growth-ratio: ${BODY_GROWTH_RATIO};
  --corner-scale: calc(1 / var(--gamma));
  --type-unit: calc(1rem / 16);

  /* Pure CSS Cube-Root Fluid Scale Engine (zero JS, docs/01-axioms/adaptation-and-density.md) */
  --fluid-w: tan(atan2(100vw, 1px));
  --fluid-ew: pow(var(--fluid-w), calc(1 / var(--n)));
  --fluid-ew-min: pow(calc(var(--m) * 6), calc(1 / var(--n)));
  --fluid-ew-max: pow(calc(var(--m) * 24), calc(1 / var(--n)));
  --fluid-t: clamp(
    0,
    calc((var(--fluid-ew) - var(--fluid-ew-min)) / (var(--fluid-ew-max) - var(--fluid-ew-min))),
    1
  );

  /* Kinematics & Motion Tokens (docs/03-physics/motion-and-kinematics.md) */
  --dur-micro: ${MOTION_DURATIONS.micro}ms;
  --dur-sm: ${MOTION_DURATIONS.sm}ms;
  --dur-md: ${MOTION_DURATIONS.md}ms;
  --dur-lg: ${MOTION_DURATIONS.lg}ms;
  --ease-n3: ${EASE_N3_CSS};
  --ease-c2: ${EASE_C2_CSS};
  --popup-settle: ${M / 15}px;
  --popup-settle-compact: ${M / 30}px;
  --modal-settle: ${(2 * M) / 15}px;

  /* Stacking Z-Index Contract (docs/06-patterns/navigation-and-orientation.md) */
  --z-sticky: ${Z_INDEX.sticky};
  --z-header: ${Z_INDEX.header};
  --z-drawer: ${Z_INDEX.drawer};
  --z-modal: ${Z_INDEX.modal};
  --z-toast: ${Z_INDEX.toast};

  /* Root Neutral Anchors & Accent 100-900 Ramp (OKLCH Chroma Envelope, docs/03-physics/color-and-perception.md) */
  --color-dark-1: ${SURFACE_COLORS.dark[1]};
  --color-dark-2: ${SURFACE_COLORS.dark[2]};
  --color-dark-3: ${SURFACE_COLORS.dark[3]};
  --color-light-1: ${SURFACE_COLORS.light[1]};
  --color-light-2: ${SURFACE_COLORS.light[2]};
  --color-light-3: ${SURFACE_COLORS.light[3]};
${accentVars}

  /* Interaction Rules (docs/05-communication/states-and-affordances.md) */
  --focus-ring-width: ${INTERACTION_STATES.focusRingWidthPx}px;
  --focus-ring-offset: ${INTERACTION_STATES.focusRingOffsetPx}px;
  --disabled-opacity: ${Number(INTERACTION_STATES.disabledOpacity.toFixed(6))};

  /* Semantic status base hues (OKLCH — inherited symmetrically by dark and light themes) */
  --status-success: oklch(${STATUS_COLORS.success.l.toFixed(4)} ${STATUS_COLORS.success.c.toFixed(4)} ${STATUS_COLORS.success.h});
  --status-warning: oklch(${STATUS_COLORS.warning.l.toFixed(4)} ${STATUS_COLORS.warning.c.toFixed(4)} ${STATUS_COLORS.warning.h});
  --status-danger: oklch(${STATUS_COLORS.danger.l.toFixed(4)} ${STATUS_COLORS.danger.c.toFixed(4)} ${STATUS_COLORS.danger.h});

  /* Default Profile: Editorial + Dark Polarity */
${editorialDensityVars}

${darkThemeVars}
}

/* Optional --z-base offset across all five named spatial stacking tiers */
body,
[data-monolith-root],
[data-theme] {
  --z-sticky: calc(var(--z-base, 0) + ${Z_INDEX.sticky});
  --z-header: calc(var(--z-base, 0) + ${Z_INDEX.header});
  --z-drawer: calc(var(--z-base, 0) + ${Z_INDEX.drawer});
  --z-modal: calc(var(--z-base, 0) + ${Z_INDEX.modal});
  --z-toast: calc(var(--z-base, 0) + ${Z_INDEX.toast});
}

[data-theme="dark"] {
${darkThemeVars}
}

[data-theme="light"] {
  --surface-1: var(--color-light-1);
  --surface-2: var(--color-light-2);
  --surface-3: var(--color-light-3);
  --ink-primary: var(--color-dark-1);
  --ink-secondary: color-mix(in oklab, var(--color-dark-1) 74%, var(--color-light-1));
  --ink-muted: color-mix(in oklab, var(--color-dark-1) 59%, var(--color-light-1));
  --ink-muted-on-surface-3-hover: var(--ink-secondary);
  --border-subtle: color-mix(in oklab, var(--color-dark-1) ${lightBorders.subtle}%, transparent);
  --border-strong: color-mix(in oklab, var(--color-dark-1) ${lightBorders.control}%, transparent);
  --border-hover: color-mix(in oklab, var(--color-dark-1) ${lightBorders.hover}%, transparent);
  --accent: var(--accent-base, var(--color-accent-500));
  --on-accent: ${accentResolved.onAccent};
  --accent-focus: ${accentResolved.lightFocus};
  --accent-indicator: ${accentResolved.lightIndicator};

  /* Interactive OKLCH lightness shifts (docs/05-communication/states-and-affordances.md — Light) */
  --hover-delta-l: ${Number(INTERACTION_STATES.hoverDeltaL.light.toFixed(6))};
  --active-delta-l: ${Number(INTERACTION_STATES.activeDeltaL.light.toFixed(6))};
  --accent-hover: ${lightAccentStates.hoverPreservedStandard ? 'oklch(from var(--accent) calc(l + var(--hover-delta-l)) c h)' : lightAccentStates.hoverHex};
  --accent-active: ${lightAccentStates.activePreservedStandard ? 'oklch(from var(--accent) calc(l + var(--active-delta-l)) c h)' : lightAccentStates.activeHex};
  --surface-2-hover: oklch(from var(--surface-2) calc(l + var(--hover-delta-l)) c h);
  --surface-2-active: oklch(from var(--surface-2) calc(l + var(--active-delta-l)) c h);
  --surface-3-hover: oklch(from var(--surface-3) calc(l + var(--hover-delta-l)) c h);
  --surface-3-active: oklch(from var(--surface-3) calc(l + var(--active-delta-l)) c h);

  --glass-frost-bg: color-mix(in oklab, var(--color-light-1) ${GLASS_CONFIG.frostedLightAlpha}%, transparent);
  --glass-specular-top: rgba(255, 255, 255, ${SPECULAR_RIM_ALPHA});
  --glass-specular-bottom: rgba(${darkBaseRgb.r}, ${darkBaseRgb.g}, ${darkBaseRgb.b}, ${SPECULAR_BASE_ALPHA});

  --on-danger: ${onDanger};
  --danger-hover: ${lightDangerStates.hoverPreservedStandard ? 'oklch(from var(--status-danger) calc(l + var(--hover-delta-l)) c h)' : lightDangerStates.hoverHex};
  --danger-active: ${lightDangerStates.activePreservedStandard ? 'oklch(from var(--status-danger) calc(l + var(--active-delta-l)) c h)' : lightDangerStates.activeHex};
${formatStatusRoleVars('success', lightStatus.success, 'light')}
${formatStatusRoleVars('warning', lightStatus.warning, 'light')}
${formatStatusRoleVars('danger', lightStatus.danger, 'light')}

  /* OKLCH Data Visualization Categorical Palette (docs/06-patterns/data-visualization.md) */
${formatChartPaletteVars('light')}

  --scrim-c2: ${buildScrimGradient(ROOT_COLORS.light)};

  --shadow-1: ${formatElevationCss(1, 'light')};
  --shadow-2: ${formatElevationCss(2, 'light')};
  --shadow-3: ${formatElevationCss(3, 'light')};
  --shadow-4: ${formatElevationCss(4, 'light')};
}

[data-density="editorial"] {
${editorialDensityVars}
}

[data-density="dense"] {
${denseDensityVars}
}

/* Container-width (100cqw) fluid progress for Region/Section/Split/Grid ownership shells.
   .monolith-container establishes the query container (in @layer components); child shells
   (.monolith-container-inner / .monolith-container-tracks) evaluate 100cqw against that container's
   own inline size while preserving non-fluid overrides (--grid-card-min, --panel-*, --measure-*). */
.monolith-container {
  --fluid-w: tan(atan2(100cqw, 1px));
  --fluid-ew: pow(var(--fluid-w), calc(1 / var(--n)));
  --fluid-t: clamp(
    0,
    calc((var(--fluid-ew) - var(--fluid-ew-min)) / (var(--fluid-ew-max) - var(--fluid-ew-min))),
    1
  );
${editorialDensityVars}
}

.monolith-container-inner,
.monolith-container-tracks {
  --fluid-w: tan(atan2(100cqw, 1px));
  --fluid-ew: pow(var(--fluid-w), calc(1 / var(--n)));
  --fluid-t: clamp(
    0,
    calc((var(--fluid-ew) - var(--fluid-ew-min)) / (var(--fluid-ew-max) - var(--fluid-ew-min))),
    1
  );
${editorialContainerFluidVars}
}

/* Fallback for browsers without CSS scoping (Firefox ESR, Safari < 17.4) */
[data-density="dense"].monolith-container,
[data-density="dense"] .monolith-container {
${denseDensityVars}
}

[data-density="dense"].monolith-container-inner,
[data-density="dense"] .monolith-container-inner,
[data-density="dense"].monolith-container-tracks,
[data-density="dense"] .monolith-container-tracks {
${denseContainerFluidVars}
}

@scope ([data-density="editorial"]) to ([data-density="dense"]) {
  /* Resolve container density from the nearest [data-density] ancestor (or self)
     so arbitrarily nested Editorial -> Dense -> Editorial subtrees stay accurate. */
  :scope.monolith-container,
  :scope .monolith-container {
${editorialDensityVars}
  }
  :scope.monolith-container-inner,
  :scope .monolith-container-inner,
  :scope.monolith-container-tracks,
  :scope .monolith-container-tracks {
${editorialContainerFluidVars}
  }
}

@scope ([data-density="dense"]) to ([data-density="editorial"]) {
  :scope.monolith-container,
  :scope .monolith-container {
${denseDensityVars}
  }
  :scope.monolith-container-inner,
  :scope .monolith-container-inner,
  :scope.monolith-container-tracks,
  :scope .monolith-container-tracks {
${denseContainerFluidVars}
  }
}

@keyframes monolith-squircle-orbit {
  from {
    stroke-dashoffset: 0;
  }
  to {
    stroke-dashoffset: -100;
  }
}

@keyframes monolith-marquee-scroll {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(-50%, 0, 0);
  }
}

@keyframes monolith-wheel-item {
  0% {
    transform: perspective(var(--wheel-perspective)) rotateX(calc(var(--wheel-facet) * -2));
    opacity: 0;
  }
  25% {
    transform: perspective(var(--wheel-perspective)) rotateX(calc(var(--wheel-facet) * -1));
    opacity: 0.5;
  }
  50% {
    transform: perspective(var(--wheel-perspective)) rotateX(0deg);
    opacity: 1;
  }
  75% {
    transform: perspective(var(--wheel-perspective)) rotateX(var(--wheel-facet));
    opacity: 0.5;
  }
  100% {
    transform: perspective(var(--wheel-perspective)) rotateX(calc(var(--wheel-facet) * 2));
    opacity: 0;
  }
}

@keyframes monolith-marquee-scroll-rtl {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(50%, 0, 0);
  }
}

@layer theme {
  :root {
    --font-sans: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    --font-display: var(--font-sans);
    --font-serif: ui-serif, Georgia, Cambria, "Times New Roman", Times, serif;
    --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  }
}

@layer components {
  /* Container query ownership & fluid base typography (layered so Tailwind utilities win) */
  .monolith-container {
    container-type: inline-size;
  }
  .monolith-container,
  .monolith-container-inner,
  .monolith-container-tracks {
    font-size: var(--type-base);
  }

  /* Default popup & control interior padding driven by --monolith-popup-pad* custom properties */
  .monolith-popup-pad {
    padding: var(--monolith-popup-pad);
  }
  .monolith-popup-pad-x {
    padding-inline: var(--monolith-popup-pad-x);
  }
  .monolith-popup-pad-y {
    padding-block: var(--monolith-popup-pad-y);
  }

  /* Superellipse corners and circular fallback (full and directional) */
  .monolith-shape {
    border-radius: calc(var(--r, 16px) * var(--corner-scale));
  }
  .monolith-shape-l {
    border-start-start-radius: calc(var(--r, 16px) * var(--corner-scale));
    border-end-start-radius: calc(var(--r, 16px) * var(--corner-scale));
  }
  .monolith-shape-r {
    border-start-end-radius: calc(var(--r, 16px) * var(--corner-scale));
    border-end-end-radius: calc(var(--r, 16px) * var(--corner-scale));
  }
  .monolith-shape-t {
    border-top-left-radius: calc(var(--r, 16px) * var(--corner-scale));
    border-top-right-radius: calc(var(--r, 16px) * var(--corner-scale));
  }
  .monolith-shape-b {
    border-bottom-left-radius: calc(var(--r, 16px) * var(--corner-scale));
    border-bottom-right-radius: calc(var(--r, 16px) * var(--corner-scale));
  }

  /* Optical cap-height trim for compact labels and controls */
  .monolith-cap-trim {
    text-box-trim: trim-both;
    text-box-edge: cap alphabetic;
  }

  /* Compact single-label equal-width tile strip (6 -> 3 -> 2, container-local) */
  .monolith-tile-strip-host {
    container-type: inline-size;
  }
  .monolith-tile-strip {
    display: grid;
    gap: var(--tile-strip-gap, var(--space-snug));
    grid-template-columns: repeat(min(2, var(--tile-strip-cols, 6)), minmax(0, 1fr));
  }
  @container (min-width: ${7 * M}px) {
    .monolith-tile-strip {
      grid-template-columns: repeat(min(3, var(--tile-strip-cols, 6)), minmax(0, 1fr));
    }
  }
  @container (min-width: ${10 * M}px) {
    .monolith-tile-strip {
      grid-template-columns: repeat(var(--tile-strip-cols, 6), minmax(0, 1fr));
    }
  }

  /* Continuous horizontal marquee stream (WCAG 2.2.2 pause-on-hover/focus/toggle) */
  .monolith-marquee-viewport {
    overflow: hidden;
  }
  .monolith-marquee-fade {
    -webkit-mask-image: linear-gradient(to right, transparent, black 12%, black 88%, transparent);
    mask-image: linear-gradient(to right, transparent, black 12%, black 88%, transparent);
  }
  @media (min-width: 40rem) {
    .monolith-marquee-fade {
      -webkit-mask-image: linear-gradient(to right, transparent, black 7%, black 93%, transparent);
      mask-image: linear-gradient(to right, transparent, black 7%, black 93%, transparent);
    }
  }
  .monolith-marquee-track {
    display: flex;
    width: max-content;
    animation: monolith-marquee-scroll var(--marquee-dur, 45s) linear infinite;
  }
  .monolith-marquee-track:dir(rtl) {
    animation-name: monolith-marquee-scroll-rtl;
  }
  .monolith-marquee-track[data-direction="reverse"] {
    animation-direction: reverse;
  }
  .monolith-marquee-group {
    display: flex;
    flex-shrink: 0;
    align-items: stretch;
    gap: var(--marquee-gap, var(--space-sibling));
    padding-inline-end: var(--marquee-gap, var(--space-sibling));
  }
  .monolith-marquee-wrap[data-pause-on-hover="true"]:hover .monolith-marquee-track,
  .monolith-marquee-wrap:focus-within .monolith-marquee-track,
  .monolith-marquee-wrap[data-paused="true"] .monolith-marquee-track {
    animation-play-state: paused;
  }

  /* Scrollbar contract: with scrollbars="monolith" no native bar is painted anywhere except
     subtrees marked data-native-scrollbar; the host or a ScrollArea draws the track. A consumer
     rule outside the layer overrides it. */
  html[data-scrollbars="monolith"],
  html[data-scrollbars="monolith"] :not([data-native-scrollbar]):not([data-native-scrollbar] *) {
    scrollbar-width: none;
  }
  html[data-scrollbars="monolith"]::-webkit-scrollbar,
  html[data-scrollbars="monolith"] :not([data-native-scrollbar]):not([data-native-scrollbar] *)::-webkit-scrollbar {
    display: none;
  }

  /* Wheel dial: rows tilt away from the center band like facets of a cylinder (scroll-linked). */
  .monolith-wheel {
    --wheel-facet: 40deg;
    --wheel-perspective: calc(var(--wheel-row) * 6);
    --wheel-col: calc(var(--wheel-row) * 2);
  }
  @supports (animation-timeline: view()) {
    .monolith-wheel-item {
      animation: monolith-wheel-item linear both;
      animation-timeline: view(block);
      animation-range: cover 0% cover 100%;
    }
  }

  /* Region and reading-measure containers (docs/02-mathematics/composition-and-grids.md) */
  .monolith-region {
    width: 100%;
    max-width: var(--region-max, 132ch);
    margin-inline: auto;
    padding-inline: var(--space-gutter);
    padding-block: var(--space-section);
  }
  .monolith-prose {
    max-width: var(--measure-max, 72ch);
  }

  /* Intrinsic 4-column max auto-fit grid (docs/02-mathematics/composition-and-grids.md) */
  .monolith-grid {
    display: grid;
    gap: var(--grid-gap, var(--space-sibling));
    grid-template-columns: repeat(
      auto-fit,
      minmax(
        min(100%, max(var(--grid-card-min), calc((100% - 3 * var(--grid-gap, var(--space-sibling))) / 4))),
        1fr
      )
    );
  }

  /* Asymmetric gamma : 1 layout (docs/02-mathematics/composition-and-grids.md) */
  .monolith-asymmetric {
    display: flex;
    flex-wrap: wrap;
    --split-gap: calc(var(--grid-gap, var(--space-sibling)) * var(--gamma));
    gap: var(--split-gap);
    --split-unit: calc((100% - var(--split-gap)) / (1 + var(--gamma)));
  }
  .monolith-asymmetric-main {
    flex: var(--gamma) 1 0px;
    min-width: min(100%, max(var(--pane-min, var(--split-main-min, 38ch)), calc(var(--split-unit) * var(--gamma))));
  }
  .monolith-asymmetric-side {
    flex: 1 1 0px;
    min-width: min(100%, max(var(--pane-min, var(--split-side-min, 28ch)), var(--split-unit)));
  }

  @media (pointer: fine) {
    /* Precision-pointer hit-area floor (2M/5 = 24u, WCAG 2.2 SC 2.5.8): expands compact
       visual controls to at least --precision-min on both axes without altering layout box. */
    .monolith-hit-area {
      position: relative;
    }
    .monolith-hit-area::before {
      content: "";
      position: absolute;
      inset: min(0px, calc((var(--precision-min, ${PRECISION_MIN_PX}px) - 100%) / -2));
      border-radius: inherit;
      pointer-events: inherit;
    }
  }

  @media (pointer: coarse), (any-pointer: coarse) {
    .monolith-touch-target {
      min-height: var(--touch-min, 44px);
    }
    /* Coarse-pointer hit area (docs/04-human/pointing-and-motor-control.md): expands narrow
       axes to var(--touch-min) without shrinking wider visual boxes or changing layout footprint.
       Uses ::before so .monolith-focusable and .monolith-focus-directional retain ::after. */
    .monolith-hit-area {
      position: relative;
    }
    .monolith-hit-area::before {
      content: "";
      position: absolute;
      inset: min(0px, calc((var(--touch-min, ${TOUCH_MIN_PX}px) - 100%) / -2));
      border-radius: inherit;
      /* inherit: keeps disabled/pending pointer-events: none hosts non-interactive. */
      pointer-events: inherit;
    }
  }

  @media (pointer: coarse) {
    [data-slot="cluster"] {
      gap: var(--cluster-coarse-gap, max(var(--cluster-gap, var(--space-level-2)), calc(var(--touch-min) - var(--ctrl-xs) + var(--space-hairline)))) !important;
      flex-wrap: wrap;
    }
  }

  /* Dense & secondary Bouma tracking (docs/02-mathematics/typography-and-reading.md) */
  .text-\\[length\\:calc\\(12\\.59\\*var\\(--type-unit\\,1px\\)\\)\\] {
    letter-spacing: ${((M / 4 / 12.59 - 1) * INV_CUBIC_QUANTUM).toFixed(5)}em;
  }
  .text-\\[length\\:calc\\(12\\*var\\(--type-unit\\,1px\\)\\)\\] {
    letter-spacing: ${((M / 4 / 12 - 1) * INV_CUBIC_QUANTUM).toFixed(5)}em;
  }

  /* Script tracking (typography §CJK/Arabic): a negative tracking that balances Latin Bouma
     breaks joining/complex scripts and crowds CJK glyphs, so letter-spacing is reset to zero
     for elements whose effective language matches one of these scripts. Wrapping in :where()
     and omitting redundant universal descendant selectors preserves embedded Latin spans and avoids
     ancestor-chain universal matching during style recalculation. */
  :where(
    :lang(ar),
    :lang(fa),
    :lang(ur),
    :lang(ps),
    :lang(he),
    :lang(hi),
    :lang(bn),
    :lang(th),
    :lang(ta),
    :lang(ml),
    :lang(my),
    :lang(km),
    :lang(zh),
    :lang(ja),
    :lang(ko)
  ) {
    letter-spacing: 0 !important;
  }

  /* Clear Optical Glass (docs/03-physics/light-materials-and-elevation.md) — zero artificial tint */
  .glass-meniscus {
    --blur-glass: ${GLASS_CONFIG.fallbackClearBlurPx}px;
    background-color: transparent;
    background-clip: border-box;
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    -webkit-backdrop-filter: blur(var(--blur-glass));
    backdrop-filter: blur(var(--blur-glass));
    box-shadow:
      inset 0 1px 1px var(--glass-specular-top),
      inset 0 -1px 1px var(--glass-specular-bottom),
      var(--glass-elevation, var(--shadow-2));
    transition:
      color var(--dur-micro) var(--ease-n3),
      border-color var(--dur-micro) var(--ease-n3);
  }

  /* Frosted Readability Glass (docs/03-physics/light-materials-and-elevation.md) — polarity frost veil */
  .glass-meniscus-frosted {
    --blur-glass-frosted: ${GLASS_CONFIG.fallbackFrostedBlurPx}px;
    background-color: var(--glass-frost-bg);
    background-clip: border-box;
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    -webkit-backdrop-filter: blur(var(--blur-glass-frosted));
    backdrop-filter: blur(var(--blur-glass-frosted));
    box-shadow:
      inset 0 1px 1px var(--glass-specular-top),
      inset 0 -1px 1px var(--glass-specular-bottom),
      var(--glass-elevation, var(--shadow-2));
    transition:
      color var(--dur-micro) var(--ease-n3),
      border-color var(--dur-micro) var(--ease-n3);
  }

  /* Stepped-down opaque surface for nested overlays per Single-Active Frosted Glass Law */
  .monolith-surface-stepped {
    background-color: var(--surface-3);
    background-clip: border-box;
    color: var(--ink-primary);
    border: 1px solid var(--border-strong);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
    box-shadow: var(--glass-elevation, var(--shadow-2));
    transition:
      color var(--dur-micro) var(--ease-n3),
      border-color var(--dur-micro) var(--ease-n3);
  }

  /* Outward Superellipse Focus Ring (R_focus = R_el + γ * offset, docs/04-human/universal-accessibility.md)
     Preserves elevation shadows with transparent offset and maintains 45° diagonal parity. */
  .monolith-focusable {
    position: relative;
    outline: none;
  }
  .monolith-focusable:not(input):not(textarea):focus-visible::after {
    content: "";
    position: absolute;
    inset: calc(-1 * (var(--focus-ring-offset) + var(--focus-ring-width)));
    border: var(--focus-ring-width) solid var(--accent-focus);
    border-radius: calc(
      (var(--r, 16px) + var(--gamma) * var(--focus-ring-offset)) * var(--corner-scale) + var(--focus-ring-width)
    );
    pointer-events: none;
    z-index: 2;
  }
  select.monolith-focusable:focus-visible::after {
    content: none;
  }
  .monolith-focusable.rounded-full:not(input):not(textarea):focus-visible::after {
    border-radius: 9999px;
  }
  /* Native outline fallback for replaced controls and overflow-clipped containers */
  .monolith-focusable-outline {
    outline: none;
  }
  input.monolith-focusable:focus-visible,
  textarea.monolith-focusable:focus-visible,
  select.monolith-focusable:focus-visible,
  .monolith-focusable-outline:focus-visible {
    outline: var(--focus-ring-width) solid var(--accent-focus);
    outline-offset: var(--focus-ring-offset);
  }
  /* Slider thumb: micro settle on step changes and release */
  .monolith-slider-thumb {
    transition:
      inset-inline-start var(--dur-micro) var(--ease-n3),
      inset-block-start var(--dur-micro) var(--ease-n3),
      inset-block-end var(--dur-micro) var(--ease-n3),
      top var(--dur-micro) var(--ease-n3),
      bottom var(--dur-micro) var(--ease-n3),
      scale var(--dur-micro) var(--ease-n3),
      transform var(--dur-micro) var(--ease-n3);
  }
  .monolith-slider-indicator {
    transition:
      width var(--dur-micro) var(--ease-n3),
      height var(--dur-micro) var(--ease-n3),
      inset-inline-start var(--dur-micro) var(--ease-n3),
      inset-block-start var(--dur-micro) var(--ease-n3),
      inset-block-end var(--dur-micro) var(--ease-n3),
      top var(--dur-micro) var(--ease-n3),
      bottom var(--dur-micro) var(--ease-n3);
  }
  /* Direct manipulation: while the pointer is down the fill and the thumb track the finger
     exactly. Any transition here is a lag between the finger and the surface, which the
     document forbids inside 30 ms. Only the scale keeps its micro fade. */
  .monolith-slider-root[data-dragging] .monolith-slider-indicator {
    transition-duration: 0ms;
  }
  .monolith-slider-thumb[data-dragging],
  .monolith-slider-root[data-dragging] .monolith-slider-thumb {
    transition:
      inset-inline-start 0ms linear,
      top 0ms linear,
      bottom 0ms linear,
      inset-block-start 0ms linear,
      inset-block-end 0ms linear,
      transform 0ms linear,
      scale var(--dur-micro) var(--ease-n3);
  }
  /* Tree rows animate height and corners smoothly on expand/collapse (dur-md cadence) */
  .monolith-tree-row {
    transition:
      color var(--dur-micro) var(--ease-n3),
      background-color var(--dur-micro) var(--ease-n3),
      height var(--dur-md) var(--ease-n3),
      border-radius var(--dur-md) var(--ease-n3),
      opacity var(--dur-md) var(--ease-n3);
  }
  /* Invalid fields and destructive actions resolve focus contours to Surface 3 APCA danger ink */
  .monolith-focusable[aria-invalid="true"]:not(input):not(textarea):focus-visible::after,
  .monolith-focusable[data-variant="destructive"]:not(input):not(textarea):focus-visible::after,
  .monolith-focusable[data-destructive]:not(input):not(textarea):focus-visible::after {
    border-color: var(--status-danger-ink);
  }
  input.monolith-focusable[aria-invalid="true"]:focus-visible,
  textarea.monolith-focusable[aria-invalid="true"]:focus-visible,
  select.monolith-focusable[aria-invalid="true"]:focus-visible,
  .monolith-focusable-outline[aria-invalid="true"]:focus-visible,
  .monolith-focusable-outline[data-variant="destructive"]:focus-visible,
  .monolith-focusable-outline[data-destructive]:focus-visible {
    outline-color: var(--status-danger-ink);
  }
  .monolith-focusable-inset {
    position: relative;
    outline: none;
  }
  .monolith-focusable-inset:focus-visible::after {
    content: "";
    position: absolute;
    inset: var(--focus-ring-offset, 2px);
    border: var(--focus-ring-width) solid var(--accent-focus);
    border-radius: max(
      0px,
      calc((var(--r, 16px) - var(--gamma) * var(--focus-ring-offset, 2px)) * var(--corner-scale) - var(--focus-inset-border, 0px))
    );
    pointer-events: none;
    z-index: 2;
  }
  .monolith-focusable-inset[aria-invalid="true"]:focus-visible::after,
  .monolith-focusable-inset[data-variant="destructive"]:focus-visible::after,
  .monolith-focusable-inset[data-destructive]:focus-visible::after {
    border-color: var(--status-danger-ink);
  }

  /* Inset Superellipse Focus & Highlight Contour (docs/04-human/universal-accessibility.md)
     Traces the element's own --r superellipse boundary inward without side bars. */
  .monolith-focus-directional {
    position: relative;
    outline: none;
  }
  .monolith-focus-directional::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: calc(var(--r, 12px) * var(--corner-scale));
    border: 1px solid transparent;
    pointer-events: none;
    z-index: 2;
    opacity: 0;
    transition:
      opacity var(--dur-micro) var(--ease-n3),
      border-color var(--dur-micro) var(--ease-n3),
      box-shadow var(--dur-micro) var(--ease-n3);
  }
  .monolith-focus-directional:where(:not([data-focus-side])):where([data-highlighted], [data-active]) {
    background-color: color-mix(in oklab, var(--accent) 12.5%, var(--surface-3));
  }
  .monolith-focus-directional:where(:not([data-focus-side])):where([data-highlighted], [data-active])::after {
    opacity: 1;
    border-color: color-mix(in oklab, var(--accent-focus) 50%, transparent);
  }
  .monolith-focus-directional[data-destructive][data-highlighted] {
    background-color: var(--status-danger-bg);
  }
  .monolith-focus-directional[data-destructive][data-highlighted]::after {
    opacity: 1;
    border-color: var(--status-danger-border);
  }
  .monolith-focus-directional:focus-visible::after {
    opacity: 1;
    border-color: var(--accent-focus);
    box-shadow: inset 0 0 0 1px var(--accent-focus);
    /* Zero-Ramp Focus Law: the contour appears instantly, never fading in. */
    transition: none;
  }
  .monolith-focus-directional[data-destructive]:focus-visible::after {
    opacity: 1;
    border-color: var(--status-danger-ink);
    box-shadow: inset 0 0 0 1px var(--status-danger-ink);
    transition: none;
  }

  /* Unified Overlay & Popup Motion Primitives */
  .monolith-popup-motion {
    transform-origin: var(--transform-origin);
    transition-property: translate, transform;
    transition-duration: var(--dur-md);
    transition-timing-function: var(--ease-n3);
  }
  .monolith-popup-motion[data-slot="navigation-menu-viewport"] {
    transition-property: width, height, translate, transform;
    transition-duration: var(--dur-md);
    transition-timing-function: var(--ease-c2), var(--ease-c2), var(--ease-n3), var(--ease-n3);
  }
  .monolith-popup-motion[data-starting-style],
  .monolith-popup-motion[data-side="bottom"][data-starting-style],
  .monolith-popup-motion[data-placement="bottom"][data-starting-style] {
    translate: 0 calc(-1 * var(--popup-settle, 4px));
  }
  .monolith-popup-motion[data-side="top"][data-starting-style],
  .monolith-popup-motion[data-placement="top"][data-starting-style] {
    translate: 0 var(--popup-settle, 4px);
  }
  .monolith-popup-motion[data-side="right"][data-starting-style] {
    translate: calc(-1 * var(--popup-settle, 4px)) 0;
  }
  .monolith-popup-motion[data-side="left"][data-starting-style] {
    translate: var(--popup-settle, 4px) 0;
  }
  .monolith-popup-motion[data-side="inline-end"][data-starting-style] {
    translate: calc(-1 * var(--popup-settle, 4px)) 0;
  }
  /* :dir() reflects the nearest dir ancestor, so a local ltr subtree inside
     an rtl document keeps the generic (ltr) settle instead of matching a
     distant [dir="rtl"] ancestor. Portal scopes stamp the resolved dir. */
  .monolith-popup-motion[data-side="inline-end"][data-starting-style]:dir(rtl) {
    translate: var(--popup-settle, 4px) 0;
  }
  .monolith-popup-motion[data-side="inline-start"][data-starting-style] {
    translate: var(--popup-settle, 4px) 0;
  }
  .monolith-popup-motion[data-side="inline-start"][data-starting-style]:dir(rtl) {
    translate: calc(-1 * var(--popup-settle, 4px)) 0;
  }

  .monolith-modal-motion {
    transition-property: translate, transform, opacity;
    transition-duration: var(--dur-lg);
    transition-timing-function: var(--ease-n3);
  }
  .monolith-modal-motion[data-starting-style] {
    translate: 0 var(--modal-settle, 8px);
    opacity: 1;
  }
  .monolith-modal-motion[data-origin="top"][data-starting-style] {
    translate: 0 calc(-1 * var(--modal-settle, 8px));
    opacity: 1;
  }
  .monolith-modal-motion[data-ending-style] {
    translate: 0 var(--modal-settle, 8px);
    opacity: 0;
    pointer-events: none;
  }
  .monolith-modal-motion[data-origin="top"][data-ending-style] {
    translate: 0 calc(-1 * var(--modal-settle, 8px));
    opacity: 0;
    pointer-events: none;
  }

  .monolith-drawer-motion {
    transition-property: translate;
    transition-duration: var(--dur-md);
    transition-timing-function: var(--ease-n3);
  }
  .monolith-drawer-motion[data-ending-style] {
    pointer-events: none;
  }

  .monolith-toast-motion {
    transition-property: translate, transform;
    transition-duration: var(--dur-md);
    transition-timing-function: var(--ease-n3);
  }
  .monolith-toast-motion[data-starting-style],
  .monolith-toast-motion[data-placement^="bottom"][data-starting-style] {
    translate: 0 var(--modal-settle, 8px);
  }
  .monolith-toast-motion[data-placement^="top"][data-starting-style] {
    translate: 0 calc(-1 * var(--modal-settle, 8px));
  }
}

@supports (corner-shape: superellipse(1.585)) {
  :root {
    --corner-scale: 1;
  }
  @layer components {
    .monolith-shape,
    .monolith-shape-l,
    .monolith-shape-r,
    .monolith-shape-t,
    .monolith-shape-b,
    .monolith-focusable:not(input):not(textarea):not(.rounded-full):focus-visible::after,
    .monolith-focusable-inset:focus-visible::after,
    .monolith-focus-directional::after {
      corner-shape: superellipse(1.585);
    }

    /* Chromium 139+: single-pass cubic meniscus refraction with zero artificial tint;
       activates only when <MeniscusGlassFilter /> is mounted so pure-CSS consumers keep blur(). */
    html[data-monolith-glass-filter="ready"] .glass-meniscus:not([data-glass-refract="off"]) {
      background-color: transparent;
      -webkit-backdrop-filter:
        url(#monolith-meniscus-refract)
        blur(${GLASS_CONFIG.clearBlurPx}px);
      backdrop-filter:
        url(#monolith-meniscus-refract)
        blur(${GLASS_CONFIG.clearBlurPx}px);
    }

    /* Frosted readability glass: pre-soften backdrop + cubic meniscus refraction + 2px post-blur */
    html[data-monolith-glass-filter="ready"] .glass-meniscus-frosted:not([data-glass-refract="off"]) {
      background-color: var(--glass-frost-bg);
      -webkit-backdrop-filter:
        blur(${GLASS_CONFIG.frostedPreBlurPx}px)
        url(#monolith-meniscus-refract)
        blur(${GLASS_CONFIG.frostedPostBlurPx}px);
      backdrop-filter:
        blur(${GLASS_CONFIG.frostedPreBlurPx}px)
        url(#monolith-meniscus-refract)
        blur(${GLASS_CONFIG.frostedPostBlurPx}px);
    }
  }
}

${buildPrefersContrastLayer(accentResolved)}

@media (prefers-reduced-transparency: reduce) {
  :root,
  [data-theme="dark"],
  [data-theme="light"] {
    --glass-frost-bg: var(--surface-2);
  }
  @layer components {
    .glass-meniscus,
    .glass-meniscus-frosted,
    html[data-monolith-glass-filter="ready"] .glass-meniscus:not([data-glass-refract="off"]),
    html[data-monolith-glass-filter="ready"] .glass-meniscus-frosted:not([data-glass-refract="off"]) {
      background-color: var(--surface-2);
      -webkit-backdrop-filter: none;
      backdrop-filter: none;
    }
  }
}

/* Explicit reduced-transparency opt-in (for browsers without prefers-reduced-transparency, e.g. Firefox) */
:root[data-reduced-transparency="true"],
[data-reduced-transparency="true"],
[data-reduced-transparency="true"][data-theme="dark"],
[data-reduced-transparency="true"][data-theme="light"],
[data-reduced-transparency="true"] [data-theme="dark"],
[data-reduced-transparency="true"] [data-theme="light"] {
  --glass-frost-bg: var(--surface-2);
}
@layer components {
  [data-reduced-transparency="true"] .glass-meniscus,
  [data-reduced-transparency="true"] .glass-meniscus-frosted,
  [data-reduced-transparency="true"].glass-meniscus,
  [data-reduced-transparency="true"].glass-meniscus-frosted,
  html[data-monolith-glass-filter="ready"][data-reduced-transparency="true"] .glass-meniscus:not([data-glass-refract="off"]),
  html[data-monolith-glass-filter="ready"][data-reduced-transparency="true"] .glass-meniscus-frosted:not([data-glass-refract="off"]),
  html[data-monolith-glass-filter="ready"] [data-reduced-transparency="true"] .glass-meniscus:not([data-glass-refract="off"]),
  html[data-monolith-glass-filter="ready"] [data-reduced-transparency="true"] .glass-meniscus-frosted:not([data-glass-refract="off"]) {
    background-color: var(--surface-2);
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}

@media (forced-colors: active) {
  @layer components {
    .glass-meniscus,
    .glass-meniscus-frosted,
    .monolith-surface-stepped {
      border-color: CanvasText;
    }
    .monolith-focusable:not(input):not(textarea):focus-visible::after,
    .monolith-focusable[aria-invalid="true"]:not(input):not(textarea):focus-visible::after,
    .monolith-focusable[data-variant="destructive"]:not(input):not(textarea):focus-visible::after,
    .monolith-focusable[data-destructive]:not(input):not(textarea):focus-visible::after,
    .monolith-focusable-inset:focus-visible::after,
    .monolith-focusable-inset[aria-invalid="true"]:focus-visible::after,
    .monolith-focusable-inset[data-variant="destructive"]:focus-visible::after,
    .monolith-focusable-inset[data-destructive]:focus-visible::after {
      border-color: Highlight;
    }
    input.monolith-focusable:focus-visible,
    input.monolith-focusable[aria-invalid="true"]:focus-visible,
    textarea.monolith-focusable:focus-visible,
    textarea.monolith-focusable[aria-invalid="true"]:focus-visible,
    select.monolith-focusable:focus-visible,
    select.monolith-focusable[aria-invalid="true"]:focus-visible,
    .monolith-focusable-outline:focus-visible,
    .monolith-focusable-outline[aria-invalid="true"]:focus-visible,
    .monolith-focusable-outline[data-variant="destructive"]:focus-visible,
    .monolith-focusable-outline[data-destructive]:focus-visible {
      outline: var(--focus-ring-width) solid Highlight;
    }
    .monolith-focus-directional:where([data-highlighted], [data-active])::after,
    .monolith-focus-directional[data-destructive][data-highlighted]::after {
      opacity: 1;
      border: 1px solid Highlight;
    }
    .monolith-focus-directional:focus-visible::after,
    .monolith-focus-directional[data-destructive]:focus-visible::after {
      opacity: 1;
      border: var(--focus-ring-width) solid Highlight;
      transition: none;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --dur-micro: 0.01ms;
    --dur-sm: 0.01ms;
    --dur-md: 0.01ms;
    --dur-lg: 0.01ms;
  }
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
  }
  @layer components {
    .monolith-marquee-track {
      animation: none;
    }
    .monolith-marquee-clone {
      display: none;
    }
    .monolith-wheel-item {
      animation: none;
    }
    .monolith-marquee-group {
      padding-inline-end: 0;
    }
    .monolith-marquee-viewport {
      overflow-x: auto;
      -webkit-mask-image: none;
      mask-image: none;
    }
    .monolith-popup-motion[data-starting-style],
    .monolith-popup-motion[data-ending-style],
    .monolith-popup-motion[data-side][data-starting-style],
    .monolith-popup-motion[data-side][data-ending-style],
    .monolith-popup-motion[data-placement][data-starting-style],
    .monolith-popup-motion[data-placement][data-ending-style],
    .monolith-popup-motion[data-side="inline-end"][data-starting-style]:dir(rtl),
    .monolith-popup-motion[data-side="inline-end"][data-ending-style]:dir(rtl),
    .monolith-popup-motion[data-side="inline-start"][data-starting-style]:dir(rtl),
    .monolith-popup-motion[data-side="inline-start"][data-ending-style]:dir(rtl),
    .monolith-modal-motion[data-starting-style],
    .monolith-modal-motion[data-ending-style],
    .monolith-modal-motion[data-origin][data-starting-style],
    .monolith-modal-motion[data-origin][data-ending-style],
    .monolith-toast-motion[data-starting-style],
    .monolith-toast-motion[data-ending-style],
    .monolith-toast-motion[data-placement][data-starting-style],
    .monolith-toast-motion[data-placement][data-ending-style] {
      translate: none;
      scale: none;
      transition-delay: 0ms;
    }
    .monolith-popup-motion[data-starting-style]:where(*),
    .monolith-popup-motion[data-ending-style]:where(*),
    .monolith-popup-motion[data-side][data-starting-style]:where(*),
    .monolith-popup-motion[data-side][data-ending-style]:where(*),
    .monolith-popup-motion[data-placement][data-starting-style]:where(*),
    .monolith-popup-motion[data-placement][data-ending-style]:where(*),
    .monolith-popup-motion[data-side="inline-end"][data-starting-style]:dir(rtl):where(*),
    .monolith-popup-motion[data-side="inline-end"][data-ending-style]:dir(rtl):where(*),
    .monolith-popup-motion[data-side="inline-start"][data-starting-style]:dir(rtl):where(*),
    .monolith-popup-motion[data-side="inline-start"][data-ending-style]:dir(rtl):where(*),
    .monolith-modal-motion[data-starting-style]:where(*),
    .monolith-modal-motion[data-ending-style]:where(*),
    .monolith-modal-motion[data-origin][data-starting-style]:where(*),
    .monolith-modal-motion[data-origin][data-ending-style]:where(*),
    .monolith-toast-motion[data-starting-style]:where(*),
    .monolith-toast-motion[data-ending-style]:where(*),
    .monolith-toast-motion[data-placement][data-starting-style]:where(*),
    .monolith-toast-motion[data-placement][data-ending-style]:where(*) {
      transform: none;
    }
    .monolith-drawer-motion[data-starting-style],
    .monolith-drawer-motion[data-ending-style],
    .monolith-drawer-motion[data-side][data-starting-style],
    .monolith-drawer-motion[data-side][data-ending-style] {
      translate: none !important;
      scale: none !important;
      transition-delay: 0ms !important;
    }
    .monolith-drawer-motion[data-starting-style]:where(*),
    .monolith-drawer-motion[data-ending-style]:where(*),
    .monolith-drawer-motion[data-side][data-starting-style]:where(*),
    .monolith-drawer-motion[data-side][data-ending-style]:where(*) {
      transform: none !important;
    }
  }
}
`;
}

const isMain = Boolean(
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href,
);

if (isMain) {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const outPath = resolve(__dirname, '../tokens/monolith.css');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, generateMonolithCss(), 'utf8');
  console.log(`Generated ${outPath}`);

  const optimizedMapUri = buildCubicMeniscusMapUri(96, N, GLASS_CONFIG.meniscusThreshold);
  const glassMapOutPath = resolve(__dirname, '../tokens/glass-map.ts');
  writeFileSync(
    glassMapOutPath,
    `// Auto-generated by tokens:build (96x96 cubic meniscus BMP — 0ms runtime CPU)\nexport const STATIC_MENISCUS_MAP_96 = ${JSON.stringify(optimizedMapUri)} as const;\n`,
    'utf8',
  );
  console.log(`Generated ${glassMapOutPath} (${optimizedMapUri.length} chars)`);
}
