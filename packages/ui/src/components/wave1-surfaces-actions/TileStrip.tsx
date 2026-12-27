import type { HTMLAttributes, ReactNode, Ref } from 'react';
import {
  ConcentricReset,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType } from '../../utils/typography.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { TIER_BG_CLASSES } from './_internal.ts';
import type { MonolithCSSProperties, SurfaceTier } from './_internal.ts';

export type TileStripColumns = 2 | 3 | 4 | 5 | 6;
export type TileStripGap = 'tight' | 'snug' | 'sibling';

const TILE_STRIP_GAP_TOKENS: Record<TileStripGap, string> = {
  tight: 'var(--space-tight)',
  snug: 'var(--space-snug)',
  sibling: 'var(--space-sibling)',
};

export interface TileStripProps extends HTMLAttributes<HTMLDivElement> {
  /** Maximum equal-width columns on wide viewports (steps down to 3 on tablet and 2 on mobile). */
  columns?: TileStripColumns;
  /** Gap spacing step between tiles (defaults to 'snug'). */
  gap?: TileStripGap;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function TileStrip({
  columns = 6,
  gap = 'snug',
  className,
  style,
  ref,
  children,
  ...rest
}: TileStripProps) {
  const mergedStyle: MonolithCSSProperties = {
    '--tile-strip-cols': columns,
    '--tile-strip-gap': TILE_STRIP_GAP_TOKENS[gap],
    ...style,
  };

  return (
    <div
      data-slot="tile-strip"
      data-columns={columns}
      ref={ref}
      className={cn('monolith-tile-strip-host w-full min-w-0', className)}
      style={mergedStyle}
      {...rest}
    >
      <div className="monolith-tile-strip w-full min-w-0">{children}</div>
    </div>
  );
}

export interface TileStripItemProps extends HTMLAttributes<HTMLDivElement> {
  /** Surface tonal tier (defaults to 2). */
  tier?: SurfaceTier;
  /** Renders a subtle 1px border using --border-subtle (defaults to true). */
  bordered?: boolean;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function TileStripItem({
  tier = 2,
  bordered = true,
  className,
  style,
  ref,
  children,
  ...rest
}: TileStripItemProps) {
  const { density } = useMonolith();
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(ref ?? null, 80, 0);

  const mergedStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    ...interiorPaddingStyle(radius),
    ...style,
  };

  return (
    <div
      data-slot="tile-strip-item"
      data-surface-tier={tier}
      ref={measureRef}
      className={cn(
        'monolith-shape flex min-w-0 flex-col items-center justify-center gap-[var(--space-inline)] py-[var(--space-block)] text-center font-medium text-[var(--ink-primary)]',
        'transition-[background-color,border-color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        controlType[density].secondary,
        TIER_BG_CLASSES[tier],
        bordered && 'border border-[var(--border-subtle)]',
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      <ConcentricReset>{children}</ConcentricReset>
    </div>
  );
}
