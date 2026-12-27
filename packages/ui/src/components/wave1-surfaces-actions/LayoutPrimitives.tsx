import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { LAYOUT_LIMITS } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import {
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import type {
  LayoutIntensity,
  LayoutLevel,
  LayoutStepName,
  MonolithCSSProperties,
} from './_internal.ts';
import { resolveLayoutSpacingCss } from './_internal.ts';

const FLEX_CONTAINER_CLASS_RE =
  /^(?:[^:]+:)*(?:(?:items|justify|content|place-items|place-content|gap|gap-x|gap-y)-|flex-(?:row|row-reverse|col|col-reverse|wrap|wrap-reverse|nowrap)$)/;

function splitContainerClasses(className?: string): { outer?: string; inner?: string } {
  if (!className) return {};
  const outerTokens: string[] = [];
  const innerTokens: string[] = [];
  for (const token of className.trim().split(/\s+/)) {
    if (!token) continue;
    if (FLEX_CONTAINER_CLASS_RE.test(token)) {
      innerTokens.push(token);
    } else {
      outerTokens.push(token);
    }
  }
  return {
    outer: outerTokens.length > 0 ? outerTokens.join(' ') : undefined,
    inner: innerTokens.length > 0 ? innerTokens.join(' ') : undefined,
  };
}

const INNER_FLEX_KEYS = [
  'gap',
  'rowGap',
  'columnGap',
  'alignItems',
  'justifyContent',
  'flexDirection',
  'flexWrap',
] as const;

const REGION_SIDE_INLINE_KEYS = [
  'paddingInlineStart',
  'paddingInlineEnd',
  'paddingLeft',
  'paddingRight',
] as const;

const REGION_SIDE_BLOCK_KEYS = [
  'paddingBlockStart',
  'paddingBlockEnd',
  'paddingTop',
  'paddingBottom',
] as const;

const REGION_INNER_KEYS = new Set<string>([
  'padding',
  'paddingInline',
  'paddingBlock',
  ...REGION_SIDE_INLINE_KEYS,
  ...REGION_SIDE_BLOCK_KEYS,
  ...INNER_FLEX_KEYS,
]);

const SECTION_INNER_KEYS = new Set<string>(INNER_FLEX_KEYS);

function splitRegionStyles(
  style: MonolithCSSProperties | undefined,
  defaultGap: string,
  defaultPadBlock: string | undefined,
): { outerStyle: MonolithCSSProperties | undefined; innerStyle: MonolithCSSProperties } {
  const source = (style ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = { gap: source.gap ?? defaultGap };

  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    if (REGION_INNER_KEYS.has(key)) {
      inner[key] = value;
    } else {
      outer[key] = value;
    }
  }

  if (source.padding === undefined) {
    const hasSideInline = REGION_SIDE_INLINE_KEYS.some((k) => source[k] !== undefined);
    if (source.paddingInline === undefined && !hasSideInline) {
      inner.paddingInline = 'var(--space-gutter)';
    }
    const hasSideBlock = REGION_SIDE_BLOCK_KEYS.some((k) => source[k] !== undefined);
    if (source.paddingBlock === undefined && !hasSideBlock && defaultPadBlock) {
      inner.paddingBlock = defaultPadBlock;
    }
  }

  return {
    outerStyle: Object.keys(outer).length > 0 ? (outer as MonolithCSSProperties) : undefined,
    innerStyle: inner as MonolithCSSProperties,
  };
}

function splitSectionStyles(
  style: MonolithCSSProperties | undefined,
  defaultGap: string,
): { outerStyle: MonolithCSSProperties | undefined; innerStyle: MonolithCSSProperties } {
  const source = (style ?? {}) as Record<string, unknown>;
  const outer: Record<string, unknown> = {};
  const inner: Record<string, unknown> = { gap: source.gap ?? defaultGap };

  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    if (SECTION_INNER_KEYS.has(key)) {
      inner[key] = value;
    } else {
      outer[key] = value;
    }
  }

  return {
    outerStyle: Object.keys(outer).length > 0 ? (outer as MonolithCSSProperties) : undefined,
    innerStyle: inner as MonolithCSSProperties,
  };
}

export type LayoutContainerTag = 'div' | 'section' | 'main' | 'article' | 'aside' | 'nav' | 'header' | 'footer' | 'ul' | 'ol';

export interface RegionProps extends HTMLAttributes<HTMLElement> {
  /** Semantic element rendered by the region band. */
  as?: 'section' | 'main' | 'div' | 'article' | 'aside';
  /** Vertical rhythm applied around the band (`section`, `block`, or `none`). */
  paddingBlock?: 'section' | 'block' | 'none';
  /** Constrains max inline width to `--region-max` (`132ch`) or spans edge-to-edge. */
  maxWidth?: 'region' | 'full';
  /** Grouping level for stacked sections inside this region (defaults to 4). */
  level?: LayoutLevel;
  /** Optional explicit layout step overriding `level`. */
  step?: LayoutStepName;
  /** Intensity multiplier (`0.75 / 1 / 1.25`). */
  intensity?: LayoutIntensity;
  /** Enables local `100cqw` fluid scaling via `.monolith-container` (defaults to true). */
  contained?: boolean;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

const REGION_BLOCK_PAD: Record<NonNullable<RegionProps['paddingBlock']>, string | undefined> = {
  section: 'var(--space-section)',
  block: 'var(--space-block)',
  none: undefined,
};

/**
 * Page-level region band owning horizontal `--space-gutter`, vertical rhythm,
 * and container-based `100cqw` scale context.
 */
export function Region({
  as: Tag = 'section',
  paddingBlock = 'section',
  maxWidth = 'region',
  level = 4,
  step,
  intensity = 'regular',
  contained = true,
  className,
  style,
  ref,
  children,
  ...rest
}: RegionProps) {
  const { density } = useMonolith();
  const gap = resolveLayoutSpacingCss({ step, level, intensity });
  const padBlock = REGION_BLOCK_PAD[paddingBlock];

  if (contained) {
    const { outerStyle, innerStyle } = splitRegionStyles(
      style as MonolithCSSProperties | undefined,
      gap,
      padBlock,
    );
    const { outer: outerClass, inner: innerClass } = splitContainerClasses(className);

    return (
      <Tag
        data-slot="region"
        data-density={density}
        ref={ref as never}
        className={cn(
          'block w-full min-w-0',
          maxWidth === 'region' && 'mx-auto max-w-[var(--region-max)]',
          'monolith-container',
          outerClass,
        )}
        style={outerStyle}
        {...rest}
      >
        <div
          className={cn('monolith-container-inner flex w-full min-w-0 flex-col', innerClass)}
          style={innerStyle}
        >
          {children}
        </div>
      </Tag>
    );
  }

  const mergedStyle: MonolithCSSProperties = {
    paddingInline: 'var(--space-gutter)',
    ...(padBlock ? { paddingBlock: padBlock } : undefined),
    gap,
    ...style,
  };

  return (
    <Tag
      data-slot="region"
      data-density={density}
      ref={ref as never}
      className={cn(
        'flex w-full min-w-0 flex-col',
        maxWidth === 'region' && 'mx-auto max-w-[var(--region-max)]',
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export interface SectionProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div' | 'article' | 'aside';
  /** Grouping level governing gaps between direct children (defaults to 3). */
  level?: LayoutLevel;
  step?: LayoutStepName;
  intensity?: LayoutIntensity;
  /** Constrains section width to `--measure-max` (`72ch`) for prose-heavy blocks. */
  measure?: boolean;
  /** Enables `.monolith-container` `100cqw` adaptation (defaults to `true`, or `false` when `measure` is `true` so `72ch` resolves against the enclosing type scale). */
  contained?: boolean;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

/**
 * Grouped content section owning child rhythm and optional readable measure.
 */
export function Section({
  as: Tag = 'section',
  level = 3,
  step,
  intensity = 'regular',
  measure = false,
  contained,
  className,
  style,
  ref,
  children,
  ...rest
}: SectionProps) {
  const { density } = useMonolith();
  const gap = resolveLayoutSpacingCss({ step, level, intensity });
  const isContained = contained ?? !measure;

  if (isContained) {
    const { outerStyle, innerStyle } = splitSectionStyles(
      style as MonolithCSSProperties | undefined,
      gap,
    );
    const { outer: outerClass, inner: innerClass } = splitContainerClasses(className);

    return (
      <Tag
        data-slot="section"
        data-density={density}
        ref={ref as never}
        className={cn(
          'block w-full min-w-0',
          measure && 'max-w-[var(--measure-max)]',
          'monolith-container',
          outerClass,
        )}
        style={outerStyle}
        {...rest}
      >
        <div
          className={cn('monolith-container-inner flex w-full min-w-0 flex-col', innerClass)}
          style={innerStyle}
        >
          {children}
        </div>
      </Tag>
    );
  }

  return (
    <Tag
      data-slot="section"
      data-density={density}
      ref={ref as never}
      className={cn(
        'flex w-full min-w-0 flex-col',
        measure && 'max-w-[var(--measure-max)]',
        className,
      )}
      style={{ gap, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const ALIGN_CLASSES = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
} as const;

const JUSTIFY_CLASSES = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
} as const;

export interface StackProps extends HTMLAttributes<HTMLElement> {
  as?: LayoutContainerTag;
  level?: LayoutLevel;
  step?: LayoutStepName;
  intensity?: LayoutIntensity;
  align?: keyof typeof ALIGN_CLASSES;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

/** Vertical flex group spaced by level or explicit layout step. */
export function Stack({
  as: Tag = 'div',
  level = 2,
  step,
  intensity = 'regular',
  align = 'stretch',
  className,
  style,
  ref,
  children,
  ...rest
}: StackProps) {
  const gap = resolveLayoutSpacingCss({ step, level, intensity });

  return (
    <Tag
      data-slot="stack"
      ref={ref as never}
      className={cn('flex min-w-0 flex-col', ALIGN_CLASSES[align], className)}
      style={{ gap, ...style }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const CLUSTER_STEPS = ['hairline', 'inline', 'micro', 'tight', 'snug', 'sibling'] as const;

export interface ClusterProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'ul' | 'ol' | 'nav';
  level?: 1 | 2;
  step?: (typeof CLUSTER_STEPS)[number];
  intensity?: LayoutIntensity;
  align?: keyof typeof ALIGN_CLASSES;
  justify?: keyof typeof JUSTIFY_CLASSES;
  wrap?: boolean;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

/** Wrapping horizontal cluster for controls, tags, and inline actions. */
export function Cluster({
  as: Tag = 'div',
  level = 2,
  step,
  intensity = 'regular',
  align = 'center',
  justify = 'start',
  wrap = true,
  className,
  style,
  ref,
  children,
  ...rest
}: ClusterProps) {
  const gap = resolveLayoutSpacingCss({
    step: step && CLUSTER_STEPS.includes(step) ? step : undefined,
    level: level === 1 ? 1 : 2,
    intensity,
  });

  return (
    <Tag
      data-slot="cluster"
      ref={ref as never}
      className={cn(
        'flex min-w-0',
        wrap ? 'flex-wrap' : 'flex-nowrap',
        ALIGN_CLASSES[align],
        JUSTIFY_CLASSES[justify],
        className,
      )}
      style={{ '--cluster-gap': gap, gap, ...style } as MonolithCSSProperties}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export type ProseFamily = 'sans' | 'serif';

export interface ProseProps extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'article';
  /** Character measure clamped within [60, 72]ch (defaults to 68ch). */
  chars?: number;
  /** Reading typeface family bound to --font-sans (default) or --font-serif. */
  family?: ProseFamily;
  intensity?: LayoutIntensity;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

/** Long-form reading container constrained strictly to [60ch, 72ch] with block rhythm. */
export function Prose({
  as: Tag = 'div',
  chars = 68,
  family = 'sans',
  intensity = 'regular',
  className,
  style,
  ref,
  children,
  ...rest
}: ProseProps) {
  const clampedChars = Math.min(
    LAYOUT_LIMITS.measureMaxCh,
    Math.max(LAYOUT_LIMITS.measureMinCh, Math.round(chars)),
  );
  const gap = resolveLayoutSpacingCss({ step: 'block', intensity });

  return (
    <Tag
      data-slot="prose"
      ref={ref as never}
      className={cn(
        'flex w-full min-w-0 flex-col',
        family === 'serif'
          ? 'font-[family-name:var(--font-serif)]'
          : 'font-[family-name:var(--font-sans)]',
        className,
      )}
      style={
        {
          maxWidth: `${clampedChars}ch`,
          gap,
          ...style,
        } as MonolithCSSProperties
      }
      {...rest}
    >
      {children}
    </Tag>
  );
}
