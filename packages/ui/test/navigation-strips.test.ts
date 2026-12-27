import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { PRECISION_MIN_PX, TOUCH_MIN_PX, cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  MonolithProvider,
  Pagination,
  Region,
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
} from './src/index.ts';

function NavStripsQaStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const [page, setPage] = useState(1);

  return (
    <MonolithProvider theme="dark" density={density}>
      <Region>
        <div id="tb-kbd-host">
          <Toolbar aria-label="Formatting">
            <ToolbarGroup>
              <ToolbarButton id="tb-bold">Bold</ToolbarButton>
              <ToolbarButton id="tb-italic">Italic</ToolbarButton>
              <ToolbarButton id="tb-code">Code</ToolbarButton>
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarButton id="tb-publish" variant="accent">Publish</ToolbarButton>
            <ToolbarButton id="tb-disabled" disabled>Locked</ToolbarButton>
          </Toolbar>
        </div>

        <div id="tb-german-host">
          <Toolbar aria-label="Aktionen">
            <ToolbarGroup>
              <ToolbarButton>Fett</ToolbarButton>
              <ToolbarButton>Kursiv</ToolbarButton>
              <ToolbarButton>Durchgestrichen</ToolbarButton>
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarButton variant="accent">Änderungen veröffentlichen</ToolbarButton>
          </Toolbar>
        </div>

        <div id="bc-host">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href="#root">Monolith</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="#comp">Design System</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href="#nav">Components</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Breadcrumb</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div id="pg-host">
          <Pagination totalPages={12} page={page} onPageChange={setPage} />
        </div>
      </Region>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<NavStripsQaStage />);
`;

describe('Toolbar, Breadcrumb, and Pagination strips', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'navigation-strips-harness.tsx' }),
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

  it('TOOLBAR-01: Home/End jump to first/last enabled toolbar item while keeping ArrowLeft/ArrowRight roving focus', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#tb-italic', { state: 'visible' });

      // Italic + End -> Publish (skipping disabled Locked)
      await page.locator('#tb-italic').focus();
      await page.keyboard.press('End');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'tb-publish');

      // Code + Home -> Bold
      await page.locator('#tb-code').focus();
      await page.keyboard.press('Home');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'tb-bold');

      // ArrowRight still traverses to Italic -> Code -> Publish
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'tb-italic');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'tb-code');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'tb-publish');
    } finally {
      await context.close();
    }
  });

  it('TOOLBAR-02: at 360px with long German labels and separator + CTA, Toolbar stays inside viewport without orphan separators', async () => {
    for (const isCoarse of [false, true]) {
      const context = await browser.newContext({
        hasTouch: isCoarse,
        viewport: { width: 360, height: 900 },
      });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#tb-german-host [data-slot="toolbar"]', { state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const check = await page.evaluate(() => {
          const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
          const toolbars = [...document.querySelectorAll<HTMLElement>('[data-slot="toolbar"]')];
          const results = toolbars.map((tb) => {
            const seps = [...tb.querySelectorAll<HTMLElement>('[data-slot="toolbar-separator"]')].filter(
              (s) => getComputedStyle(s).display !== 'none',
            );
            const items = [...tb.querySelectorAll<HTMLElement>('[data-slot="toolbar-button"]')];
            const tbRect = tb.getBoundingClientRect();
            const orphanSeps = seps.filter((sep) => {
              const sr = sep.getBoundingClientRect();
              const scy = sr.top + sr.height / 2;
              const sameRowLeft = items.some((b) => {
                const br = b.getBoundingClientRect();
                return Math.abs(br.top + br.height / 2 - scy) < br.height * 0.6 && br.right <= sr.left + 1;
              });
              const sameRowRight = items.some((b) => {
                const br = b.getBoundingClientRect();
                return Math.abs(br.top + br.height / 2 - scy) < br.height * 0.6 && br.left >= sr.right - 1;
              });
              return !sameRowLeft || !sameRowRight;
            });
            return {
              scrollOverflow: tb.scrollWidth - tb.clientWidth,
              rightOverflow: tbRect.right - 360,
              orphanCount: orphanSeps.length,
            };
          });
          return { docOverflow, results };
        });

        assert.ok(check.docOverflow <= 0.5, `coarse=${isCoarse} doc overflowed 360px by ${check.docOverflow}px`);
        for (const r of check.results) {
          assert.ok(r.scrollOverflow <= 1, `coarse=${isCoarse} Toolbar internal overflow ${r.scrollOverflow}px`);
          assert.ok(r.rightOverflow <= 0.5, `coarse=${isCoarse} Toolbar right edge ${r.rightOverflow}px past 360`);
          assert.equal(r.orphanCount, 0, `coarse=${isCoarse} Toolbar separator stranded without adjacent same-row neighbors`);
        }
      } finally {
        await context.close();
      }
    }
  });

  it('BREAD-01: Breadcrumb separator never strands alone at line end away from its next crumb at 360px', async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#bc-host [data-slot="breadcrumb"]', { state: 'visible' });

      const report = await page.evaluate(() => {
        const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
        const seps = [...document.querySelectorAll<HTMLElement>('#bc-host [data-slot="breadcrumb-separator"]')];
        const items = [...document.querySelectorAll<HTMLElement>('#bc-host [data-slot="breadcrumb-item"]')];
        const detached: string[] = [];
        seps.forEach((sep, idx) => {
          const nextItem = items[idx + 1];
          if (!nextItem) return;
          const sr = sep.getBoundingClientRect();
          const ir = nextItem.getBoundingClientRect();
          const dy = Math.abs(sr.top + sr.height / 2 - (ir.top + ir.height / 2));
          if (dy > 8) {
            detached.push(`sep[${idx}] cy=${(sr.top + sr.height / 2).toFixed(1)} vs item[${idx + 1}] cy=${(ir.top + ir.height / 2).toFixed(1)}`);
          }
        });
        return { docOverflow, sepCount: seps.length, itemCount: items.length, detached };
      });

      assert.ok(report.docOverflow <= 0.5, `Breadcrumb caused 360px overflow ${report.docOverflow}px`);
      assert.equal(report.sepCount, 3);
      assert.equal(report.itemCount, 4);
      assert.deepEqual(report.detached, [], `Orphaned breadcrumb separator(s): ${report.detached.join(', ')}`);
    } finally {
      await context.close();
    }
  });

  it('PAGE-01: Pagination at 360px stays on 1 balanced row across pages 1 -> 6 -> 12 without active Y-shift, keeping >=44px coarse and >=24px fine targets', async () => {
    for (const [density, isCoarse] of [
      ['editorial', false],
      ['editorial', true],
      ['dense', true],
    ] as const) {
      const floor = isCoarse ? TOUCH_MIN_PX : PRECISION_MIN_PX;
      const reach = floor / 2 - 0.5;
      const context = await browser.newContext({
        hasTouch: isCoarse,
        viewport: { width: 360, height: 900 },
      });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.waitForSelector('#pg-host [data-slot="pagination"]', { state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const checkCurrentPage = async (expectedLabel: string) => {
          const res = await page.evaluate((reachPx) => {
            const nav = document.querySelector<HTMLElement>('#pg-host [data-slot="pagination"]')!;
            const buttons = [...nav.querySelectorAll<HTMLButtonElement>('button')];
            const active = nav.querySelector<HTMLButtonElement>('button[aria-current="page"]')!;
            const ellipses = [...nav.querySelectorAll<HTMLElement>('li[aria-hidden="true"]')];
            const rowSet = new Set(buttons.map((b) => Math.round(b.getBoundingClientRect().top)));
            const ellipsisRows = ellipses.map((e) => Math.round(e.getBoundingClientRect().top));
            const ar = active.getBoundingClientRect();

            const offsets: Array<[number, number]> = [
              [-reachPx, 0],
              [reachPx, 0],
              [0, -reachPx],
              [0, reachPx],
            ];
            const misses: string[] = [];
            const cross: string[] = [];
            for (const b of buttons) {
              if (b.disabled) continue;
              const r = b.getBoundingClientRect();
              const cx = r.left + r.width / 2;
              const cy = r.top + r.height / 2;
              for (const [dx, dy] of offsets) {
                const hit = document.elementFromPoint(cx + dx, cy + dy);
                if (hit !== b && !b.contains(hit)) {
                  const other = hit?.closest('button');
                  if (other && other !== b) cross.push(`${b.getAttribute('aria-label')} stolen by ${other.getAttribute('aria-label')}`);
                  else misses.push(`${b.getAttribute('aria-label')} missed at (${dx},${dy})`);
                }
              }
            }

            const btnShapes = buttons.map((b) => {
              const r = b.getBoundingClientRect();
              return { w: r.width, h: r.height, rAttr: parseFloat(b.style.getPropertyValue('--r')) };
            });

            const navRect = nav.getBoundingClientRect();
            const hostRect = nav.parentElement!.getBoundingClientRect();
            const spanWidth =
              buttons.length > 0
                ? buttons[buttons.length - 1]!.getBoundingClientRect().right -
                  buttons[0]!.getBoundingClientRect().left
                : 0;

            return {
              docOverflow: document.documentElement.scrollWidth - window.innerWidth,
              spanWidth,
              hostWidth: hostRect.width,
              navRight: navRect.right,
              hostRight: hostRect.right,
              rows: [...rowSet],
              ellipsisCount: ellipses.length,
              ellipsisRows,
              activeText: active.textContent?.trim(),
              activeCenterY: ar.top + ar.height / 2,
              misses,
              cross,
              btnShapes,
            };
          }, reach);

          assert.equal(res.activeText, expectedLabel);
          assert.ok(res.docOverflow <= 0.5, `${density}/coarse=${isCoarse} p=${expectedLabel} doc overflow ${res.docOverflow}`);
          assert.ok(
            res.navRight <= res.hostRight + 0.5 && res.spanWidth <= res.hostWidth + 0.5,
            `${density}/coarse=${isCoarse} p=${expectedLabel} overflowed host (span=${res.spanWidth.toFixed(1)}, hostW=${res.hostWidth.toFixed(1)}, navRight=${res.navRight.toFixed(1)}, hostRight=${res.hostRight.toFixed(1)})`,
          );
          assert.equal(res.rows.length, 1, `${density}/coarse=${isCoarse} p=${expectedLabel} wrapped onto ${res.rows.length} rows`);
          assert.ok(res.ellipsisCount >= 1, `${density}/coarse=${isCoarse} p=${expectedLabel} must keep ellipsis visible`);
          assert.ok(
            res.ellipsisRows.every((y) => Math.abs(y - res.rows[0]!) <= 6),
            `${density}/coarse=${isCoarse} p=${expectedLabel} ellipsis moved to another row`,
          );
          assert.deepEqual(res.misses, [], `${density}/coarse=${isCoarse} p=${expectedLabel} target misses`);
          assert.deepEqual(res.cross, [], `${density}/coarse=${isCoarse} p=${expectedLabel} cross triggers`);
          for (const s of res.btnShapes) {
            const expR = cornerRadius(Math.min(s.w, s.h), 0, density);
            assert.ok(Math.abs(s.rAttr - expR) <= 1.5, `${density}/coarse=${isCoarse} button --r mismatch ${s.rAttr} vs ${expR}`);
          }
          return res.activeCenterY;
        };

        const y1 = await checkCurrentPage('1');
        // Navigate 1 -> 6 via Next page (compact 360px window hides page 6 directly)
        for (let target = 2; target <= 6; target += 1) {
          await page.locator('#pg-host button[aria-label="Next page"]').click();
          await page.waitForFunction(
            (expected) =>
              document
                .querySelector('#pg-host [data-slot="pagination"] button[aria-current="page"]')
                ?.textContent?.trim() === expected,
            String(target),
          );
        }
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const y6 = await checkCurrentPage('6');
        assert.ok(Math.abs(y6 - y1) <= 0.5, `${density}/coarse=${isCoarse} active Y-center shifted at p=6: ${y1} -> ${y6}`);

        // Navigate 6 -> 12
        await page.locator('#pg-host button[aria-label="Page 12"]').click();
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const y12 = await checkCurrentPage('12');
        assert.ok(Math.abs(y12 - y1) <= 0.5, `${density}/coarse=${isCoarse} active Y-center shifted at p=12: ${y1} -> ${y12}`);
      } finally {
        await context.close();
      }
    }
  });
});
