import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import * as core from '@mozole/monolith-core';
import {
  APCA_THRESHOLDS,
  ROOT_COLORS,
  STATUS_COLORS,
  apcaContrast,
  hexToRgb,
  oklchToHex,
  resolveAccentTokens,
} from '@mozole/monolith-core';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BentoGrid,
  BentoItem,
  Button,
  Card,
  DensityScope,
  MonolithProvider,
  SplitLayout,
  SplitMain,
  SplitSide,
  Text,
  TileStrip,
  TileStripItem,
} from './src/index.ts';

const PILLARS = ['Identity', 'Expression', 'Access', 'Equity', 'Autonomy', 'Human'];

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const theme = (params.get('theme') === 'light' ? 'light' : 'dark') as 'dark' | 'light';
  const [splitWidth, setSplitWidth] = useState(1100);
  const [bentoWidth, setBentoWidth] = useState(629.5);

  return (
    <MonolithProvider theme={theme} density="editorial">
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 32 }}>
        <div id="btn-stage" style={{ display: 'flex', gap: 16 }}>
          <button id="kb-primer" type="button">Primer</button>
          <Button id="btn-primary" variant="primary">Deploy</Button>
          <Button id="btn-destructive" variant="destructive">Delete</Button>
        </div>

        <div id="muted-card-host" style={{ width: 280 }}>
          <Card id="muted-card" tier={3} interactive>
            <Text id="muted-card-text" variant="muted">Muted surface text</Text>
          </Card>
        </div>

        <div id="tile-310-host" style={{ width: 310 }}>
          <TileStrip id="tile-strip-310" columns={6}>
            {PILLARS.map((label) => (
              <TileStripItem key={label}>{label}</TileStripItem>
            ))}
          </TileStrip>
        </div>

        <div id="tile-480-host" style={{ width: 480 }}>
          <TileStrip id="tile-strip-480" columns={6}>
            {PILLARS.map((label) => (
              <TileStripItem key={label}>{label}</TileStripItem>
            ))}
          </TileStrip>
        </div>

        <div id="tile-720-host" style={{ width: 720 }}>
          <TileStrip id="tile-strip-720" columns={6}>
            {PILLARS.map((label) => (
              <TileStripItem key={label}>{label}</TileStripItem>
            ))}
          </TileStrip>
        </div>

        <div id="split-controls">
          <input
            id="split-width-input"
            type="number"
            value={splitWidth}
            onChange={(e) => setSplitWidth(Number(e.target.value))}
          />
        </div>
        <div id="split-host" style={{ width: splitWidth }}>
          <SplitLayout
            id="split-test"
            main={<SplitMain id="split-main">Main pane content</SplitMain>}
            side={<SplitSide id="split-side">Side pane content</SplitSide>}
          />
        </div>

        <div id="bento-550-host" style={{ width: 550 }}>
          <BentoGrid id="bento-550" maxColumns={4}>
            <BentoItem id="b550-1" weight={1}><Card>A</Card></BentoItem>
            <BentoItem id="b550-2" weight={2}><Card>B</Card></BentoItem>
            <BentoItem id="b550-3" weight={3}><Card>C</Card></BentoItem>
          </BentoGrid>
        </div>

        <div id="dense-nowrapper-host" style={{ width: 640 }}>
          <DensityScope density="dense" wrapper={false}>
            <BentoGrid id="bento-dense-nowrapper" maxColumns={4}>
              <BentoItem weight={1}><Card>D1</Card></BentoItem>
              <BentoItem weight={1}><Card>D2</Card></BentoItem>
              <BentoItem weight={1}><Card>D3</Card></BentoItem>
            </BentoGrid>
          </DensityScope>
        </div>

        <div id="bento-frac-controls">
          <input
            id="bento-width-input"
            type="number"
            step="0.5"
            value={bentoWidth}
            onChange={(e) => setBentoWidth(Number(e.target.value))}
          />
        </div>
        <div id="bento-frac-host" style={{ width: bentoWidth }}>
          <BentoGrid id="bento-frac" maxColumns={4}>
            <BentoItem id="bf-1" weight={1}><Card>1</Card></BentoItem>
            <BentoItem id="bf-2" weight={1}><Card>2</Card></BentoItem>
            <BentoItem id="bf-3" weight={3}><Card>3</Card></BentoItem>
          </BentoGrid>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

function wcagContrast(fgHex: string, bgHex: string): number {
  const relLum = (hex: string) => {
    const { r, g, b } = hexToRgb(hex);
    const ch = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const l1 = relLum(fgHex);
  const l2 = relLum(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function oklabToHex(l: number, a: number, b: number): string {
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.2914855480 * b;
  const lc = l_ * l_ * l_;
  const mc = m_ * m_ * m_;
  const sc = s_ * s_ * s_;
  const toSrgb = (lin: number) => {
    const c = Math.max(0, Math.min(1, lin));
    return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  };
  const r = toSrgb(+4.0767416621 * lc - 3.3077115913 * mc + 0.2309699292 * sc);
  const g = toSrgb(-1.2684380046 * lc + 2.6097574011 * mc - 0.3413193965 * sc);
  const bl = toSrgb(-0.0041960863 * lc - 0.7034186147 * mc + 1.7076147010 * sc);
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n * 255))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

function rgbStringToHex(cssColor: string): string {
  const m = cssColor.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) {
    const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${toHex(Number(m[1]))}${toHex(Number(m[2]))}${toHex(Number(m[3]))}`;
  }
  const lab = cssColor.match(/oklab\(\s*([+-]?[\d.]+)(%?)\s+([+-]?[\d.]+)\s+([+-]?[\d.]+)/i);
  if (lab) {
    const l = lab[2] === '%' ? Number(lab[1]) / 100 : Number(lab[1]);
    return oklabToHex(l, Number(lab[3]), Number(lab[4]));
  }
  const ok = cssColor.match(/oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i);
  if (ok) {
    const l = ok[2] === '%' ? Number(ok[1]) / 100 : Number(ok[1]);
    return oklchToHex({ l, c: Number(ok[3]), h: Number(ok[4]) });
  }
  throw new Error(`Expected rgb(), oklab(), or oklch() color, got "${cssColor}"`);
}

describe('Color, State, SplitLayout, TileStrip, DensityScope & BentoGrid', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'color-states-and-grids-harness.tsx' }),
      Promise.resolve(readTestCss()),
    ]);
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
        `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('COLOR-02: solveInteractiveStateFills preserves resting #facc15 & #9046cf while enforcing |Lc| >= 75 on hover/active in both themes', () => {
    const solver = (core as Record<string, unknown>).solveInteractiveStateFills as
      | ((
          fillHex: string,
          onFillHex: string,
          theme: 'dark' | 'light',
          thresholdLc?: number,
        ) => {
          hoverHex: string;
          activeHex: string;
          hoverDeltaL: number;
          activeDeltaL: number;
          hoverPreservedStandard: boolean;
          activePreservedStandard: boolean;
        })
      | undefined;
    assert.equal(typeof solver, 'function', 'solveInteractiveStateFills must be exported from @mozole/monolith-core');

    // Resting #facc15 and default #9046cf stop 500 remain untouched
    const yellow = resolveAccentTokens('#facc15');
    assert.equal(yellow.baseHex, '#facc15');
    const purple = resolveAccentTokens(ROOT_COLORS.accent);
    assert.equal(purple.baseHex, ROOT_COLORS.accent);

    for (const theme of ['dark', 'light'] as const) {
      const yellowStates = solver!(yellow.baseHex, yellow.onAccent, theme);
      const yHoverLc = Math.abs(apcaContrast(yellow.onAccent, yellowStates.hoverHex));
      const yActiveLc = Math.abs(apcaContrast(yellow.onAccent, yellowStates.activeHex));
      assert.ok(
        yHoverLc >= APCA_THRESHOLDS.primary,
        `#facc15 ${theme} hover (${yellowStates.hoverHex}) |Lc|=${yHoverLc.toFixed(2)} < 75`,
      );
      assert.ok(
        yActiveLc >= APCA_THRESHOLDS.primary,
        `#facc15 ${theme} active (${yellowStates.activeHex}) |Lc|=${yActiveLc.toFixed(2)} < 75`,
      );

      const purpleStates = solver!(purple.baseHex, purple.onAccent, theme);
      assert.equal(purpleStates.hoverPreservedStandard, true, `default #9046cf ${theme} hover keeps standard ΔL0`);
      assert.equal(purpleStates.activePreservedStandard, true, `default #9046cf ${theme} active keeps standard -ΔL0/√γ`);
    }
  });

  it('COLOR-01 & STATE-01: destructive Button keeps resting danger fill, passes APCA >= 75 + WCAG >= 4.5 on hover/active, and focuses with --status-danger-ink', async () => {
    const dangerRestHex = oklchToHex(STATUS_COLORS.danger);
    assert.equal(dangerRestHex, '#d03138', 'canonical STATUS_COLORS.danger must remain untouched');

    for (const theme of ['dark', 'light'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?theme=${theme}`, { waitUntil: 'load' });
        await page.waitForSelector('#btn-destructive');

        const readBgHex = async (sel: string) =>
          page.locator(sel).evaluate((el) => {
            const bg = getComputedStyle(el).backgroundColor;
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            const ctx = canvas.getContext('2d');
            if (!ctx) return bg;
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return `rgb(${r}, ${g}, ${b})`;
          });

        // Hover destructive button and measure live rendered fill after transition
        await page.hover('#btn-destructive');
        await page.waitForTimeout(220);
        const hoverHex = rgbStringToHex(await readBgHex('#btn-destructive'));
        const hoverLc = Math.abs(apcaContrast('#ffffff', hoverHex));
        const hoverWcag = wcagContrast('#ffffff', hoverHex);
        assert.ok(
          hoverLc >= APCA_THRESHOLDS.primary && hoverWcag >= 4.5,
          `${theme} destructive hover (${hoverHex}) must achieve |Lc|>=75 (got ${hoverLc.toFixed(2)}) and WCAG>=4.5 (got ${hoverWcag.toFixed(2)})`,
        );

        // Active / pressed destructive button
        const box = await page.locator('#btn-destructive').boundingBox();
        assert.ok(box);
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(60);
        const activeHex = rgbStringToHex(await readBgHex('#btn-destructive'));
        await page.mouse.up();
        await page.mouse.move(0, 0);
        const activeLc = Math.abs(apcaContrast('#ffffff', activeHex));
        const activeWcag = wcagContrast('#ffffff', activeHex);
        assert.ok(
          activeLc >= APCA_THRESHOLDS.primary && activeWcag >= 4.5,
          `${theme} destructive active (${activeHex}) must achieve |Lc|>=75 (got ${activeLc.toFixed(2)}) and WCAG>=4.5 (got ${activeWcag.toFixed(2)})`,
        );

        // STATE-01: Tab focus on destructive Button must paint --status-danger-ink (not --accent-focus)
        await page.locator('#kb-primer').focus();
        await page.keyboard.press('Tab');
        const primaryRingColor = await page.locator('#btn-primary').evaluate((el) => getComputedStyle(el, '::after').borderTopColor);
        await page.keyboard.press('Tab');
        const destructiveFocus = await page.locator('#btn-destructive').evaluate((el) => {
          const probe = document.createElement('span');
          probe.style.color = 'var(--status-danger-ink)';
          el.appendChild(probe);
          const expectedDangerInk = getComputedStyle(probe).color;
          probe.remove();
          const after = getComputedStyle(el, '::after');
          return {
            focusVisible: el.matches(':focus-visible'),
            borderWidth: parseFloat(after.borderTopWidth) || 0,
            borderColor: after.borderTopColor,
            expectedDangerInk,
          };
        });
        assert.equal(destructiveFocus.focusVisible, true, `${theme}: Tab must focus destructive button`);
        assert.ok(destructiveFocus.borderWidth >= 2, `${theme}: destructive focus ring width >= 2px`);
        assert.equal(
          destructiveFocus.borderColor,
          destructiveFocus.expectedDangerInk,
          `${theme}: destructive focus ring must use --status-danger-ink (${destructiveFocus.expectedDangerInk}), not ${destructiveFocus.borderColor}`,
        );
        assert.notEqual(
          destructiveFocus.borderColor,
          primaryRingColor,
          `${theme}: destructive focus ring must differ from primary --accent-focus`,
        );
      } finally {
        await ctx.close();
      }
    }
  });

  it('COLOR-03: tier-3 interactive Card strengthens muted ink only on S3 hover, clears APCA/WCAG, and restores rest/active', async () => {
    const resolveColor = async (page: import('playwright').Page, selector: string, property: 'color' | 'backgroundColor') =>
      page.locator(selector).evaluate((el, prop) => {
        const ctx = document.createElement('canvas').getContext('2d')!;
        ctx.fillStyle = getComputedStyle(el)[prop as 'color' | 'backgroundColor'];
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
      }, property);

    for (const theme of ['dark', 'light'] as const) {
      const context = await browser.newContext({ viewport: { width: 1000, height: 800 } });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?theme=${theme}`, { waitUntil: 'load' });
        await page.waitForSelector('#muted-card-text');
        const readProbe = async (token: string) =>
          page.evaluate((cssVar) => {
            const probe = document.createElement('span');
            probe.style.color = `var(${cssVar})`;
            document.body.appendChild(probe);
            const value = getComputedStyle(probe).color;
            probe.remove();
            const ctx = document.createElement('canvas').getContext('2d')!;
            ctx.fillStyle = value;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
          }, token);

        const mutedProbe = await readProbe('--ink-muted');
        const strongProbe = await readProbe('--ink-muted-on-surface-3-hover');
        const surface3Probe = await readProbe('--surface-3');
        const hoverBgProbe = await readProbe('--surface-3-hover');
        const activeBgProbe = await readProbe('--surface-3-active');

        const restText = await resolveColor(page, '#muted-card-text', 'color');
        const restBg = await resolveColor(page, '#muted-card', 'backgroundColor');
        assert.equal(restText, mutedProbe, `${theme}: resting muted text must use the documented rest token`);
        assert.equal(restBg, surface3Probe, `${theme}: resting tier-3 Card sits on Surface 3`);
        assert.ok(Math.abs(apcaContrast(restText, restBg)) >= APCA_THRESHOLDS.muted);
        assert.ok(wcagContrast(restText, restBg) >= 4.5);

        await page.hover('#muted-card');
        await page.waitForTimeout(180);
        const hoverText = await resolveColor(page, '#muted-card-text', 'color');
        const hoverBg = await resolveColor(page, '#muted-card', 'backgroundColor');
        assert.equal(hoverBg, hoverBgProbe, `${theme}: hovered Card uses --surface-3-hover`);
        assert.equal(hoverText, strongProbe, `${theme}: hovered S3 muted text must switch to the stronger tier`);
        assert.ok(Math.abs(apcaContrast(hoverText, hoverBg)) >= APCA_THRESHOLDS.muted);
        assert.ok(wcagContrast(hoverText, hoverBg) >= 4.5);

        const box = (await page.locator('#muted-card').boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(150);
        const activeText = await resolveColor(page, '#muted-card-text', 'color');
        const activeBg = await resolveColor(page, '#muted-card', 'backgroundColor');
        assert.equal(activeBg, activeBgProbe, `${theme}: active Card uses --surface-3-active`);
        assert.equal(activeText, mutedProbe, `${theme}: active state keeps the resting muted ink`);
        await page.mouse.up();
        await page.mouse.move(0, 0);
        await page.waitForTimeout(180);

        const restoredText = await resolveColor(page, '#muted-card-text', 'color');
        const restoredBg = await resolveColor(page, '#muted-card', 'backgroundColor');
        assert.equal(restoredText, mutedProbe, `${theme}: leaving hover must restore resting muted ink`);
        assert.equal(restoredBg, surface3Probe, `${theme}: leaving hover must restore resting Surface 3`);
      } finally {
        await context.close();
      }
    }
  });

  it('SPLIT-01: asymmetric split wraps monotonically with zero round(down, ...) flicker islands across threshold', async () => {
    const css = generateMonolithCss();
    const mainRule = css.match(/\.monolith-asymmetric-main\s*\{([^}]*)\}/)?.[1] ?? '';
    const sideRule = css.match(/\.monolith-asymmetric-side\s*\{([^}]*)\}/)?.[1] ?? '';
    assert.equal(/round\(/.test(mainRule), false, 'SPLIT-01: .monolith-asymmetric-main must not use round(down, ...)');
    assert.equal(/round\(/.test(sideRule), false, 'SPLIT-01: .monolith-asymmetric-side must not use round(down, ...)');

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: 'load' });
      await page.waitForSelector('#split-test');

      // Sweep 1px increments across the wrap threshold (760px down to 580px) and assert single monotonic transition
      const states: Array<{ w: number; wrapped: boolean }> = [];
      for (let w = 760; w >= 580; w--) {
        await page.evaluate((nextW) => {
          (document.getElementById('split-host') as HTMLElement).style.width = `${nextW}px`;
        }, w);
        const wrapped = await page.evaluate(() => {
          const m = document.getElementById('split-main')!.getBoundingClientRect();
          const s = document.getElementById('split-side')!.getBoundingClientRect();
          return s.top > m.top + 4;
        });
        states.push({ w, wrapped });
      }
      let transitions = 0;
      for (let i = 1; i < states.length; i++) {
        if (states[i]!.wrapped !== states[i - 1]!.wrapped) transitions += 1;
      }
      assert.equal(states[0]!.wrapped, false, 'split starts side-by-side at 760px');
      assert.equal(states[states.length - 1]!.wrapped, true, 'split wraps by 580px');
      assert.equal(transitions, 1, `SPLIT-01: expected exactly 1 monotonic wrap transition, got ${transitions}: ${JSON.stringify(states)}`);
    } finally {
      await ctx.close();
    }
  });

  it('TILE-01: TileStrip adapts columns to container inline size (2 cols @310px, 3 cols @480px, 6 cols @720px) inside 1280px viewport', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: 'load' });
      await page.waitForSelector('#tile-strip-310');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const measureStrip = async (id: string) =>
        page.evaluate((stripId) => {
          const host = document.getElementById(stripId)!;
          const items = [...host.querySelectorAll<HTMLElement>('[data-slot="tile-strip-item"]')];
          const rects = items.map((el) => el.getBoundingClientRect());
          const firstRow = rects.filter((r) => Math.abs(r.top - rects[0]!.top) < 4);
          return {
            cols: firstRow.length,
            minWidth: Math.min(...rects.map((r) => r.width)),
            scrollOverflows: items.some((el) => el.scrollWidth > el.clientWidth + 1),
          };
        }, id);

      const s310 = await measureStrip('tile-strip-310');
      const s480 = await measureStrip('tile-strip-480');
      const s720 = await measureStrip('tile-strip-720');

      assert.equal(s310.cols, 2, `310px host must render 2 columns, got ${s310.cols}`);
      assert.ok(s310.minWidth >= 120, `310px 2-col tiles must be >=120px wide, got ${s310.minWidth.toFixed(1)}px`);
      assert.equal(s310.scrollOverflows, false, '310px tiles must not clip labels horizontally');
      assert.equal(s480.cols, 3, `480px host must render 3 columns, got ${s480.cols}`);
      assert.equal(s720.cols, 6, `720px host must render 6 columns, got ${s720.cols}`);
    } finally {
      await ctx.close();
    }
  });

  it('DENS-01, GRID-01 & GRID-02: BentoGrid keeps container-local font-size/ch across DensityScope wrapper={false} & viewport resizes, and syncs spans at fractional 629.5px', async () => {
    const readBento = async (page: import('playwright').Page, id: string) =>
      page.evaluate((gridId) => {
        const grid = document.getElementById(gridId)!;
        const tracks = grid.firstElementChild as HTMLElement;
        const ruler = grid.querySelector<HTMLElement>('span[aria-hidden="true"]')!;
        const cs = getComputedStyle(tracks);
        const tpl = cs.gridTemplateColumns.trim().split(/\s+/).filter(Boolean);
        return {
          fontSize: parseFloat(cs.fontSize),
          hostFontSize: parseFloat(getComputedStyle(grid).fontSize),
          cardMinPx: ruler.getBoundingClientRect().width,
          dataCols: Number(grid.getAttribute('data-cols')),
          cssTrackCount: tpl.length,
          spans: [...grid.querySelectorAll<HTMLElement>('[data-slot="bento-item"]')].map((el) => ({
            weight: Number(el.getAttribute('data-weight')),
            span: Number(el.getAttribute('data-span')),
            width: el.getBoundingClientRect().width,
          })),
        };
      }, id);

    // 1. Compare 550px BentoGrid across 700px vs 1440px viewport (GRID-01 + DENS-01)
    const narrowCtx = await browser.newContext({ viewport: { width: 700, height: 900 } });
    const wideCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const narrowPage = await narrowCtx.newPage();
    const widePage = await wideCtx.newPage();

    try {
      await narrowPage.goto(`${baseUrl}/`, { waitUntil: 'load' });
      await widePage.goto(`${baseUrl}/`, { waitUntil: 'load' });
      await narrowPage.waitForSelector('#bento-550');
      await widePage.waitForSelector('#bento-550');

      const n550 = await readBento(narrowPage, 'bento-550');
      const w550 = await readBento(widePage, 'bento-550');
      assert.ok(
        Math.abs(n550.fontSize - w550.fontSize) <= 0.05,
        `GRID-01: 550px BentoGrid fontSize must stay invariant across 700px (${n550.fontSize}) vs 1440px (${w550.fontSize}) viewports`,
      );
      assert.ok(
        Math.abs(n550.cardMinPx - w550.cardMinPx) <= 0.1,
        `GRID-01: 550px BentoGrid 26ch cardMinPx must stay invariant (${n550.cardMinPx.toFixed(2)} vs ${w550.cardMinPx.toFixed(2)})`,
      );
      assert.equal(n550.dataCols, w550.dataCols, 'GRID-01: 550px BentoGrid data-cols must not shift on outer viewport resize');
      assert.equal(n550.dataCols, n550.cssTrackCount);

      // DENS-01: DensityScope wrapper={false} inside Editorial provider must resolve Dense font-size (< 14.5px) on BentoGrid
      const denseNoWrap = await readBento(widePage, 'bento-dense-nowrapper');
      assert.ok(
        denseNoWrap.hostFontSize < 14.5 && denseNoWrap.fontSize < 14.5,
        `DENS-01: DensityScope wrapper={false} dense BentoGrid must resolve dense font-size (<14.5px), got host=${denseNoWrap.hostFontSize.toFixed(2)}px tracks=${denseNoWrap.fontSize.toFixed(2)}px`,
      );
      assert.ok(
        denseNoWrap.cardMinPx < 220,
        `DENS-01: dense 22ch cardMinPx must evaluate against dense font (<220px), got ${denseNoWrap.cardMinPx.toFixed(2)}px`,
      );

      // GRID-02: fractional widths around 629.5px must match CSS track count and BentoItem spans
      for (const fracW of [628.5, 629.0, 629.5, 630.0, 630.5]) {
        await widePage.evaluate((nextW) => {
          (document.getElementById('bento-frac-host') as HTMLElement).style.width = `${nextW}px`;
        }, fracW);
        await widePage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const frac = await readBento(widePage, 'bento-frac');
        assert.equal(
          frac.dataCols,
          frac.cssTrackCount,
          `GRID-02: at ${fracW}px, JS data-cols (${frac.dataCols}) must equal CSS track count (${frac.cssTrackCount})`,
        );
        const w3 = frac.spans[2]!;
        assert.equal(w3.span, Math.min(3, frac.cssTrackCount), `GRID-02: at ${fracW}px, weight=3 span must equal min(3, ${frac.cssTrackCount})`);
        if (frac.cssTrackCount === 3) {
          assert.ok(
            Math.abs(w3.width - fracW) <= 1.5,
            `GRID-02: at ${fracW}px with 3 tracks, weight=3 must span full row (~${fracW}px), got ${w3.width.toFixed(2)}px`,
          );
        }
      }
    } finally {
      await narrowCtx.close();
      await wideCtx.close();
    }
  });
});
