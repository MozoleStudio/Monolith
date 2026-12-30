import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import {
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { controlType } from '../../utils/typography.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { resolveBadgeHeight } from './_internal.ts';
import type { BadgeSize, MonolithCSSProperties } from './_internal.ts';

export type BadgeVariant =
  | 'neutral'
  | 'accent'
  | 'success'
  | 'warning'
  | 'danger';

export interface StatusDotProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  pulse?: boolean;
  label?: string;
  ref?: Ref<HTMLSpanElement>;
}

const DOT_COLOR_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[var(--ink-muted)]',
  accent: 'bg-[var(--accent-focus)]',
  success: 'bg-[var(--status-success)]',
  warning: 'bg-[var(--status-warning)]',
  danger: 'bg-[var(--status-danger)]',
};

/**
 * Compact status indicator dot. Always pair standalone dots with a visible text label or icon
 * so semantic states remain distinguishable under color-vision deficiency (deuteranopia/protanopia).
 */
export function StatusDot({
  variant = 'neutral',
  size = 'sm',
  pulse = false,
  label,
  className,
  style,
  ref,
  ...rest
}: StatusDotProps) {
  const { density } = useMonolith();
  const px = size === 'md' ? 10 : 6;
  const dimension = size === 'md' ? 'size-2.5' : 'size-1.5';
  const dotRadius = cornerRadius(px, 0, density);
  const hasExplicitLabel = Boolean(label || rest['aria-label'] || rest['aria-labelledby']);

  return (
    <span
      data-slot="status-dot"
      ref={ref}
      role={hasExplicitLabel ? 'status' : undefined}
      aria-label={label}
      aria-hidden={hasExplicitLabel ? undefined : true}
      className={cn(
        'monolith-shape relative inline-flex shrink-0',
        dimension,
        DOT_COLOR_CLASSES[variant],
        className,
      )}
      style={{ '--r': `${dotRadius.toFixed(2)}px`, ...style } as MonolithCSSProperties}
      {...rest}
    >
      {pulse && (
        <span
          aria-hidden="true"
          className={cn(
            'monolith-shape absolute inset-0 animate-ping motion-reduce:animate-none opacity-60',
            DOT_COLOR_CLASSES[variant],
          )}
          style={{ '--r': `${dotRadius.toFixed(2)}px` } as MonolithCSSProperties}
        />
      )}
    </span>
  );
}

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** APCA-safe semantic variant. */
  variant?: BadgeVariant;
  /**
   * Harmonic badge height (`'xs'` = 20 u, `'chip'` = 30 u Editorial / 24 u Dense).
   * Intentionally excludes interactive control tiers (`'sm' | 'md' | 'lg'`).
   */
  size?: BadgeSize;
  /** Renders a leading StatusDot matching the badge variant. */
  dot?: boolean;
  /** Pulses the leading StatusDot when dot is enabled. */
  pulse?: boolean;
  ref?: Ref<HTMLSpanElement>;
  children?: ReactNode;
}

const BADGE_VARIANT_STYLES: Record<BadgeVariant, string> = {
  neutral:
    'bg-[var(--surface-3)] text-[var(--ink-primary)] border-[var(--border-subtle)]',
  accent:
    'bg-[color-mix(in_oklab,var(--accent)_12%,var(--surface-2))] text-[var(--accent-focus)] border-[color-mix(in_oklab,var(--accent-focus)_62%,transparent)]',
  success:
    'bg-[var(--status-success-bg)] text-[var(--status-success-ink)] border-[var(--status-success-border)]',
  warning:
    'bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)] border-[var(--status-warning-border)]',
  danger:
    'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)] border-[var(--status-danger-border)]',
};

/**
 * Passive status badge with APCA-calibrated semantic colors and zero hover/press affordance.
 * Uses harmonic passive sizes (`'xs' | 'chip'`) rather than interactive control sizes.
 *
 * @example
 * ```tsx
 * <Badge variant="success" size="chip" dot>Healthy</Badge>
 * ```
 */
export function Badge({
  variant = 'neutral',
  size = 'chip',
  dot = false,
  pulse = false,
  className,
  style,
  ref,
  children,
  ...rest
}: BadgeProps) {
  const { density } = useMonolith();
  const height = resolveBadgeHeight(size, density);
  const radius = useConcentricRadius(height);

  const mergedStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    minHeight: `${height}px`,
    ...interiorPaddingStyle(radius),
    ...style,
  };

  return (
    <span
      data-slot="badge"
      ref={ref}
      data-badge-variant={variant}
      data-badge-size={size}
      className={cn(
        'monolith-shape inline-flex max-w-full min-w-0 items-center gap-[var(--space-micro)] overflow-hidden border font-medium whitespace-nowrap select-none',
        controlType[density].secondary,
        'leading-none',
        BADGE_VARIANT_STYLES[variant],
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {dot && <StatusDot variant={variant} size="sm" pulse={pulse} />}
      <span className="min-w-0 truncate py-[var(--space-hairline)]">
        {isolateBidiChildren(children, 'badge')}
      </span>
    </span>
  );
}
