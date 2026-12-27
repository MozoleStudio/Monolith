import { useMemo } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import type { ChartSeriesIndex } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType } from '../../utils/typography.ts';
import { chartColorVar } from './helpers.ts';

export interface SparklineProps {
  /** Ordered quantitative sequence. */
  data: readonly number[];
  /** Accessible graphic label exposed via `role="img"` + `aria-label`. */
  label: string;
  /** Optional terminal or summary numeral displayed beside the sparkline in tabular figures. */
  value?: ReactNode;
  /** SVG width in px (default: 96). */
  width?: number;
  /** SVG height in px (default: 28). */
  height?: number;
  /** Categorical palette token slot 1..6 (default: 1 -> `--chart-1`). */
  seriesIndex?: ChartSeriesIndex;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLSpanElement>;
}

export function Sparkline({
  data,
  label,
  value,
  width = 96,
  height = 28,
  seriesIndex = 1,
  className,
  style,
  ref,
}: SparklineProps) {
  const { density } = useMonolith();
  const color = chartColorVar(seriesIndex - 1);

  const { linePath, endpoint } = useMemo(() => {
    const finite = data.filter((v) => Number.isFinite(v));
    if (finite.length === 0) {
      return { linePath: '', endpoint: null };
    }

    const padX = 4;
    const padY = 4;
    const innerW = Math.max(1, width - padX * 2);
    const innerH = Math.max(1, height - padY * 2);
    const min = Math.min(...finite);
    const max = Math.max(...finite);
    const span = max - min;

    const coords = finite.map((v, idx) => {
      const x =
        finite.length === 1
          ? padX + innerW / 2
          : padX + (innerW * idx) / (finite.length - 1);
      const y =
        span > 0
          ? padY + innerH - ((v - min) / span) * innerH
          : padY + innerH / 2;
      return { x, y };
    });

    const d = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
      .join(' ');

    return {
      linePath: d,
      endpoint: coords[coords.length - 1] ?? null,
    };
  }, [data, width, height]);

  return (
    <span
      data-slot="sparkline"
      ref={ref}
      className={cn(
        'inline-flex min-w-0 max-w-full flex-wrap items-center gap-[var(--space-tight)] align-middle',
        className,
      )}
      style={style}
    >
      <svg
        role="img"
        aria-label={label}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block shrink-0 overflow-visible"
      >
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {endpoint && (
          <circle
            data-slot="sparkline-endpoint"
            cx={endpoint.x}
            cy={endpoint.y}
            r={2.75}
            fill={color}
            stroke="var(--surface-2)"
            strokeWidth={1}
          />
        )}
      </svg>

      {value !== undefined && (
        <span
          data-slot="sparkline-value"
          className={cn(
            'min-w-0 max-w-full tabular-nums font-medium text-[var(--ink-primary)] [overflow-wrap:anywhere]',
            controlType[density].primary,
          )}
        >
          {isolateBidiChildren(value, 'sparkline-val')}
        </span>
      )}
    </span>
  );
}
