import type { CSSProperties, ReactNode } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import {
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';

export interface EmptyStateProps {
  icon?: ReactNode;
  heading: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function EmptyState({
  icon,
  heading,
  description,
  action,
  className,
  style,
}: EmptyStateProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 220, 0);
  const iconBoxSize = isDense ? 40 : 52;
  const iconRadius = cornerRadius(iconBoxSize, 0, density);

  return (
    <div
      data-slot="empty-state"
      ref={measureRef}
      className={cn(
        'monolith-shape flex flex-col items-center justify-center border border-dashed border-[var(--border-strong)] bg-[var(--surface-2)]/60 text-center text-[var(--ink-primary)]',
        isDense ? 'gap-[var(--space-snug)]' : 'gap-[var(--space-loose)]',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          ...interiorPaddingStyle(radius, 'block'),
          ...style,
        } as CSSProperties
      }
    >
      {icon && (
        <div
          aria-hidden="true"
          className="monolith-shape flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--ink-secondary)]"
          style={
            {
              width: `${iconBoxSize}px`,
              height: `${iconBoxSize}px`,
              '--r': `${iconRadius.toFixed(2)}px`,
            } as CSSProperties
          }
        >
          {icon}
        </div>
      )}

      <div className="max-w-[var(--panel-dialog-sm)] space-y-[var(--space-inline)]">
        <h3
          className="font-semibold text-[var(--ink-primary)]"
          style={flowingTextStyle('calc(var(--type-base-px) * var(--type-ratio))')}
        >
          {heading}
        </h3>
        {description && (
          <p className={cn('text-[var(--ink-secondary)]', controlType[density].primary)}>
            {description}
          </p>
        )}
      </div>

      {action && <div className="mt-[var(--space-inline)] flex flex-wrap items-center justify-center gap-[var(--space-tight)]">{action}</div>}
    </div>
  );
}
