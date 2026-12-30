import type { CSSProperties } from 'react';
import {
  CONTROL_HEIGHTS,
  LAYOUT_LIMITS,
  MIN_LABEL_PX,
  VIEWPORT_MAX,
  bentoShellPadding,
  cardPadding,
  typographyStep,
} from '@mozole/monolith-core';
import type { Density, TypographyMetrics } from '@mozole/monolith-core';

export type MonolithCSSProperties = CSSProperties & {
  [key: `--${string}`]: string | number | undefined;
};

export type SurfaceTier = 1 | 2 | 3;
export type ElevationStep = 0 | 1 | 2 | 3 | 4;
export type ControlSize = 'xs' | 'sm' | 'md' | 'lg';
export type BadgeSize = 'xs' | 'chip';
export type CardPaddingPreset = 'none' | 'shell' | 'md' | 'lg';
export type HeadingStep = 1 | 2 | 3 | 4 | 5 | 6;
export type TextVariant = 'body' | 'muted' | 'label';
export type LayoutLevel = 1 | 2 | 3 | 4;
export type LayoutIntensity = 'compact' | 'regular' | 'roomy';
export type LayoutStepName =
  | 'hairline'
  | 'inline'
  | 'micro'
  | 'tight'
  | 'snug'
  | 'sibling'
  | 'loose'
  | 'block'
  | 'gutter'
  | 'section';

const LAYOUT_STEP_TOKENS: Record<LayoutStepName, string> = {
  hairline: 'var(--space-hairline)',
  inline: 'var(--space-inline)',
  micro: 'var(--space-micro)',
  tight: 'var(--space-tight)',
  snug: 'var(--space-snug)',
  sibling: 'var(--space-sibling)',
  loose: 'var(--space-loose)',
  block: 'var(--space-block)',
  gutter: 'var(--space-gutter)',
  section: 'var(--space-section)',
};

const LAYOUT_LEVEL_TOKENS: Record<LayoutLevel, string> = {
  1: 'var(--space-level-1)',
  2: 'var(--space-level-2)',
  3: 'var(--space-level-3)',
  4: 'var(--space-level-4)',
};

const LAYOUT_INTENSITY_FACTOR: Record<LayoutIntensity, number> = {
  compact: 0.75,
  regular: 1,
  roomy: 1.25,
};

const COMPACT_PRECEDING_LEVEL: Partial<Record<LayoutLevel, string>> = {
  2: 'var(--space-micro)',
  3: 'var(--space-sibling)',
  4: 'var(--space-block)',
};

const STEP_TO_LEVEL: Record<LayoutStepName, LayoutLevel> = {
  hairline: 1,
  inline: 1,
  micro: 1,
  tight: 2,
  snug: 2,
  sibling: 2,
  loose: 3,
  block: 3,
  gutter: 4,
  section: 4,
};

export function resolveLayoutSpacingCss(options: {
  step?: LayoutStepName;
  level?: LayoutLevel;
  intensity?: LayoutIntensity;
  fallbackLevel?: LayoutLevel;
}): string {
  const { step, level, intensity = 'regular', fallbackLevel = 2 } = options;
  const baseToken = step
    ? LAYOUT_STEP_TOKENS[step]
    : LAYOUT_LEVEL_TOKENS[level ?? fallbackLevel];
  const factor = LAYOUT_INTENSITY_FACTOR[intensity];
  const resolvedLevel = step ? STEP_TO_LEVEL[step] : (level ?? fallbackLevel);
  const isSectionStep =
    step === 'section' || (step === undefined && resolvedLevel === 4);
  let scaled = factor === 1 ? baseToken : `calc(${baseToken} * ${factor})`;
  // Apply the intensity multiplier first, then enforce the hairline floor and section cap.
  if (factor !== 1 && baseToken === LAYOUT_STEP_TOKENS.hairline) {
    scaled = `max(var(--space-hairline), ${scaled})`;
  }
  if (factor > 1 && isSectionStep) {
    scaled = `min(${scaled}, var(--section-cap))`;
  }
  const floorToken = COMPACT_PRECEDING_LEVEL[resolvedLevel];
  return intensity === 'compact' && floorToken
    ? `max(calc(${floorToken} + var(--space-hairline)), ${scaled})`
    : scaled;
}

export const TIER_BG_CLASSES: Record<SurfaceTier, string> = {
  1: 'bg-[var(--surface-1)] [--surface-ring:var(--surface-1)]',
  2: 'bg-[var(--surface-2)] [--surface-ring:var(--surface-2)]',
  3: 'bg-[var(--surface-3)] [--surface-ring:var(--surface-3)]',
};

export const ELEVATION_SHADOW_CLASSES: Record<ElevationStep, string> = {
  0: '',
  1: 'shadow-[var(--shadow-1)]',
  2: 'shadow-[var(--shadow-2)]',
  3: 'shadow-[var(--shadow-3)]',
  4: 'shadow-[var(--shadow-4)]',
};

export function resolveControlHeight(
  size: ControlSize,
  density: Density,
): number {
  return CONTROL_HEIGHTS[density][size];
}

export function resolveBadgeHeight(size: BadgeSize, density: Density): number {
  if (size === 'xs') {
    return CONTROL_HEIGHTS[density].xs;
  }
  return density === 'editorial'
    ? CONTROL_HEIGHTS.editorial.chip
    : CONTROL_HEIGHTS.dense.sm;
}

export function resolveCardPadding(
  padding: CardPaddingPreset,
  radius: number,
): number {
  switch (padding) {
    case 'none':
      return 0;
    case 'shell':
      return Math.round(bentoShellPadding(radius) * 100) / 100;
    case 'md':
      return Math.ceil(cardPadding(radius).md);
    case 'lg':
      return Math.round(cardPadding(radius).lg * 100) / 100;
  }
}

export function buildIntrinsicGridTemplate(
  _density: Density,
  maxColumns: number = LAYOUT_LIMITS.maxGridColumns,
  minItemWidthCss?: string,
): string {
  const clampedCols = Math.min(
    Math.max(1, Math.trunc(maxColumns)),
    LAYOUT_LIMITS.maxGridColumns,
  );
  const minExpr = minItemWidthCss ?? 'var(--grid-card-min)';
  const gaps = clampedCols - 1;
  return `repeat(auto-fit, minmax(min(100%, max(${minExpr}, calc((100% - ${gaps} * var(--grid-gap)) / ${clampedCols}))), 1fr))`;
}

export function getHeadingMetrics(
  step: HeadingStep,
  density: Density,
  viewportWidth: number = VIEWPORT_MAX,
): TypographyMetrics {
  return typographyStep(step, viewportWidth, density, false);
}

export function getTextMetrics(
  variant: TextVariant,
  density: Density,
  viewportWidth: number = VIEWPORT_MAX,
): TypographyMetrics {
  const isLabel = variant === 'label';
  const metrics = typographyStep(
    isLabel ? -1 : 0,
    viewportWidth,
    density,
    isLabel,
  );
  if (isLabel && metrics.fontSizePx < MIN_LABEL_PX) {
    return {
      ...metrics,
      fontSizePx: MIN_LABEL_PX,
    };
  }
  return metrics;
}
