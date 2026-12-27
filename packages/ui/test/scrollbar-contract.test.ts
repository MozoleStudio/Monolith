import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Scrollbar contract (docs: web-and-react Provider Contract, data-media-and-content Scrollbar Safe
 * Zone): with `scrollbars="monolith"` the browser draws no scrollbar anywhere; a Monolith track
 * follows page and element scrolling, appears on scroll or pointer approach, and can be dragged.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, ScrollArea, Textarea } from './src/index.ts';
const native = new URLSearchParams(location.search).get('mode') === 'native';
const rows = Array.from({ length: 60 }, (_, i) => i);
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial" scrollbars={native ? 'native' : 'monolith'}>
    <div style={{ padding: 24, width: 520 }}>
      <div id="wrapped" className="monolith-shape" style={{ border: '1px solid var(--border-subtle)', ['--r' as string]: '36px' }}>
        <div id="panel" style={{ height: 120, overflowY: 'auto' }}>
          {rows.map((r) => <div key={r}>Row {r}</div>)}
        </div>
      </div>
      <div style={{ height: 24 }} />
      <Textarea id="ta" rows={3} defaultValue={rows.join('\\n')} aria-label="notes" />
      <div style={{ height: 24 }} />
      <div id="area"><ScrollArea maxHeight={100} scrollbarVisibility="present">{rows.map((r) => <div key={r}>Area {r}</div>)}</ScrollArea></div>
      <div style={{ height: 2400 }} />
    </div>
  </MonolithProvider>,
);
`;

describe('Scrollbar contract', () => {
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

  async function open(mode = 'monolith'): Promise<{ page: Page; close: () => Promise<void> }> {
    const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    const page = await context.newPage();
    await page.goto(`${harness.baseUrl}/?mode=${mode}`, { waitUntil: 'load' });
    await page.waitForSelector('#panel');
    await page.waitForTimeout(200);
    return { page, close: () => context.close() };
  }

  const overlay = (page: Page) =>
    page.evaluate(() => {
      const el = document.querySelector('[data-slot="scrollbar-overlay"][data-orientation="vertical"]') as HTMLElement | null;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const thumb = el.querySelector('[data-slot="scrollbar-overlay-thumb"]') as HTMLElement;
      const t = thumb.getBoundingClientRect();
      return {
        left: r.left, right: r.right, top: r.top, bottom: r.bottom,
        thumbTop: t.top, thumbHeight: t.height,
        opacity: Number(getComputedStyle(el).opacity),
        visible: el.hasAttribute('data-visible'),
      };
    });

  it('paints no native scrollbar on the page, on overflow containers or on textareas', async () => {
    const { page, close } = await open();
    try {
      const r = await page.evaluate(() => {
        const gutter = (el: HTMLElement) => el.offsetWidth - el.clientWidth - (parseFloat(getComputedStyle(el).borderLeftWidth) || 0) - (parseFloat(getComputedStyle(el).borderRightWidth) || 0);
        const ids = ['panel', 'ta'];
        return {
          attr: document.documentElement.getAttribute('data-scrollbars'),
          htmlWidth: getComputedStyle(document.documentElement).scrollbarWidth,
          pageGutter: window.innerWidth - document.documentElement.clientWidth,
          els: ids.map((id) => { const el = document.getElementById(id) as HTMLElement; return { id, width: getComputedStyle(el).scrollbarWidth, gutter: gutter(el) }; }),
        };
      });
      assert.equal(r.attr, 'monolith');
      assert.equal(r.htmlWidth, 'none');
      assert.equal(r.pageGutter, 0, 'no native page scrollbar gutter');
      for (const e of r.els) {
        assert.equal(e.width, 'none', `#${e.id} hides its native scrollbar`);
        assert.equal(e.gutter, 0, `#${e.id} has no native scrollbar gutter`);
      }
    } finally {
      await close();
    }
  });

  it('draws a Monolith track for page scrolling, at the safe edge, hidden again afterwards', async () => {
    const { page, close } = await open();
    try {
      assert.equal(await overlay(page), null, 'nothing is drawn before any scrolling');
      await page.evaluate(() => window.scrollTo(0, 400));
      await page.waitForTimeout(150);
      const o = (await overlay(page))!;
      assert.ok(o.visible && o.opacity > 0.9, 'track appears while the page scrolls');
      assert.ok(1000 - o.right >= 4, `track keeps ${1000 - o.right}px from the viewport edge`);
      assert.ok(o.thumbTop > o.top, 'thumb has moved down the track');
      await page.waitForTimeout(1300);
      assert.ok((await overlay(page))!.opacity < 0.05, 'track fades out after scrolling stops');
    } finally {
      await close();
    }
  });

  it('lets the page thumb be dragged', async () => {
    const { page, close } = await open();
    try {
      await page.evaluate(() => window.scrollTo(0, 200));
      await page.waitForTimeout(100);
      const o = (await overlay(page))!;
      const before = await page.evaluate(() => window.scrollY);
      const x = (o.left + o.right) / 2;
      const y = o.thumbTop + o.thumbHeight / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + 60, { steps: 6 });
      await page.mouse.up();
      assert.ok((await page.evaluate(() => window.scrollY)) > before + 100, 'dragging the thumb scrolls the page');
    } finally {
      await close();
    }
  });

  it('draws the track of an element scroller inside its bounds and reveals it on pointer approach', async () => {
    const { page, close } = await open();
    try {
      const box = (await page.locator('#panel').boundingBox())!;
      await page.mouse.move(box.x + box.width - 8, box.y + 40);
      await page.waitForTimeout(150);
      const o = (await overlay(page))!;
      assert.ok(o.visible, 'approaching the scroller edge reveals its track');
      assert.ok(o.right <= box.x + box.width && o.left >= box.x + box.width - 24, 'track sits at the scroller end edge');
      assert.ok(o.top >= box.y && o.bottom <= box.y + box.height, 'track stays inside the scroller');
    } finally {
      await close();
    }
  });

  it('respects an enclosing rounded host radius when the scroller sits inside a wrapper', async () => {
    const { page, close } = await open();
    try {
      const box = (await page.locator('#panel').boundingBox())!;
      await page.mouse.move(box.x + box.width - 8, box.y + 40);
      await page.waitForTimeout(150);
      const r = await page.evaluate(() => {
        const host = document.getElementById('wrapped')!.getBoundingClientRect();
        const o = document.querySelector('[data-slot="scrollbar-overlay"][data-orientation="vertical"]')!.getBoundingClientRect();
        const innerR = 35;
        const dx = host.right - o.right - 1;
        const dyTop = o.top - host.top - 1;
        const u = Math.max(0, innerR - dx);
        const v = Math.max(0, innerR - dyTop);
        return { dx, dyTop, clearTop: innerR - Math.cbrt(u ** 3 + v ** 3) };
      });
      assert.ok(r.dx >= 7, `track edge offset ${r.dx}px must respect host corner clearance`);
      assert.ok(r.clearTop >= 1.5, `track top radial clearance ${r.clearTop.toFixed(2)}px must be >= 1.5px`);
    } finally {
      await close();
    }
  });

  it('leaves ScrollArea to its own track', async () => {
    const { page, close } = await open();
    try {
      await page.evaluate(() => {
        (document.querySelector('#area [data-slot="scroll-area-viewport"]') as HTMLElement).scrollTop = 50;
      });
      await page.waitForTimeout(150);
      assert.equal(await overlay(page), null, 'the host does not draw over a ScrollArea');
    } finally {
      await close();
    }
  });

  it('scrollbars="native" keeps the browser scrollbars and mounts no host', async () => {
    const { page, close } = await open('native');
    try {
      const r = await page.evaluate(() => ({
        attr: document.documentElement.getAttribute('data-scrollbars'),
        width: getComputedStyle(document.getElementById('panel')!).scrollbarWidth,
        host: document.querySelector('[data-slot="scrollbar-host"]') !== null,
      }));
      assert.equal(r.attr, 'native');
      assert.equal(r.width, 'auto');
      assert.equal(r.host, false);
    } finally {
      await close();
    }
  });
});
