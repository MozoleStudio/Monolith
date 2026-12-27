import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from 'react';
import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { bentoShellPadding, computeBentoColumns } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { buildIntrinsicGridTemplate } from './_internal.ts';
import type { MonolithCSSProperties } from './_internal.ts';

export { buildIntrinsicGridTemplate };

interface BentoGridContextValue {
  activeColumns: number;
  maxColumns: number;
}

const BentoGridContext = createContext<BentoGridContextValue>({
  activeColumns: 1,
  maxColumns: 4,
});

export interface BentoGridProps extends HTMLAttributes<HTMLDivElement> {
  /** Maximum column count (capped at 4 per Monolith intrinsic grid law). */
  maxColumns?: 1 | 2 | 3 | 4;
  /** Minimum card width CSS expression (defaults to var(--grid-card-min): 26ch Editorial / 22ch Dense). */
  minItemWidth?: string;
  /** Renders an outer bento shell with safe padding R_outer / 4 and ConcentricProvider. */
  shell?: boolean;
  /** Fallback short side of the outer bento shell in px before ResizeObserver measures. */
  shellShortSide?: number;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function BentoGrid({
  maxColumns = 4,
  minItemWidth,
  shell = false,
  shellShortSide = 480,
  className,
  style,
  ref,
  children,
  ...rest
}: BentoGridProps) {
  const { density } = useMonolith();
  const gridTemplateColumns = buildIntrinsicGridTemplate(
    density,
    maxColumns,
    minItemWidth,
  );
  const [gridEl, setGridEl] = useState<HTMLDivElement | null>(null);
  const tracksRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLSpanElement | null>(null);
  const [activeColumns, setActiveColumns] = useState<number>(maxColumns);

  const {
    radius: outerRadius,
    shortSide: measuredShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLDivElement>(shell ? (ref ?? null) : null, shellShortSide);
  const shellPad = bentoShellPadding(outerRadius);

  const assignGridRef = useCallback(
    (node: HTMLDivElement | null) => {
      setGridEl(node);
      if (shell) {
        measureRef(node);
      } else if (typeof ref === 'function') {
        ref(node);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [measureRef, ref, shell],
  );

  useIsoLayoutEffect(() => {
    if (!gridEl || typeof ResizeObserver === 'undefined') return;
    const targetEl = tracksRef.current ?? gridEl;
    const syncColumns = (inlineWidth?: number) => {
      const width =
        inlineWidth ??
        (targetEl.getBoundingClientRect().width || gridEl.getBoundingClientRect().width || gridEl.clientWidth);
      // The gap that matters is the one the tracks actually use, and that lives on the inner grid:
      // this element owns the size query, so its own `column-gap` is `normal`.
      const cs = getComputedStyle(targetEl);
      const gapPx = parseFloat(cs.columnGap) || parseFloat(cs.gap) || 0;
      const cardMinPx = rulerRef.current?.getBoundingClientRect().width || 240;
      const formulaCols = computeBentoColumns(width, cardMinPx, gapPx, maxColumns);
      const tracks =
        width > 0 && cs.gridTemplateColumns && cs.gridTemplateColumns !== 'none'
          ? cs.gridTemplateColumns
              .trim()
              .split(/\s+/)
              .filter(Boolean)
              .map((token) => Number.parseFloat(token))
          : [];
      const nonZeroTracks = tracks.filter((w) => Number.isFinite(w) && w > 0);
      const allTracksRespectMin =
        nonZeroTracks.length > 0 && nonZeroTracks.every((w) => w >= cardMinPx - 1);
      const nextCols =
        allTracksRespectMin &&
        nonZeroTracks.length <= maxColumns &&
        (nonZeroTracks.length === tracks.length || nonZeroTracks.length >= formulaCols)
          ? nonZeroTracks.length
          : formulaCols;
      setActiveColumns((prev) => (prev !== nextCols ? nextCols : prev));
    };

    syncColumns();
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentBoxSize?.[0];
      syncColumns(box?.inlineSize);
    });
    ro.observe(targetEl);
    return () => ro.disconnect();
  }, [gridEl, maxColumns, density, minItemWidth]);

  // `container-type: inline-size` makes an element its own size query against its *parent*: a
  // container that is also the grid reads the ancestor's `100cqw`, so its gap stayed at the parent's
  // value (measured: 14.1625 px at 360, 700 and 1200 px wide). The grid therefore lives one level in,
  // where `--grid-gap` resolves against this container's own inline size (12.5889 / 13.2536 /
  // 13.9117 px for the same three widths).
  const containerStyle: MonolithCSSProperties = {
    ...(minItemWidth ? { '--grid-card-min': minItemWidth } : undefined),
    ...(shell
      ? {
          '--r': `${outerRadius.toFixed(2)}px`,
          padding: `${shellPad.toFixed(2)}px`,
        }
      : undefined),
    ...style,
  };

  const gridStyle: MonolithCSSProperties = {
    gap: 'var(--grid-gap)',
    gridTemplateColumns,
  };

  const innerGrid = (
    <>
      <span
        ref={rulerRef}
        aria-hidden="true"
        className="pointer-events-none invisible fixed top-0 start-0 h-0 overflow-hidden"
        style={{ width: minItemWidth ?? 'var(--grid-card-min)' }}
      />
      {children}
    </>
  );

  const wrappedChildren = shell ? (
    <ConcentricProvider
      outerShortSide={measuredShortSide}
      accumulatedPadding={shellPad}
      borderWidth={1}
    >
      {innerGrid}
    </ConcentricProvider>
  ) : (
    innerGrid
  );

  return (
    <BentoGridContext.Provider value={{ activeColumns, maxColumns }}>
      <div
        data-slot="bento-grid"
        ref={assignGridRef}
        data-density={density}
        data-cols={activeColumns}
        className={cn(
          'monolith-container w-full min-w-0',
          shell &&
            'monolith-shape border border-[var(--border-subtle)] bg-[var(--surface-1)]',
          className,
        )}
        style={containerStyle}
        {...rest}
      >
        <div ref={tracksRef} className="monolith-container-tracks grid w-full min-w-0" style={gridStyle}>
          {wrappedChildren}
        </div>
      </div>
    </BentoGridContext.Provider>
  );
}

export interface BentoItemProps extends HTMLAttributes<HTMLDivElement> {
  /** Requested tile weight across available columns (1..4); clamps dynamically to live column count. */
  weight?: 1 | 2 | 3 | 4;
  /** Alias for `weight` kept for compositional compatibility. */
  colSpan?: 1 | 2 | 3 | 4;
  rowSpan?: 1 | 2;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

const ROW_SPAN_CLASSES: Record<1 | 2, string> = {
  1: 'row-span-1',
  2: 'row-span-2',
};

export function BentoItem({
  weight,
  colSpan = 1,
  rowSpan = 1,
  className,
  style,
  ref,
  children,
  ...rest
}: BentoItemProps) {
  const { activeColumns } = useContext(BentoGridContext);
  const requested = weight ?? colSpan;
  const resolvedSpan = Math.min(requested, Math.max(1, activeColumns));

  return (
    <div
      data-slot="bento-item"
      data-weight={requested}
      data-span={resolvedSpan}
      ref={ref}
      className={cn('min-w-0', ROW_SPAN_CLASSES[rowSpan], className)}
      style={{
        ...(resolvedSpan > 1 ? { gridColumn: `span ${resolvedSpan} / span ${resolvedSpan}` } : undefined),
        ...style,
      }}
      {...rest}
    >
      {children}
    </div>
  );
}
