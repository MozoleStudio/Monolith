import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import { Children, createContext, useContext } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { getInitials } from './helpers.ts';
import { flowingTextStyle } from '../../utils/typography.ts';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const AvatarGroupSizeContext = createContext<AvatarSize | undefined>(undefined);

/**
 * Circular/superellipse avatar. When `status` is rendered standalone without accompanying text,
 * pair it with a visible label or icon so semantic states remain distinguishable under color-vision
 * deficiency (deuteranopia collapses green/amber/red status dots to similar olive tones).
 */

export interface AvatarProps {
  src?: string;
  alt?: string;
  name?: string;
  'aria-label'?: string;
  fallback?: ReactNode;
  size?: AvatarSize;
  status?: 'online' | 'offline' | 'busy' | 'away';
  className?: string;
  style?: CSSProperties;
}

const SIZE_PX: Record<'editorial' | 'dense', Record<AvatarSize, number>> = {
  editorial: { xs: 24, sm: 32, md: 40, lg: 48, xl: 64 },
  dense: { xs: 20, sm: 24, md: 32, lg: 40, xl: 48 },
};

const TEXT_SIZE_PX: Record<'editorial' | 'dense', Record<AvatarSize, string>> = {
  editorial: {
    xs: '12',
    sm: '12',
    md: '15',
    lg: '20',
    xl: '24',
  },
  dense: {
    xs: '12',
    sm: '12',
    md: '12',
    lg: '15',
    xl: '20',
  },
};

const STATUS_PX: Record<AvatarSize, number> = {
  xs: 6,
  sm: 8,
  md: 9,
  lg: 10,
  xl: 12,
};

const STATUS_RING_CLASS: Record<AvatarSize, string> = {
  xs: 'ring-1 ring-[var(--surface-ring,var(--surface-1))] bottom-0 end-0',
  sm: 'ring-[1.5px] ring-[var(--surface-ring,var(--surface-1))] -bottom-0.5 -end-0.5',
  md: 'ring-2 ring-[var(--surface-ring,var(--surface-1))] -bottom-0.5 -end-0.5',
  lg: 'ring-2 ring-[var(--surface-ring,var(--surface-1))] -bottom-0.5 -end-0.5',
  xl: 'ring-2 ring-[var(--surface-ring,var(--surface-1))] -bottom-0.5 -end-0.5',
};

const STATUS_COLOR: Record<NonNullable<AvatarProps['status']>, string> = {
  online: 'bg-[var(--status-success)]',
  offline: 'bg-[var(--ink-muted)]',
  busy: 'bg-[var(--status-danger)]',
  away: 'bg-[var(--status-warning)]',
};

export function Avatar({
  src,
  alt,
  name,
  'aria-label': ariaLabel,
  fallback,
  size: sizeProp,
  status,
  className,
  style,
}: AvatarProps) {
  const { density } = useMonolith();
  const groupSize = useContext(AvatarGroupSizeContext);
  const size = sizeProp ?? groupSize ?? 'md';
  const px = SIZE_PX[density][size];
  const radius = cornerRadius(px, 0, density);
  const statusPx = STATUS_PX[size];
  const statusRadius = cornerRadius(statusPx, 0, density);
  const label = ariaLabel ?? alt ?? name ?? 'Avatar';
  const fallbackLabel = ariaLabel ?? alt ?? name;

  return (
    <span data-slot="avatar" className="relative inline-flex shrink-0">
      <BaseAvatar.Root
        className={cn(
          'monolith-shape inline-flex select-none items-center justify-center overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-3)] font-medium text-[var(--ink-primary)]',
          className,
        )}
        style={
          {
            ...flowingTextStyle(TEXT_SIZE_PX[density][size]),
            lineHeight: 1,
            width: `${px}px`,
            height: `${px}px`,
            '--r': `${radius.toFixed(2)}px`,
            ...style,
          } as CSSProperties
        }
      >
        {src && (
          <BaseAvatar.Image
            src={src}
            alt={label}
            className="h-full w-full object-cover"
          />
        )}
        <BaseAvatar.Fallback
          role={fallbackLabel ? 'img' : undefined}
          aria-label={fallbackLabel}
          className="flex h-full w-full items-center justify-center bg-[var(--surface-3)] text-[var(--ink-secondary)]"
        >
          {fallback ?? (name ? <span aria-hidden="true">{getInitials(name)}</span> : '?')}
        </BaseAvatar.Fallback>
      </BaseAvatar.Root>

      {status && (
        <span
          role="img"
          aria-label={`Status: ${status}`}
          className={cn(
            'monolith-shape absolute',
            STATUS_RING_CLASS[size],
            STATUS_COLOR[status],
          )}
          style={
            {
              width: `${statusPx}px`,
              height: `${statusPx}px`,
              '--r': `${statusRadius.toFixed(2)}px`,
            } as CSSProperties
          }
        />
      )}
    </span>
  );
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  max?: number;
  size?: AvatarSize;
  className?: string;
}

export function AvatarGroup({
  children,
  max = 4,
  size = 'md',
  className,
  'aria-label': ariaLabel = 'Avatar group',
  ...rest
}: AvatarGroupProps) {
  const { density } = useMonolith();
  const items = Children.toArray(children);
  const safeMax = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : 0;
  const visible = items.slice(0, safeMax);
  const overflow = items.length - visible.length;
  const px = SIZE_PX[density][size];
  const radius = cornerRadius(px, 0, density);
  // Superellipse (n = 3) avatars have nearly straight vertical flanks; negative overlap slices
  // directly into neighboring two-letter initials in both densities. Use a consistent inline gap.
  const stackSpacingClass = 'gap-[var(--space-inline)]';

  return (
    <AvatarGroupSizeContext.Provider value={size}>
      <div
        data-slot="avatar-group"
        role="group"
        aria-label={ariaLabel}
        className={cn('inline-flex items-center', stackSpacingClass, className)}
        {...rest}
      >
        {visible.map((child, idx) => (
          <div
            key={idx}
            className="monolith-shape relative inline-flex ring-2 ring-[var(--surface-ring,var(--surface-1))]"
            style={
              {
                '--r': `${radius.toFixed(2)}px`,
                zIndex: visible.length - idx,
              } as CSSProperties
            }
          >
            {child}
          </div>
        ))}
        {overflow > 0 && (
          <span
            dir="ltr"
            role="img"
            aria-label={`${overflow} more`}
            className={cn(
              'monolith-shape relative z-0 inline-flex items-center justify-center border border-[var(--border-strong)] bg-[var(--surface-3)] font-mono font-medium text-[var(--ink-secondary)] ring-2 ring-[var(--surface-ring,var(--surface-1))]',
            )}
            style={
              {
                ...flowingTextStyle(TEXT_SIZE_PX[density][size]),
                lineHeight: 1,
                width: `${px}px`,
                height: `${px}px`,
                '--r': `${radius.toFixed(2)}px`,
              } as CSSProperties
            }
          >
            +{overflow}
          </span>
        )}
      </div>
    </AvatarGroupSizeContext.Provider>
  );
}
