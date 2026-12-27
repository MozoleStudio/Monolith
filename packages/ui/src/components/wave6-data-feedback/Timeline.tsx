import type { CSSProperties, ReactNode } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export type TimelineStatus = 'default' | 'accent' | 'success' | 'warning' | 'danger';

export interface TimelineEntry {
  id: string;
  title: ReactNode;
  timestamp?: string;
  description?: ReactNode;
  icon?: ReactNode;
  status?: TimelineStatus;
  content?: ReactNode;
}

export interface TimelineProps {
  items: readonly TimelineEntry[];
  className?: string;
  style?: CSSProperties;
}

const DOT_STYLES: Record<TimelineStatus, string> = {
  default: 'border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--ink-secondary)]',
  accent: 'border-[var(--accent-focus)] bg-[color-mix(in_oklab,var(--accent)_20%,transparent)] text-[var(--accent-focus)]',
  success: 'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-ink)]',
  warning: 'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-ink)]',
  danger: 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
};

export function Timeline({ items, className, style }: TimelineProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const innerDotR = cornerRadius(6, 0, density);

  const gapVar = isDense ? 'var(--space-sibling)' : 'var(--space-block)';

  return (
    <ol
      data-slot="timeline"
      className={cn('isolate relative flex flex-col gap-[var(--tl-gap)]', className)}
      style={{ '--tl-gap': gapVar, ...style } as CSSProperties}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        const status = item.status ?? 'default';
        const nodeSize = isDense ? 20 : 28;
        const nodeR = cornerRadius(nodeSize, 0, density);

        return (
          <li key={item.id} className="relative flex gap-[var(--space-sibling)]">
            <div className="relative flex flex-col items-center">
              <span
                aria-hidden="true"
                className={cn(
                  'monolith-shape z-10 flex shrink-0 items-center justify-center border',
                  DOT_STYLES[status],
                )}
                style={
                  {
                    width: `${nodeSize}px`,
                    height: `${nodeSize}px`,
                    '--r': `${nodeR.toFixed(2)}px`,
                  } as CSSProperties
                }
              >
                {item.icon ?? (
                  <span
                    className="monolith-shape h-1.5 w-1.5 bg-current"
                    style={{ '--r': `${innerDotR.toFixed(2)}px` } as CSSProperties}
                  />
                )}
              </span>
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 mx-auto w-px bg-[var(--border-subtle)]"
                  style={{
                    top: `calc(${nodeSize}px + var(--space-inline))`,
                    bottom: 'calc(-1 * var(--tl-gap) + var(--space-inline))',
                  }}
                />
              )}
            </div>

            <div className={cn('min-w-0 flex-1', !isLast && (isDense ? 'pb-[var(--space-tight)]' : 'pb-[var(--space-sibling)]'))}>
              <div className="flex flex-wrap items-baseline justify-between gap-[var(--space-tight)]">
                <div
                  className={cn(
                    'font-medium text-[var(--ink-primary)]',
                    controlType[density].primary,
                  )}
                >
                  {item.title}
                </div>
                {item.timestamp && (
                  <time className={`font-mono ${pinnedControl.denseSecondary} tabular-nums text-[var(--ink-muted)]`}>
                    {isolateBidiChildren(item.timestamp, `tl-time-${item.id}`)}
                  </time>
                )}
              </div>

              {item.description && (
                <p
                  className={cn(
                    'mt-[var(--space-hairline)] text-[var(--ink-secondary)]',
                    controlType[density].primary,
                  )}
                >
                  {item.description}
                </p>
              )}

              {item.content && <div className="mt-[var(--space-tight)]">{item.content}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
