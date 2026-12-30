import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import {
  APCA_THRESHOLDS,
  GAMMA,
  SURFACE_COLORS,
  apcaContrast,
  compositeOver,
  innerCornerRadius,
  oklchToHex,
} from '@mozole/monolith-core';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Badge,
  BarChart,
  Card,
  Carousel,
  DataTable,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  GlassSurface,
  MonolithProvider,
  PropertyInspector,
  Stepper,
  Surface,
  Toggle,
  ToggleGroup,
  TreeView,
} from './src/index.ts';

const TREE_ITEMS = [
  {
    id: 'root',
    label: 'Workspace',
    children: [
      { id: 'c1', label: 'Core tokens' },
      { id: 'c2', label: 'Components' },
      { id: 'c3', label: 'Patterns' },
    ],
  },
  { id: 'readme', label: 'README.md' },
];

const TIGHT_TREE_ITEMS = [
  {
    id: 't-root',
    label: 'Packages',
    children: [
      { id: 'tc1', label: 'core' },
      { id: 'tc2', label: 'ui' },
      { id: 'tc3', label: 'tokens' },
    ],
  },
  { id: 't-docs', label: 'Documentation' },
  { id: 't-scripts', label: 'Scripts' },
  { id: 't-tests', label: 'Verification' },
];

const TABLE_COLS = [
  { id: 'name', header: 'Name', accessor: (r: { name: string }) => r.name },
  { id: 'range', header: 'Range', accessor: (r: { range: string }) => r.range },
  { id: 'ts', header: 'Timestamp', accessor: (r: { ts: string }) => r.ts },
];

const TABLE_ROWS = [
  { id: 'r1', name: 'Alpha', range: '20 – 80', ts: '2026-05-12 14:30:00' },
  { id: 'r2', name: 'Beta', range: '10% – 25%', ts: '1 234 مستخدم' },
];

function App() {
  const params = new URLSearchParams(window.location.search);
  const theme = (params.get('theme') === 'light' ? 'light' : 'dark') as 'dark' | 'light';
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';
  const [boxWidth, setBoxWidth] = useState(140);
  const [toggleVal, setToggleVal] = useState<string[]>(['one']);
  const [selectedRows, setSelectedRows] = useState<string[]>(['r1']);
  const [step, setStep] = useState(0);

  return (
    <MonolithProvider theme={theme} density={density} scrollbars="monolith">
      <div
        dir={dir}
        data-testid="root-dir"
        style={{ padding: 24, display: 'grid', gap: 20, maxWidth: 760 }}
      >
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <Badge id="badge-accent" variant="accent">
            İçerik güncellemesi · ğşçöü
          </Badge>
          <Badge id="badge-bidi" variant="neutral">
            20 – 80 · 2026-05-12 14:30:00
          </Badge>
          <Badge id="badge-danger" variant="danger">
            Danger border
          </Badge>
        </div>

        <Surface
          id="resize-surface"
          bordered
          padding="md"
          style={{ width: boxWidth, height: 240 }}
        >
          <span>Resizable surface</span>
        </Surface>
        <button
          id="resize-step-btn"
          type="button"
          onClick={() => setBoxWidth((w) => w + 2)}
        >
          Step +2px
        </button>

        <div id="accordion-dense-wrap" style={{ width: 320 }}>
          <Accordion defaultValue={[]}>
            <AccordionItem value="one">
              <AccordionTrigger>Section one</AccordionTrigger>
              <AccordionPanel>Body one content.</AccordionPanel>
            </AccordionItem>
          </Accordion>
        </div>

        <div id="accordion-multi-wrap" style={{ width: 420 }}>
          <Accordion multiple defaultValue={[]}>
            <AccordionItem value="m1">
              <AccordionTrigger>Multi one</AccordionTrigger>
              <AccordionPanel>
                Panel one has enough words to test wrapping stability when multiple panels open together.
              </AccordionPanel>
            </AccordionItem>
            <AccordionItem value="m2">
              <AccordionTrigger>Multi two</AccordionTrigger>
              <AccordionPanel>
                Panel two has enough words to test wrapping stability when multiple panels open together.
              </AccordionPanel>
            </AccordionItem>
            <AccordionItem value="m3">
              <AccordionTrigger>Multi three</AccordionTrigger>
              <AccordionPanel>
                Panel three has enough words to test wrapping stability when multiple panels open together.
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </div>

        <div id="tree-spacious-wrap" style={{ width: 320 }}>
          <TreeView ariaLabel="Files" items={TREE_ITEMS} defaultExpandedIds={['root']} />
        </div>

        <div id="tree-tight-wrap" style={{ width: 320 }}>
          <TreeView ariaLabel="Tight tree" items={TIGHT_TREE_ITEMS} defaultExpandedIds={['t-root']} />
        </div>

        <div
          id="dual-scroller"
          style={{
            width: 212,
            height: 132,
            overflow: 'auto',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ width: 420, height: 320, padding: 8 }}>Dual axis scroll content</div>
        </div>

        <ToggleGroup
          id="tg-vertical"
          orientation="vertical"
          variant="outline"
          value={toggleVal}
          onValueChange={(v) => setToggleVal(v as string[])}
        >
          <Toggle value="one">Alpha Option</Toggle>
          <Toggle value="two">Beta Option</Toggle>
          <Toggle value="three">Gamma Option</Toggle>
        </ToggleGroup>

        <ToggleGroup
          id="tg-horizontal"
          size="xs"
          value={toggleVal}
          onValueChange={(v) => setToggleVal(v as string[])}
        >
          <Toggle value="one">One</Toggle>
          <Toggle value="two">Two</Toggle>
        </ToggleGroup>

        <GlassSurface id="glass-frosted" variant="frosted" padding="md" style={{ width: 300 }}>
          <GlassSurface id="glass-clear-nested" variant="clear" padding="md">
            <span>Nested clear inside frosted</span>
          </GlassSurface>
        </GlassSurface>

        <GlassSurface id="glass-clear-outer" variant="clear" padding="md" style={{ width: 300 }}>
          <GlassSurface id="glass-frosted-nested" variant="frosted" padding="md">
            <span>Nested frosted inside clear</span>
          </GlassSurface>
        </GlassSurface>

        <Card id="flush-card" padding="none" bordered style={{ width: 280 }}>
          <Surface id="flush-inner-surface" bordered padding="md">
            <span>Flush child surface</span>
          </Surface>
        </Card>

        <div id="rtl-subtree" dir="rtl">
          <DropdownMenu dir="auto">
            <DropdownMenuTrigger id="auto-dir-trigger">Menu</DropdownMenuTrigger>
            <DropdownMenuContent id="auto-dir-content">
              <DropdownMenuItem>Item 1</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <Stepper
          id="stepper-touch"
          activeStep={step}
          onStepChange={setStep}
          steps={[
            { id: 's1', label: 'Account' },
            { id: 's2', label: 'Profile' },
            { id: 's3', label: 'Confirm' },
          ]}
        />

        <div id="datatable-wrap" style={{ width: 520 }}>
          <DataTable
            columns={TABLE_COLS}
            data={TABLE_ROWS}
            getRowId={(r) => r.id}
            selectable
            selectedIds={selectedRows}
            onSelectionChange={setSelectedRows}
          />
        </div>

        <PropertyInspector
          title="Telemetry"
          sections={[
            {
              id: 'sec',
              title: 'Metrics',
              items: [
                { id: 'rng', label: 'Bounds', value: '20 – 80' },
                { id: 'stamp', label: 'Updated', value: '2026-05-12 14:30:00' },
              ],
            },
          ]}
        />

        <div id="carousel-wrap" style={{ width: 360 }}>
          <Carousel
            slides={[
              { id: 'sl1', content: <div style={{ height: 120, padding: 16 }}>Slide 1</div> },
              { id: 'sl2', content: <div style={{ height: 120, padding: 16 }}>Slide 2</div> },
              { id: 'sl3', content: <div style={{ height: 120, padding: 16 }}>Slide 3</div> },
            ]}
          />
        </div>

        <div id="barchart-wrap" style={{ width: 360 }}>
          <BarChart
            title="Traffic"
            showValues
            data={[
              { label: 'VeryLongFirstLabel', value: 12450 },
              { label: 'SecondCategoryLabel', value: 9800 },
              { label: 'ThirdCategoryLabel', value: 14100 },
              { label: 'FourthCategoryLabel', value: 7300 },
            ]}
          />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

function parseAlpha(raw?: string): number {
  if (!raw) return 1;
  const trimmed = raw.trim();
  return trimmed.endsWith('%') ? Number.parseFloat(trimmed) / 100 : Number.parseFloat(trimmed);
}

function parseCssColor(css: string): { hex: string; a: number } {
  const rgbMatch = css.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/);
  if (rgbMatch) {
    return {
      hex: rgbToHex(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])),
      a: rgbMatch[4] !== undefined ? Number(rgbMatch[4]) : 1,
    };
  }
  const oklabMatch = css.match(/oklab\(\s*([^\s/]+)\s+([^\s/]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\)/);
  if (oklabMatch) {
    const rawL = oklabMatch[1]!;
    const l = rawL.endsWith('%') ? Number.parseFloat(rawL) / 100 : Number.parseFloat(rawL);
    const a = Number.parseFloat(oklabMatch[2]!);
    const b = Number.parseFloat(oklabMatch[3]!);
    const c = Math.hypot(a, b);
    const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return { hex: oklchToHex({ l, c, h }), a: parseAlpha(oklabMatch[4]) };
  }
  const oklchMatch = css.match(/oklch\(\s*([^\s/]+)\s+([^\s/]+)\s+([^\s/)]+)(?:\s*\/\s*([^)]+))?\)/);
  if (oklchMatch) {
    const rawL = oklchMatch[1]!;
    const l = rawL.endsWith('%') ? Number.parseFloat(rawL) / 100 : Number.parseFloat(rawL);
    const c = Number.parseFloat(oklchMatch[2]!);
    const h = Number.parseFloat(oklchMatch[3]!);
    return { hex: oklchToHex({ l, c, h }), a: parseAlpha(oklchMatch[4]) };
  }
  throw new Error(`Unsupported color string: ${css}`);
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

function compositeCssColor(fgCss: string, bgHex: string): string {
  const fg = parseCssColor(fgCss);
  if (fg.a >= 1) return fg.hex;
  return compositeOver(fg.hex, fg.a, bgHex);
}

describe('Contrast, scrollbars, bidi, and coarse targets', { concurrency: 3 }, () => {
  let browser: Browser | null = null;
  let harness: MountedHarness | null = null;
  let skipReason: string | null = null;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    try {
      browser = await acquireBrowser();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/Executable doesn't exist|Failed to launch|spawn .*chrom|ENOENT|Chromium unavailable/i.test(msg)) {
        skipReason = `Chromium unavailable: ${msg.split('\n')[0]}`;
      } else {
        throw err;
      }
    }
  });

  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('Badge accent APCA and --status-danger-border clear floors across Light & Dark S1/S2/S3', async (t) => {
    if (skipReason || !browser || !harness) return t.skip(skipReason ?? 'No browser');
    const css = generateMonolithCss();
    assert.match(css, /--status-danger-border:\s*oklch\([^)]+\/\s*0\.84\)/);
    assert.match(css, /--status-danger-border:\s*oklch\([^)]+\/\s*0\.71\)/);

    for (const theme of ['dark', 'light'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}?theme=${theme}`, { waitUntil: 'networkidle' });
        const colors = await page.evaluate(() => {
          const badge = document.getElementById('badge-accent')!;
          const danger = document.getElementById('badge-danger')!;
          const root = document.querySelector('[data-theme]') ?? document.documentElement;
          const probe = document.createElement('div');
          probe.style.border = '1px solid var(--border-strong)';
          root.appendChild(probe);
          const cs = getComputedStyle(badge);
          const dcs = getComputedStyle(danger);
          const borderStrong = getComputedStyle(probe).borderTopColor;
          probe.remove();
          return {
            badgeColor: cs.color,
            badgeBg: cs.backgroundColor,
            badgeBorder: cs.borderTopColor,
            dangerBorder: dcs.borderTopColor,
            borderStrong,
          };
        });
        const badgeBgHex = compositeCssColor(colors.badgeBg, SURFACE_COLORS[theme][2]);
        const textLc = Math.abs(apcaContrast(compositeCssColor(colors.badgeColor, badgeBgHex), badgeBgHex));
        assert.ok(textLc >= 60, `${theme} accent Badge text |Lc|=${textLc.toFixed(2)} must be >= 60`);

        const minDangerFloor = theme === 'dark' ? APCA_THRESHOLDS.focusDark : APCA_THRESHOLDS.focusLight;
        for (const tier of [1, 2, 3] as const) {
          const ground = SURFACE_COLORS[theme][tier];
          const badgeBorderLc = Math.abs(apcaContrast(compositeCssColor(colors.badgeBorder, ground), ground));
          assert.ok(
            badgeBorderLc >= 30,
            `${theme} S${tier} accent Badge border |Lc|=${badgeBorderLc.toFixed(2)} must be >= 30`,
          );
          const borderStrongLc = Math.abs(apcaContrast(compositeCssColor(colors.borderStrong, ground), ground));
          assert.ok(
            borderStrongLc >= APCA_THRESHOLDS.borderControl,
            `${theme} S${tier} --border-strong |Lc|=${borderStrongLc.toFixed(2)} must be >= ${APCA_THRESHOLDS.borderControl}`,
          );
          const dangerBorderLc = Math.abs(apcaContrast(compositeCssColor(colors.dangerBorder, ground), ground));
          assert.ok(
            dangerBorderLc >= minDangerFloor,
            `${theme} S${tier} danger border |Lc|=${dangerBorderLc.toFixed(2)} must be >= ${minDangerFloor}`,
          );
        }
      } finally {
        await ctx.close();
      }
    }
  });

  it('200% zoom Turkish Badge, bidirectional GlassSurface step-down, and WHCM Toggle focus/pressed state', async (t) => {
    if (skipReason || !browser || !harness) return t.skip(skipReason ?? 'No browser');

    const ctx = await browser.newContext({
      viewport: { width: 900, height: 1000 },
      forcedColors: 'active',
    });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}?theme=dark`, { waitUntil: 'networkidle' });

      const glassAndWhcm = await page.evaluate(() => {
        const clearNested = document.getElementById('glass-clear-nested')!;
        const frostedNested = document.getElementById('glass-frosted-nested')!;
        const indicator = document.querySelector<HTMLElement>('#tg-horizontal [data-slot="toggle-group-indicator"]')!;
        const clearCs = getComputedStyle(clearNested);
        const frostedCs = getComputedStyle(frostedNested);
        const indCs = getComputedStyle(indicator);
        return {
          clearBackdrop: clearCs.backdropFilter,
          clearSteppedAttr: clearNested.getAttribute('data-frosted-stepped-down'),
          frostedBackdrop: frostedCs.backdropFilter,
          frostedSteppedAttr: frostedNested.getAttribute('data-frosted-stepped-down'),
          indicatorBorderWidth: Number.parseFloat(indCs.borderTopWidth),
        };
      });
      assert.equal(glassAndWhcm.clearBackdrop, 'none', 'Nested clear inside frosted must drop backdrop-filter');
      assert.equal(glassAndWhcm.clearSteppedAttr, 'true');
      assert.equal(glassAndWhcm.frostedBackdrop, 'none', 'Nested frosted inside clear must drop backdrop-filter');
      assert.equal(glassAndWhcm.frostedSteppedAttr, 'true');
      assert.ok(glassAndWhcm.indicatorBorderWidth >= 2, `WHCM ToggleGroupIndicator must render >=2px border, got ${glassAndWhcm.indicatorBorderWidth}`);

      await page.evaluate(() => {
        document.documentElement.style.fontSize = '32px';
      });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const badgeZoom = await page.evaluate(() => {
        const badge = document.getElementById('badge-accent')!;
        const span = badge.querySelector('span')!;
        const bRect = badge.getBoundingClientRect();
        const sRect = span.getBoundingClientRect();
        return {
          height: bRect.height,
          fontSize: Number.parseFloat(getComputedStyle(badge).fontSize),
          clipped: sRect.height > bRect.height + 1 || span.scrollHeight > span.clientHeight + 1,
        };
      });
      assert.ok(badgeZoom.fontSize >= 21, `200% zoom Badge fontSize must scale, got ${badgeZoom.fontSize}`);
      assert.ok(badgeZoom.height > 26, `200% zoom Badge height must expand beyond 24px, got ${badgeZoom.height}`);
      assert.equal(badgeZoom.clipped, false, 'Turkish glyphs must not vertically clip at 200% zoom');
    } finally {
      await ctx.close();
    }
  });

  it('geometry continuity, scrollbars, consecutive 2px resize, vertical ToggleGroup, flush Card', async (t) => {
    if (skipReason || !browser || !harness) return t.skip(skipReason ?? 'No browser');
    const ctx = await browser.newContext({ viewport: { width: 900, height: 1400 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}?theme=dark&density=dense`, { waitUntil: 'networkidle' });

      // Consecutive 2px steps on Surface must update radius without throttling
      const beforeR = await page.evaluate(() =>
        Number.parseFloat(getComputedStyle(document.getElementById('resize-surface')!).borderTopLeftRadius),
      );
      await page.click('#resize-step-btn');
      try {
        await page.waitForFunction(
          (prev) =>
            Number.parseFloat(getComputedStyle(document.getElementById('resize-surface')!).borderTopLeftRadius) > prev,
          beforeR,
          { timeout: 300 },
        );
      } catch (err) {
        if (!(err instanceof Error) || err.name !== 'TimeoutError') throw err;
        // Fall through to assert.ok(midR > beforeR && afterR > midR) if radius never updates within <400ms.
      }
      const midR = await page.evaluate(() =>
        Number.parseFloat(getComputedStyle(document.getElementById('resize-surface')!).borderTopLeftRadius),
      );
      await page.click('#resize-step-btn');
      try {
        await page.waitForFunction(
          (prev) =>
            Number.parseFloat(getComputedStyle(document.getElementById('resize-surface')!).borderTopLeftRadius) > prev,
          midR,
          { timeout: 300 },
        );
      } catch (err) {
        if (!(err instanceof Error) || err.name !== 'TimeoutError') throw err;
        // Fall through to assert.ok(midR > beforeR && afterR > midR) if radius never updates within <400ms.
      }
      const afterR = await page.evaluate(() =>
        Number.parseFloat(getComputedStyle(document.getElementById('resize-surface')!).borderTopLeftRadius),
      );
      assert.ok(
        midR > beforeR && afterR > midR,
        `Consecutive 2px resizes must each update shortSide radius (${beforeR} -> ${midR} -> ${afterR})`,
      );

      // Dense Accordion open/close concentricity across animation frames
      await page.evaluate((gamma) => {
        (window as unknown as { __exceedances: number[] }).__exceedances = [];
        const acc = document.querySelector<HTMLElement>('#accordion-dense-wrap [data-slot="accordion"]')!;
        const trig = acc.querySelector('button')!;
        let active = true;
        (window as unknown as { __stopAcc: () => void }).__stopAcc = () => {
          active = false;
        };
        const sample = () => {
          const cs = getComputedStyle(acc);
          const tcs = getComputedStyle(trig);
          const outerR = Number.parseFloat(cs.borderTopLeftRadius);
          const pad = Number.parseFloat(cs.paddingTop);
          const innerR = Number.parseFloat(tcs.borderTopLeftRadius);
          const allowed = outerR - 1 - gamma * pad;
          if (allowed > 0) {
            (window as unknown as { __exceedances: number[] }).__exceedances.push(innerR - allowed);
          }
          if (active) requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, GAMMA);
      await page.click('#accordion-dense-wrap [data-slot="accordion"] button');
      await page.waitForTimeout(350);
      await page.evaluate(() => (window as unknown as { __stopAcc: () => void }).__stopAcc());
      const maxExceedance = await page.evaluate(() =>
        Math.max(0, ...(window as unknown as { __exceedances: number[] }).__exceedances),
      );
      assert.ok(maxExceedance <= 0.5, `Dense Accordion trigger exceeded concentric bound by ${maxExceedance.toFixed(2)}px`);

      // Multi-item Accordion expands all 3 panels and settles without late shifts
      const multiTriggers = page.locator('#accordion-multi-wrap [data-slot="accordion"] button');
      for (let i = 0; i < 3; i += 1) {
        await multiTriggers.nth(i).click();
      }
      await page.waitForFunction(() => {
        const acc = document.querySelector<HTMLElement>('#accordion-multi-wrap [data-slot="accordion"]')!;
        return acc.getAnimations({ subtree: true }).length === 0;
      });
      const multiHistory = await page.evaluate(
        () =>
          new Promise<string[]>((resolve) => {
            const acc = document.querySelector<HTMLElement>('#accordion-multi-wrap [data-slot="accordion"]')!;
            const keys: string[] = [];
            let count = 0;
            const tick = () => {
              keys.push(`${acc.style.getPropertyValue('--r')}|${acc.style.padding}`);
              if (++count >= 12) resolve(keys);
              else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
          }),
      );
      assert.equal(new Set(multiHistory).size, 1, `Multi-item Accordion kept oscillating after settle: ${JSON.stringify(multiHistory)}`);

      // Vertical ToggleGroup concentricity and Flush Card inner Surface without double border
      const geomChecks = await page.evaluate(() => {
        const tg = document.getElementById('tg-vertical')!;
        const firstToggle = tg.querySelector('button')!;
        const tgCs = getComputedStyle(tg);
        const btnCs = getComputedStyle(firstToggle);
        const outerR = Number.parseFloat(tgCs.borderTopLeftRadius);
        const pad = Number.parseFloat(tgCs.paddingTop);
        const innerR = Number.parseFloat(btnCs.borderTopLeftRadius);

        const flushInner = document.getElementById('flush-inner-surface')!;
        const flushCs = getComputedStyle(flushInner);
        return {
          outerR,
          pad,
          innerR,
          flushInnerBorder: Number.parseFloat(flushCs.borderTopWidth),
          flushInnerRadius: Number.parseFloat(flushCs.borderTopLeftRadius),
        };
      });
      const tgRect = await page.locator('#tg-vertical').boundingBox();
      const expectedTgInner = innerCornerRadius(Math.min(tgRect!.width, tgRect!.height), geomChecks.pad, 'dense', 1);
      assert.ok(
        geomChecks.innerR <= expectedTgInner + 0.5 && geomChecks.pad >= Math.round(geomChecks.outerR / 4) - 0.5,
        `Vertical ToggleGroup concentricity failed: outerR=${geomChecks.outerR}, pad=${geomChecks.pad}, innerR=${geomChecks.innerR}, expected<=${expectedTgInner}`,
      );
      assert.equal(geomChecks.flushInnerBorder, 0, 'Surface inside flush Card must suppress inner border');
      assert.equal(geomChecks.flushInnerRadius, 0, 'Surface inside flush Card must suppress own radius');

      // Dual-axis ScrollbarHost tracks must not intersect at corner
      await page.evaluate(() => {
        const scroller = document.getElementById('dual-scroller')!;
        scroller.scrollTop = 40;
        scroller.scrollLeft = 40;
      });
      try {
        await page.waitForFunction(
          () =>
            Boolean(
              document.querySelector('[data-slot="scrollbar-overlay"][data-orientation="vertical"]') &&
                document.querySelector('[data-slot="scrollbar-overlay"][data-orientation="horizontal"]'),
            ),
          undefined,
          { timeout: 1500 },
        );
      } catch (err) {
        if (!(err instanceof Error) || err.name !== 'TimeoutError') throw err;
        // Fall through to assert.ok(tracks, ...) below if overlays never render.
      }
      const tracks = await page.evaluate(() => {
        const yEl = document.querySelector<HTMLElement>('[data-slot="scrollbar-overlay"][data-orientation="vertical"]');
        const xEl = document.querySelector<HTMLElement>('[data-slot="scrollbar-overlay"][data-orientation="horizontal"]');
        if (!yEl || !xEl) return null;
        return { y: yEl.getBoundingClientRect(), x: xEl.getBoundingClientRect() };
      });
      assert.ok(tracks, 'Both vertical and horizontal scrollbar overlays must render');
      assert.ok(
        tracks.y.bottom <= tracks.x.top - 1 || tracks.y.right <= tracks.x.left - 1,
        `Dual scrollbars overlapped: y=${JSON.stringify(tracks.y)}, x=${JSON.stringify(tracks.x)}`,
      );

      // Editorial TreeView stays concentric across close/open and settles into spacious mode
      await page.goto(`${harness.baseUrl}?theme=dark&density=editorial`, { waitUntil: 'networkidle' });
      await page.evaluate((gamma) => {
        const tightTree = document.querySelector<HTMLElement>('#tree-tight-wrap [data-slot="tree-view"]')!;
        const tightRow = tightTree.querySelector<HTMLElement>('[role="treeitem"]')!;
        const spTree = document.querySelector<HTMLElement>('#tree-spacious-wrap [data-slot="tree-view"]')!;
        (window as unknown as { __treeProbe: { tightDevs: number[]; spHeights: number[]; stop: boolean } }).__treeProbe = {
          tightDevs: [],
          spHeights: [],
          stop: false,
        };
        const tick = () => {
          const probe = (window as unknown as { __treeProbe: { tightDevs: number[]; spHeights: number[]; stop: boolean } }).__treeProbe;
          const tCs = getComputedStyle(tightTree);
          const rCs = getComputedStyle(tightRow);
          const outerR = Number.parseFloat(tCs.borderTopLeftRadius);
          const pad = Number.parseFloat(tCs.paddingTop);
          const innerR = Number.parseFloat(rCs.borderTopLeftRadius);
          const maxC = outerR - 1 - gamma * pad;
          if (maxC > 0) probe.tightDevs.push(innerR - maxC);
          probe.spHeights.push(spTree.getBoundingClientRect().height);
          if (!probe.stop) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }, GAMMA);
      await page.click('#tree-tight-wrap [role="treeitem"]');
      await page.click('#tree-spacious-wrap [role="treeitem"]');
      await page.waitForTimeout(350);
      await page.click('#tree-tight-wrap [role="treeitem"]');
      await page.waitForTimeout(350);
      const treeReport = await page.evaluate((gamma) => {
        const probe = (window as unknown as { __treeProbe: { tightDevs: number[]; spHeights: number[]; stop: boolean } }).__treeProbe;
        probe.stop = true;
        const spTree = document.querySelector<HTMLElement>('#tree-spacious-wrap [data-slot="tree-view"]')!;
        const spCs = getComputedStyle(spTree);
        const spR = Number.parseFloat(spCs.borderTopLeftRadius);
        const spPad = Number.parseFloat(spCs.paddingTop);
        const hStart = probe.spHeights[0]!;
        const hEnd = probe.spHeights[probe.spHeights.length - 1]!;
        const intermediates = probe.spHeights.filter((h) => h < hStart - 4 && h > hEnd + 4).length;
        return {
          maxTightDev: Math.max(0, ...probe.tightDevs),
          intermediates,
          hStart,
          hEnd,
          spPad,
          expectedSpaciousPad: Math.ceil(spR / gamma),
        };
      }, GAMMA);
      assert.ok(
        treeReport.maxTightDev <= 0.5,
        `Editorial tight->tight TreeView exceeded concentricity by ${treeReport.maxTightDev.toFixed(2)}px`,
      );
      assert.ok(
        treeReport.intermediates >= 3 && treeReport.hStart > treeReport.hEnd + 40,
        `Editorial 2-root TreeView close did not animate height smoothly: ${JSON.stringify(treeReport)}`,
      );
      assert.ok(
        treeReport.spPad >= treeReport.expectedSpaciousPad - 0.5,
        `Editorial 2-root TreeView did not settle into spacious Card/Panel mode: ${JSON.stringify(treeReport)}`,
      );
    } finally {
      await ctx.close();
    }
  });

  it('RTL dir="auto", RTL scrollbar thumb, BiDi ranges/timestamps, DataTable checkbox centering', async (t) => {
    if (skipReason || !browser || !harness) return t.skip(skipReason ?? 'No browser');
    const ctx = await browser.newContext({ viewport: { width: 900, height: 1400 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}?theme=dark&density=editorial&dir=rtl`, { waitUntil: 'networkidle' });

      // DropdownMenu dir="auto" inside dir="rtl" resolves portal dir="rtl"
      await page.click('#auto-dir-trigger');
      await page.locator('#auto-dir-content').waitFor({ state: 'visible' });
      const portalDir = await page.evaluate(() => {
        const content = document.getElementById('auto-dir-content');
        return content?.closest('[data-slot="monolith-portal-scope"]')?.getAttribute('dir') ?? null;
      });
      assert.equal(portalDir, 'rtl', 'dir="auto" inside RTL subtree must resolve portal dir to rtl');
      await page.keyboard.press('Escape');
      await page.locator('#auto-dir-content').waitFor({ state: 'hidden' });

      // Badge, DataTable, and PropertyInspector wrap numeric ranges & timestamps in LTR <bdi>
      const bidiReport = await page.evaluate(() => {
        const badgeBdis = Array.from(document.querySelectorAll('#badge-bidi bdi')).map((el) => el.textContent);
        const tableBdis = Array.from(document.querySelectorAll('#datatable-wrap tbody td bdi')).map((el) => el.textContent);
        const propBdis = Array.from(document.querySelectorAll('dd bdi')).map((el) => el.textContent);
        return { badgeBdis, tableBdis, propBdis };
      });
      assert.ok(bidiReport.badgeBdis.includes('20 – 80'), `Badge missing atomic range <bdi>: ${JSON.stringify(bidiReport.badgeBdis)}`);
      assert.ok(bidiReport.badgeBdis.includes('2026-05-12 14:30:00'), `Badge missing atomic timestamp <bdi>: ${JSON.stringify(bidiReport.badgeBdis)}`);
      assert.ok(bidiReport.tableBdis.includes('20 – 80') && bidiReport.tableBdis.includes('10% – 25%') && bidiReport.tableBdis.includes('2026-05-12 14:30:00') && bidiReport.tableBdis.includes('1 234'), `DataTable BiDi mismatch: ${JSON.stringify(bidiReport.tableBdis)}`);
      assert.ok(bidiReport.propBdis.includes('20 – 80') && bidiReport.propBdis.includes('2026-05-12 14:30:00'), `PropertyInspector BiDi mismatch: ${JSON.stringify(bidiReport.propBdis)}`);

      // RTL horizontal thumb shifts left when scrolled negatively and anchors right at scrollLeft=0
      await page.locator('#dual-scroller').scrollIntoViewIfNeeded();
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      await page.evaluate(() => {
        const scroller = document.getElementById('dual-scroller')!;
        scroller.scrollTop = 20;
        scroller.scrollLeft = -40;
      });
      await page.waitForFunction(
        () =>
          Boolean(
            document.querySelector('[data-slot="scrollbar-overlay"][data-orientation="horizontal"] [data-slot="scrollbar-overlay-thumb"]'),
          ),
        undefined,
        { timeout: 1500 },
      );
      await page.waitForTimeout(80);
      const rtlScrolled = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="scrollbar-overlay"][data-orientation="horizontal"]')!;
        const thumb = track.querySelector<HTMLElement>('[data-slot="scrollbar-overlay-thumb"]')!;
        const tr = track.getBoundingClientRect();
        const th = thumb.getBoundingClientRect();
        return { trackLeft: tr.left, trackRight: tr.right, thumbLeft: th.left, thumbRight: th.right };
      });
      assert.ok(
        rtlScrolled.thumbRight < rtlScrolled.trackRight - 5,
        `RTL thumb at scrollLeft=-40 must shift left from right edge: ${JSON.stringify(rtlScrolled)}`,
      );

      await page.evaluate(() => {
        document.getElementById('dual-scroller')!.scrollLeft = 0;
      });
      await page.waitForFunction(
        () =>
          Boolean(
            document.querySelector('[data-slot="scrollbar-overlay"][data-orientation="horizontal"] [data-slot="scrollbar-overlay-thumb"]'),
          ),
        undefined,
        { timeout: 1500 },
      );
      await page.waitForTimeout(80);
      const rtlStart = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="scrollbar-overlay"][data-orientation="horizontal"]')!;
        const thumb = track.querySelector<HTMLElement>('[data-slot="scrollbar-overlay-thumb"]')!;
        const tr = track.getBoundingClientRect();
        const th = thumb.getBoundingClientRect();
        return { trackLeft: tr.left, trackRight: tr.right, thumbLeft: th.left, thumbRight: th.right };
      });
      assert.ok(Math.abs(rtlStart.trackRight - rtlStart.thumbRight) <= 1.5, `RTL thumb at scrollLeft=0 must anchor at right end: ${JSON.stringify(rtlStart)}`);

      // DataTable checkbox centered <= 1px horizontally and vertically
      const cbDelta = await page.evaluate(() => {
        const cb = document.querySelector<HTMLInputElement>('#datatable-wrap tbody td input[type="checkbox"]')!;
        const td = cb.closest('td')!;
        const cr = cb.getBoundingClientRect();
        const tr = td.getBoundingClientRect();
        return {
          dx: Math.abs((cr.left + cr.right) / 2 - (tr.left + tr.right) / 2),
          dy: Math.abs((cr.top + cr.bottom) / 2 - (tr.top + tr.bottom) / 2),
        };
      });
      assert.ok(cbDelta.dx <= 1 && cbDelta.dy <= 1, `DataTable checkbox off-center: dx=${cbDelta.dx.toFixed(2)}, dy=${cbDelta.dy.toFixed(2)}`);
    } finally {
      await ctx.close();
    }
  });

  it('Coarse Toggle and Stepper controls reach >= 44px touch target cleanly', async (t) => {
    if (skipReason || !browser || !harness) return t.skip(skipReason ?? 'No browser');
    const ctx = await browser.newContext({ viewport: { width: 800, height: 900 }, hasTouch: true });
    try {
      const page = await ctx.newPage();
      const session = await ctx.newCDPSession(page);
      await session.send('Emulation.setEmitTouchEventsForMouse', { enabled: true });
      await page.goto(`${harness.baseUrl}?theme=dark&density=dense`, { waitUntil: 'networkidle' });
      const touchReport = await page.evaluate(() => {
        const tButtons = Array.from(document.querySelectorAll<HTMLElement>('#tg-horizontal button'));
        const sButtons = Array.from(document.querySelectorAll<HTMLElement>('#stepper-touch button'));
        return {
          toggleMinH: Math.min(...tButtons.map((b) => b.getBoundingClientRect().height)),
          toggleMinW: Math.min(...tButtons.map((b) => b.getBoundingClientRect().width)),
          stepperMinH: Math.min(...sButtons.map((b) => b.getBoundingClientRect().height)),
        };
      });
      assert.ok(touchReport.toggleMinH >= 44 && touchReport.toggleMinW >= 44, `Coarse Toggle too small: ${JSON.stringify(touchReport)}`);
      assert.ok(touchReport.stepperMinH >= 44, `Coarse Stepper button too small: ${JSON.stringify(touchReport)}`);
      await session.detach();
    } finally {
      await ctx.close();
    }
  });

  it('Carousel mid-CSS-transition grab continuity and BarChart non-overlapping axis/value labels', async (t) => {
    if (skipReason || !browser || !harness) return t.skip(skipReason ?? 'No browser');
    const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}?theme=dark`, { waitUntil: 'networkidle' });

      // Check zero SVG text overlap between BarChart value labels, yTicks, and xTicks at 360px width
      const chartOverlap = await page.evaluate(() => {
        const svg = document.querySelector('#barchart-wrap svg')!;
        const texts = Array.from(svg.querySelectorAll('text')).map((el) => ({
          text: el.textContent ?? '',
          rect: el.getBoundingClientRect(),
        }));
        const overlaps: string[] = [];
        for (let i = 0; i < texts.length; i += 1) {
          for (let j = i + 1; j < texts.length; j += 1) {
            const a = texts[i]!.rect;
            const b = texts[j]!.rect;
            if (a.width === 0 || b.width === 0) continue;
            if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) {
              overlaps.push(`"${texts[i]!.text}" vs "${texts[j]!.text}"`);
            }
          }
        }
        return overlaps;
      });
      assert.deepEqual(chartOverlap, [], `BarChart SVG labels overlapped: ${chartOverlap.join('; ')}`);

      // Grabbing Carousel mid-transition preserves live pixel transform without jumping
      const nextBtn = page.locator('#carousel-wrap [data-slot="carousel"] button[aria-label="Next slide"]');
      const vp = page.locator('#carousel-wrap [data-slot="carousel"] [class*="touch-pan-y"]');
      await vp.scrollIntoViewIfNeeded();
      const vpBox = (await vp.boundingBox())!;
      await page.mouse.move(vpBox.x + vpBox.width / 2, vpBox.y + vpBox.height / 2);
      await page.evaluate(() => {
        (window as unknown as { __preDownX?: number }).__preDownX = undefined;
        window.addEventListener(
          'pointerdown',
          () => {
            const track = document.querySelector<HTMLElement>('#carousel-wrap [data-slot="carousel"] [class*="touch-pan-y"] > div')!;
            (window as unknown as { __preDownX?: number }).__preDownX = new DOMMatrix(getComputedStyle(track).transform).m41;
          },
          { capture: true, once: true },
        );
      });
      await nextBtn.evaluate((el: HTMLButtonElement) => el.click());
      await page.waitForFunction(
        () => {
          const track = document.querySelector<HTMLElement>(
            '#carousel-wrap [data-slot="carousel"] [class*="touch-pan-y"] > div',
          );
          if (!track) return false;
          return Math.abs(new DOMMatrix(getComputedStyle(track).transform).m41) > 15;
        },
        undefined,
        { timeout: 2000 },
      );
      await page.mouse.down();
      const { preDownX, atGrabX } = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#carousel-wrap [data-slot="carousel"] [class*="touch-pan-y"] > div')!;
        return {
          preDownX: (window as unknown as { __preDownX?: number }).__preDownX ?? 0,
          atGrabX: new DOMMatrix(getComputedStyle(track).transform).m41,
        };
      });
      await page.mouse.move(vpBox.x + vpBox.width / 2 + 20, vpBox.y + vpBox.height / 2, { steps: 4 });
      const afterDragX = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#carousel-wrap [data-slot="carousel"] [class*="touch-pan-y"] > div')!;
        return new DOMMatrix(getComputedStyle(track).transform).m41;
      });
      await page.mouse.up();
      assert.ok(
        Math.abs(preDownX) > 10 && Math.abs(preDownX) < vpBox.width - 10,
        `Carousel was not mid-transition when grabbed: preDownX=${preDownX.toFixed(1)}`,
      );
      assert.ok(
        Math.abs(atGrabX - preDownX) <= 2,
        `Carousel jumped on mid-transition grab: preDown=${preDownX.toFixed(1)}, atGrab=${atGrabX.toFixed(1)}`,
      );
      assert.ok(
        Math.abs(afterDragX - (atGrabX + 20)) <= 6,
        `Carousel drag after mid-transition grab did not track pointer smoothly: atGrab=${atGrabX.toFixed(1)}, afterDrag=${afterDragX.toFixed(1)}`,
      );
    } finally {
      await ctx.close();
    }
  });
});
