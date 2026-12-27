import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Core from '../src/index.ts';
import { generateMonolithCss } from '../src/generate-tokens.ts';

interface ChartSeriesColor {
  index: number;
  token: string;
  oklch: { l: number; c: number; h: number };
  hex: string;
}

interface ChartSeriesChannel {
  index: number;
  dashArray: string;
  marker: string;
}

type SequentialScaleFn = (
  steps: number,
  options?: { theme?: 'dark' | 'light'; hue?: number; chroma?: number; hueDrift?: number },
) => readonly string[];

type DivergingScaleFn = (
  steps: number,
  options?: { theme?: 'dark' | 'light'; negativeHue?: number; positiveHue?: number; chroma?: number },
) => readonly string[];

function circularHueDistance(h1: number, h2: number): number {
  const diff = Math.abs(h1 - h2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

describe('OKLCH Chart Palettes, CVD Channels, Sequential & Diverging Ramps', () => {
  it('exports CHART_CATEGORICAL (6 dark & 6 light), CHART_SERIES_CHANNELS, sequentialChartScale, and divergingChartScale', () => {
    const core = Core as Record<string, unknown>;
    assert.ok(core.CHART_CATEGORICAL, '@mozole/monolith-core must export CHART_CATEGORICAL');
    assert.ok(core.CHART_SERIES_CHANNELS, '@mozole/monolith-core must export CHART_SERIES_CHANNELS');
    assert.equal(typeof core.sequentialChartScale, 'function', '@mozole/monolith-core must export sequentialChartScale');
    assert.equal(typeof core.divergingChartScale, 'function', '@mozole/monolith-core must export divergingChartScale');

    const categorical = core.CHART_CATEGORICAL as {
      dark: readonly ChartSeriesColor[];
      light: readonly ChartSeriesColor[];
    };
    assert.equal(categorical.dark.length, 6, 'Dark categorical palette must define 6 active hues');
    assert.equal(categorical.light.length, 6, 'Light categorical palette must define 6 active hues');

    for (const [theme, targetL] of [
      ['dark', 0.70],
      ['light', 0.54],
    ] as const) {
      const surface2 = Core.SURFACE_COLORS[theme][2];
      const series = categorical[theme];

      for (let i = 0; i < 6; i += 1) {
        const entry = series[i]!;
        assert.equal(entry.index, i + 1);
        assert.equal(entry.token, `--chart-${i + 1}`);
        assert.match(entry.hex, /^#[0-9a-f]{6}$/i);

        const measuredOklch = Core.rgbToOklch(Core.hexToRgb(entry.hex));
        assert.ok(
          Math.abs(measuredOklch.l - targetL) <= 0.045,
          `${theme} --chart-${i + 1} (${entry.hex}) lightness L=${measuredOklch.l.toFixed(3)} must stay harmonized near ${targetL} ± 0.045`,
        );

        const lc = Math.abs(Core.apcaContrast(entry.hex, surface2));
        assert.ok(
          lc >= 45,
          `${theme} --chart-${i + 1} (${entry.hex}) on Surface 2 (${surface2}) must clear APCA |Lc| >= 45, got ${lc.toFixed(2)}`,
        );
      }

      // Pairwise CVD-safe hue separation and avoidance of pure red-green deuteranopia confusion pairs
      for (let i = 0; i < series.length; i += 1) {
        for (let j = i + 1; j < series.length; j += 1) {
          const hi = series[i]!.oklch.h;
          const hj = series[j]!.oklch.h;
          const dist = circularHueDistance(hi, hj);
          assert.ok(
            dist >= 28,
            `${theme} chart series ${i + 1} (${hi}°) and ${j + 1} (${hj}°) hue separation ${dist.toFixed(1)}° < 28°`,
          );
          const isRedGreenClash =
            ((hi >= 12 && hi <= 35 && hj >= 125 && hj <= 165) ||
              (hj >= 12 && hj <= 35 && hi >= 125 && hi <= 165));
          assert.equal(
            isRedGreenClash,
            false,
            `${theme} chart series ${i + 1} (${hi}°) and ${j + 1} (${hj}°) must avoid red-green deuteranopia confusion pair`,
          );
        }
      }
    }

    const channels = core.CHART_SERIES_CHANNELS as readonly ChartSeriesChannel[];
    assert.equal(channels.length, 6, 'CHART_SERIES_CHANNELS must pair all 6 series with non-chromatic channels');
    assert.equal(new Set(channels.map((c) => c.marker)).size, 6, 'All 6 series must have distinct marker geometries');
    assert.equal(new Set(channels.map((c) => c.dashArray)).size, 6, 'All 6 series must have distinct dash patterns');
    assert.equal(channels[0]!.dashArray, '', 'Primary series 1 should use solid stroke (empty dashArray)');
  });

  it('publishes --chart-1..6 tokens in dark and light themes without altering prefers-contrast: more', () => {
    const css = generateMonolithCss();
    const darkBlockMatch = css.match(/\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);
    const lightBlockMatch = css.match(/\[data-theme="light"\]\s*\{([\s\S]*?)\n\}/);
    const contrastBlockMatch = css.match(/@media\s*\(prefers-contrast:\s*more\)\s*\{([\s\S]*?)\n\}/);

    assert.ok(darkBlockMatch, 'Generated CSS must contain [data-theme="dark"] block');
    assert.ok(lightBlockMatch, 'Generated CSS must contain [data-theme="light"] block');
    assert.ok(contrastBlockMatch, 'Generated CSS must contain @media (prefers-contrast: more) block');

    for (let i = 1; i <= 6; i += 1) {
      assert.match(darkBlockMatch[1]!, new RegExp(`--chart-${i}:`), `[data-theme="dark"] must declare --chart-${i}`);
      assert.match(lightBlockMatch[1]!, new RegExp(`--chart-${i}:`), `[data-theme="light"] must declare --chart-${i}`);
      assert.doesNotMatch(
        contrastBlockMatch[1]!,
        new RegExp(`--chart-${i}:`),
        '@media (prefers-contrast: more) must remain limited to the 5 contrast tokens',
      );
    }
  });

  it('sequentialChartScale varies strictly monotonically along OKLCH lightness without rainbow hue drift', () => {
    const sequentialChartScale = (Core as Record<string, unknown>).sequentialChartScale as SequentialScaleFn;
    assert.equal(typeof sequentialChartScale, 'function');

    for (const theme of ['dark', 'light'] as const) {
      const ramp = sequentialChartScale(7, { theme });
      assert.equal(ramp.length, 7);
      const oklchStops = ramp.map((hex) => {
        assert.match(hex, /^#[0-9a-f]{6}$/i);
        return Core.rgbToOklch(Core.hexToRgb(hex));
      });

      const diffs = oklchStops.slice(1).map((stop, idx) => stop.l - oklchStops[idx]!.l);
      const allIncreasing = diffs.every((d) => d > 0.02);
      const allDecreasing = diffs.every((d) => d < -0.02);
      assert.ok(
        allIncreasing || allDecreasing,
        `${theme} sequentialChartScale must vary strictly monotonically in OKLCH lightness L, got L=${oklchStops.map((s) => s.l.toFixed(3)).join(', ')}`,
      );

      // Analogous hue drift cap (forbids rainbow / jet multi-hue reversals)
      const chromaticStops = oklchStops.filter((s) => s.c >= 0.02);
      if (chromaticStops.length >= 2) {
        const firstH = chromaticStops[0]!.h;
        const lastH = chromaticStops[chromaticStops.length - 1]!.h;
        assert.ok(
          circularHueDistance(firstH, lastH) <= 90,
          `${theme} sequentialChartScale must stay analogous (hue span <= 90°), got ${firstH.toFixed(1)}° -> ${lastH.toFixed(1)}°`,
        );
      }
    }
  });

  it('divergingChartScale anchors neutral midpoint to Surface 2/3 and branches symmetrically to two hues', () => {
    const divergingChartScale = (Core as Record<string, unknown>).divergingChartScale as DivergingScaleFn;
    assert.equal(typeof divergingChartScale, 'function');

    for (const theme of ['dark', 'light'] as const) {
      const ramp = divergingChartScale(7, { theme });
      assert.equal(ramp.length, 7);
      const stops = ramp.map((hex) => {
        assert.match(hex, /^#[0-9a-f]{6}$/i);
        return Core.rgbToOklch(Core.hexToRgb(hex));
      });

      const mid = stops[3]!;
      const s2L = Core.rgbToOklch(Core.hexToRgb(Core.SURFACE_COLORS[theme][2])).l;
      const s3L = Core.rgbToOklch(Core.hexToRgb(Core.SURFACE_COLORS[theme][3])).l;
      const midDist = Math.min(Math.abs(mid.l - s2L), Math.abs(mid.l - s3L));
      assert.ok(
        midDist <= 0.06,
        `${theme} diverging midpoint L=${mid.l.toFixed(3)} must anchor near Surface 2/3 (${s2L.toFixed(3)} / ${s3L.toFixed(3)})`,
      );
      assert.ok(
        mid.c <= 0.03,
        `${theme} diverging midpoint must remain neutral (chroma <= 0.03), got ${mid.c.toFixed(4)}`,
      );

      // Symmetric lightness branching across mirrored pairs
      for (let i = 0; i < 3; i += 1) {
        const left = stops[i]!;
        const right = stops[6 - i]!;
        assert.ok(
          Math.abs(left.l - right.l) <= 0.05,
          `${theme} diverging pair (${i}, ${6 - i}) must branch symmetrically in L: ${left.l.toFixed(3)} vs ${right.l.toFixed(3)}`,
        );
      }

      const endHueDist = circularHueDistance(stops[0]!.h, stops[6]!.h);
      assert.ok(
        endHueDist >= 60,
        `${theme} diverging endpoints must branch toward clearly separated hues (>= 60°), got ${endHueDist.toFixed(1)}°`,
      );
    }
  });
});
