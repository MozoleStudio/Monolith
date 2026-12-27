import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { isTightShellPadding } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  ConcentricReset,
  FlushClipProvider,
  useFlushClip,
  useMeasuredRadius,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import {
  ELEVATION_SHADOW_CLASSES,
  TIER_BG_CLASSES,
  resolveCardPadding,
} from './_internal.ts';
import type {
  CardPaddingPreset,
  ElevationStep,
  MonolithCSSProperties,
  SurfaceTier,
} from './_internal.ts';

export type SurfaceElement =
  | 'div'
  | 'section'
  | 'article'
  | 'aside'
  | 'main'
  | 'header'
  | 'footer';

export type SurfacePadding = CardPaddingPreset;
export type SurfaceCorners = 'all' | 'top' | 'bottom' | 'none';

const SHAPE_CLASS_BY_CORNERS: Record<SurfaceCorners, string | undefined> = {
  all: 'monolith-shape',
  top: 'monolith-shape-t',
  bottom: 'monolith-shape-b',
  none: undefined,
};

export interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  /** Surface tonal tier (1: base, 2: raised, 3: high). */
  tier?: SurfaceTier;
  /** Physical light-source elevation level (0-4). */
  elevation?: ElevationStep;
  /** Short side in px for hyperbolic superellipse corner radius. */
  shortSide?: number;
  /** Corner-derived padding preset; propagates tight-shell concentric radius or resets spacious contexts. */
  padding?: SurfacePadding;
  /** Adds a subtle 1px border using --border-subtle. */
  bordered?: boolean;
  /** Controls which corners receive the superellipse curve ('all', 'top', 'bottom', or 'none'). */
  corners?: SurfaceCorners;
  /** Pulls a rounded surface upward by its resolved corner radius (-R) to overlap the preceding band. */
  overlap?: boolean;
  /** Semantic HTML container element. */
  as?: SurfaceElement;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

export function Surface({
  tier = 1,
  elevation = 0,
  shortSide = 160,
  padding = 'none',
  bordered = false,
  corners = 'all',
  overlap = false,
  as = 'div',
  className,
  style,
  ref,
  children,
  ...rest
}: SurfaceProps) {
  const inFlushClip = useFlushClip();
  const showBorder = bordered && !inFlushClip;
  const {
    radius: computedRadius,
    shortSide: resolvedShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLElement>(ref ?? null, shortSide);
  const hasRadius = !inFlushClip && shortSide > 0 && corners !== 'none';
  const hasOverlap = overlap && hasRadius;
  const callerOverridesTopMargin =
    style?.marginBlockStart !== undefined || style?.marginTop !== undefined;
  const hasPadding = padding !== 'none';
  const resolvedPadding = hasPadding
    ? resolveCardPadding(padding, computedRadius)
    : 0;
  const isTightShell =
    hasPadding &&
    isTightShellPadding(resolvedPadding, computedRadius, showBorder ? 1 : 0);

  const mergedStyle: MonolithCSSProperties = {
    ...(hasPadding && resolvedPadding > 0
      ? { padding: `${resolvedPadding.toFixed(2)}px` }
      : undefined),
    ...(hasOverlap && !callerOverridesTopMargin
      ? { marginBlockStart: `-${computedRadius.toFixed(2)}px` }
      : undefined),
    ...style,
    ...(hasRadius ? { '--r': `${computedRadius.toFixed(2)}px` } : undefined),
  };

  let content = children;
  if (hasPadding) {
    content =
      hasRadius && isTightShell ? (
        <ConcentricProvider
          outerShortSide={resolvedShortSide}
          accumulatedPadding={resolvedPadding}
          borderWidth={showBorder ? 1 : 0}
        >
          {content}
        </ConcentricProvider>
      ) : (
        <ConcentricReset>{content}</ConcentricReset>
      );
  }
  if (inFlushClip) {
    content = <FlushClipProvider value={false}>{content}</FlushClipProvider>;
  }

  const Component = as as 'div';

  return (
    <Component
      data-slot="surface"
      ref={measureRef}
      data-surface-tier={tier}
      data-elevation={elevation}
      data-corners={corners}
      className={cn(
        'text-[var(--ink-primary)] transition-[background-color,border-color,box-shadow] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        TIER_BG_CLASSES[tier],
        ELEVATION_SHADOW_CLASSES[elevation],
        showBorder && 'border border-[var(--border-subtle)]',
        hasRadius && SHAPE_CLASS_BY_CORNERS[corners],
        hasOverlap && 'relative z-1',
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {content}
    </Component>
  );
}
