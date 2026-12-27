import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { apcaContrast, rgbToHex } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as UI from './src/index.ts';

const { MonolithProvider } = UI;
const BarChartComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).BarChart;
const LineChartComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).LineChart;
const AreaChartComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).AreaChart;
const SparklineComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).Sparkline;

const BAR_DATA = [
  { label: 'Q1', value: 80 },
  { label: 'Q2', value: 90 },
  { label: 'Q3', value: 100 },
];

const MULTI_SERIES = [
  {
    id: 'revenue',
    label: 'Revenue',
    data: [
      { label: 'Jan', value: 120 },
      { label: 'Feb', value: 150 },
      { label: 'Mar', value: 180 },
      { label: 'Apr', value: 210 },
    ],
  },
  {
    id: 'cost',
    label: 'Operating Cost',
    data: [
      { label: 'Jan', value: 90 },
      { label: 'Feb', value: 95 },
      { label: 'Mar', value: 110 },
      { label: 'Apr', value: 115 },
    ],
  },
  {
    id: 'margin',
    label: 'Net Margin',
    data: [
      { label: 'Jan', value: 30 },
      { label: 'Feb', value: 55 },
      { label: 'Mar', value: 70 },
      { label: 'Apr', value: 95 },
    ],
  },
];

const AREA_SERIES = [
  {
    id: 'uptime',
    label: 'Throughput',
    data: [
      { label: 'Q1', value: 80 },
      { label: 'Q2', value: 90 },
      { label: 'Q3', value: 100 },
    ],
  },
];

const NON_ZERO_LINE_SERIES = [
  {
    id: 'temp',
    label: 'Core Temp',
    data: [
      { label: 'T1', value: 98.2 },
      { label: 'T2', value: 98.6 },
      { label: 'T3', value: 99.1 },
    ],
  },
];

const DENSE_40_LABELS = Array.from({ length: 40 }, (_, i) => {
  const day = i + 1;
  return day <= 31
    ? '2026-01-' + String(day).padStart(2, '0')
    : '2026-02-' + String(day - 31).padStart(2, '0');
});

const DENSE_40_LINE_SERIES = [
  {
    id: 'eu-core',
    label: 'Avrupa Merkezi Dağıtım Hattı',
    data: DENSE_40_LABELS.map((label, i) => ({ label, value: 120 + Math.round(Math.sin(i / 4) * 28 + i * 1.6) })),
  },
  {
    id: 'us-backup',
    label: 'Kuzey Amerika Yedekleme Kümesi',
    data: DENSE_40_LABELS.map((label, i) => ({ label, value: 95 + Math.round(Math.cos(i / 5) * 22 + i * 1.1) })),
  },
  {
    id: 'ap-edge',
    label: 'Asya Pasifik Kenar Önbelleği',
    data: DENSE_40_LABELS.map((label, i) => ({ label, value: 65 + Math.round(Math.sin(i / 3) * 18 + i * 0.9) })),
  },
];

const LONG_TURKISH_BAR_DATA = [
  { label: 'İstanbul Anadolu Dağıtım Merkezi', value: 142 },
  { label: 'Ankara Büyükşehir Veri Havuzu', value: 118 },
  { label: 'İzmir Ege Kıyı İletişim Düğümü', value: 96 },
  { label: 'Bursa Sanayi Bölgesi Sunucusu', value: 84 },
  { label: 'Antalya Akdeniz Yedekleme Noktası', value: 110 },
  { label: 'Adana Çukurova Aktarım İstasyonu', value: 76 },
  { label: 'Konya İç Anadolu Depolama Birimi', value: 91 },
  { label: 'Gaziantep Güneydoğu Bağlantı Kapısı', value: 88 },
  { label: 'Kocaeli Marmara Ölçüm Kümesi', value: 125 },
  { label: 'Mersin Liman Trafik Gözlemcisi', value: 69 },
  { label: 'Kayseri Bölgesel İşlem Merkezi', value: 73 },
  { label: 'Eskişehir Üniversite Araştırma Ağı', value: 102 },
];

const DENSE_40_AREA_SERIES = [
  {
    id: 'telemetry-load',
    label: 'Gerçek Zamanlı Telemetri Yükü',
    data: DENSE_40_LABELS.map((label, i) => ({ label, value: 40 + ((i * 7) % 60) + i })),
  },
];

function ChartsStage() {
  const params = new URLSearchParams(window.location.search);
  const theme = (params.get('theme') === 'light' ? 'light' : 'dark') as 'dark' | 'light';
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const widthParam = Number(params.get('width') ?? '720');
  const stageWidth = Number.isFinite(widthParam) && widthParam >= 280 ? widthParam : 720;

  return (
    <MonolithProvider theme={theme} density={density}>
      <div style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '32px', width: String(stageWidth) + 'px', maxWidth: '100%', boxSizing: 'border-box' }}>
        {BarChartComp && LineChartComp && AreaChartComp && SparklineComp ? (
          <>
            <div id="bar-host">
              <BarChartComp
                title="Quarterly Output"
                summary="Quarterly output rose steadily from 80 in Q1 to 100 in Q3."
                data={BAR_DATA}
                height={220}
              />
            </div>

            <div id="line-host">
              <LineChartComp
                title="Financial Performance"
                summary="Revenue outpaced operating cost across Q1 through April."
                series={MULTI_SERIES}
                height={240}
              />
            </div>

            <div id="line-nonzero-host">
              <LineChartComp
                title="Core Temperature Spread"
                summary="Core temperature remained tightly clustered between 98.2 and 99.1 degrees."
                series={NON_ZERO_LINE_SERIES}
                zeroBaseline={false}
                height={200}
              />
            </div>

            <div id="area-host">
              <AreaChartComp
                title="Throughput Envelope"
                summary="Throughput scaled from 80 to 100 from Q1 to Q3."
                series={AREA_SERIES}
                height={220}
              />
            </div>

            <div id="spark-host">
              <SparklineComp
                data={[42, 46, 44, 51, 58, 63]}
                label="Latency trend"
                value="63 ms"
              />
            </div>

            <div id="dense-line-40-host">
              <LineChartComp
                title="40 Günlük Bölgesel Trafik"
                summary="Üç bölge genelinde 40 günlük artış trendi."
                series={DENSE_40_LINE_SERIES}
                height={240}
              />
            </div>

            <div id="long-bar-host">
              <BarChartComp
                title="Bölgesel Merkez Kapasiteleri"
                summary="On iki merkezde kapasite dağılımı."
                data={LONG_TURKISH_BAR_DATA}
                height={220}
              />
            </div>

            <div id="dense-area-40-host">
              <AreaChartComp
                title="40 Günlük Telemetri Alanı"
                summary="Telemetri yükünün 40 günlük seyri."
                series={DENSE_40_AREA_SERIES}
                height={220}
              />
            </div>
          </>
        ) : (
          <div id="missing-charts">Missing RT-6 chart components</div>
        )}
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<ChartsStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'charts-accessibility-and-scales-harness.tsx',
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    write: false,
    alias: { '@mozole/monolith-core': coreSrcEntry },
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
  });
  return result.outputFiles[0]!.text;
}

function parseRgbCss(rgbStr: string): string {
  const match = rgbStr.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
  assert.ok(match, `Expected rgb() serialization, got ${rgbStr}`);
  return rgbToHex({ r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) });
}

describe('Accessible OKLCH SVG Charts (BarChart, LineChart, AreaChart, Sparkline)', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
    const css = readFileSync(distCssPath, 'utf8');

    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
      if (url.pathname === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(bundle);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>',
      );
    });

    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await new Promise<void>((r) => server?.close(() => r()));
  });

  it('[CHART-01] enforces zero baselines on BarChart and AreaChart, allows honest non-zero LineChart without fill, and verifies APCA >= 45 on --chart-1..6', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await context.newPage();
    try {
      for (const theme of ['dark', 'light'] as const) {
        await page.goto(`${baseUrl}/?theme=${theme}&density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#bar-host [data-slot="bar-chart"]', { timeout: 3000 });

        // 1. Live APCA >= 45 check on computed --chart-1..6 against --surface-2
        const colorSamples = await page.evaluate(() => {
          const probe = document.createElement('div');
          document.body.appendChild(probe);
          const readColor = (varName: string) => {
            probe.style.color = `var(${varName})`;
            return getComputedStyle(probe).color;
          };
          const surface2 = readColor('--surface-2');
          const series = Array.from({ length: 6 }, (_, i) => readColor(`--chart-${i + 1}`));
          probe.remove();
          return { surface2, series };
        });

        const surface2Hex = parseRgbCss(colorSamples.surface2);
        colorSamples.series.forEach((raw, idx) => {
          const hex = parseRgbCss(raw);
          const lc = Math.abs(apcaContrast(hex, surface2Hex));
          assert.ok(
            lc >= 45,
            `${theme} live Chromium --chart-${idx + 1} (${hex}) on --surface-2 (${surface2Hex}) APCA |Lc|=${lc.toFixed(2)} < 45`,
          );
        });
      }

      await page.goto(`${baseUrl}/?theme=dark&density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#bar-host [data-slot="bar-chart"]');

      // 2. BarChart zero-baseline honesty: [80, 90, 100] must yield bar height ratio ~0.80
      const barMetrics = await page.evaluate(() => {
        const bars = [...document.querySelectorAll<SVGRectElement>('#bar-host [data-slot="chart-bar"]')];
        return bars.map((b) => b.getBoundingClientRect().height);
      });
      assert.equal(barMetrics.length, 3, 'BarChart must render 3 data bars');
      const barRatio = barMetrics[0]! / barMetrics[2]!;
      assert.ok(
        Math.abs(barRatio - 0.8) <= 0.05,
        `BarChart [80, 90, 100] must enforce zero baseline (expected ratio ~0.80, got ${barRatio.toFixed(3)})`,
      );

      // 3. AreaChart zero-baseline honesty: height at Q1 vs Q3 must reflect 0.80 ratio
      const areaMetrics = await page.evaluate(() => {
        const points = [...document.querySelectorAll<SVGElement>('#area-host [data-slot="chart-point"]')];
        const baseline = document.querySelector<SVGLineElement>('#area-host [data-slot="chart-baseline"]');
        if (!baseline || points.length < 3) return null;
        const baseY = baseline.getBoundingClientRect().top;
        return points.map((pt) => {
          const r = pt.getBoundingClientRect();
          return baseY - (r.top + r.height / 2);
        });
      });
      assert.ok(areaMetrics && areaMetrics.length === 3, 'AreaChart must render baseline and 3 point markers');
      const areaRatio = areaMetrics[0]! / areaMetrics[2]!;
      assert.ok(
        Math.abs(areaRatio - 0.8) <= 0.06,
        `AreaChart [80, 90, 100] must enforce zero baseline (expected height ratio ~0.80, got ${areaRatio.toFixed(3)})`,
      );

      // 4. Non-zero LineChart omits area fill and exposes actual numeric range ticks
      const nonZeroCheck = await page.evaluate(() => ({
        areaCount: document.querySelectorAll('#line-nonzero-host [data-slot="chart-area"]').length,
        axisText: document.querySelector('#line-nonzero-host svg')?.textContent ?? '',
      }));
      assert.equal(nonZeroCheck.areaCount, 0, 'LineChart with zeroBaseline=false must never render filled area');
      assert.match(nonZeroCheck.axisText, /98/, 'Non-zero LineChart must label its actual numeric range');
    } finally {
      await context.close();
    }
  });

  it('[CHART-02] renders non-chromatic channels, direct labels, occlusion-safe crosshair readout, keyboard/ARIA parity, DataTable toggle, and Sparkline', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?theme=dark&density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#line-host [data-slot="line-chart"]', { timeout: 3000 });

      // 1. Multi-series non-chromatic channels + direct end labels + summary linkage
      const lineSemantics = await page.evaluate(() => {
        const host = document.getElementById('line-host')!;
        const paths = [...host.querySelectorAll<SVGPathElement>('[data-slot="chart-line"]')];
        const dashArrays = paths.map((p) => p.getAttribute('stroke-dasharray') ?? '');
        const markers = new Set(
          [...host.querySelectorAll<SVGElement>('[data-slot="chart-point"]')].map(
            (el) => el.getAttribute('data-marker') ?? '',
          ),
        );
        const directLabels = [...host.querySelectorAll('[data-slot="chart-direct-label"]')].map(
          (el) => el.textContent?.trim() ?? '',
        );
        const plot = host.querySelector<HTMLElement>('[data-slot="chart-plot"]');
        const describedBy = plot?.getAttribute('aria-describedby') ?? '';
        const summaryText = describedBy
          ? describedBy
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent ?? '')
              .join(' ')
          : '';
        return {
          pathCount: paths.length,
          uniqueDashCount: new Set(dashArrays).size,
          uniqueMarkerCount: markers.size,
          directLabels,
          tabIndex: plot?.getAttribute('tabindex'),
          summaryText,
        };
      });

      assert.equal(lineSemantics.pathCount, 3);
      assert.equal(lineSemantics.uniqueDashCount, 3, 'Each LineChart series must use a distinct dash pattern');
      assert.equal(lineSemantics.uniqueMarkerCount, 3, 'Each LineChart series must use a distinct marker geometry');
      assert.ok(
        lineSemantics.directLabels.some((t) => t.includes('Revenue')) &&
          lineSemantics.directLabels.some((t) => t.includes('Operating Cost')),
        `LineChart must render direct series labels, got ${JSON.stringify(lineSemantics.directLabels)}`,
      );
      assert.equal(lineSemantics.tabIndex, '0', 'Chart plot must be keyboard focusable');
      assert.match(lineSemantics.summaryText, /Revenue outpaced operating cost/i);

      // 2. Interactive crosshair & occlusion-safe readout near right edge
      const plotBox = await page.locator('#line-host [data-slot="chart-plot"]').boundingBox();
      assert.ok(plotBox, 'LineChart plot must have measurable bounding box');
      await page.mouse.move(plotBox.x + plotBox.width * 0.92, plotBox.y + plotBox.height * 0.5);
      await page.waitForSelector('#line-host [data-slot="chart-crosshair"]');
      await page.waitForSelector('#line-host [data-slot="chart-readout"]');

      const readoutCheck = await page.evaluate(() => {
        const container = document.querySelector<HTMLElement>('#line-host [data-slot="line-chart"]')!;
        const readout = document.querySelector<HTMLElement>('#line-host [data-slot="chart-readout"]')!;
        const cRect = container.getBoundingClientRect();
        const rRect = readout.getBoundingClientRect();
        return {
          withinRightBound: rRect.right <= cRect.right + 2,
          withinLeftBound: rRect.left >= cRect.left - 2,
          tabularNums: getComputedStyle(readout).fontVariantNumeric,
          text: readout.textContent ?? '',
        };
      });
      assert.equal(readoutCheck.withinRightBound, true, 'Floating readout must flip away from right edge');
      assert.equal(readoutCheck.withinLeftBound, true, 'Floating readout must remain inside left edge');
      assert.match(readoutCheck.tabularNums, /tabular-nums/, 'Chart readout numerals must enforce tabular-nums');
      assert.match(readoutCheck.text, /Apr|210/);

      // 3. Keyboard parity: ArrowRight steps points, ArrowDown switches series, live region announces
      const plotLocator = page.locator('#line-host [data-slot="chart-plot"]');
      await plotLocator.focus();
      await page.keyboard.press('ArrowRight');
      const liveAfterRight = await page.locator('#line-host [data-slot="chart-live"]').textContent();
      assert.match(liveAfterRight ?? '', /Jan|Feb|120|150/, `ArrowRight must announce datum, got "${liveAfterRight}"`);

      await page.keyboard.press('ArrowRight');
      const liveAfterSecondRight = await page.locator('#line-host [data-slot="chart-live"]').textContent();
      assert.notEqual(liveAfterSecondRight, liveAfterRight, 'Subsequent ArrowRight must advance active datum');

      await page.keyboard.press('ArrowDown');
      const liveAfterDown = await page.locator('#line-host [data-slot="chart-live"]').textContent();
      assert.match(
        liveAfterDown ?? '',
        /Operating Cost|Net Margin/i,
        `ArrowDown must switch active series, got "${liveAfterDown}"`,
      );

      // 4. One-action toggle to accessible Monolith DataTable and back
      await page.locator('#line-host [data-slot="chart-view-toggle"]').click();
      await page.waitForSelector('#line-host [data-slot="data-table"]');
      const tableText = await page.locator('#line-host [data-slot="data-table"]').textContent();
      assert.match(tableText ?? '', /Revenue/);
      assert.match(tableText ?? '', /210/);
      await page.locator('#line-host [data-slot="chart-view-toggle"]').click();
      await page.waitForSelector('#line-host [data-slot="chart-plot"]');

      // 5. Sparkline compact inline SVG + accessible role/label + tabular value
      const sparkCheck = await page.evaluate(() => {
        const host = document.querySelector<HTMLElement>('#spark-host [data-slot="sparkline"]')!;
        const svg = host.querySelector<SVGSVGElement>('svg')!;
        const rect = svg.getBoundingClientRect();
        return {
          role: svg.getAttribute('role'),
          ariaLabel: svg.getAttribute('aria-label'),
          width: rect.width,
          height: rect.height,
          hasEndpoint: host.querySelector('[data-slot="sparkline-endpoint"]') !== null,
          text: host.textContent ?? '',
        };
      });
      assert.equal(sparkCheck.role, 'img');
      assert.equal(sparkCheck.ariaLabel, 'Latency trend');
      assert.ok(sparkCheck.width >= 64, `Sparkline SVG width should be >= 64px, got ${sparkCheck.width}`);
      assert.equal(sparkCheck.hasEndpoint, true);
      assert.match(sparkCheck.text, /63 ms/);
    } finally {
      await context.close();
    }
  });

  it('[CHART-03] 40-point LineChart/AreaChart and long-label BarChart prevent SVG label collisions and card overflow at 360/768/1440px while preserving full labels in title and DataTable', async () => {
    const widths = [360, 768, 1440] as const;
    const violations: string[] = [];

    for (const vw of widths) {
      const context = await browser.newContext({ viewport: { width: vw, height: 1400 } });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?theme=dark&density=editorial&width=${vw}`, { waitUntil: 'load' });
        await page.waitForSelector('#dense-line-40-host svg', { timeout: 3000 });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const audit = await page.evaluate((viewportW) => {
          const errs: string[] = [];
          const hosts: Array<[string, string]> = [
            ['LineChart-40', '#dense-line-40-host [data-slot="line-chart"]'],
            ['BarChart-long', '#long-bar-host [data-slot="bar-chart"]'],
            ['AreaChart-40', '#dense-area-40-host [data-slot="area-chart"]'],
          ];

          for (const [name, sel] of hosts) {
            const card = document.querySelector<HTMLElement>(sel);
            if (!card) {
              errs.push(`w=${viewportW} ${name}: missing chart card`);
              continue;
            }
            const cardRect = card.getBoundingClientRect();
            const svg = card.querySelector<SVGSVGElement>('svg');
            if (!svg) {
              errs.push(`w=${viewportW} ${name}: missing svg`);
              continue;
            }

            const allTexts = [...svg.querySelectorAll<SVGTextElement>('text')];
            const directLabels: Array<{ text: string; rect: DOMRect }> = [];
            const xAxisTicks: Array<{ text: string; rect: DOMRect; hasTitle: boolean }> = [];
            const baselineEl = svg.querySelector<SVGLineElement>('[data-slot="chart-baseline"]');
            const baselineTop = baselineEl ? baselineEl.getBoundingClientRect().top : null;

            for (const t of allTexts) {
              const r = t.getBoundingClientRect();
              if (r.width === 0 || r.height === 0) continue;
              const txt = (t.textContent ?? '').trim();

              // 1. Every SVG text must stay strictly within its chart card bounds
              if (r.left < cardRect.left - 1.5 || r.right > cardRect.right + 1.5) {
                errs.push(
                  `w=${viewportW} ${name}: text "${txt}" overflows card horizontally (${r.left.toFixed(1)}..${r.right.toFixed(1)} vs card ${cardRect.left.toFixed(1)}..${cardRect.right.toFixed(1)})`,
                );
              }

              // Check truncated label carries full <title>
              const titleEl = t.querySelector('title');
              if (txt.includes('…') && (!titleEl || !(titleEl.textContent ?? '').trim())) {
                errs.push(`w=${viewportW} ${name}: truncated label "${txt}" missing <title> with full text`);
              }

              const slot = t.getAttribute('data-slot');
              const isLegendOrValue =
                slot === 'chart-legend-label' ||
                slot === 'chart-value-label' ||
                t.closest('[data-slot*="legend"]') !== null;
              const isBelowBaseline = baselineTop === null || r.top >= baselineTop - 1;

              if (slot === 'chart-direct-label') {
                directLabels.push({ text: txt, rect: r });
              } else if (
                !isLegendOrValue &&
                slot === null &&
                t.parentNode === svg &&
                t.getAttribute('text-anchor') !== 'end' &&
                isBelowBaseline
              ) {
                // X-axis category ticks: direct SVG children below baseline, excluding Y-axis right-aligned ticks, direct/value labels, and legend text
                xAxisTicks.push({ text: txt, rect: r, hasTitle: Boolean(titleEl) });
              }
            }

            // 2. X-axis category ticks must not overlap horizontally
            xAxisTicks.sort((a, b) => a.rect.left - b.rect.left);
            for (let i = 1; i < xAxisTicks.length; i += 1) {
              const prev = xAxisTicks[i - 1]!;
              const curr = xAxisTicks[i]!;
              const yOverlap = prev.rect.bottom > curr.rect.top + 1 && curr.rect.bottom > prev.rect.top + 1;
              if (yOverlap && prev.rect.right > curr.rect.left + 1) {
                errs.push(
                  `w=${viewportW} ${name}: x-axis ticks overlap "${prev.text}" (right=${prev.rect.right.toFixed(1)}) & "${curr.text}" (left=${curr.rect.left.toFixed(1)})`,
                );
                break;
              }
            }

            // 3. Direct series labels must not collide with each other
            for (let i = 0; i < directLabels.length; i += 1) {
              for (let j = i + 1; j < directLabels.length; j += 1) {
                const a = directLabels[i]!.rect;
                const b = directLabels[j]!.rect;
                const overlap =
                  a.left < b.right - 1 &&
                  a.right > b.left + 1 &&
                  a.top < b.bottom - 1 &&
                  a.bottom > b.top + 1;
                if (overlap) {
                  errs.push(
                    `w=${viewportW} ${name}: direct labels overlap "${directLabels[i]!.text}" & "${directLabels[j]!.text}"`,
                  );
                }
              }
            }
          }

          return errs;
        }, vw);

        violations.push(...audit);

        // At 360px, verify accessible DataTable alternative preserves full untruncated labels
        if (vw === 360) {
          await page.locator('#long-bar-host [data-slot="chart-view-toggle"]').click();
          await page.locator('#long-bar-host [data-slot="data-table"]').waitFor({ state: 'visible' });
          const barTableText = (await page.locator('#long-bar-host [data-slot="data-table"]').textContent()) ?? '';
          if (
            !barTableText.includes('İstanbul Anadolu Dağıtım Merkezi') ||
            !barTableText.includes('Eskişehir Üniversite Araştırma Ağı')
          ) {
            violations.push('w=360 BarChart DataTable did not preserve full untruncated Turkish category labels');
          }

          await page.locator('#dense-line-40-host [data-slot="chart-view-toggle"]').click();
          await page.locator('#dense-line-40-host [data-slot="data-table"]').waitFor({ state: 'visible' });
          const lineTableText = (await page.locator('#dense-line-40-host [data-slot="data-table"]').textContent()) ?? '';
          if (
            !lineTableText.includes('2026-01-01') ||
            !lineTableText.includes('2026-02-09') ||
            !lineTableText.includes('Avrupa Merkezi Dağıtım Hattı')
          ) {
            violations.push('w=360 LineChart-40 DataTable did not preserve all 40 dates and full series labels');
          }
        }
      } finally {
        await context.close();
      }
    }

    assert.deepEqual(violations, [], `Chart label layout violations:\n${violations.join('\n')}`);
  });
});
