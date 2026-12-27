import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { TOUCH_MIN_PX, cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider, Pagination, Region } from './src/index.ts';

function PaginationStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const [page, setPage] = useState(1);

  return (
    <MonolithProvider theme="dark" density={density} dir={dir}>
      <div dir={dir}>
        <Region>
          <div id="pg-anchor-host" style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
            <Pagination totalPages={12} page={page} onPageChange={setPage} />
          </div>
          <div id="pg-active-readout">{page}</div>
        </Region>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<PaginationStage />);
`;

describe('Pagination fixed Prev/Next anchors', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'pagination-anchors-harness.tsx' }),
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

  it('PAGE-01: keeps Prev and Next anchored within <=0.5px across all pages 1..12 and 12..1 and supports fixed-coordinate clicks across 1 -> 5 -> 10 -> 12', async () => {
    const cases: Array<{ density: 'editorial' | 'dense'; dir: 'ltr' | 'rtl'; width: number; isCoarse: boolean }> = [
      { density: 'editorial', dir: 'ltr', width: 360, isCoarse: false },
      { density: 'editorial', dir: 'ltr', width: 360, isCoarse: true },
      { density: 'editorial', dir: 'rtl', width: 360, isCoarse: true },
      { density: 'dense', dir: 'ltr', width: 360, isCoarse: true },
      { density: 'editorial', dir: 'ltr', width: 900, isCoarse: false },
      { density: 'editorial', dir: 'rtl', width: 900, isCoarse: false },
      { density: 'dense', dir: 'ltr', width: 900, isCoarse: true },
    ];

    for (const c of cases) {
      const ctx = await browser.newContext({
        hasTouch: c.isCoarse,
        viewport: { width: c.width, height: 800 },
      });
      const page = await ctx.newPage();

      try {
        await page.goto(`${baseUrl}/?density=${c.density}&dir=${c.dir}`, { waitUntil: 'load' });
        await page.locator('#pg-anchor-host [data-slot="pagination"]').waitFor({ state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const readControls = () =>
          page.evaluate(() => {
            const nav = document.querySelector<HTMLElement>('#pg-anchor-host [data-slot="pagination"]')!;
            const prev = nav.querySelector<HTMLButtonElement>('button[aria-label="Previous page"]')!;
            const next = nav.querySelector<HTMLButtonElement>('button[aria-label="Next page"]')!;
            const pageBtns = [...nav.querySelectorAll<HTMLButtonElement>('button[aria-label^="Page "]')];
            const pr = prev.getBoundingClientRect();
            const nr = next.getBoundingClientRect();
            const rows = new Set(
              [...nav.querySelectorAll<HTMLButtonElement>('button')].map((b) => Math.round(b.getBoundingClientRect().top)),
            );
            return {
              page: document.getElementById('pg-active-readout')!.textContent,
              docOverflow: document.documentElement.scrollWidth - window.innerWidth,
              rows: rows.size,
              prevCx: pr.left + pr.width / 2,
              prevCy: pr.top + pr.height / 2,
              nextCx: nr.left + nr.width / 2,
              nextCy: nr.top + nr.height / 2,
              pageWidths: pageBtns.map((b) => b.getBoundingClientRect().width),
              pageShapes: pageBtns.map((b) => {
                const r = b.getBoundingClientRect();
                return { w: r.width, h: r.height, rAttr: parseFloat(b.style.getPropertyValue('--r')) };
              }),
            };
          });

        const base = await readControls();
        assert.equal(base.page, '1');
        assert.equal(base.rows, 1, `${JSON.stringify(c)} wrapped on page 1`);
        assert.ok(base.docOverflow <= 0.5, `${JSON.stringify(c)} overflowed at page 1: ${base.docOverflow}`);

        // 1. Consecutive clicks at FIXED (nextCx, nextCy) without moving mouse across 1 -> 2 -> ... -> 12
        const fixedNextX = base.nextCx;
        const fixedNextY = base.nextCy;
        const prevXs: number[] = [base.prevCx];
        const prevYs: number[] = [base.prevCy];
        const nextXs: number[] = [base.nextCx];
        const nextYs: number[] = [base.nextCy];

        for (let expected = 2; expected <= 12; expected++) {
          await page.mouse.click(fixedNextX, fixedNextY);
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const snap = await readControls();
          assert.equal(
            snap.page,
            String(expected),
            `${JSON.stringify(c)} fixed-coordinate Next click failed advancing to page ${expected}, stayed at ${snap.page}`,
          );
          assert.equal(snap.rows, 1, `${JSON.stringify(c)} wrapped at page ${expected}`);
          assert.ok(snap.docOverflow <= 0.5, `${JSON.stringify(c)} overflowed at page ${expected}`);

          // All numeric page buttons on screen share uniform width and valid concentric --r
          for (const w of snap.pageWidths) {
            assert.ok(
              Math.abs(w - base.pageWidths[0]!) <= 0.5,
              `${JSON.stringify(c)} page ${expected} numeric button width=${w.toFixed(1)} differed from page 1 (${base.pageWidths[0]!.toFixed(1)})`,
            );
          }
          for (const s of snap.pageShapes) {
            const expR = cornerRadius(Math.min(s.w, s.h), 0, c.density);
            assert.ok(Math.abs(s.rAttr - expR) <= 1.5, `${JSON.stringify(c)} --r=${s.rAttr} vs expected ${expR}`);
            if (c.isCoarse) {
              assert.ok(s.w >= 24 && s.h >= 24);
            }
          }

          prevXs.push(snap.prevCx);
          prevYs.push(snap.prevCy);
          nextXs.push(snap.nextCx);
          nextYs.push(snap.nextCy);
        }

        // 2. Now click backward 12 -> 1 at FIXED (prevCx, prevCy) without moving mouse
        const fixedPrevX = base.prevCx;
        const fixedPrevY = base.prevCy;
        for (let expected = 11; expected >= 1; expected--) {
          await page.mouse.click(fixedPrevX, fixedPrevY);
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const snap = await readControls();
          assert.equal(
            snap.page,
            String(expected),
            `${JSON.stringify(c)} fixed-coordinate Prev click failed returning to page ${expected}, stayed at ${snap.page}`,
          );
          prevXs.push(snap.prevCx);
          prevYs.push(snap.prevCy);
          nextXs.push(snap.nextCx);
          nextYs.push(snap.nextCy);
        }

        const maxShift = (vals: number[]) => Math.max(...vals) - Math.min(...vals);
        assert.ok(
          maxShift(prevXs) <= 0.5,
          `${JSON.stringify(c)} Prev X shifted by ${maxShift(prevXs).toFixed(2)}px across 1..12..1`,
        );
        assert.ok(
          maxShift(prevYs) <= 0.5,
          `${JSON.stringify(c)} Prev Y shifted by ${maxShift(prevYs).toFixed(2)}px across 1..12..1`,
        );
        assert.ok(
          maxShift(nextXs) <= 0.5,
          `${JSON.stringify(c)} Next X shifted by ${maxShift(nextXs).toFixed(2)}px across 1..12..1`,
        );
        assert.ok(
          maxShift(nextYs) <= 0.5,
          `${JSON.stringify(c)} Next Y shifted by ${maxShift(nextYs).toFixed(2)}px across 1..12..1`,
        );

        // 3. Coarse pointer check: hit-area reach >= 44px without cross-triggers on page 5
        if (c.isCoarse) {
          for (let step = 0; step < 4; step++) {
            await page.mouse.click(fixedNextX, fixedNextY);
          }
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const page5 = await readControls();
          assert.equal(
            page5.page,
            '5',
            `${JSON.stringify(c)} 4 fixed-coordinate Next clicks must land on page 5, got ${page5.page}`,
          );
          const hitCheck = await page.evaluate((floor) => {
            const reach = floor / 2 - 0.5;
            const nav = document.querySelector<HTMLElement>('#pg-anchor-host [data-slot="pagination"]')!;
            const buttons = [...nav.querySelectorAll<HTMLButtonElement>('button:not([disabled])')];
            const bad: string[] = [];
            for (const b of buttons) {
              const r = b.getBoundingClientRect();
              const cx = r.left + r.width / 2;
              const cy = r.top + r.height / 2;
              for (const [dx, dy] of [
                [-reach, 0],
                [reach, 0],
                [0, -reach],
                [0, reach],
              ] as const) {
                const hit = document.elementFromPoint(cx + dx, cy + dy);
                if (hit !== b && !b.contains(hit)) {
                  bad.push(`${b.getAttribute('aria-label')} at (${dx},${dy}) hit ${hit?.tagName}`);
                }
              }
            }
            return bad;
          }, TOUCH_MIN_PX);
          assert.deepEqual(hitCheck, [], `${JSON.stringify(c)} coarse hit-area issues: ${hitCheck.join(', ')}`);
        }
      } finally {
        await ctx.close();
      }
    }
  });
});
