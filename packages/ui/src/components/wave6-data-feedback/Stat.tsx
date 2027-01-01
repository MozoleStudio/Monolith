import type { CSSProperties, ReactNode } from 'react';
import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import {
  getSafePadding,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType, flowingTextStyle, pinnedControl } from '../../utils/typography.ts';

export type StatTrend = 'up' | 'down' | 'neutral';

export interface StatProps {
  label: string;
  value: ReactNode;
  delta?: string;
  trend?: StatTrend;
  description?: string;
  icon?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Summary metric display. Renders its own framed, bordered `Surface 2` card (`data-slot="stat"`) —
 * do not wrap `<Stat>` inside `<Card>`.
 */
export function Stat({
  label,
  value,
  delta,
  trend = 'neutral',
  description,
  icon,
  className,
  style,
}: StatProps) {
  const { density } = useMonolith();
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 114, 0);
  const isDense = density === 'dense';

  const trendColor =
    trend === 'up'
      ? 'text-[var(--status-success-ink)]'
      : trend === 'down'
        ? 'text-[var(--status-danger-ink)]'
        : 'text-[var(--ink-muted)]';

  const TrendIcon =
    trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;

  const pad = getSafePadding(radius);

  return (
    <div
      data-slot="stat"
      ref={measureRef}
      className={cn(
        'monolith-shape flex min-w-0 max-w-full flex-col justify-start border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)]',
        isDense ? 'gap-[var(--space-micro)]' : 'gap-[var(--space-snug)]',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          padding: `${pad.block}px`,
          ...style,
        } as CSSProperties
      }
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-[var(--space-tight)]">
        <span
          className={cn(
            'min-w-0 max-w-full font-medium text-[var(--ink-secondary)] [overflow-wrap:anywhere]',
            controlType[density].primary,
          )}
        >
          {isolateBidiChildren(label, 'stat-label')}
        </span>
        {icon && (
          <span className="shrink-0 text-[var(--ink-muted)]" aria-hidden="true">
            {icon}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-[var(--space-sibling)]">
        <span
          className="min-w-0 max-w-full font-semibold tabular-nums text-[var(--ink-primary)] [overflow-wrap:anywhere]"
          style={flowingTextStyle(
            isDense
              ? 'calc(var(--type-base-px) * var(--gamma))'
              : 'calc(var(--type-base-px) * var(--gamma) * var(--gamma))',
          )}
        >
          {isolateBidiChildren(value, 'stat-value')}
        </span>

        {delta && (
          <span
            className={cn(
              `inline-flex min-w-0 max-w-full items-center gap-[var(--space-inline)] font-mono ${controlType[density].secondary} font-medium tabular-nums`,
              trendColor,
            )}
          >
            <TrendIcon size={isDense ? 12 : 15} aria-hidden="true" className="shrink-0" />
            <span className="sr-only">
              {trend === 'up'
                ? 'Increased by '
                : trend === 'down'
                  ? 'Decreased by '
                  : 'Changed by '}
            </span>
            <span className="min-w-0 max-w-full [overflow-wrap:anywhere]">
              {isolateBidiChildren(delta, 'stat-delta')}
            </span>
          </span>
        )}
      </div>

      {description && (
        <p className={`mt-auto min-w-0 max-w-full ${pinnedControl.denseSecondary} text-[var(--ink-muted)] [overflow-wrap:anywhere]`}>
          {isolateBidiChildren(description, 'stat-desc')}
        </p>
      )}
    </div>
  );
}
