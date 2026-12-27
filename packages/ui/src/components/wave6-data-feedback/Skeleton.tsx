import type { CSSProperties } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import { useConcentricRadius, useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useDelayedVisibility } from '../../utils/delayed-visibility.ts';

export type SkeletonVariant = 'rect' | 'text' | 'circle' | 'superellipse';

export interface SkeletonProps {
  variant?: SkeletonVariant;
  width?: number | string;
  height?: number | string;
  lines?: number;
  delayMs?: number;
  className?: string;
  style?: CSSProperties;
}

export function Skeleton({
  variant = 'rect',
  width,
  height,
  lines = 1,
  delayMs = 0,
  className,
  style,
}: SkeletonProps) {
  const { density } = useMonolith();
  const visible = useDelayedVisibility(delayMs);
  const isDense = density === 'dense';
  const defaultHeight =
    variant === 'text' ? (isDense ? 12 : 16) : variant === 'circle' ? 40 : 80;
  const numericShortSide =
    typeof width === 'number' && typeof height === 'number'
      ? Math.min(width, height)
      : typeof height === 'number'
        ? height
        : typeof width === 'number'
          ? Math.min(width, defaultHeight)
          : defaultHeight;

  const concentricR = useConcentricRadius(numericShortSide, 0);
  const directR = cornerRadius(numericShortSide, 0, density);
  const resolvedRadius = variant === 'superellipse' ? directR : concentricR;

  if (!visible) {
    return null;
  }

  if (variant === 'text' && lines > 1) {
    let resolvedLineWidth: string | undefined;
    if (typeof width === 'number') {
      resolvedLineWidth = `${width}px`;
    } else if (width !== undefined) {
      resolvedLineWidth = width;
    }
    const lastLineWidth =
      resolvedLineWidth === undefined ? '68%' : `calc(${resolvedLineWidth} * 0.68)`;

    return (
      <div
        data-slot="skeleton"
        aria-hidden="true"
        className={cn('flex flex-col', isDense ? 'gap-[var(--space-micro)]' : 'gap-[var(--space-tight)]', className)}
        style={style}
      >
        {Array.from({ length: lines }).map((_, idx) => (
          <span
            key={idx}
            className="monolith-shape block animate-pulse motion-reduce:animate-none bg-[var(--surface-3)]"
            style={
              {
                height: typeof height === 'number' ? `${height}px` : (height ?? `${defaultHeight}px`),
                width: idx === lines - 1 ? lastLineWidth : (resolvedLineWidth ?? '100%'),
                '--r': `${resolvedRadius.toFixed(2)}px`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    );
  }

  return (
    <span
      data-slot="skeleton"
      aria-hidden="true"
      className={cn(
        'block animate-pulse motion-reduce:animate-none bg-[var(--surface-3)]',
        variant === 'circle' ? 'rounded-full' : 'monolith-shape',
        className,
      )}
      style={
        {
          width: typeof width === 'number' ? `${width}px` : (width ?? (variant === 'circle' ? '40px' : '100%')),
          height: typeof height === 'number' ? `${height}px` : (height ?? `${defaultHeight}px`),
          '--r': variant === 'circle' ? undefined : `${resolvedRadius.toFixed(2)}px`,
          ...style,
        } as CSSProperties
      }
    />
  );
}
