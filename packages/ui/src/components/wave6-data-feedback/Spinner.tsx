import type { CSSProperties } from 'react';
import { M, superellipseCornerPoints } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { useDelayedVisibility } from '../../utils/delayed-visibility.ts';

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg';
export type SpinnerTone = 'accent' | 'current' | 'muted';

export interface SpinnerProps {
  size?: SpinnerSize;
  tone?: SpinnerTone;
  label?: string;
  delayMs?: number;
  className?: string;
  style?: CSSProperties;
}

const SIZE_PX: Record<SpinnerSize, number> = {
  xs: M / 5,       // 12 u
  sm: M / 4,       // 15 u
  md: (2 * M) / 5, // 24 u
  lg: M / 2,       // 30 u
};

const TONE_CLASSES: Record<SpinnerTone, string> = {
  accent: 'text-[var(--accent-focus)]',
  current: 'text-current',
  muted: 'text-[var(--ink-muted)]',
};

/** Generates a cubic superellipse (n = 3) perimeter path inside a 24x24 viewBox. */
function buildSquircleTrackPath(): string {
  const inset = 3;
  const min = inset;
  const max = 24 - inset;
  const r = 7;
  const segs = 12;

  const tr = superellipseCornerPoints(max - r, min + r, r, 1, -1, segs).reverse();
  const br = superellipseCornerPoints(max - r, max - r, r, 1, 1, segs);
  const bl = superellipseCornerPoints(min + r, max - r, r, -1, 1, segs).reverse();
  const tl = superellipseCornerPoints(min + r, min + r, r, -1, -1, segs);

  const pts = [...tr, ...br, ...bl, ...tl];
  return (
    pts
      .map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`)
      .join(' ') + ' Z'
  );
}

const SQUIRCLE_PATH = buildSquircleTrackPath();

export function Spinner({
  size = 'md',
  tone = 'accent',
  label = 'Loading',
  delayMs = 0,
  className,
  style,
}: SpinnerProps) {
  const visible = useDelayedVisibility(delayMs);
  if (!visible) {
    return null;
  }
  const dim = SIZE_PX[size];
  return (
    <span
      data-slot="spinner"
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex aspect-square shrink-0 items-center justify-center',
        TONE_CLASSES[tone],
        className,
      )}
      style={{ width: `${dim}px`, height: `${dim}px`, ...style }}
    >
      <svg
        aria-hidden="true"
        width={dim}
        height={dim}
        viewBox="0 0 24 24"
        fill="none"
        className="h-full w-full aspect-square"
      >
        <path
          d={SQUIRCLE_PATH}
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d={SQUIRCLE_PATH}
          pathLength={100}
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="28 72"
          className="animate-[monolith-squircle-orbit_1.1s_linear_infinite] motion-reduce:animate-none"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
