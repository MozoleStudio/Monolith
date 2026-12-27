import { CHART_SERIES_CHANNELS } from '@mozole/monolith-core';
import type { ChartSeriesChannel } from '@mozole/monolith-core';

export interface ChartDatum {
  label: string;
  value: number;
  id?: string;
}

export interface ChartSeries {
  id: string;
  label: string;
  data: readonly ChartDatum[];
}

export interface ChartDomain {
  min: number;
  max: number;
  ticks: readonly number[];
}

export interface DirectLabelTarget {
  seriesIndex: number;
  id: string;
  label: string;
  idealY: number;
  colorVar: string;
}

export interface DirectLabelPlacement extends DirectLabelTarget {
  y: number;
}

export interface CategoryAxisTick {
  index: number;
  x: number;
  displayLabel: string;
  fullLabel: string;
  truncated: boolean;
  textAnchor: 'start' | 'middle' | 'end';
}

export function chartColorVar(seriesIndex: number): string {
  const slot = ((seriesIndex % 6) + 6) % 6 + 1;
  return `var(--chart-${slot})`;
}

export type BarPatternKind =
  | 'solid'
  | 'diagonal'
  | 'dots'
  | 'horizontal'
  | 'crosshatch'
  | 'vertical';

const BAR_PATTERN_SEQUENCE: readonly BarPatternKind[] = [
  'solid',
  'diagonal',
  'dots',
  'horizontal',
  'crosshatch',
  'vertical',
];

export function barSeriesPattern(seriesIndex: number): BarPatternKind {
  const idx =
    ((seriesIndex % BAR_PATTERN_SEQUENCE.length) + BAR_PATTERN_SEQUENCE.length) %
    BAR_PATTERN_SEQUENCE.length;
  return BAR_PATTERN_SEQUENCE[idx]!;
}

export function chartSeriesChannel(seriesIndex: number): ChartSeriesChannel {
  const idx = ((seriesIndex % CHART_SERIES_CHANNELS.length) + CHART_SERIES_CHANNELS.length) % CHART_SERIES_CHANNELS.length;
  return CHART_SERIES_CHANNELS[idx]!;
}

function cleanFloat(value: number): number {
  const rounded = Number(value.toPrecision(12));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function computeNiceDomain(
  values: readonly number[],
  options: { zeroBaseline: boolean; tickCount?: number },
): ChartDomain {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) {
    return { min: 0, max: 1, ticks: [0, 0.5, 1] };
  }

  let rawMin = Math.min(...finite);
  let rawMax = Math.max(...finite);

  if (options.zeroBaseline) {
    rawMin = Math.min(0, rawMin);
    rawMax = Math.max(0, rawMax);
    if (rawMin === rawMax) {
      rawMax = rawMin + 1;
    }
  } else {
    const span = rawMax - rawMin;
    if (span === 0) {
      const pad = Math.max(Math.abs(rawMax) * 0.1, 1);
      rawMin -= pad;
      rawMax += pad;
    } else {
      const pad = span * 0.1;
      rawMin -= pad;
      rawMax += pad;
    }
  }

  const targetTicks = Math.max(2, Math.floor(options.tickCount ?? 5));
  const range = Math.max(rawMax - rawMin, 1e-9);
  const rawStep = range / targetTicks;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;
  const niceResidual =
    residual <= 1 ? 1 : residual <= 2 ? 2 : residual <= 2.5 ? 2.5 : residual <= 5 ? 5 : 10;
  const step = cleanFloat(niceResidual * magnitude);

  const min =
    options.zeroBaseline && rawMin >= 0 ? 0 : cleanFloat(Math.floor(rawMin / step) * step);
  const max =
    options.zeroBaseline && rawMax <= 0 ? 0 : cleanFloat(Math.ceil(rawMax / step) * step);

  const ticks: number[] = [];
  const maxTicks = Math.max(12, targetTicks + 4);
  for (let i = 0; i <= maxTicks; i += 1) {
    const candidate = cleanFloat(min + i * step);
    if (candidate > max + step * 1e-6) break;
    ticks.push(candidate);
    if (Math.abs(candidate - max) <= step * 1e-6) break;
  }

  if (ticks.length < 2) {
    return { min, max: max === min ? min + 1 : max, ticks: [min, max === min ? min + 1 : max] };
  }

  return { min, max: Math.max(max, ticks[ticks.length - 1]!), ticks };
}

export function formatChartValue(
  value: number,
  formatter?: (value: number) => string,
): string {
  if (!Number.isFinite(value)) return '—';
  if (formatter) return formatter(value);
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

export function normalizeChartLabels(series: readonly ChartSeries[]): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  for (const s of series) {
    for (const datum of s.data) {
      if (!seen.has(datum.label)) {
        seen.add(datum.label);
        labels.push(datum.label);
      }
    }
  }
  return labels;
}

export function valueToY(
  value: number,
  domain: ChartDomain,
  plotTop: number,
  plotBottom: number,
): number {
  const span = domain.max - domain.min;
  if (!(span > 0)) return plotBottom;
  const ratio = (value - domain.min) / span;
  return plotBottom - ratio * (plotBottom - plotTop);
}

export function computePointX(
  index: number,
  count: number,
  xStart: number,
  xEnd: number,
  mode: 'point' | 'band',
): number {
  if (count <= 0) return xStart;
  const span = Math.max(0, xEnd - xStart);
  if (mode === 'band') {
    const bandWidth = span / count;
    return xStart + bandWidth * (index + 0.5);
  }
  if (count === 1) return xStart + span * 0.5;
  return xStart + (span * index) / (count - 1);
}

export function resolveNearestIndex(
  relX: number,
  count: number,
  xStart: number,
  xEnd: number,
  mode: 'point' | 'band',
): number {
  if (count <= 0) return -1;
  if (count === 1) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < count; i += 1) {
    const cx = computePointX(i, count, xStart, xEnd, mode);
    const dist = Math.abs(relX - cx);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function resolveDirectLabelPositions(
  targets: readonly DirectLabelTarget[],
  minY: number,
  maxY: number,
  minGap: number,
): DirectLabelPlacement[] {
  if (targets.length === 0) return [];
  const sorted = [...targets]
    .sort((a, b) => a.idealY - b.idealY)
    .map((item) => ({ ...item, y: Math.min(maxY, Math.max(minY, item.idealY)) }));

  for (let i = 1; i < sorted.length; i += 1) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;
    if (curr.y - prev.y < minGap) {
      curr.y = prev.y + minGap;
    }
  }

  const last = sorted[sorted.length - 1]!;
  if (last.y > maxY) {
    last.y = maxY;
    for (let i = sorted.length - 2; i >= 0; i -= 1) {
      const next = sorted[i + 1]!;
      const curr = sorted[i]!;
      if (next.y - curr.y < minGap) {
        curr.y = Math.max(minY, next.y - minGap);
      }
    }
  }

  return sorted;
}

const NARROW_GLYPH_RE = /[iIl1!|.,;:'`ıİtfrj\- ]/;
const WIDE_GLYPH_RE = /[WMwm@%]/;
const UPPER_GLYPH_RE = /[A-ZÇĞÖŞÜ]/;

/**
 * Conservative proportional glyph-width estimator for SVG axis and series labels
 * across system Latin/Turkish sans-serif stacks (including wider Linux DejaVu Sans metrics).
 */
export function estimateSvgTextWidth(
  label: string,
  fontSizePx: number,
  fontWeight: number = 400,
): number {
  let units = 0;
  for (const ch of label) {
    if (WIDE_GLYPH_RE.test(ch)) {
      units += 0.94;
    } else if (NARROW_GLYPH_RE.test(ch)) {
      units += 0.48;
    } else if (UPPER_GLYPH_RE.test(ch)) {
      units += 0.8;
    } else {
      units += 0.68;
    }
  }
  const weightScale = fontWeight >= 500 ? 1.06 : 1;
  return units * fontSizePx * weightScale;
}

export function wrapLegendLabel(
  label: string,
  maxWidthPx: number,
  fontSizePx: number,
  fontWeight: number = 500,
): string[] {
  const trimmed = label.trim();
  if (!trimmed) return [label];
  if (estimateSvgTextWidth(trimmed, fontSizePx, fontWeight) <= maxWidthPx) {
    return [trimmed];
  }

  const words = trimmed.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushBrokenWord = (word: string) => {
    const chars = Array.from(word);
    let chunk = '';
    for (const ch of chars) {
      const candidate = chunk + ch;
      if (chunk && estimateSvgTextWidth(candidate, fontSizePx, fontWeight) > maxWidthPx) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk = candidate;
      }
    }
    if (chunk) current = chunk;
  };

  for (const word of words) {
    if (!current) {
      if (estimateSvgTextWidth(word, fontSizePx, fontWeight) <= maxWidthPx) {
        current = word;
      } else {
        pushBrokenWord(word);
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (estimateSvgTextWidth(candidate, fontSizePx, fontWeight) <= maxWidthPx) {
      current = candidate;
    } else {
      lines.push(current);
      current = '';
      if (estimateSvgTextWidth(word, fontSizePx, fontWeight) <= maxWidthPx) {
        current = word;
      } else {
        pushBrokenWord(word);
      }
    }
  }

  if (current) lines.push(current);
  return lines.length > 0 ? lines : [label];
}

export function truncateChartLabelToWidth(
  label: string,
  maxWidthPx: number,
  fontSizePx: number,
  fontWeight: number = 400,
): { displayLabel: string; truncated: boolean; width: number } {
  const fullWidth = estimateSvgTextWidth(label, fontSizePx, fontWeight);
  if (fullWidth <= maxWidthPx) {
    return { displayLabel: label, truncated: false, width: fullWidth };
  }
  const chars = Array.from(label);
  for (let len = chars.length - 1; len >= 1; len -= 1) {
    const prefix = chars.slice(0, len).join('').trimEnd();
    if (!prefix) break;
    const candidate = `${prefix}\u2026`;
    const width = estimateSvgTextWidth(candidate, fontSizePx, fontWeight);
    if (width <= maxWidthPx) {
      return { displayLabel: candidate, truncated: true, width };
    }
  }
  const fallback = chars.length > 0 ? `${chars[0]}\u2026` : '\u2026';
  return {
    displayLabel: fallback,
    truncated: fallback !== label,
    width: estimateSvgTextWidth(fallback, fontSizePx, fontWeight),
  };
}

function pickAxisTickCandidates(
  count: number,
  xStart: number,
  xEnd: number,
  desiredTickWidth: number,
  minGap: number,
  mode: 'point' | 'band',
): number[] {
  const span = Math.max(0, xEnd - xStart);
  const pitch =
    mode === 'band'
      ? span / count
      : count > 1
        ? span / (count - 1)
        : span;
  const step =
    pitch > 0 ? Math.max(1, Math.ceil((desiredTickWidth + minGap) / pitch)) : count;

  const candidates: number[] = [];
  for (let i = 0; i < count; i += step) {
    candidates.push(i);
  }
  if (candidates.length === 1 && count > 1) {
    candidates.push(count - 1);
  } else if (candidates.length > 0 && candidates[candidates.length - 1] !== count - 1) {
    const lastIdx = candidates[candidates.length - 1]!;
    const lastX = computePointX(lastIdx, count, xStart, xEnd, mode);
    const endX = computePointX(count - 1, count, xStart, xEnd, mode);
    if (endX - lastX >= desiredTickWidth + minGap) {
      candidates.push(count - 1);
    }
  }
  return candidates;
}

function chooseTickAnchorAndWidth(
  x: number,
  minLeft: number,
  safeRight: number,
  targetW: number,
  desiredTickWidth: number,
): { textAnchor: 'start' | 'middle' | 'end'; maxW: number } {
  const middleHalf = Math.min(x - minLeft, safeRight - x);
  if (middleHalf * 2 >= targetW) {
    return { textAnchor: 'middle', maxW: targetW };
  }
  const startAvail = x >= minLeft ? Math.min(desiredTickWidth, safeRight - x) : 0;
  const endAvail = x <= safeRight ? Math.min(desiredTickWidth, x - minLeft) : 0;
  const middleAvail = middleHalf > 0 ? Math.min(desiredTickWidth, middleHalf * 2) : 0;
  if (middleAvail >= startAvail && middleAvail >= endAvail) {
    return { textAnchor: 'middle', maxW: middleAvail };
  }
  if (startAvail >= endAvail) {
    return { textAnchor: 'start', maxW: startAvail };
  }
  return { textAnchor: 'end', maxW: endAvail };
}

function placeCategoryTick(
  idx: number,
  fullLabel: string,
  count: number,
  xStart: number,
  xEnd: number,
  safeLeft: number,
  safeRight: number,
  minLeft: number,
  desiredTickWidth: number,
  fontSizePx: number,
  mode: 'point' | 'band',
): { tick: CategoryAxisTick; right: number } | null {
  const rawX = computePointX(idx, count, xStart, xEnd, mode);
  const x = Math.min(safeRight, Math.max(safeLeft, rawX));
  const targetW = Math.min(desiredTickWidth, estimateSvgTextWidth(fullLabel, fontSizePx));
  const { textAnchor, maxW } = chooseTickAnchorAndWidth(
    x,
    minLeft,
    safeRight,
    targetW,
    desiredTickWidth,
  );
  const minAcceptableW = Math.min(targetW, Math.max(fontSizePx * 2.5, 24));
  if (maxW < minAcceptableW) return null;

  const { displayLabel, truncated, width } = truncateChartLabelToWidth(
    fullLabel,
    maxW,
    fontSizePx,
  );
  const left = textAnchor === 'start' ? x : textAnchor === 'end' ? x - width : x - width / 2;
  const right = textAnchor === 'start' ? x + width : textAnchor === 'end' ? x : x + width / 2;
  if (left < minLeft - 0.5 || right > safeRight + 0.5) return null;

  return {
    tick: { index: idx, x, displayLabel, fullLabel, truncated, textAnchor },
    right,
  };
}

/**
 * Computes collision-free, bounds-clamped X-axis category ticks for BarChart, LineChart,
 * and AreaChart across narrow and wide viewports.
 */
export function layoutCategoryAxis(
  labels: readonly string[],
  xStart: number,
  xEnd: number,
  plotWidth: number,
  fontSizePx: number,
  mode: 'point' | 'band',
): CategoryAxisTick[] {
  const count = labels.length;
  if (count === 0) return [];

  const minGap = Math.max(12, Math.ceil(fontSizePx * 1.15));
  const safeLeft = 2;
  const safeRight = Math.max(safeLeft + 16, plotWidth - 2);
  const totalAvail = safeRight - safeLeft;
  const span = Math.max(0, xEnd - xStart);

  const naturalMaxW = Math.max(
    ...labels.map((label) => estimateSvgTextWidth(label, fontSizePx)),
  );
  const maxReadableW =
    count === 1
      ? totalAvail
      : Math.max(
          fontSizePx * 4,
          Math.min(132, Math.floor((Math.max(span, totalAvail * 0.6) - minGap) / 2)),
        );
  const desiredTickWidth = Math.min(naturalMaxW, maxReadableW);
  const candidates = pickAxisTickCandidates(count, xStart, xEnd, desiredTickWidth, minGap, mode);

  const placed: CategoryAxisTick[] = [];
  let prevRight = safeLeft - minGap;

  for (const idx of candidates) {
    const result = placeCategoryTick(
      idx,
      labels[idx]!,
      count,
      xStart,
      xEnd,
      safeLeft,
      safeRight,
      Math.max(safeLeft, prevRight + minGap),
      desiredTickWidth,
      fontSizePx,
      mode,
    );
    if (!result) continue;
    placed.push(result.tick);
    prevRight = result.right;
  }

  if (placed.length === 0) {
    const fullLabel = labels[0]!;
    const { displayLabel, truncated } = truncateChartLabelToWidth(
      fullLabel,
      totalAvail,
      fontSizePx,
    );
    placed.push({
      index: 0,
      x: safeLeft,
      displayLabel,
      fullLabel,
      truncated,
      textAnchor: 'start',
    });
  }

  return placed;
}
