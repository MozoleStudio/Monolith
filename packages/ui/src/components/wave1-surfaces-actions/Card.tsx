import type { HTMLAttributes, KeyboardEvent, ReactNode, Ref } from 'react';
import { isTightShellPadding } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  ConcentricReset,
  FlushClipProvider,
  useFlushClip,
  useMeasuredRadius,
  useMonolith,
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

export { resolveCardPadding };
export type { CardPaddingPreset };

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Surface tonal tier (defaults to 2). */
  tier?: SurfaceTier;
  /** Physical elevation shadow level (defaults to 1). */
  elevation?: ElevationStep;
  /** Short side in px for hyperbolic corner calculation. */
  shortSide?: number;
  /** Corner-derived padding preset; propagates tight shells to ConcentricProvider. */
  padding?: CardPaddingPreset;
  /** Adds subtle hover feedback for interactive cards. */
  interactive?: boolean;
  /** Renders a subtle 1px border (defaults to true). */
  bordered?: boolean;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

const INTERACTIVE_HOVER_SHADOW: Record<ElevationStep, string> = {
  0: 'hover:shadow-[var(--shadow-1)]',
  1: 'hover:shadow-[var(--shadow-2)]',
  2: 'hover:shadow-[var(--shadow-3)]',
  3: 'hover:shadow-[var(--shadow-4)]',
  4: 'hover:shadow-[var(--shadow-4)]',
};

const INTERACTIVE_TIER_CLASSES: Record<SurfaceTier, string> = {
  1: 'hover:bg-[var(--surface-2-hover)] active:bg-[var(--surface-2-active)]',
  2: 'hover:bg-[var(--surface-2-hover)] active:bg-[var(--surface-2-active)]',
  3: 'hover:bg-[var(--surface-3-hover)] active:bg-[var(--surface-3-active)]',
};

export function Card({
  tier = 2,
  elevation = 1,
  shortSide,
  padding = 'md',
  interactive = false,
  bordered = true,
  className,
  style,
  role,
  tabIndex,
  onKeyDown,
  ref,
  children,
  ...rest
}: CardProps) {
  const { density } = useMonolith();
  const inFlushClip = useFlushClip();
  const showBorder = bordered && !inFlushClip;

  const defaultShortSide = density === 'editorial' ? 240 : 192;
  const fallbackShortSide = shortSide ?? defaultShortSide;

  const {
    radius,
    shortSide: resolvedShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLDivElement>(ref ?? null, fallbackShortSide);

  const resolvedPadding = resolveCardPadding(padding, radius);
  const isTightShell = isTightShellPadding(
    resolvedPadding,
    radius,
    showBorder ? 1 : 0,
  );

  const mergedStyle: MonolithCSSProperties = {
    ...(resolvedPadding > 0 ? { '--monolith-popup-pad': `${resolvedPadding.toFixed(2)}px` } : undefined),
    ...style,
    ...(!inFlushClip ? { '--r': `${radius.toFixed(2)}px` } : undefined),
  };

  const isFlush = resolvedPadding <= 0;
  const flushRadius = Math.max(0, radius - (showBorder ? 1 : 0));

  let innerContent =
    isFlush && !inFlushClip ? (
      // Flush cards hand their outline to a clipping wrapper so full-bleed media follows the
      // superellipse; the wrapper (not the card) clips, which keeps the outward focus ring intact.
      <div
        data-slot="card-flush-clip"
        className="monolith-shape flex min-h-0 flex-1 flex-col overflow-hidden"
        style={{ '--r': `${flushRadius.toFixed(2)}px` } as MonolithCSSProperties}
      >
        <FlushClipProvider value>
          <ConcentricReset>{children}</ConcentricReset>
        </FlushClipProvider>
      </div>
    ) : !inFlushClip && isTightShell ? (
      <ConcentricProvider
        outerShortSide={resolvedShortSide}
        accumulatedPadding={resolvedPadding}
        borderWidth={showBorder ? 1 : 0}
      >
        {children}
      </ConcentricProvider>
    ) : (
      <ConcentricReset>{children}</ConcentricReset>
    );

  if (inFlushClip && !isFlush) {
    innerContent = <FlushClipProvider value={false}>{innerContent}</FlushClipProvider>;
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (
      !interactive ||
      event.defaultPrevented ||
      event.repeat ||
      event.target !== event.currentTarget
    ) {
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      if (event.key === ' ') {
        event.preventDefault();
      }
      event.currentTarget.click();
    }
  };

  return (
    <div
      data-slot="card"
      ref={measureRef}
      role={interactive ? (role ?? 'button') : role}
      tabIndex={interactive ? (tabIndex ?? 0) : tabIndex}
      onKeyDown={interactive ? handleKeyDown : onKeyDown}
      data-surface-tier={tier}
      data-elevation={elevation}
      className={cn(
        !inFlushClip && 'monolith-shape',
        resolvedPadding > 0 && 'monolith-popup-pad',
        'flex flex-col text-[var(--ink-primary)] transition-[background-color,border-color,box-shadow] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        TIER_BG_CLASSES[tier],
        ELEVATION_SHADOW_CLASSES[elevation],
        showBorder && 'border border-[var(--border-subtle)]',
        interactive &&
          cn(
            'monolith-focusable cursor-pointer hover:border-[var(--border-strong)]',
            INTERACTIVE_TIER_CLASSES[tier],
            tier === 3 &&
              'hover:[&:not(:active)]:[--ink-muted:var(--ink-muted-on-surface-3-hover)]',
            INTERACTIVE_HOVER_SHADOW[elevation],
          ),
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {innerContent}
    </div>
  );
}

export interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function CardHeader({
  className,
  ref,
  children,
  ...rest
}: CardHeaderProps) {
  const { density } = useMonolith();
  return (
    <div
      data-slot="card-header"
      ref={ref}
      className={cn(
        'flex flex-col gap-[var(--space-micro)]',
        density === 'editorial' ? 'pb-[var(--space-loose)]' : 'pb-[var(--space-snug)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface CardBodyProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function CardBody({
  className,
  ref,
  children,
  ...rest
}: CardBodyProps) {
  return (
    <div data-slot="card-body" ref={ref} className={cn('flex-1', className)} {...rest}>
      {children}
    </div>
  );
}

export interface CardFooterProps extends HTMLAttributes<HTMLDivElement> {
  bordered?: boolean;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function CardFooter({
  bordered = false,
  className,
  ref,
  children,
  ...rest
}: CardFooterProps) {
  const { density } = useMonolith();
  return (
    <div
      data-slot="card-footer"
      ref={ref}
      className={cn(
        'flex items-center justify-between gap-[var(--space-sibling)]',
        density === 'editorial' ? 'pt-[var(--space-loose)]' : 'pt-[var(--space-snug)]',
        bordered && 'mt-[var(--space-sibling)] border-t border-[var(--border-subtle)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
