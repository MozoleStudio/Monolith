import { useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode, Ref } from 'react';
import { ChartLine, Table2 } from 'lucide-react';
import {
  CONTROL_HEIGHTS,
  cornerRadius,
  isTightShellPadding,
} from '@mozole/monolith-core';
import type { ChartMarkerShape } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  ConcentricReset,
  useConcentricRadius,
  useMeasuredRadius,
  useMonolith,
} from '../context/MonolithProvider.tsx';
import { cn } from '../utils/cn.ts';
import { withHitArea } from '../utils/hit-area.ts';
import { useRafSchedule } from '../utils/raf-schedule.ts';
import { useResizeSubscription } from '../utils/resize-subscription.ts';
import { controlType } from '../utils/typography.ts';
import { blockInteriorPadding, interiorPaddingStyle } from './interior-padding.ts';
import { DataTable } from './wave6-data-feedback/DataTable.tsx';
import type { DataTableColumn } from './wave6-data-feedback/DataTable.tsx';
import {
  chartColorVar,
  chartSeriesChannel,
  formatChartValue,
} from './wave7-data-visualization/helpers.ts';
import type { ChartSeries } from './wave7-data-visualization/helpers.ts';

export interface ChartMarkerProps {
  marker: ChartMarkerShape;
  cx: number;
  cy: number;
  r?: number;
  color: string;
  seriesId?: string;
  pointIndex?: number;
  decorative?: boolean;
}

export function ChartMarker({
  marker,
  cx,
  cy,
  r = 3.5,
  color,
  seriesId,
  pointIndex,
  decorative = false,
}: ChartMarkerProps) {
  const dataAttrs = decorative
    ? {}
    : {
        'data-slot': 'chart-point',
        'data-marker': marker,
        'data-series': seriesId,
        'data-index': pointIndex,
      };

  switch (marker) {
    case 'square':
      return (
        <rect
          {...dataAttrs}
          x={cx - r}
          y={cy - r}
          width={r * 2}
          height={r * 2}
          fill={color}
          stroke="var(--surface-2)"
          strokeWidth={1.25}
        />
      );
    case 'diamond': {
      const d = r * 1.2;
      return (
        <polygon
          {...dataAttrs}
          points={`${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`}
          fill={color}
          stroke="var(--surface-2)"
          strokeWidth={1.25}
        />
      );
    }
    case 'triangle': {
      const h = r * 1.15;
      return (
        <polygon
          {...dataAttrs}
          points={`${cx},${cy - h} ${cx + h},${cy + h} ${cx - h},${cy + h}`}
          fill={color}
          stroke="var(--surface-2)"
          strokeWidth={1.25}
        />
      );
    }
    case 'cross':
      return (
        <path
          {...dataAttrs}
          d={`M ${cx - r} ${cy - r} L ${cx + r} ${cy + r} M ${cx + r} ${cy - r} L ${cx - r} ${cy + r}`}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeLinecap="round"
        />
      );
    case 'ring':
      return (
        <circle
          {...dataAttrs}
          cx={cx}
          cy={cy}
          r={r}
          fill="var(--surface-2)"
          stroke={color}
          strokeWidth={2}
        />
      );
    case 'circle':
    default:
      return (
        <circle
          {...dataAttrs}
          cx={cx}
          cy={cy}
          r={r}
          fill={color}
          stroke="var(--surface-2)"
          strokeWidth={1.25}
        />
      );
  }
}

interface ChartTableRow {
  id: string;
  label: string;
  values: Record<string, number | null>;
}

export interface ChartPlotContext {
  plotWidth: number;
  plotHeight: number;
  activePointIndex: number | null;
  activeSeriesIndex: number;
}

export interface ChartShellLabels {
  keyboardHintSingle?: string;
  keyboardHintMulti?: string;
}

export interface ChartShellProps {
  slot: 'bar-chart' | 'line-chart' | 'area-chart';
  title?: string;
  summary?: string;
  xLabel?: string;
  series: readonly ChartSeries[];
  labels: readonly string[];
  textLabels?: ChartShellLabels;
  height: number;
  valueFormatter?: (value: number) => string;
  getPointX: (pointIndex: number, plotWidth: number) => number;
  resolvePointIndex: (relX: number, plotWidth: number) => number;
  renderPlot: (ctx: ChartPlotContext) => ReactNode;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}

function estimateReadoutShortSide(
  density: 'editorial' | 'dense',
  seriesCount: number,
): number {
  const rowH = density === 'dense' ? 15 : 18;
  const gap = density === 'dense' ? 2 : 4;
  const contentH = rowH + Math.max(1, seriesCount) * (rowH + gap) + 2;
  let shortSide = contentH + 16;
  for (let i = 0; i < 4; i += 1) {
    const r = cornerRadius(shortSide, 0, density);
    const pad = blockInteriorPadding(r);
    shortSide = contentH + pad * 2;
  }
  return Math.max(24, Math.round(shortSide));
}

function ChartReadout({
  label,
  series,
  activeSeriesIndex,
  crosshairX,
  plotWidth,
  valueFormatter,
}: {
  label: string;
  series: readonly ChartSeries[];
  activeSeriesIndex: number;
  crosshairX: number;
  plotWidth: number;
  valueFormatter?: (value: number) => string;
}) {
  const { density } = useMonolith();
  const readoutRef = useRef<HTMLDivElement>(null);
  const estimatedShortSide = estimateReadoutShortSide(density, series.length);
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    readoutRef,
    estimatedShortSide,
    0,
    { standalone: true },
  );

  const availableBefore = Math.floor(crosshairX - 18);
  const availableAfter = Math.floor(plotWidth - crosshairX - 18);
  const placeBeforeCrosshair = crosshairX > plotWidth * 0.5 && availableBefore >= 120;
  const canPlaceAfter = !placeBeforeCrosshair && availableAfter >= 120;
  const maxWidth = placeBeforeCrosshair
    ? Math.max(120, Math.min(plotWidth - 16, availableBefore))
    : canPlaceAfter
      ? Math.max(120, Math.min(plotWidth - 16, availableAfter))
      : Math.max(120, plotWidth - 16);

  const positionStyle: CSSProperties = placeBeforeCrosshair
    ? {
        left: `${Math.max(8, Math.round(crosshairX - 10))}px`,
        top: '8px',
        transform: 'translateX(-100%)',
        maxWidth: `${maxWidth}px`,
      }
    : canPlaceAfter
      ? {
          left: `${Math.min(Math.max(8, plotWidth - 8), Math.round(crosshairX + 10))}px`,
          top: '8px',
          maxWidth: `${maxWidth}px`,
        }
      : {
          left: '8px',
          top: '8px',
          maxWidth: `${maxWidth}px`,
        };

  return (
    <div
      data-slot="chart-readout"
      ref={measureRef}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          ...interiorPaddingStyle(radius, 'block'),
          ...positionStyle,
        } as CSSProperties
      }
      className={cn(
        'monolith-shape pointer-events-none absolute z-[var(--z-sticky)] flex flex-col gap-[var(--space-hairline)]',
        'border border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--ink-primary)] shadow-[var(--shadow-2)] tabular-nums',
        controlType[density].secondary,
      )}
    >
      <div className="font-semibold text-[var(--ink-primary)] break-words">{label}</div>
      {series.map((s, sIdx) => {
        const datum = s.data.find((d) => d.label === label);
        const channel = chartSeriesChannel(sIdx);
        const color = chartColorVar(sIdx);
        const isFocusedSeries = series.length > 1 && sIdx === activeSeriesIndex;
        return (
          <div
            key={s.id}
            data-active={isFocusedSeries ? 'true' : undefined}
            className="flex items-baseline justify-between gap-[var(--space-sibling)]"
          >
            <span className="inline-flex min-w-0 items-baseline gap-[var(--space-inline)] text-[var(--ink-secondary)]">
              <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden="true" className="shrink-0 self-center">
                <ChartMarker marker={channel.marker} cx={6} cy={6} r={3.5} color={color} decorative />
              </svg>
              <span className={cn('min-w-0 break-words', isFocusedSeries && 'font-semibold text-[var(--ink-primary)]')}>
                {s.label}
              </span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-medium text-[var(--ink-primary)] tabular-nums">
              {datum !== undefined && Number.isFinite(datum.value)
                ? formatChartValue(datum.value, valueFormatter)
                : '—'}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function ChartShell({
  slot,
  title,
  summary,
  xLabel,
  series,
  labels,
  textLabels,
  height,
  valueFormatter,
  getPointX,
  resolvePointIndex,
  renderPlot,
  className,
  style,
  ref,
}: ChartShellProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const summaryId = useId();
  const titleId = useId();
  const keysHintId = useId();

  const fallbackShortSide = Math.min(Math.max(height, 160), 260);
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(
    ref ?? null,
    fallbackShortSide,
  );
  const resolvedPadding = blockInteriorPadding(radius);
  const isTightShell = isTightShellPadding(resolvedPadding, radius, 1);

  const toggleHeight = CONTROL_HEIGHTS[density].sm;
  const toggleRadius = useConcentricRadius(toggleHeight, 0);

  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [activePointIndex, setActivePointIndex] = useState<number | null>(null);
  const [activeSeriesIndex, setActiveSeriesIndex] = useState(0);
  const [interactionSource, setInteractionSource] = useState<'pointer' | 'touch' | 'keyboard' | null>(null);

  const plotRef = useRef<HTMLDivElement | null>(null);
  const [plotWidth, setPlotWidth] = useState(560);
  /** Latest pointer position; the scheduled frame reads it, so coalesced moves lose nothing. */
  const pointerClientXRef = useRef(0);

  useResizeSubscription(
    () => {
      const el = plotRef.current;
      if (!el) return;
      const w = el.clientWidth || el.getBoundingClientRect().width;
      if (w > 0) setPlotWidth(Math.round(w));
    },
    { targets: [plotRef], enabled: viewMode === 'chart' },
  );

  // Pointermove bursts coalesce into one measurement and state update per frame. The rect is read
  // fresh inside the frame: it shifts on horizontal scroll and position-only layout changes, which
  // the resize subscription does not observe.
  const schedulePointerMove = useRafSchedule(() => {
    if (labels.length === 0) return;
    const el = plotRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = pointerClientXRef.current - rect.left;
    const idx = resolvePointIndex(relX, rect.width > 0 ? rect.width : plotWidth);
    if (idx >= 0) {
      setInteractionSource('pointer');
      setActivePointIndex(idx);
    }
  });

  const safeSeriesIndex =
    series.length > 0 ? Math.min(Math.max(0, activeSeriesIndex), series.length - 1) : 0;

  const safeActivePointIndex =
    activePointIndex !== null && activePointIndex >= 0 && activePointIndex < labels.length
      ? activePointIndex
      : null;

  const activeLabel =
    safeActivePointIndex !== null ? labels[safeActivePointIndex]! : null;

  const crosshairX =
    safeActivePointIndex !== null && labels.length > 0
      ? getPointX(safeActivePointIndex, plotWidth)
      : null;

  const liveAnnouncement = useMemo(() => {
    if (activeLabel === null || safeActivePointIndex === null || series.length === 0) return '';
    const activeSeries = series[safeSeriesIndex] ?? series[0]!;
    const datum = activeSeries.data.find((d) => d.label === activeLabel);
    const formatted =
      datum !== undefined && Number.isFinite(datum.value)
        ? formatChartValue(datum.value, valueFormatter)
        : 'no data';
    return `${activeSeries.label}, ${activeLabel}: ${formatted}`;
  }, [activeLabel, safeActivePointIndex, safeSeriesIndex, series, valueFormatter]);

  const tableRows = useMemo<ChartTableRow[]>(
    () =>
      labels.map((label, idx) => {
        const values: Record<string, number | null> = {};
        for (const s of series) {
          const found = s.data.find((d) => d.label === label);
          values[s.id] = found && Number.isFinite(found.value) ? found.value : null;
        }
        return { id: `${idx}-${label}`, label, values };
      }),
    [labels, series],
  );

  const tableColumns = useMemo<DataTableColumn<ChartTableRow>[]>(
    () => [
      {
        id: 'category',
        header: xLabel ?? 'Category',
        accessor: (row) => row.label,
        sortable: true,
      },
      ...series.map<DataTableColumn<ChartTableRow>>((s) => ({
        id: s.id,
        header: s.label,
        accessor: (row) => row.values[s.id] ?? null,
        cell: (row) => {
          const v = row.values[s.id];
          return v == null ? '—' : formatChartValue(v, valueFormatter);
        },
        align: 'right',
        sortable: true,
      })),
    ],
    [series, valueFormatter, xLabel],
  );

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.pointerType !== 'touch' && event.pointerType !== 'pen') || labels.length === 0) {
      return;
    }
    const el = plotRef.current;
    if (!el) return;
    schedulePointerMove.cancel();
    const rect = el.getBoundingClientRect();
    const relX = event.clientX - rect.left;
    const idx = resolvePointIndex(relX, rect.width > 0 ? rect.width : plotWidth);
    if (idx >= 0) {
      setInteractionSource('touch');
      setActivePointIndex(idx);
    }
  };

  const handlePointerCancel = () => {
    schedulePointerMove.cancel();
    if (interactionSource === 'touch') {
      setActivePointIndex(null);
      setInteractionSource(null);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (labels.length === 0) return;
    pointerClientXRef.current = event.clientX;
    schedulePointerMove();
  };

  const handlePointerLeave = () => {
    schedulePointerMove.cancel();
    if (interactionSource === 'pointer') {
      setActivePointIndex(null);
      setInteractionSource(null);
    }
  };

  const handleFocus = () => {
    schedulePointerMove.cancel();
    if (interactionSource !== 'keyboard' && interactionSource !== 'touch') {
      setInteractionSource('keyboard');
      setActivePointIndex(null);
      setActiveSeriesIndex(0);
    }
  };

  const handleBlur = () => {
    schedulePointerMove.cancel();
    setActivePointIndex(null);
    setInteractionSource(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (labels.length === 0) return;
    switch (event.key) {
      case 'ArrowRight': {
        event.preventDefault();
        setInteractionSource('keyboard');
        setActivePointIndex((prev) => {
          const clamped = prev !== null && prev >= 0 && prev < labels.length ? prev : null;
          return clamped === null ? 0 : Math.min(labels.length - 1, clamped + 1);
        });
        break;
      }
      case 'ArrowLeft': {
        event.preventDefault();
        setInteractionSource('keyboard');
        setActivePointIndex((prev) => {
          const clamped = prev !== null && prev >= 0 && prev < labels.length ? prev : null;
          return clamped === null ? labels.length - 1 : Math.max(0, clamped - 1);
        });
        break;
      }
      case 'ArrowDown': {
        if (series.length <= 1) return;
        event.preventDefault();
        setInteractionSource('keyboard');
        setActivePointIndex((prev) =>
          prev !== null && prev >= 0 && prev < labels.length ? prev : 0,
        );
        setActiveSeriesIndex((prev) => (prev + 1) % series.length);
        break;
      }
      case 'ArrowUp': {
        if (series.length <= 1) return;
        event.preventDefault();
        setInteractionSource('keyboard');
        setActivePointIndex((prev) =>
          prev !== null && prev >= 0 && prev < labels.length ? prev : 0,
        );
        setActiveSeriesIndex((prev) => (prev - 1 + series.length) % series.length);
        break;
      }
      case 'Home': {
        event.preventDefault();
        setInteractionSource('keyboard');
        setActivePointIndex(0);
        break;
      }
      case 'End': {
        event.preventDefault();
        setInteractionSource('keyboard');
        setActivePointIndex(labels.length - 1);
        break;
      }
      case 'Escape': {
        event.preventDefault();
        setActivePointIndex(null);
        break;
      }
      default:
        break;
    }
  };

  const iconSize = isDense ? 12 : 15;
  const keysHint =
    series.length > 1
      ? (textLabels?.keyboardHintMulti ??
        'Use the left and right arrow keys to inspect values, the up and down arrow keys to switch series, and Home or End to jump to the first or last value. Escape clears the reading.')
      : (textLabels?.keyboardHintSingle ??
        'Use the left and right arrow keys to inspect values, and Home or End to jump to the first or last value. Escape clears the reading.');
  const plotDescribedBy =
    [summary ? summaryId : null, labels.length > 0 ? keysHintId : null].filter(Boolean).join(' ') ||
    undefined;

  const content = (
    <>
      {(title || summary) && (
        <div className="flex min-w-0 flex-col gap-[var(--space-hairline)]">
          {title && (
            <h3
              id={titleId}
              className={cn(
                'm-0 font-semibold text-[var(--ink-primary)]',
                controlType[density].primary,
              )}
            >
              {title}
            </h3>
          )}
          {summary && (
            <p
              id={summaryId}
              className={cn('m-0 text-[var(--ink-secondary)]', controlType[density].secondary)}
            >
              {summary}
            </p>
          )}
        </div>
      )}

      <div
        data-slot="chart-live"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {liveAnnouncement}
      </div>

      {viewMode === 'chart' && labels.length > 0 ? (
        <span id={keysHintId} className="sr-only">
          {keysHint}
        </span>
      ) : null}

      {viewMode === 'table' ? (
        <DataTable
          columns={tableColumns}
          data={tableRows}
          getRowId={(row) => row.id}
          stickyHeader={false}
          aria-label={title ? `${title} data table` : 'Chart data table'}
        />
      ) : (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow-key datum and series inspection is the accessible chart keyboard contract
        <div
          ref={plotRef}
          data-slot="chart-plot"
          role="region"
          aria-roledescription="chart"
          aria-label={title ?? 'Data chart'}
          aria-describedby={plotDescribedBy}
          tabIndex={0}
          onPointerDown={handlePointerDown}
          onPointerCancel={handlePointerCancel}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className="monolith-focusable-outline isolate relative w-full min-w-0 select-none"
        >
          {renderPlot({
            plotWidth,
            plotHeight: height,
            activePointIndex: safeActivePointIndex,
            activeSeriesIndex: safeSeriesIndex,
          })}

          {safeActivePointIndex !== null && activeLabel !== null && crosshairX !== null && (
            <ChartReadout
              label={activeLabel}
              series={series}
              activeSeriesIndex={safeSeriesIndex}
              crosshairX={crosshairX}
              plotWidth={plotWidth}
              valueFormatter={valueFormatter}
            />
          )}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-end gap-[var(--space-tight)] border-t border-[var(--border-subtle)] pt-[var(--space-tight)]">
        <button
          type="button"
          data-slot="chart-view-toggle"
          aria-pressed={viewMode === 'table'}
          onClick={() => {
            schedulePointerMove.cancel();
            setActivePointIndex(null);
            setInteractionSource(null);
            setViewMode((prev) => (prev === 'chart' ? 'table' : 'chart'));
          }}
          style={
            {
              '--r': `${toggleRadius.toFixed(2)}px`,
              height: `${toggleHeight}px`,
              ...interiorPaddingStyle(toggleRadius, 'inline'),
            } as CSSProperties
          }
          className={withHitArea(
            'monolith-shape monolith-focusable inline-flex shrink-0 cursor-pointer items-center gap-[var(--space-micro)] whitespace-nowrap select-none',
            'border border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--ink-primary)]',
            'transition-[background-color,border-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
            'hover:border-[var(--border-hover)] hover:bg-[var(--surface-3-hover)] active:bg-[var(--surface-3-active)]',
            controlType[density].secondary,
            'leading-none font-medium',
          )}
        >
          {viewMode === 'chart' ? (
            <>
              <Table2 size={iconSize} aria-hidden="true" className="shrink-0" />
              <span>View as table</span>
            </>
          ) : (
            <>
              <ChartLine size={iconSize} aria-hidden="true" className="shrink-0" />
              <span>View as chart</span>
            </>
          )}
        </button>
      </div>
    </>
  );

  return (
    <div
      data-slot={slot}
      ref={measureRef}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          padding: `${resolvedPadding}px`,
          ...style,
        } as CSSProperties
      }
      className={cn(
        'monolith-shape relative flex h-full w-full min-w-0 flex-col gap-[var(--space-sibling)]',
        'border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)]',
        className,
      )}
    >
      {isTightShell ? (
        <ConcentricProvider
          outerShortSide={shortSide}
          accumulatedPadding={resolvedPadding}
          borderWidth={1}
        >
          {content}
        </ConcentricProvider>
      ) : (
        <ConcentricReset>{content}</ConcentricReset>
      )}
    </div>
  );
}
