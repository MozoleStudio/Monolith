import { Progress as BaseProgress } from '@base-ui/react/progress';
import type { CSSProperties, ReactNode } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { cn } from '../../utils/cn.ts';
import { useDelayedVisibility } from '../../utils/delayed-visibility.ts';
import { controlType } from '../../utils/typography.ts';

export type ProgressSize = 'sm' | 'md' | 'lg';

export interface ProgressProps {
  value: number | null;
  min?: number;
  max?: number;
  label?: ReactNode;
  ariaLabel?: string;
  showValue?: boolean;
  size?: ProgressSize;
  delayMs?: number;
  className?: string;
  style?: CSSProperties;
}

const TRACK_HEIGHT: Record<'editorial' | 'dense', Record<ProgressSize, number>> = {
  editorial: { sm: 6, md: 8, lg: 12 },
  dense: { sm: 4, md: 6, lg: 8 },
};

export function Progress({
  value,
  min = 0,
  max = 100,
  label,
  ariaLabel,
  showValue = false,
  size = 'md',
  delayMs = 0,
  className,
  style,
}: ProgressProps) {
  const { density } = useMonolith();
  const visible = useDelayedVisibility(delayMs);
  if (!visible) {
    return null;
  }
  const isDense = density === 'dense';
  const heightPx = TRACK_HEIGHT[density][size];
  const radius = cornerRadius(heightPx, 0, density);
  const safeValue =
    value !== null && Number.isFinite(value)
      ? Math.min(Math.max(value, min), max)
      : null;

  return (
    <BaseProgress.Root
      data-slot="progress"
      value={safeValue}
      min={min}
      max={max}
      aria-label={!label ? (ariaLabel ?? 'Progress') : undefined}
      className={cn('flex w-full flex-col', isDense ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-micro)]', className)}
      style={style}
    >
      {(label || showValue) && (
        <div
          className={cn(
            'flex items-center justify-between gap-[var(--space-tight)]',
            controlType[density].primary,
          )}
        >
          {label ? (
            <BaseProgress.Label className="font-medium text-[var(--ink-secondary)]">
              {isolateBidiChildren(label, 'progress-label')}
            </BaseProgress.Label>
          ) : (
            <span />
          )}
          {showValue && (
            <BaseProgress.Value className={`font-mono ${controlType[density].secondary} tabular-nums text-[var(--ink-muted)]`}>
              {(formattedValue, currentValue) =>
                currentValue === null
                  ? null
                  : isolateBidiChildren(formattedValue, 'progress-val')
              }
            </BaseProgress.Value>
          )}
        </div>
      )}

      <BaseProgress.Track
        className="monolith-shape relative w-full overflow-hidden bg-[var(--surface-3)]"
        style={
          {
            height: `${heightPx}px`,
            '--r': `${radius.toFixed(2)}px`,
          } as CSSProperties
        }
      >
        <BaseProgress.Indicator
          className={cn(
            'h-full bg-[var(--accent-indicator)] transition-[width] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
            safeValue === null && 'w-1/3 animate-pulse motion-reduce:animate-none',
          )}
        />
      </BaseProgress.Track>
    </BaseProgress.Root>
  );
}
