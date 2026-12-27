import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  MonolithProvider,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './src/index.ts';

const LONG_OPTION_A =
  'Very long enterprise production kubernetes deployment region option exceeding mobile viewport width easily across multi-region clusters';
const LONG_OPTION_B =
  'Secondary disaster recovery replication zone with extended compliance residency suffix for European sovereign cloud tenants';

function SelectStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const [longVal, setLongVal] = useState<string | null>('long-a');
  const [shortVal, setShortVal] = useState<string | null>('a');
  const [trVal, setTrVal] = useState<string | null>('istanbul');

  return (
    <MonolithProvider theme="dark" density={density} dir={dir}>
      <div
        dir={dir}
        style={{
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div id="select-long-host">
          <Select value={longVal} onValueChange={setLongVal}>
            <SelectTrigger id="select-long-trigger" aria-label="Long region">
              <SelectValue />
            </SelectTrigger>
            <SelectContent id="select-long-content">
              <SelectItem value="long-a">{LONG_OPTION_A}</SelectItem>
              <SelectItem value="long-b">{LONG_OPTION_B}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div id="select-narrow-host" style={{ width: '100px' }}>
          <Select value={shortVal} onValueChange={setShortVal}>
            <SelectTrigger id="select-narrow-trigger" aria-label="Short code">
              <SelectValue />
            </SelectTrigger>
            <SelectContent id="select-narrow-content">
              <SelectItem value="a">Alpha</SelectItem>
              <SelectItem value="b">Beta</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div id="select-tr-host">
          <Select value={trVal} onValueChange={setTrVal}>
            <SelectTrigger id="select-tr-trigger" aria-label="Turkish region">
              <SelectValue />
            </SelectTrigger>
            <SelectContent id="select-tr-content">
              <SelectItem value="istanbul">İstanbul — Ağrı Dağı Öğle Güncellemesi</SelectItem>
              <SelectItem value="izmir">İzmir Körfezi Yağış İzleme</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<SelectStage />);
`;

describe('Select popup bounds and trigger zoom', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'select-bounds-and-zoom-harness.tsx' }),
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
        `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('SELECT-01: clamps Select popup within [20ch, 72ch] and viewport bounds at 360px (LTR/RTL) and 1280px, truncating long options with zero horizontal overflow', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      for (const dir of ['ltr', 'rtl'] as const) {
        const mobileCtx = await browser.newContext({ viewport: { width: 360, height: 800 } });
        const mobilePage = await mobileCtx.newPage();
        try {
          await mobilePage.goto(`${baseUrl}/?density=${density}&dir=${dir}`, { waitUntil: 'load' });
          await mobilePage.locator('#select-long-trigger').click();
          await mobilePage.locator('#select-long-content').waitFor({ state: 'visible' });
          await mobilePage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

          const metrics = await mobilePage.evaluate(() => {
            const popup = document.getElementById('select-long-content')!;
            const popupRect = popup.getBoundingClientRect();
            const item = popup.querySelector<HTMLElement>('[data-slot="select-item"]')!;
            const itemRect = item.getBoundingClientRect();
            const textEl = item.querySelector<HTMLElement>('.truncate') ?? item;
            const cs = getComputedStyle(textEl);
            return {
              vw: window.innerWidth,
              docScrollW: document.documentElement.scrollWidth,
              popupLeft: popupRect.left,
              popupRight: popupRect.right,
              popupWidth: popupRect.width,
              itemRight: itemRect.right,
              textScrollW: textEl.scrollWidth,
              textClientW: textEl.clientWidth,
              textOverflow: cs.textOverflow,
            };
          });

          assert.ok(
            metrics.docScrollW <= metrics.vw + 1,
            `${density}/${dir}@360px document overflowed horizontally: scrollW=${metrics.docScrollW} > vw=${metrics.vw}`,
          );
          assert.ok(
            metrics.popupLeft >= 0 && metrics.popupRight <= metrics.vw,
            `${density}/${dir}@360px Select popup escaped viewport [${metrics.popupLeft.toFixed(1)}, ${metrics.popupRight.toFixed(1)}] (vw=${metrics.vw})`,
          );
          assert.ok(
            metrics.popupWidth <= metrics.vw - 8,
            `${density}/${dir}@360px Select popup width=${metrics.popupWidth.toFixed(1)}px too wide for 360px`,
          );
          assert.ok(
            metrics.itemRight <= metrics.popupRight + 1,
            `${density}/${dir}@360px SelectItem escaped popup right edge`,
          );
          assert.equal(metrics.textOverflow, 'ellipsis');
          assert.ok(
            metrics.textScrollW > metrics.textClientW,
            `${density}/${dir}@360px expected long option text to truncate cleanly`,
          );
        } finally {
          await mobileCtx.close();
        }
      }

      // Desktop 1280px bounds: [20ch, 72ch]
      const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const desktopPage = await desktopCtx.newPage();
      try {
        await desktopPage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });

        await desktopPage.locator('#select-long-trigger').click();
        await desktopPage.locator('#select-long-content').waitFor({ state: 'visible' });
        const longStats = await desktopPage.evaluate(() => {
          const popup = document.getElementById('select-long-content')!;
          const probe = document.createElement('div');
          probe.style.cssText = 'position:fixed;visibility:hidden;width:var(--panel-dialog-lg);';
          popup.appendChild(probe);
          const maxChPx = probe.getBoundingClientRect().width;
          probe.remove();
          return { popupWidth: popup.getBoundingClientRect().width, maxChPx };
        });
        assert.ok(
          longStats.popupWidth <= longStats.maxChPx + 2,
          `${density}@1280px long Select popup width=${longStats.popupWidth.toFixed(1)}px > 72ch (${longStats.maxChPx.toFixed(1)}px)`,
        );
        await desktopPage.keyboard.press('Escape');

        await desktopPage.locator('#select-narrow-trigger').click();
        await desktopPage.locator('#select-narrow-content').waitFor({ state: 'visible' });
        const narrowStats = await desktopPage.evaluate(() => {
          const popup = document.getElementById('select-narrow-content')!;
          const probe = document.createElement('div');
          probe.style.cssText = 'position:fixed;visibility:hidden;width:var(--panel-menu-min);';
          popup.appendChild(probe);
          const minChPx = probe.getBoundingClientRect().width;
          probe.remove();
          return { popupWidth: popup.getBoundingClientRect().width, minChPx };
        });
        assert.ok(
          narrowStats.popupWidth >= narrowStats.minChPx - 1,
          `${density}@1280px narrow Select popup width=${narrowStats.popupWidth.toFixed(1)}px < 20ch (${narrowStats.minChPx.toFixed(1)}px)`,
        );
      } finally {
        await desktopCtx.close();
      }
    }
  });

  it('ZOOM-01: allows SelectTrigger to grow vertically under 32px root font-size without clipping İ/ğ diacritics while preserving leading-tight, 16px heights, and coarse 44px floor', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const fineCtx = await browser.newContext({ hasTouch: false, viewport: { width: 360, height: 800 } });
      const finePage = await fineCtx.newPage();
      const coarseCtx = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 800 } });
      const coarsePage = await coarseCtx.newPage();

      try {
        await finePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await finePage.locator('#select-tr-trigger').waitFor({ state: 'visible' });

        // 1. Baseline 16px root: exact control height & leading-tight >= 1.2
        const baseline = await finePage.evaluate(() => {
          const trig = document.getElementById('select-tr-trigger')!;
          const span = trig.querySelector<HTMLElement>('.truncate')!;
          const cs = getComputedStyle(span);
          return {
            height: trig.getBoundingClientRect().height,
            lineRatio: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
          };
        });
        assert.ok(
          Math.abs(baseline.height - CONTROL_HEIGHTS[density].md) <= 0.6,
          `${density}/16px SelectTrigger height=${baseline.height.toFixed(1)}px expected ${CONTROL_HEIGHTS[density].md}px`,
        );
        assert.ok(baseline.lineRatio >= 1.2, `${density}/16px lineRatio=${baseline.lineRatio.toFixed(2)} < 1.2`);

        // 2. 200% zoom proxy (root font-size = 32px): trigger grows vertically so scrollHeight <= clientHeight (no diacritic clipping)
        await finePage.evaluate(() => {
          document.documentElement.style.fontSize = '32px';
        });
        await finePage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const zoomed = await finePage.evaluate(() => {
          const trig = document.getElementById('select-tr-trigger')!;
          const span = trig.querySelector<HTMLElement>('.truncate')!;
          const cs = getComputedStyle(span);
          return {
            trigHeight: trig.getBoundingClientRect().height,
            trigScrollH: trig.scrollHeight,
            trigClientH: trig.clientHeight,
            spanScrollH: span.scrollHeight,
            spanClientH: span.clientHeight,
            lineRatio: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
          };
        });

        assert.ok(
          zoomed.trigScrollH <= zoomed.trigClientH,
          `${density}/32px SelectTrigger clips content: scrollH=${zoomed.trigScrollH} > clientH=${zoomed.trigClientH}`,
        );
        assert.ok(
          zoomed.spanScrollH <= zoomed.spanClientH,
          `${density}/32px SelectTrigger text span clips diacritics: scrollH=${zoomed.spanScrollH} > clientH=${zoomed.spanClientH}`,
        );
        if (density === 'dense') {
          assert.ok(
            zoomed.trigHeight > CONTROL_HEIGHTS[density].md,
            `${density}/32px SelectTrigger stayed rigid at ${zoomed.trigHeight.toFixed(1)}px`,
          );
        } else {
          assert.ok(zoomed.trigHeight >= CONTROL_HEIGHTS[density].md);
        }
        assert.ok(zoomed.lineRatio >= 1.2, `${density}/32px lineRatio=${zoomed.lineRatio.toFixed(2)} < 1.2`);

        // Also check zoomed open SelectItem doesn't clip vertically
        await finePage.locator('#select-tr-trigger').click();
        await finePage.locator('#select-tr-content').waitFor({ state: 'visible' });
        const itemZoomed = await finePage.evaluate(() => {
          const item = document.querySelector<HTMLElement>('#select-tr-content [data-slot="select-item"]')!;
          const text = item.querySelector<HTMLElement>('.truncate') ?? item;
          const cs = getComputedStyle(text);
          return {
            itemScrollH: item.scrollHeight,
            itemClientH: item.clientHeight,
            textScrollH: text.scrollHeight,
            textClientH: text.clientHeight,
            lineRatio: parseFloat(cs.lineHeight) / parseFloat(cs.fontSize),
          };
        });
        assert.ok(
          itemZoomed.itemScrollH <= itemZoomed.itemClientH,
          `${density}/32px SelectItem clips content: scrollH=${itemZoomed.itemScrollH} > clientH=${itemZoomed.itemClientH}`,
        );
        assert.ok(
          itemZoomed.textScrollH <= itemZoomed.textClientH,
          `${density}/32px SelectItem text clips diacritics: scrollH=${itemZoomed.textScrollH} > clientH=${itemZoomed.textClientH}`,
        );
        assert.ok(itemZoomed.lineRatio >= 1.2);

        // 3. Coarse pointer at 16px keeps >= 44px floor
        await coarsePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        const coarseHeight = await coarsePage.locator('#select-tr-trigger').boundingBox();
        assert.ok(coarseHeight && coarseHeight.height >= TOUCH_MIN_PX - 0.5);
      } finally {
        await fineCtx.close();
        await coarseCtx.close();
      }
    }
  });
});
