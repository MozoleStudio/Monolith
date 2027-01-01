import { useId, useMemo } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { MIN_LABEL_PX } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { useRootFontScale } from '../../utils/root-font-scale.ts';
import { ChartShell } from '../chart-shell.tsx';
import type { ChartShellLabels } from '../chart-shell.tsx';
import {
  barSeriesPattern,
  chartColorVar,
  computeNiceDomain,
  computePointX,
  estimateSvgTextWidth,
  formatChartValue,
  layoutCategoryAxis,
  normalizeChartLabels,
  resolveNearestIndex,
  truncateChartLabelToWidth,
  valueToY,
  wrapLegendLabel,
} from './helpers.ts';
import type { BarPatternKind, ChartDatum, ChartSeries } from './helpers.ts';

export interface BarChartProps {
  /** Single-series categorical values. Ignored when `series` is provided. */
  data?: readonly ChartDatum[];
  /** Multi-series grouped bar datasets. */
  series?: readonly ChartSeries[];
  title?: string;
  summary?: string;
  xLabel?: string;
  yLabel?: string;
  /** SVG plot height in px (default: 220). */
  height?: number;
  valueFormatter?: (value: number) => string;
  showGrid?: boolean;
  showValues?: boolean;
  labels?: ChartShellLabels;
  className?: string;
  style?: CSSProperties;
  ref?: Ref<HTMLDivElement>;
}

function renderPatternOverlay(kind: BarPatternKind): ReactNode {
  switch (kind) {
    case 'diagonal':
      return (
        <path
          d="M -2,2 l 4,-4 M 0,8 l 8,-8 M 6,10 l 4,-4"
          stroke="var(--surface-2)"
          strokeWidth={1.75}
        />
      );
    case 'dots':
      return (
        <>
          <circle cx={2} cy={2} r={1.35} fill="var(--surface-2)" />
          <circle cx={6} cy={6} r={1.35} fill="var(--surface-2)" />
        </>
      );
    case 'horizontal':
      return <line x1={0} y1={3} x2={8} y2={3} stroke="var(--surface-2)" strokeWidth={1.75} />;
    case 'crosshatch':
      return (
        <path
          d="M 0,4 L 8,4 M 4,0 L 4,8"
          stroke="var(--surface-2)"
          strokeWidth={1.35}
        />
      );
    case 'vertical':
      return <line x1={3} y1={0} x2={3} y2={8} stroke="var(--surface-2)" strokeWidth={1.75} />;
    case 'solid':
    default:
      return null;
  }
}

export function BarChart({
  data,
  series,
  title,
  summary,
  xLabel,
  yLabel,
  height = 220,
  valueFormatter,
  showGrid = true,
  showValues = false,
  labels: textLabels,
  className,
  style,
  ref,
}: BarChartProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const fontScale = useRootFontScale();
  const tickFontSize = MIN_LABEL_PX * fontScale;
  const tickFontSizeCss = `calc(${MIN_LABEL_PX} * var(--type-unit, 1px))`;
  const patternUid = useId().replaceAll(':', '');

  const resolvedSeries = useMemo<readonly ChartSeries[]>(() => {
    if (series && series.length > 0) return series;
    if (data && data.length > 0) {
      return [{ id: 'value', label: yLabel ?? title ?? 'Value', data }];
    }
    return [];
  }, [data, series, title, yLabel]);

  const labels = useMemo(() => normalizeChartLabels(resolvedSeries), [resolvedSeries]);

  const yAxisTickCount = useMemo(() => {
    const reservedY = (showValues ? Math.ceil(35 * fontScale) : Math.ceil(12 * fontScale)) + Math.ceil(30 * fontScale);
    const usablePlotH = Math.max(48, height - reservedY);
    return Math.max(2, Math.min(5, Math.floor(usablePlotH / (tickFontSize * 1.4))));
  }, [fontScale, height, showValues, tickFontSize]);

  const domain = useMemo(() => {
    const values = resolvedSeries.flatMap((s) => s.data.map((d) => d.value));
    return computeNiceDomain(values, { zeroBaseline: true, tickCount: yAxisTickCount });
  }, [resolvedSeries, yAxisTickCount]);

  const maxTickChars = useMemo(
    () =>
      Math.max(
        2,
        ...domain.ticks.map((t) => formatChartValue(t, valueFormatter).length),
      ),
    [domain.ticks, valueFormatter],
  );

  const padLeft = Math.max(Math.ceil(42 * fontScale), Math.ceil(maxTickChars * 8.2 * fontScale + 14));
  const padRight = 14;
  const padTop = showValues ? Math.ceil(22 * fontScale) : Math.ceil(12 * fontScale);
  const padBottom = Math.ceil(30 * fontScale);

  const getPlotBounds = (plotWidth: number) => {
    const xStart = padLeft;
    const xEnd = Math.max(xStart + 24, plotWidth - padRight);
    return { xStart, xEnd };
  };

  return (
    <ChartShell
      slot="bar-chart"
      ref={ref}
      title={title}
      summary={summary}
      xLabel={xLabel}
      series={resolvedSeries}
      labels={labels}
      textLabels={textLabels}
      height={height}
      valueFormatter={valueFormatter}
      className={className}
      style={style}
      getPointX={(pointIndex, plotWidth) => {
        const { xStart, xEnd } = getPlotBounds(plotWidth);
        return computePointX(pointIndex, labels.length, xStart, xEnd, 'band');
      }}
      resolvePointIndex={(relX, plotWidth) => {
        const { xStart, xEnd } = getPlotBounds(plotWidth);
        return resolveNearestIndex(relX, labels.length, xStart, xEnd, 'band');
      }}
      renderPlot={({ plotWidth, plotHeight, activePointIndex }) => {
        const { xStart, xEnd } = getPlotBounds(plotWidth);
        const innerWidth = Math.max(1, xEnd - xStart);
        const bandWidth = labels.length > 0 ? innerWidth / labels.length : innerWidth;
        const seriesCount = Math.max(1, resolvedSeries.length);
        const innerGap = seriesCount > 1 ? 3 : 0;
        const maxBarW = seriesCount > 1 ? 36 : 48;
        const groupWidth = Math.min(bandWidth * 0.72, seriesCount * maxBarW + innerGap * (seriesCount - 1));
        const barWidth = Math.max(4, (groupWidth - innerGap * (seriesCount - 1)) / seriesCount);
        const renderedGroupWidth = seriesCount * barWidth + innerGap * (seriesCount - 1);

        const maxValueLabelWidth = showValues
          ? Math.max(
              0,
              ...resolvedSeries.flatMap((s) =>
                s.data
                  .filter((d) => Number.isFinite(d.value))
                  .map((d) =>
                    estimateSvgTextWidth(formatChartValue(d.value, valueFormatter), tickFontSize, 400),
                  ),
              ),
            )
          : 0;
        const adjacentLabelSpacing =
          seriesCount > 1
            ? Math.min(barWidth + innerGap, bandWidth - renderedGroupWidth + barWidth)
            : bandWidth;
        const staggerValueLabels =
          showValues &&
          (labels.length > 1 || seriesCount > 1) &&
          adjacentLabelSpacing < maxValueLabelWidth + 2;
        const staggerStep = Math.ceil(13 * fontScale);
        const hasNegativeValues = showValues && domain.min < 0;
        const effectivePadTop = padTop + (staggerValueLabels ? staggerStep : 0);
        const effectivePadBottom =
          padBottom + (hasNegativeValues ? tickFontSize + Math.ceil(6 * fontScale) + (staggerValueLabels ? staggerStep : 0) : 0);
        const plotBottom = Math.max(effectivePadTop + 24, plotHeight - effectivePadBottom);
        const xTickY = plotBottom + (effectivePadBottom - Math.ceil(12 * fontScale));
        const zeroY = valueToY(0, domain, effectivePadTop, plotBottom);

        const safeActivePointIndex =
          activePointIndex !== null && activePointIndex >= 0 && activePointIndex < labels.length
            ? activePointIndex
            : null;
        const crosshairX =
          safeActivePointIndex !== null && labels.length > 0
            ? computePointX(safeActivePointIndex, labels.length, xStart, xEnd, 'band')
            : null;
        const rawXTicks = layoutCategoryAxis(
          labels,
          xStart,
          xEnd,
          plotWidth,
          tickFontSize,
          'band',
        );
        const minTickGap = Math.max(12, Math.ceil(tickFontSize * 1.15));
        const xTicks = rawXTicks.flatMap((tick, tickIdx) => {
          const w = estimateSvgTextWidth(tick.displayLabel, tickFontSize, 400);
          const left =
            tick.textAnchor === 'start'
              ? tick.x
              : tick.textAnchor === 'end'
                ? tick.x - w
                : tick.x - w / 2;
          if (left >= xStart) return [tick];
          const anchorX = xStart;
          const nextTick = rawXTicks[tickIdx + 1];
          const nextW = nextTick
            ? estimateSvgTextWidth(nextTick.displayLabel, tickFontSize, 400)
            : 0;
          const nextLeft = nextTick
            ? nextTick.textAnchor === 'start'
              ? nextTick.x
              : nextTick.textAnchor === 'end'
                ? nextTick.x - nextW
                : nextTick.x - nextW / 2
            : plotWidth - 2;
          const maxW = nextLeft - minTickGap - anchorX;
          if (maxW < tickFontSize * 2 && rawXTicks.length > 1) return [];
          const { displayLabel, truncated } = truncateChartLabelToWidth(
            tick.fullLabel,
            Math.max(tickFontSize * 2, maxW),
            tickFontSize,
          );
          return [
            {
              ...tick,
              x: anchorX,
              textAnchor: 'start' as const,
              displayLabel,
              truncated,
            },
          ];
        });

        const acceptedValueLabels = new Map<string, { x: number; y: number; text: string }>();
        if (showValues) {
          interface ValueCandidate {
            key: string;
            catIdx: number;
            x: number;
            y: number;
            estW: number;
            text: string;
          }
          const candidates: ValueCandidate[] = [];
          labels.forEach((label, catIdx) => {
            const bandCenter = computePointX(catIdx, labels.length, xStart, xEnd, 'band');
            const groupStart = bandCenter - renderedGroupWidth / 2;
            resolvedSeries.forEach((s, sIdx) => {
              const datum = s.data.find((d) => d.label === label);
              if (!datum || !Number.isFinite(datum.value)) return;
              const yVal = valueToY(datum.value, domain, effectivePadTop, plotBottom);
              const rectY = Math.min(yVal, zeroY);
              const rectX = groupStart + sIdx * (barWidth + innerGap);
              const text = formatChartValue(datum.value, valueFormatter);
              const estW = estimateSvgTextWidth(text, tickFontSize, 400);
              const minCenter = Math.min(xEnd, xStart + estW / 2 + 2);
              const maxCenter = Math.max(minCenter, plotWidth - estW / 2 - 2);
              const rawX = rectX + barWidth / 2;
              const x = Math.min(Math.max(rawX, minCenter), maxCenter);
              const seqIdx = catIdx * seriesCount + sIdx;
              const staggerOffset = staggerValueLabels && seqIdx % 2 === 1 ? staggerStep : 0;
              const y =
                datum.value < 0
                  ? yVal + tickFontSize + Math.ceil(2 * fontScale) + staggerOffset
                  : rectY - Math.ceil(6 * fontScale) - staggerOffset;
              candidates.push({ key: `${s.id}-${catIdx}`, catIdx, x, y, estW, text });
            });
          });

          const axisBoxes: Array<{ left: number; right: number; top: number; bottom: number }> = [
            ...domain.ticks.map((tick) => {
              const text = formatChartValue(tick, valueFormatter);
              const w = estimateSvgTextWidth(text, tickFontSize, 400);
              const yCenter = valueToY(tick, domain, effectivePadTop, plotBottom);
              return {
                left: xStart - 8 - w,
                right: xStart - 8,
                top: yCenter - tickFontSize * 0.6,
                bottom: yCenter + tickFontSize * 0.6,
              };
            }),
            ...xTicks.map((tick) => {
              const w = estimateSvgTextWidth(tick.displayLabel, tickFontSize, 400);
              const left =
                tick.textAnchor === 'start'
                  ? tick.x
                  : tick.textAnchor === 'end'
                    ? tick.x - w
                    : tick.x - w / 2;
              return {
                left,
                right: left + w,
                top: xTickY - tickFontSize,
                bottom: xTickY + 2,
              };
            }),
          ];

          const ordered =
            safeActivePointIndex !== null
              ? [
                  ...candidates.filter((c) => c.catIdx === safeActivePointIndex),
                  ...candidates.filter((c) => c.catIdx !== safeActivePointIndex),
                ]
              : candidates;
          const placedBoxes: Array<{ x: number; y: number; estW: number }> = [];
          for (const c of ordered) {
            const cLeft = c.x - c.estW / 2;
            const cRight = c.x + c.estW / 2;
            const cTop = c.y - tickFontSize;
            const cBottom = c.y + 2;
            if (cLeft < xStart || cRight > plotWidth - 1 || cTop < 0) continue;
            const hitsAxis = axisBoxes.some(
              (box) =>
                cLeft < box.right + 4 &&
                cRight > box.left - 4 &&
                cTop < box.bottom + 2 &&
                cBottom > box.top - 2,
            );
            if (hitsAxis) continue;
            const collides = placedBoxes.some(
              (p) =>
                Math.abs(c.x - p.x) < (c.estW + p.estW) / 2 + Math.ceil(6 * fontScale) &&
                Math.abs(c.y - p.y) < tickFontSize + Math.ceil(3 * fontScale),
            );
            if (collides) continue;
            placedBoxes.push({ x: c.x, y: c.y, estW: c.estW });
            acceptedValueLabels.set(c.key, { x: c.x, y: c.y, text: c.text });
          }
        }

        const showLegend = seriesCount > 1;
        const legendRowHeight = Math.ceil((isDense ? 16 : 18) * fontScale);
        const legendGapTop = Math.ceil(20 * fontScale);
        const legendLeft = 8;
        const legendRight = Math.max(legendLeft + 80, plotWidth - 8);
        const legendMaxTextW = Math.max(48, legendRight - legendLeft - 20);
        interface LegendItemLayout {
          series: ChartSeries;
          sIdx: number;
          x: number;
          row: number;
          lines: string[];
          fill: string;
          color: string;
        }
        const legendItems: LegendItemLayout[] = [];
        let legendTotalRows = 0;
        if (showLegend) {
          let row = 0;
          let cursorX = legendLeft;
          let currentRowHeight = 1;
          resolvedSeries.forEach((s, sIdx) => {
            const color = chartColorVar(sIdx);
            const patternKind = barSeriesPattern(sIdx);
            const patternId = `${patternUid}-bar-${sIdx}`;
            const fill = patternKind === 'solid' ? color : `url(#${patternId})`;
            const lines = wrapLegendLabel(s.label, legendMaxTextW, tickFontSize, 500);
            const maxLineW = Math.max(
              0,
              ...lines.map((line) => estimateSvgTextWidth(line, tickFontSize, 500)),
            );
            const itemW = 18 + maxLineW;
            const fitsOnCurrentRow =
              lines.length === 1 &&
              currentRowHeight === 1 &&
              (cursorX === legendLeft || cursorX + itemW <= legendRight);

            if (!fitsOnCurrentRow) {
              row += currentRowHeight;
              cursorX = legendLeft;
              currentRowHeight = lines.length;
            } else {
              currentRowHeight = Math.max(currentRowHeight, lines.length);
            }

            legendItems.push({
              series: s,
              sIdx,
              x: cursorX,
              row,
              lines,
              fill,
              color,
            });
            if (lines.length === 1) {
              cursorX += itemW + Math.ceil(16 * fontScale);
            } else {
              row += lines.length;
              cursorX = legendLeft;
              currentRowHeight = 1;
            }
          });
          legendTotalRows =
            legendItems.reduce((maxRow, item) => Math.max(maxRow, item.row + item.lines.length), 0);
        }
        const legendHeight = showLegend ? legendTotalRows * legendRowHeight + Math.ceil(16 * fontScale) : 0;
        const svgHeight = plotHeight + legendHeight;

        return (
          <svg
            aria-hidden="true"
            style={{ direction: 'ltr' }}
            width={plotWidth}
            height={svgHeight}
            viewBox={`0 0 ${plotWidth} ${svgHeight}`}
            className="block w-full overflow-visible"
          >
            {seriesCount > 1 && (
              <defs>
                {resolvedSeries.map((_s, sIdx) => {
                  const patternKind = barSeriesPattern(sIdx);
                  if (patternKind === 'solid') return null;
                  const patternId = `${patternUid}-bar-${sIdx}`;
                  const color = chartColorVar(sIdx);
                  return (
                    <pattern
                      key={patternId}
                      id={patternId}
                      patternUnits="userSpaceOnUse"
                      width={8}
                      height={8}
                    >
                      <rect width={8} height={8} fill={color} />
                      {renderPatternOverlay(patternKind)}
                    </pattern>
                  );
                })}
              </defs>
            )}
            {showGrid &&
              domain.ticks.map((tick) => {
                const y = valueToY(tick, domain, effectivePadTop, plotBottom);
                if (Math.abs(tick) < 1e-9) return null;
                return (
                  <line
                    key={`grid-${tick}`}
                    x1={xStart}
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
              x1={xStart}
              x2={xEnd}
              y1={zeroY}
              y2={zeroY}
              stroke="var(--border-strong)"
              strokeWidth={1}
            />

            {domain.ticks.map((tick) => {
              const y = valueToY(tick, domain, effectivePadTop, plotBottom);
              return (
                <text
                  key={`ytick-${tick}`}
                  x={xStart - 8}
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

            {labels.map((label, catIdx) => {
              const bandCenter = computePointX(catIdx, labels.length, xStart, xEnd, 'band');
              const groupStart = bandCenter - renderedGroupWidth / 2;
              const isDimmed = safeActivePointIndex !== null && safeActivePointIndex !== catIdx;

              return (
                <g key={`cat-${label}`}>
                  {resolvedSeries.map((s, sIdx) => {
                    const datum = s.data.find((d) => d.label === label);
                    if (!datum || !Number.isFinite(datum.value)) return null;
                    const yVal = valueToY(datum.value, domain, effectivePadTop, plotBottom);
                    const rectY = Math.min(yVal, zeroY);
                    const rectH = Math.max(0, Math.abs(zeroY - yVal));
                    const rectX = groupStart + sIdx * (barWidth + innerGap);
                    const color = chartColorVar(sIdx);
                    const patternKind: BarPatternKind =
                      seriesCount > 1 ? barSeriesPattern(sIdx) : 'solid';
                    const barFill =
                      patternKind === 'solid' ? color : `url(#${patternUid}-bar-${sIdx})`;
                    const valueLabel = showValues
                      ? acceptedValueLabels.get(`${s.id}-${catIdx}`)
                      : undefined;

                    return (
                      <g key={`${s.id}-${catIdx}`}>
                        <rect
                          data-slot="chart-bar"
                          data-series={s.id}
                          data-index={catIdx}
                          data-pattern={patternKind}
                          x={rectX}
                          y={rectY}
                          width={barWidth}
                          height={rectH}
                          rx={2}
                          fill={barFill}
                          fillOpacity={isDimmed ? 0.55 : 1}
                        />
                        {valueLabel && (
                          <text
                            data-slot="chart-direct-label"
                            data-series={s.id}
                            x={valueLabel.x}
                            y={valueLabel.y}
                            textAnchor="middle"
                            fill="var(--ink-secondary)"
                            fontSize={tickFontSize}
                            style={{ fontSize: tickFontSizeCss, fontVariantNumeric: 'tabular-nums' }}
                          >
                            {valueLabel.text}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {xTicks.map((tick) => (
              <text
                key={`xtick-${tick.index}-${tick.fullLabel}`}
                x={tick.x}
                y={xTickY}
                textAnchor={tick.textAnchor}
                fill="var(--ink-secondary)"
                fontSize={tickFontSize}
                style={{ fontSize: tickFontSizeCss }}
              >
                {tick.displayLabel}
                {tick.truncated && <title>{tick.fullLabel}</title>}
              </text>
            ))}

            {crosshairX !== null && (
              <rect
                data-slot="chart-crosshair"
                x={crosshairX - 0.5}
                y={effectivePadTop}
                width={1}
                height={Math.max(1, plotBottom - effectivePadTop)}
                fill="var(--border-strong)"
                pointerEvents="none"
              />
            )}

            {showLegend &&
              legendItems.map((item) => {
                const baseY = xTickY + legendGapTop + item.row * legendRowHeight;
                return (
                  <g key={`legend-${item.series.id}`} data-slot="chart-legend-item">
                    <rect
                      data-slot="chart-legend-swatch"
                      data-series={item.series.id}
                      x={item.x}
                      y={baseY - 6}
                      width={12}
                      height={12}
                      rx={2}
                      fill={item.fill}
                      stroke={item.color}
                      strokeWidth={1}
                    />
                    {item.lines.map((lineText, lineIdx) => (
                      <text
                        key={`legend-line-${item.series.id}-${lineIdx}`}
                        data-slot="chart-legend-label"
                        data-series={item.series.id}
                        x={item.x + 18}
                        y={baseY + lineIdx * legendRowHeight}
                        dominantBaseline="middle"
                        fill="var(--ink-primary)"
                        fontSize={tickFontSize}
                        fontWeight={500}
                        style={{ fontSize: tickFontSizeCss }}
                      >
                        {lineText}
                      </text>
                    ))}
                  </g>
                );
              })}
          </svg>
        );
      }}
    />
  );
}
