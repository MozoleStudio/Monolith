import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Scrollbar safe zone (`docs/06-patterns/data-media-and-content.md`, `docs/02-mathematics/geometry-and-continuity.md`):
 * a track keeps a minimum edge offset, never sits on top of content, and a standalone rounded
 * ScrollArea keeps its content off the corner curve.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { ScrollArea, MonolithProvider } from './src/index.ts';
const rows = Array.from({ length: 40 }, (_, i) => i);
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div style={{ padding: 24, width: 420, display: 'grid', gap: 24 }}>
      <div id="flush" style={{ width: 240 }}>
        <ScrollArea flush maxHeight={160} scrollbarVisibility="present">
          {rows.map((r) => (<div key={r} data-row style={{ background: 'var(--surface-3)' }}>Row {r}</div>))}
        </ScrollArea>
      </div>
      <div id="shell" style={{ width: 240 }}>
        <ScrollArea maxHeight={160} scrollbarVisibility="present">
          {rows.map((r) => (<div key={r} data-row style={{ background: 'var(--surface-3)' }}>Row {r}</div>))}
        </ScrollArea>
      </div>
      <div id="hosted" className="monolith-shape" style={{ width: 240, padding: 0, overflow: 'hidden', border: '1px solid var(--border-subtle)', ['--r' as string]: '40px' }}>
        <ScrollArea flush maxHeight={120} scrollbarVisibility="present">
          {rows.map((r) => (<div key={r} data-row>Row {r}</div>))}
        </ScrollArea>
      </div>
      <div id="short" style={{ width: 240 }}>
        <ScrollArea flush maxHeight={400} scrollbarVisibility="present">
          <div data-row style={{ background: 'var(--surface-3)' }}>Only row</div>
        </ScrollArea>
      </div>
      <div id="vert-wide" style={{ width: 220 }}>
        <ScrollArea orientation="vertical" maxHeight={110} scrollbarVisibility="present">
          <div style={{ width: 520, height: 50, whiteSpace: 'nowrap' }}>Wide non-wrapping child</div>
        </ScrollArea>
      </div>
      <div id="flush-both" style={{ width: 220 }}>
        <ScrollArea flush orientation="both" reserveGutter={false} maxHeight={110} scrollbarVisibility="present">
          <div style={{ width: 520, height: 300 }}>Flush dual no-gutter</div>
        </ScrollArea>
      </div>
      <div id="start-both" style={{ width: 240 }}>
        <ScrollArea orientation="both" verticalScrollbarSide="start" maxHeight={120} scrollbarVisibility="present">
          <div style={{ width: 520, height: 300 }}>Start-side vertical + horizontal</div>
        </ScrollArea>
      </div>
      <div id="rtl-subtree" dir="rtl" style={{ width: 240 }}>
        <ScrollArea orientation="horizontal" scrollbarVisibility="present">
          <div style={{ width: 640, height: 50 }}>RTL subtree horizontal content</div>
        </ScrollArea>
      </div>
    </div>
  </MonolithProvider>,
);
`;

describe('ScrollArea safe zone', () => {
  let browser: Browser;
  let harness: MountedHarness;
  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function measure(id: string) {
    const context = await browser.newContext({ viewport: { width: 800, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector(`#${id} [data-slot="scroll-area"]`);
      await page.waitForTimeout(150);
      return await page.evaluate((hostId) => {
        const root = document.querySelector(`#${hostId} [data-slot="scroll-area"]`) as HTMLElement;
        const track = root.querySelector('[data-orientation="vertical"]') as HTMLElement | null;
        const row = root.querySelector('[data-row]') as HTMLElement;
        const r = root.getBoundingClientRect();
        const t = track?.getBoundingClientRect();
        const c = row.getBoundingClientRect();
        return {
          hasTrack: track !== null,
          trackLeft: t?.left ?? 0,
          trackRight: t?.right ?? 0,
          trackTop: t?.top ?? 0,
          rootRight: r.right,
          rootTop: r.top,
          rowRight: c.right,
          rowLeft: c.left,
          rowTop: c.top,
          rootLeft: r.left,
        };
      }, id);
    } finally {
      await context.close();
    }
  }

  it('track keeps at least 4 px from the host edge and content never reaches under it', async () => {
    const m = await measure('flush');
    assert.equal(m.hasTrack, true, 'overflowing ScrollArea must render a vertical track');
    assert.ok(m.rootRight - m.trackRight >= 4, `track edge offset ${m.rootRight - m.trackRight}px must be >= 4`);
    assert.ok(m.rowRight <= m.trackLeft, `content right edge ${m.rowRight} must stop before the track at ${m.trackLeft}`);
  });

  it('does not reserve a gutter when nothing overflows', async () => {
    const m = await measure('short');
    assert.equal(m.hasTrack, false);
    assert.ok(Math.abs(m.rowRight - m.rootRight) < 1, 'content keeps full width without overflow');
  });

  it('a flush ScrollArea inside a rounded host keeps its track ends strictly clear of the inner corner curve', async () => {
    const context = await browser.newContext({ viewport: { width: 800, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#hosted [data-slot="scroll-area"]');
      await page.waitForTimeout(250);
      const r = await page.evaluate(() => {
        const host = document.getElementById('hosted') as HTMLElement;
        const track = host.querySelector('[data-orientation="vertical"]') as HTMLElement;
        const h = host.getBoundingClientRect();
        const t = track.getBoundingClientRect();
        const hs = getComputedStyle(host);
        const R = parseFloat(hs.getPropertyValue('--r')) || 0;
        const b = parseFloat(hs.borderRightWidth) || 0;
        const innerR = R - b;
        const dx = h.right - t.right - b;
        const dyTop = t.top - h.top - b;
        const dyBot = h.bottom - t.bottom - b;
        const clearance = (y: number) => {
          const u = Math.max(0, innerR - dx);
          const v = Math.max(0, innerR - y);
          return innerR - Math.cbrt(u ** 3 + v ** 3);
        };
        const inside = (x: number, y: number) => {
          const hit = document.elementFromPoint(x, y);
          return hit !== null && host.contains(hit);
        };
        return {
          dx,
          dyTop,
          dyBot,
          clearTop: clearance(dyTop),
          clearBot: clearance(dyBot),
          hitTop: inside(t.right - 0.5, t.top + 0.5),
          hitBot: inside(t.right - 0.5, t.bottom - 0.5),
        };
      });
      assert.equal(r.hitTop, true, 'top end of the track must clear the host curve');
      assert.equal(r.hitBot, true, 'bottom end of the track must clear the host curve');
      assert.ok(r.clearTop >= 1.5, `top corner radial clearance ${r.clearTop.toFixed(2)}px must be >= 1.5px`);
      assert.ok(r.clearBot >= 1.5, `bottom corner radial clearance ${r.clearBot.toFixed(2)}px must be >= 1.5px`);
    } finally {
      await context.close();
    }
  });

  it('track ends clear the curved outline of a standalone rounded ScrollArea', async () => {
    const context = await browser.newContext({ viewport: { width: 800, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#shell [data-slot="scroll-area"]');
      await page.waitForTimeout(200);
      const r = await page.evaluate(() => {
        const root = document.querySelector('#shell [data-slot="scroll-area"]') as HTMLElement;
        const track = root.querySelector('[data-orientation="vertical"]') as HTMLElement;
        const t = track.getBoundingClientRect();
        const inside = (x: number, y: number) => {
          const hit = document.elementFromPoint(x, y);
          return hit !== null && root.contains(hit);
        };
        const edge = 0.5;
        return {
          topOuter: inside(t.right - edge, t.top + edge),
          bottomOuter: inside(t.right - edge, t.bottom - edge),
          topInner: inside(t.left + edge, t.top + edge),
        };
      });
      assert.equal(r.topOuter, true, 'outer top end of the track must not be cut by the corner curve');
      assert.equal(r.bottomOuter, true, 'outer bottom end of the track must not be cut by the corner curve');
      assert.equal(r.topInner, true);
    } finally {
      await context.close();
    }
  });

  it('standalone rounded ScrollArea keeps content off the corner curve', async () => {
    const m = await measure('shell');
    assert.ok(m.rowLeft - m.rootLeft >= 1, 'content must be inset from the rounded shell');
    assert.ok(m.rowTop - m.rootTop >= 1, 'content must be inset from the rounded shell');
    assert.ok(m.rowRight <= m.trackLeft, 'content must stop before the track in the rounded shell');
  });

  it('locks disabled axis, separates dual tracks, honors start-side corner, syncs local RTL, and preserves contrast/WHCM', async () => {
    const context = await browser.newContext({ viewport: { width: 800, height: 1400 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#rtl-subtree [data-slot="scroll-area"]');
      await page.waitForTimeout(200);

      // 1. orientation="vertical" locks horizontal overflow and keeps non-overflowing viewport out of Tab order
      const vertWide = await page.evaluate(() => {
        const vp = document.querySelector('#vert-wide [data-slot="scroll-area-viewport"]') as HTMLElement;
        vp.scrollLeft = 100;
        return {
          scrollLeft: vp.scrollLeft,
          overflowX: vp.scrollWidth - vp.clientWidth,
          tabIndex: vp.getAttribute('tabindex'),
        };
      });
      assert.equal(vertWide.scrollLeft, 0, 'vertical-only ScrollArea must not scroll horizontally');
      assert.ok(vertWide.overflowX <= 1, `vertical-only ScrollArea must clip wide content (overflowX=${vertWide.overflowX})`);
      assert.equal(vertWide.tabIndex, '-1', 'non-overflowing vertical ScrollArea must stay out of Tab order');

      // 2. flush dual-axis with reserveGutter=false keeps >= 4px corner breathing between tracks
      const flushBoth = await page.evaluate(() => {
        const v = document.querySelector('#flush-both [data-id$="-scrollbar"][data-orientation="vertical"]')!.getBoundingClientRect();
        const h = document.querySelector('#flush-both [data-id$="-scrollbar"][data-orientation="horizontal"]')!.getBoundingClientRect();
        return { gapY: h.top - v.bottom, gapX: v.left - h.right };
      });
      assert.ok(flushBoth.gapY >= 3.5, `flush dual vertical/horizontal gapY must be >= 3.5px (got ${flushBoth.gapY})`);
      assert.ok(flushBoth.gapX >= 3.5, `flush dual vertical/horizontal gapX must be >= 3.5px (got ${flushBoth.gapX})`);

      // 3. verticalScrollbarSide="start" + orientation="both" places horizontal corner gap on the start side
      const startBoth = await page.evaluate(() => {
        const v = document.querySelector('#start-both [data-id$="-scrollbar"][data-orientation="vertical"]')!.getBoundingClientRect();
        const h = document.querySelector('#start-both [data-id$="-scrollbar"][data-orientation="horizontal"]')!.getBoundingClientRect();
        return { vRight: v.right, hLeft: h.left, gapX: h.left - v.right };
      });
      assert.ok(startBoth.gapX >= 3.5, `start-side vertical track must not collide with horizontal track (gapX=${startBoth.gapX})`);

      // 4. Local dir="rtl" subtree moves horizontal thumb left on track click instead of shrinking it
      const rtlTrack = (await page.locator('#rtl-subtree [data-id$="-scrollbar"][data-orientation="horizontal"]').boundingBox())!;
      const rtlBefore = await page.evaluate(() => {
        const th = document.querySelector('#rtl-subtree [data-slot="scroll-area-thumb"]')!.getBoundingClientRect();
        return { left: th.left, right: th.right, width: th.width };
      });
      await page.mouse.click(rtlTrack.x + 12, rtlTrack.y + rtlTrack.height / 2);
      await page.waitForTimeout(100);
      const rtlAfter = await page.evaluate(() => {
        const vp = document.querySelector('#rtl-subtree [data-slot="scroll-area-viewport"]') as HTMLElement;
        const th = document.querySelector('#rtl-subtree [data-slot="scroll-area-thumb"]')!.getBoundingClientRect();
        return { scrollLeft: vp.scrollLeft, left: th.left, right: th.right, width: th.width };
      });
      assert.ok(rtlAfter.scrollLeft < -100, `clicking left side of RTL track must scroll negatively (got ${rtlAfter.scrollLeft})`);
      assert.ok(rtlAfter.right < rtlBefore.right - 40, `RTL thumb must shift left instead of staying pinned right (${rtlBefore.right} -> ${rtlAfter.right})`);
      assert.ok(Math.abs(rtlAfter.width - rtlBefore.width) <= 2, `RTL thumb must keep its width instead of shrinking (${rtlBefore.width} -> ${rtlAfter.width})`);

      // 5. scrollbarVisibility="present" stays at full opacity at rest so --border-strong keeps >= 30 Lc
      const restOpacity = await page.evaluate(() =>
        parseFloat(getComputedStyle(document.querySelector('#flush [data-id$="-scrollbar"]')!).opacity),
      );
      assert.equal(restOpacity, 1, 'present scrollbar must not dim --border-strong below APCA control floor');
    } finally {
      await context.close();
    }

    // 6. WHCM (forced-colors: active) keeps ScrollArea thumb visible via border
    const fcCtx = await browser.newContext({ viewport: { width: 800, height: 900 }, forcedColors: 'active' });
    const fcPage = await fcCtx.newPage();
    try {
      await fcPage.goto(harness.baseUrl, { waitUntil: 'load' });
      await fcPage.waitForSelector('#flush [data-slot="scroll-area-thumb"]');
      const borderWidth = await fcPage.evaluate(() =>
        parseFloat(getComputedStyle(document.querySelector('#flush [data-slot="scroll-area-thumb"]')!).borderTopWidth),
      );
      assert.ok(borderWidth >= 1, `forced-colors ScrollArea thumb must render >=1px border (got ${borderWidth})`);
    } finally {
      await fcCtx.close();
    }
  });
});
