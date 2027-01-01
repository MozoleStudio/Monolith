import { useMemo } from 'react';
import type { CSSProperties, Ref } from 'react';
import { MIN_LABEL_PX } from '@mozole/monolith-core';
import { useMonolith } from '../context/MonolithProvider.tsx';
import { useRootFontScale } from '../utils/root-font-scale.ts';
import { ChartMarker, ChartShell } from './chart-shell.tsx';
import type { ChartShellLabels } from './chart-shell.tsx';
import {
  chartColorVar,
  chartSeriesChannel,
  computeNiceDomain,
  computePointX,
  estimateSvgTextWidth,
  formatChartValue,
  layoutCategoryAxis,
  normalizeChartLabels,
  resolveDirectLabelPositions,
  resolveNearestIndex,
  truncateChartLabelToWidth,
  valueToY,
  wrapLegendLabel,
} from './wave7-data-visualization/helpers.ts';
import type { ChartSeries, DirectLabelTarget } from './wave7-data-visualization/helpers.ts';

export interface CartesianSeriesChartProps {
  series: readonly ChartSeries[];
  title?: string;
  summary?: string;
  xLabel?: string;
  yLabel?: string;
  /** SVG plot height in px (default: 240). */
  height?: number;
  valueFormatter?: (value: number) => string;
  showGrid?: boolean;
  showPoints?: boolean;
  showDirectLabels?: boolean;
  labels?: ChartShellLabels;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}

interface InternalCartesianChartProps extends CartesianSeriesChartProps {
  slot: 'area-chart' | 'line-chart';
  variant: 'area' | 'line';
  zeroBaseline: boolean;
}

/** Shared cartesian SVG plot for `AreaChart` and `LineChart`. */
export function CartesianSeriesChart({
  slot,
  variant,
  zeroBaseline,
  series,
  title,
  summary,
  xLabel,
  yLabel,
  height = 240,
  valueFormatter,
  showGrid = true,
  showPoints = true,
  showDirectLabels = true,
  labels: textLabels,
  className,
  style,
  ref,
}: InternalCartesianChartProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const fontScale = useRootFontScale();
  const tickFontSize = MIN_LABEL_PX * fontScale;
  const tickFontSizeCss = `calc(${MIN_LABEL_PX} * var(--type-unit, 1px))`;
  const isArea = variant === 'area';

  const labels = useMemo(() => normalizeChartLabels(series), [series]);

  const domain = useMemo(() => {
    const values = series.flatMap((s) => s.data.map((d) => d.value));
    return computeNiceDomain(values, { zeroBaseline, tickCount: 5 });
  }, [series, zeroBaseline]);

  const maxTickChars = useMemo(
    () =>
      Math.max(
        2,
        ...domain.ticks.map((t) => formatChartValue(t, valueFormatter).length),
      ),
    [domain.ticks, valueFormatter],
  );

  const maxDirectLabelWidth = useMemo(
    () => Math.max(0, ...series.map((s) => estimateSvgTextWidth(s.label, tickFontSize, 500))),
    [series, tickFontSize],
  );

  const padLeft = Math.max(Math.ceil(44 * fontScale), Math.ceil(maxTickChars * 8.2 * fontScale + 14));
  const padTop = yLabel ? Math.ceil(26 * fontScale) : Math.ceil(14 * fontScale);
  const padBottom = fontScale > 1 ? Math.ceil(tickFontSize * 1.4) + 14 : 28;
  const xTickOffsetY = fontScale > 1 ? Math.ceil(tickFontSize * 1.25) + 6 : 16;

  const getPlotGeometry = (plotWidth: number) => {
    const widePadRight =
      showDirectLabels && series.length > 0
        ? Math.min(Math.round(plotWidth * 0.34), Math.max(76, Math.ceil(maxDirectLabelWidth + 16)))
        : 16;
    const narrowDirectLabels =
      showDirectLabels &&
      series.length > 0 &&
      (plotWidth <= 480 || maxDirectLabelWidth > Math.max(0, widePadRight - 12));
    const padRight = narrowDirectLabels ? 16 : widePadRight;
    const xStart = padLeft + Math.ceil(8 * fontScale);
    const xEnd = Math.max(xStart + 24, plotWidth - padRight);
    const availableDirectLabelWidth = Math.max(0, plotWidth - (xEnd + 10) - 2);
    return { xStart, xEnd, padRight, availableDirectLabelWidth, narrowDirectLabels };
  };

  return (
    <ChartShell
      slot={slot}
      ref={ref}
      title={title}
      summary={summary}
      xLabel={xLabel}
      series={series}
      labels={labels}
      textLabels={textLabels}
      height={height}
      valueFormatter={valueFormatter}
      className={className}
      style={style}
      getPointX={(pointIndex, plotWidth) => {
        const { xStart, xEnd } = getPlotGeometry(plotWidth);
        return computePointX(pointIndex, labels.length, xStart, xEnd, 'point');
      }}
      resolvePointIndex={(relX, plotWidth) => {
        const { xStart, xEnd } = getPlotGeometry(plotWidth);
        return resolveNearestIndex(relX, labels.length, xStart, xEnd, 'point');
      }}
      renderPlot={({ plotWidth, plotHeight, activePointIndex, activeSeriesIndex }) => {
        const { xStart, xEnd, availableDirectLabelWidth, narrowDirectLabels } =
          getPlotGeometry(plotWidth);
        const plotBottom = Math.max(padTop + 24, plotHeight - padBottom);
        const baselineY = isArea
          ? valueToY(0, domain, padTop, plotBottom)
          : zeroBaseline && domain.min <= 0 && domain.max >= 0
            ? valueToY(0, domain, padTop, plotBottom)
            : plotBottom;
        const legendRowHeight = Math.ceil((isDense ? 16 : 18) * fontScale);
        const legendStartOffsetY = fontScale > 1 ? xTickOffsetY + Math.ceil(20 * fontScale) : 32;
        const legendAvailableWidth = Math.max(24, plotWidth - padLeft - 40);
        const legendLines = narrowDirectLabels
          ? series.flatMap((s, sIdx) =>
              wrapLegendLabel(s.label, legendAvailableWidth, tickFontSize, 500).map(
                (text, lineIdx) => ({ series: s, sIdx, text, lineIdx }),
              ),
            )
          : [];
        const legendHeight = narrowDirectLabels
          ? legendLines.length * legendRowHeight + Math.ceil(12 * fontScale) + Math.max(0, legendStartOffsetY - padBottom)
          : 0;
        const svgHeight = plotHeight + legendHeight;

        const directTargets: DirectLabelTarget[] = [];

        const seriesGeometries = series.map((s, sIdx) => {
          const channel = chartSeriesChannel(sIdx);
          const color = chartColorVar(sIdx);
          type PlotPoint = { x: number; y: number; index: number; label: string; value: number };
          const segments: PlotPoint[][] = [];
          let currentSegment: PlotPoint[] = [];

          labels.forEach((label, ptIdx) => {
            const datum = s.data.find((d) => d.label === label);
            if (!datum || !Number.isFinite(datum.value)) {
              if (currentSegment.length > 0) {
                segments.push(currentSegment);
                currentSegment = [];
              }
              return;
            }
            const y = valueToY(datum.value, domain, padTop, plotBottom);
            if (!Number.isFinite(y)) {
              if (currentSegment.length > 0) {
                segments.push(currentSegment);
                currentSegment = [];
              }
              return;
            }
            currentSegment.push({
              x: computePointX(ptIdx, labels.length, xStart, xEnd, 'point'),
              y,
              index: ptIdx,
              label,
              value: datum.value,
            });
          });
          if (currentSegment.length > 0) {
            segments.push(currentSegment);
          }

          const points = segments.flat();
          const lastPt = points[points.length - 1];
          if (showDirectLabels && !narrowDirectLabels && lastPt) {
            directTargets.push({
              seriesIndex: sIdx,
              id: s.id,
              label: s.label,
              idealY: lastPt.y,
              colorVar: color,
            });
          }

          const lineD = segments
            .filter((seg) => seg.length > 0)
            .map((seg) =>
              seg.length === 1
                ? `M ${seg[0]!.x.toFixed(2)} ${seg[0]!.y.toFixed(2)} L ${seg[0]!.x.toFixed(2)} ${seg[0]!.y.toFixed(2)}`
                : seg
                    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
                    .join(' '),
            )
            .join(' ');

          const areaD = isArea
            ? segments
                .filter((seg) => seg.length >= 2)
                .map(
                  (seg) =>
                    `M ${seg[0]!.x.toFixed(2)} ${baselineY.toFixed(2)} ${seg
                      .map((pt) => `L ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
                      .join(' ')} L ${seg[seg.length - 1]!.x.toFixed(2)} ${baselineY.toFixed(2)} Z`,
                )
                .join(' ')
            : '';

          return { series: s, seriesIndex: sIdx, channel, color, points, lineD, areaD };
        });

        const directLabels = resolveDirectLabelPositions(
          directTargets,
          padTop + Math.ceil(6 * fontScale),
          plotBottom - Math.ceil(6 * fontScale),
          legendRowHeight,
        );
        const xTicks = layoutCategoryAxis(
          labels,
          xStart,
          xEnd,
          plotWidth,
          tickFontSize,
          'point',
        );

        const safeActivePointIndex =
          activePointIndex !== null && activePointIndex >= 0 && activePointIndex < labels.length
            ? activePointIndex
            : null;
        const crosshairX =
          safeActivePointIndex !== null && labels.length > 0
            ? computePointX(safeActivePointIndex, labels.length, xStart, xEnd, 'point')
            : null;
        const yLabelLayout = yLabel
          ? truncateChartLabelToWidth(
              yLabel,
              Math.max(40, plotWidth - padLeft - 8),
              tickFontSize,
              500,
            )
          : null;

        return (
          <svg
            aria-hidden="true"
            style={{ direction: 'ltr' }}
            width={plotWidth}
            height={svgHeight}
            viewBox={`0 0 ${plotWidth} ${svgHeight}`}
            className="block w-full overflow-visible"
          >
            {yLabel && yLabelLayout && (
              <text
                data-slot="chart-y-label"
                x={padLeft}
                y={10}
                textAnchor="start"
                dominantBaseline="middle"
                fill="var(--ink-secondary)"
                fontSize={tickFontSize}
                fontWeight={500}
                style={{ fontSize: tickFontSizeCss }}
              >
                {yLabelLayout.displayLabel}
                {yLabelLayout.truncated && <title>{yLabel}</title>}
              </text>
            )}
            {showGrid &&
              domain.ticks.map((tick) => {
                const y = valueToY(tick, domain, padTop, plotBottom);
                if (isArea ? Math.abs(tick) < 1e-9 : Math.abs(y - baselineY) < 0.5) {
                  return null;
                }
                return (
                  <line
                    key={`grid-${tick}`}
                    x1={padLeft}
                    x2={xEnd}
                    y1={y}
                    y2={y}
                    stroke="var(--border-subtle)"
                    strokeWidth={1}
                    strokeDasharray="2 3"
                  />
                );
              })}

            <line
              data-slot="chart-baseline"
              x1={padLeft}
              x2={xEnd}
              y1={baselineY}
              y2={baselineY}
              stroke="var(--border-strong)"
              strokeWidth={1}
            />

            {domain.ticks.map((tick) => {
              const y = valueToY(tick, domain, padTop, plotBottom);
              return (
                <text
                  key={`ytick-${tick}`}
                  x={padLeft - 8}
                  y={y}
                  textAnchor="end"
                  dominantBaseline="middle"
                  fill="var(--ink-secondary)"
                  fontSize={tickFontSize}
                  style={{ fontSize: tickFontSizeCss, fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatChartValue(tick, valueFormatter)}
                </text>
              );
            })}

            {xTicks.map((tick) => (
              <text
                key={`xtick-${tick.index}-${tick.fullLabel}`}
                x={tick.x}
                y={plotBottom + xTickOffsetY}
                textAnchor={tick.textAnchor}
                fill="var(--ink-secondary)"
                fontSize={tickFontSize}
                style={{ fontSize: tickFontSizeCss }}
              >
                {tick.displayLabel}
                {tick.truncated && <title>{tick.fullLabel}</title>}
              </text>
            ))}

            {isArea &&
              seriesGeometries.map(({ series: s, color, areaD }) =>
                areaD ? (
                  <path
                    key={`area-${s.id}`}
                    data-slot="chart-area"
                    data-series={s.id}
                    d={areaD}
                    fill={color}
                    fillOpacity={0.18}
                  />
                ) : null,
              )}

            {crosshairX !== null && (
              <rect
                data-slot="chart-crosshair"
                x={crosshairX - 0.5}
                y={padTop}
                width={1}
                height={Math.max(1, plotBottom - padTop)}
                fill="var(--border-strong)"
                pointerEvents="none"
              />
            )}

            {seriesGeometries.map(({ series: s, seriesIndex, channel, color, points, lineD }) => {
              const isFocusedSeries =
                safeActivePointIndex !== null &&
                series.length > 1 &&
                seriesIndex === activeSeriesIndex;
              return (
                <g key={s.id}>
                  {lineD && (
                    <path
                      data-slot="chart-line"
                      data-series={s.id}
                      d={lineD}
                      fill="none"
                      stroke={color}
                      strokeWidth={isFocusedSeries ? 2.5 : 2}
                      strokeDasharray={channel.dashArray || undefined}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {showPoints &&
                    points.map((pt) => {
                      const isActive = safeActivePointIndex === pt.index;
                      return (
                        <ChartMarker
                          key={`${s.id}-${pt.index}`}
                          marker={channel.marker}
                          cx={pt.x}
                          cy={pt.y}
                          r={isActive ? 5 : 3.5}
                          color={color}
                          seriesId={s.id}
                          pointIndex={pt.index}
                        />
                      );
                    })}
                </g>
              );
            })}

            {narrowDirectLabels
              ? legendLines.map((row, rowIdx) => {
                  const y = plotBottom + legendStartOffsetY + rowIdx * legendRowHeight;
                  const channel = chartSeriesChannel(row.sIdx);
                  const color = chartColorVar(row.sIdx);
                  return (
                    <g key={`legend-${row.series.id}-${row.lineIdx}`}>
                      {row.lineIdx === 0 && (
                        <line
                          x1={padLeft}
                          x2={padLeft + 14}
                          y1={y}
                          y2={y}
                          stroke={color}
                          strokeWidth={2.5}
                          strokeDasharray={channel.dashArray || undefined}
                          strokeLinecap="round"
                        />
                      )}
                      <text
                        data-slot="chart-direct-label"
                        data-series={row.series.id}
                        x={padLeft + 20}
                        y={y}
                        dominantBaseline="middle"
                        fill={color}
                        fontSize={tickFontSize}
                        fontWeight={500}
                        style={{ fontSize: tickFontSizeCss }}
                      >
                        {row.text}
                      </text>
                    </g>
                  );
                })
              : directLabels.map((dl) => {
                  const { displayLabel, truncated } = truncateChartLabelToWidth(
                    dl.label,
                    availableDirectLabelWidth,
                    tickFontSize,
                    500,
                  );
                  return (
                    <text
                      key={`label-${dl.id}`}
                      data-slot="chart-direct-label"
                      data-series={dl.id}
                      x={xEnd + 10}
                      y={dl.y}
                      dominantBaseline="middle"
                      fill={dl.colorVar}
                      fontSize={tickFontSize}
                      fontWeight={500}
                      style={{ fontSize: tickFontSizeCss }}
                    >
                      {displayLabel}
                      {truncated && <title>{dl.label}</title>}
                    </text>
                  );
                })}
          </svg>
        );
      }}
    />
  );
}
