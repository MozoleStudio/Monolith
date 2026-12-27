import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BarChart, MonolithProvider } from './src/index.ts';

const CHART_01_SERIES = [
  {
    id: 'qrv',
    label: 'Quarterly Release Velocity',
    data: [
      { label: 'Oca', value: 120 },
      { label: 'Şub', value: 165 },
      { label: 'Mar', value: 140 },
      { label: 'Nis', value: 210 },
    ],
  },
  {
    id: 'tgt',
    label: 'Baseline Target',
    data: [
      { label: 'Oca', value: 100 },
      { label: 'Şub', value: 125 },
      { label: 'Mar', value: 150 },
      { label: 'Nis', value: 175 },
    ],
  },
];

const CROWDED_TR_DATA = [
  { label: 'Oca', value: 12450.5 },
  { label: 'Şub', value: 18920.75 },
  { label: 'Mar', value: 9310.2 },
  { label: 'Nis', value: 16800.4 },
  { label: 'May', value: 15210.1 },
  { label: 'Haz', value: 19400.9 },
  { label: 'Tem', value: 14120.3 },
  { label: 'Ağu', value: 17650.8 },
  { label: 'Eyl', value: 11200.6 },
  { label: 'Eki', value: 18340.15 },
  { label: 'Kas', value: 16190.45 },
  { label: 'Ara', value: 21050.85 },
];

const PLAN_IST_SERIES = [
  {
    id: 'plan',
    label: 'Plan',
    data: [
      { label: 'Q1', value: 120 },
      { label: 'Q2', value: 150 },
      { label: 'Q3', value: 180 },
    ],
  },
  {
    id: 'ist',
    label: 'Ist',
    data: [
      { label: 'Q1', value: 105 },
      { label: 'Q2', value: 162 },
      { label: 'Q3', value: 171 },
    ],
  },
];

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const caseId = params.get('case') ?? 'chart-01';
  const formatTry = (v: number) => v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 12, boxSizing: 'border-box', width: '100%' }}>
        {caseId === 'chart-01' && (
          <div id="chart-01-host" style={{ width: '100%' }}>
            <BarChart
              title="Delivery"
              series={CHART_01_SERIES}
              height={200}
            />
          </div>
        )}

        {caseId === 'chart-02' && (
          <div id="chart-02-host" style={{ width: '100%' }}>
            <BarChart
              title="Aylık Gelir"
              data={CROWDED_TR_DATA}
              showValues
              valueFormatter={formatTry}
              height={220}
            />
          </div>
        )}

        {caseId === 'chart-03' && (
          <div id="chart-03-host" style={{ width: 560, maxWidth: '100%' }}>
            <BarChart
              title="Plan vs Ist"
              series={PLAN_IST_SERIES}
              height={220}
            />
          </div>
        )}
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

describe('Chart readability, label de-collision, and CVD channels', () => {
  let browser: Browser;
  let harness: MountedHarness;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('CHART-01: 360px keyboard series focus readout renders full series names without ellipsis truncation', async () => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?case=chart-01`, { waitUntil: 'load' });
      await page.waitForSelector('#chart-01-host [data-slot="chart-plot"]');

      await page.locator('#chart-01-host [data-slot="chart-plot"]').focus();
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight'] as const) {
        await page.keyboard.press(key);
        await page.waitForSelector('#chart-01-host [data-slot="chart-readout"]');

        const check = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>('#chart-01-host [data-slot="bar-chart"]')!;
          const readout = document.querySelector<HTMLElement>('#chart-01-host [data-slot="chart-readout"]')!;
          const cRect = card.getBoundingClientRect();
          const rRect = readout.getBoundingClientRect();
          const labelSpans = [...readout.querySelectorAll<HTMLElement>('span')].filter(
            (el) => (el.textContent ?? '').includes('Quarterly'),
          );
          const clipped = labelSpans.some((el) => el.scrollWidth > el.clientWidth + 1);
          const hasEllipsis = [...readout.querySelectorAll<HTMLElement>('*')].some(
            (el) => getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1,
          );
          return {
            text: readout.textContent ?? '',
            labelSpanCount: labelSpans.length,
            withinCard: rRect.left >= cRect.left - 1 && rRect.right <= cRect.right + 1,
            clipped,
            hasEllipsis,
          };
        });

        assert.equal(check.withinCard, true, 'Readout must stay inside 360px chart card');
        assert.match(check.text, /Quarterly Release Velocity/, 'Readout must include full series label');
        assert.ok(check.labelSpanCount >= 1, 'Readout must match the Quarterly series label span');
        assert.equal(check.clipped, false, 'Series name in readout must not be horizontally clipped');
        assert.equal(check.hasEllipsis, false, 'Series name in readout must not truncate with ellipsis');
      }
    } finally {
      await ctx.close();
    }
  });

  it('CHART-02: BarChart showValues with long Turkish labels has zero overlapping value labels at 360px and 700px', async () => {
    for (const width of [360, 700] as const) {
      const ctx = await browser.newContext({ viewport: { width, height: 800 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?case=chart-02`, { waitUntil: 'load' });
        await page.waitForSelector('#chart-02-host svg');
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const report = await page.evaluate(() => {
          const card = document.querySelector<HTMLElement>('#chart-02-host [data-slot="bar-chart"]')!;
          const cardRect = card.getBoundingClientRect();
          const labels = [...card.querySelectorAll<SVGTextElement>('[data-slot="chart-direct-label"]')];
          const rects = labels.map((el) => ({
            text: (el.textContent ?? '').trim(),
            rect: el.getBoundingClientRect(),
          }));

          const overlaps: string[] = [];
          const overflows: string[] = [];
          for (let i = 0; i < rects.length; i += 1) {
            const a = rects[i]!;
            if (a.rect.left < cardRect.left - 1 || a.rect.right > cardRect.right + 1) {
              overflows.push(`${a.text} (${a.rect.left.toFixed(1)}..${a.rect.right.toFixed(1)})`);
            }
            for (let j = i + 1; j < rects.length; j += 1) {
              const b = rects[j]!;
              const hitX = a.rect.left < b.rect.right - 0.5 && a.rect.right > b.rect.left + 0.5;
              const hitY = a.rect.top < b.rect.bottom - 0.5 && a.rect.bottom > b.rect.top + 0.5;
              if (hitX && hitY) {
                overlaps.push(`${a.text} <-> ${b.text}`);
              }
            }
          }
          return { count: rects.length, overlaps, overflows };
        });

        assert.ok(report.count >= 1, `At ${width}px, at least one value label must remain visible`);
        assert.deepEqual(
          report.overlaps,
          [],
          `At ${width}px, BarChart value labels must have 0 overlaps: ${report.overlaps.join(', ')}`,
        );
        assert.deepEqual(
          report.overflows,
          [],
          `At ${width}px, BarChart value labels must stay inside card: ${report.overflows.join(', ')}`,
        );
      } finally {
        await ctx.close();
      }
    }
  });

  it('CHART-03: multi-series BarChart exposes persistent non-color bar channels and a visible resting legend in DOM without hover', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?case=chart-03`, { waitUntil: 'load' });
      await page.waitForSelector('#chart-03-host svg');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const report = await page.evaluate(() => {
        const card = document.querySelector<HTMLElement>('#chart-03-host [data-slot="bar-chart"]')!;
        const svg = card.querySelector<SVGSVGElement>('svg')!;
        const planBars = [...svg.querySelectorAll<SVGRectElement>('[data-slot="chart-bar"][data-series="plan"]')];
        const istBars = [...svg.querySelectorAll<SVGRectElement>('[data-slot="chart-bar"][data-series="ist"]')];
        const patterns = [...svg.querySelectorAll<SVGPatternElement>('defs pattern')];
        const legendLabels = [...card.querySelectorAll<Element>('[data-slot="chart-legend-label"]')].map((el) => ({
          text: (el.textContent ?? '').trim(),
          rect: el.getBoundingClientRect(),
        }));
        const legendSwatches = [...card.querySelectorAll<Element>('[data-slot="chart-legend-swatch"]')];

        return {
          planFill: planBars[0]?.getAttribute('fill') ?? null,
          istFill: istBars[0]?.getAttribute('fill') ?? null,
          planPattern: planBars[0]?.getAttribute('data-pattern') ?? null,
          istPattern: istBars[0]?.getAttribute('data-pattern') ?? null,
          patternIds: patterns.map((p) => p.id),
          legendTexts: legendLabels.map((l) => l.text),
          legendVisible: legendLabels.every((l) => l.rect.width > 0 && l.rect.height > 0),
          swatchCount: legendSwatches.length,
          swatchFills: legendSwatches.map((s) => s.getAttribute('fill')),
        };
      });

      assert.notEqual(report.planPattern, report.istPattern, 'Multi-series bars must carry distinct non-color pattern channels at rest');
      assert.notEqual(report.planFill, report.istFill, 'Multi-series bars must use distinct fills');
      assert.ok(report.patternIds.length >= 1, 'SVG <defs> must define non-color <pattern> fill(s)');
      assert.equal(report.legendVisible, true, 'Resting legend labels must be visibly rendered');
      assert.ok(
        report.legendTexts.includes('Plan') && report.legendTexts.includes('Ist'),
        `Resting legend must expose both series names at rest, got ${JSON.stringify(report.legendTexts)}`,
      );
      assert.equal(report.swatchCount, 2, 'Resting legend must render one swatch per series');
      assert.equal(report.swatchFills[0], report.planFill, 'Plan legend swatch must match Plan bar fill');
      assert.equal(report.swatchFills[1], report.istFill, 'Ist legend swatch must match Ist bar fill');
    } finally {
      await ctx.close();
    }
  });
});
