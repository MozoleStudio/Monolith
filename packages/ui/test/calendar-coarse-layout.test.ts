import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser, Page } from 'playwright';
import { cornerRadius, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Calendar,
  DatePicker,
  DateRangePicker,
  MonolithProvider,
  Region,
} from './src/index.ts';
import type { DateRange } from './src/index.ts';

function CalendarStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const hostWidthParam = Number(params.get('hostWidth') || '0');
  const locale = dir === 'rtl' ? 'ar' : 'en';

  const [dpDate, setDpDate] = useState<Date | null>(new Date(2026, 4, 15));
  const [drpRange, setDrpRange] = useState<DateRange>({
    start: new Date(2026, 4, 10),
    end: new Date(2026, 4, 20),
  });
  const [inlineDate, setInlineDate] = useState<Date | null>(new Date(2026, 4, 15));

  React.useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = locale;
  }, [dir, locale]);

  return (
    <MonolithProvider theme="dark" density={density} dir={dir}>
      <Region>
        <div id="pickers-in-region" style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
          <DatePicker
            id="region-dp"
            value={dpDate}
            onChange={setDpDate}
            locale={locale}
            aria-label="Region date"
          />
          <DateRangePicker
            id="region-drp"
            value={drpRange}
            onChange={setDrpRange}
            locale={locale}
            aria-label="Region range"
          />
        </div>

        <div id="inline-region-calendar" style={{ marginTop: 16 }}>
          <Calendar
            mode="single"
            selected={inlineDate}
            onSelect={setInlineDate}
            defaultMonth={new Date(2026, 4, 1)}
            locale={locale}
          />
        </div>
      </Region>

      {hostWidthParam > 0 ? (
        <div
          id="custom-host"
          style={{ width: hostWidthParam, maxWidth: '100%', marginTop: 16 }}
        >
          <Calendar
            mode="single"
            selected={inlineDate}
            onSelect={setInlineDate}
            defaultMonth={new Date(2026, 4, 1)}
            locale={locale}
          />
        </div>
      ) : null}

      {params.get('with309') === '1' ? (
        <>
          <div
            id="host-309"
            style={{ width: 309, maxWidth: '100%', marginTop: 16 }}
          >
            <Calendar
              mode="single"
              selected={inlineDate}
              onSelect={setInlineDate}
              defaultMonth={new Date(2026, 4, 1)}
              locale={locale}
            />
          </div>
          <div
            id="host-320"
            style={{ width: 320, maxWidth: '100%', marginTop: 16 }}
          >
            <Calendar
              mode="single"
              selected={inlineDate}
              onSelect={setInlineDate}
              defaultMonth={new Date(2026, 4, 1)}
              locale={locale}
            />
          </div>
        </>
      ) : null}
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<CalendarStage />);
`;

async function waitForPageReady(page: Page, selector: string): Promise<void> {
  await page.waitForSelector(selector, { state: 'visible' });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  });
}

async function assertCoarseMedia(page: Page, expected: boolean): Promise<void> {
  const actual = await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches);
  assert.equal(
    actual,
    expected,
    `Expected (pointer: coarse) to be ${expected}, got ${actual}`,
  );
}

describe('Coarse Calendar and DatePicker in narrow hosts', { concurrency: 3 }, () => {
  let server: Server;
  let baseUrl = '';
  let browser: Browser;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'calendar-coarse-layout-harness.tsx' }),
      Promise.resolve(readTestCss()),
    ]);

    server = createServer((req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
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

  it('floating DatePicker and DateRangePicker coarse popovers fit 7 columns with zero horizontal overflow across 360, 390, 430, and 900 viewports', async () => {
    const configs = [
      { density: 'editorial' as const, viewport: 360, dir: 'ltr' as const },
      { density: 'dense' as const, viewport: 360, dir: 'ltr' as const },
      { density: 'editorial' as const, viewport: 360, dir: 'rtl' as const },
      { density: 'dense' as const, viewport: 360, dir: 'rtl' as const },
      { density: 'editorial' as const, viewport: 390, dir: 'ltr' as const },
      { density: 'editorial' as const, viewport: 430, dir: 'ltr' as const },
      { density: 'dense' as const, viewport: 900, dir: 'ltr' as const },
    ];

    for (const cfg of configs) {
      const context = await browser.newContext({
        hasTouch: true,
        viewport: { width: cfg.viewport, height: 900 },
      });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=${cfg.density}&dir=${cfg.dir}`, { waitUntil: 'load' });
        await waitForPageReady(page, '#region-dp');
        await assertCoarseMedia(page, true);

        for (const [triggerId, popupSlot] of [
          ['region-dp', 'date-picker-content'],
          ['region-drp', 'date-range-picker-content'],
        ] as const) {
          await page.locator(`#${triggerId}`).click();
          const popupSelector = `[data-slot="${popupSlot}"]`;
          await page.waitForSelector(popupSelector, { state: 'visible' });
          await page.waitForFunction((slot) => {
            const pop = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
            const cal = pop?.querySelector<HTMLElement>('[data-slot="calendar"]');
            const btn = cal?.querySelector<HTMLButtonElement>('tbody td button');
            return Boolean(cal && btn && btn.getBoundingClientRect().width >= 43.5);
          }, popupSlot);
          await page.evaluate(
            () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
          );

          const report = await page.evaluate((slot) => {
            const pop = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;
            const cal = pop.querySelector<HTMLElement>('[data-slot="calendar"]')!;
            const scrollport = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
            const hint = cal.querySelector<HTMLElement>('[data-slot="calendar-scroll-hint"]');
            const spRect = scrollport.getBoundingClientRect();
            const calRect = cal.getBoundingClientRect();
            const popRect = pop.getBoundingClientRect();
            const ths = [...cal.querySelectorAll<HTMLElement>('thead th')];
            const firstRowCells = [...cal.querySelectorAll<HTMLButtonElement>('tbody tr:first-child td button')];
            const allDayButtons = [...cal.querySelectorAll<HTMLButtonElement>('tbody td button')];
            const secondRowFirst = cal.querySelector<HTMLButtonElement>('tbody tr:nth-child(2) td:first-child button')!;

            const cellVisibilities = firstRowCells.map((btn) => {
              const r = btn.getBoundingClientRect();
              const visibleW = Math.max(0, Math.min(r.right, spRect.right) - Math.max(r.left, spRect.left));
              const vpVisibleW = Math.max(0, Math.min(r.right, window.innerWidth) - Math.max(r.left, 0));
              return {
                text: btn.textContent?.trim() ?? '',
                ratio: visibleW / r.width,
                vpRatio: vpVisibleW / r.width,
                w: r.width,
                h: r.height,
                cx: r.left + r.width / 2,
                cy: r.top + r.height / 2,
                rInline: parseFloat(btn.style.getPropertyValue('--r')),
              };
            });

            const headerVisibilities = ths.map((th) => {
              const r = th.getBoundingClientRect();
              const visibleW = Math.max(0, Math.min(r.right, spRect.right) - Math.max(r.left, spRect.left));
              return { w: r.width, ratio: visibleW / r.width, text: th.textContent?.trim() ?? '' };
            });

            const minSide = allDayButtons.reduce((min, b) => {
              const r = b.getBoundingClientRect();
              return Math.min(min, r.width, r.height);
            }, Infinity);

            const r0c0 = firstRowCells[0]!.getBoundingClientRect();
            const r1c0 = secondRowFirst.getBoundingClientRect();

            return {
              docOverflow: document.documentElement.scrollWidth - window.innerWidth,
              popLeft: popRect.left,
              popRight: popRect.right,
              calLeft: calRect.left,
              calRight: calRect.right,
              calWidth: calRect.width,
              calHeight: calRect.height,
              calInlineR: parseFloat(cal.style.getPropertyValue('--r')),
              scrollportOverflowX: scrollport.scrollWidth - scrollport.clientWidth,
              hasHint: hint !== null,
              minSide,
              rowPitchY: Math.abs((r1c0.top + r1c0.height / 2) - (r0c0.top + r0c0.height / 2)),
              cellVisibilities,
              headerVisibilities,
              vw: window.innerWidth,
            };
          }, popupSlot);

          const label = `${cfg.density} ${cfg.dir} ${cfg.viewport}px ${popupSlot}`;
          assert.ok(report.docOverflow <= 0.5, `${label} caused doc overflow ${report.docOverflow}px`);
          assert.ok(
            report.popLeft >= 0 && report.popRight <= report.vw + 0.5,
            `${label} popup escaped viewport: [${report.popLeft}, ${report.popRight}] vs ${report.vw}`,
          );
          assert.ok(
            report.calLeft >= 0 && report.calRight <= report.vw + 0.5,
            `${label} calendar escaped viewport: [${report.calLeft}, ${report.calRight}] vs ${report.vw}`,
          );
          assert.ok(
            report.scrollportOverflowX <= 0.5,
            `${label} scrollport overflowed horizontally by ${report.scrollportOverflowX.toFixed(2)}px`,
          );
          assert.equal(report.hasHint, false, `${label} must not show scroll hint without overflow`);
          assert.ok(report.minSide >= TOUCH_MIN_PX - 0.5, `${label} day cell shrank to ${report.minSide}px`);
          assert.ok(report.rowPitchY >= TOUCH_MIN_PX - 0.5, `${label} vertical pitch ${report.rowPitchY}px < 44px`);
          assert.equal(report.cellVisibilities.length, 7);
          assert.equal(report.headerVisibilities.length, 7);

          for (let i = 0; i < 7; i++) {
            const cell = report.cellVisibilities[i]!;
            const hdr = report.headerVisibilities[i]!;
            assert.ok(cell.text.length > 0, `${label} cell ${i} has empty glyph`);
            assert.ok(cell.ratio >= 0.99, `${label} cell ${i} scrollport visibility ${(cell.ratio * 100).toFixed(1)}%`);
            assert.ok(cell.vpRatio >= 0.99, `${label} cell ${i} viewport visibility ${(cell.vpRatio * 100).toFixed(1)}%`);
            assert.ok(hdr.ratio >= 0.99, `${label} header ${i} visibility ${(hdr.ratio * 100).toFixed(1)}%`);
            assert.ok(hdr.w >= TOUCH_MIN_PX - 0.5, `${label} header ${i} width ${hdr.w}px < 44px`);
            const expCellR = cornerRadius(Math.min(cell.w, cell.h), 0, cfg.density);
            assert.ok(
              Math.abs(cell.rInline - expCellR) <= 1.5,
              `${label} cell --r mismatch: ${cell.rInline} vs ${expCellR}`,
            );
            if (i > 0) {
              const prev = report.cellVisibilities[i - 1]!;
              const pitchX = Math.abs(cell.cx - prev.cx);
              assert.ok(pitchX >= TOUCH_MIN_PX - 0.5, `${label} col pitch ${i - 1}->${i} = ${pitchX}px < 44px`);
            }
          }

          const expCalR = cornerRadius(Math.min(report.calWidth, report.calHeight), 0, cfg.density);
          assert.ok(
            Math.abs(report.calInlineR - expCalR) <= 1.5,
            `${label} calendar --r mismatch: ${report.calInlineR} vs ${expCalR}`,
          );

          await page.keyboard.press('Escape');
          await page.waitForSelector(popupSelector, { state: 'detached' });
        }
      } finally {
        await context.close();
      }
    }
  });

  it('coarse inline Calendar fits 344 and 360px hosts cleanly and syncs horizontal scroll cue in 280, 309, and 320px hosts (LTR & RTL)', async () => {
    for (const hostW of [344, 360] as const) {
      for (const density of ['editorial', 'dense'] as const) {
        const context = await browser.newContext({
          hasTouch: true,
          viewport: { width: 430, height: 900 },
        });
        const page = await context.newPage();
        try {
          await page.goto(`${baseUrl}/?density=${density}&hostWidth=${hostW}`, { waitUntil: 'load' });
          await waitForPageReady(page, '#custom-host [data-slot="calendar"]');
          await assertCoarseMedia(page, true);

          const res = await page.evaluate(() => {
            const cal = document.querySelector<HTMLElement>('#custom-host [data-slot="calendar"]')!;
            const scrollport = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
            const spRect = scrollport.getBoundingClientRect();
            const firstRow = [...cal.querySelectorAll<HTMLButtonElement>('tbody tr:first-child td button')];
            const minCellSide = firstRow.reduce((m, b) => Math.min(m, b.getBoundingClientRect().width, b.getBoundingClientRect().height), Infinity);
            const minVis = firstRow.reduce((m, b) => {
              const r = b.getBoundingClientRect();
              const vis = Math.max(0, Math.min(r.right, spRect.right) - Math.max(r.left, spRect.left)) / r.width;
              return Math.min(m, vis);
            }, Infinity);
            return {
              overflowX: scrollport.scrollWidth - scrollport.clientWidth,
              minCellSide,
              minVis,
              hasHint: cal.querySelector('[data-slot="calendar-scroll-hint"]') !== null,
            };
          });

          assert.ok(res.overflowX <= 0.5, `${density} ${hostW}px host overflowed by ${res.overflowX}px`);
          assert.ok(res.minCellSide >= TOUCH_MIN_PX - 0.5, `${density} ${hostW}px cell shrank to ${res.minCellSide}px`);
          assert.ok(res.minVis >= 0.99, `${density} ${hostW}px visibility ${res.minVis}`);
          assert.equal(res.hasHint, false, `${density} ${hostW}px must not render scroll hint without overflow`);
        } finally {
          await context.close();
        }
      }
    }

    for (const dir of ['ltr', 'rtl'] as const) {
      for (const density of ['editorial', 'dense'] as const) {
        const context = await browser.newContext({
          hasTouch: true,
          viewport: { width: 360, height: 900 },
        });
        const page = await context.newPage();
        try {
          await page.goto(`${baseUrl}/?density=${density}&dir=${dir}&hostWidth=280&with309=1`, { waitUntil: 'load' });
          await waitForPageReady(page, '#inline-region-calendar [data-slot="calendar"]');
          await waitForPageReady(page, '#host-309 [data-slot="calendar"]');
          await waitForPageReady(page, '#host-320 [data-slot="calendar"]');
          await waitForPageReady(page, '#custom-host [data-slot="calendar"]');

          // Region host (~309px Editorial / ~316px Dense), 309px host, and 320px host:
          // overflow minimized cleanly, cue visible whenever scrollWidth > clientWidth
          for (const [sel, maxHostW, maxOverflow] of [
            ['#inline-region-calendar', density === 'editorial' ? 311 : 318, 17],
            ['#host-309', 310, 17],
            ['#host-320', 321, 6],
          ] as const) {
            const hostCheck = await page.evaluate((hostSel) => {
              const host = document.querySelector<HTMLElement>(hostSel)!;
              const cal = host.querySelector<HTMLElement>('[data-slot="calendar"]')!;
              const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
              const hint = cal.querySelector<HTMLElement>('[data-slot="calendar-scroll-hint"]');
              const sat = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
              const satRect = sat.getBoundingClientRect();
              const spRect = sp.getBoundingClientRect();
              const satVis = Math.max(0, Math.min(satRect.right, spRect.right) - Math.max(satRect.left, spRect.left)) / satRect.width;
              return {
                hostW: host.getBoundingClientRect().width,
                overflowX: sp.scrollWidth - sp.clientWidth,
                satVis,
                hasHint: hint !== null,
                hintHeight: hint?.getBoundingClientRect().height ?? 0,
                maskImage: getComputedStyle(sp).maskImage || getComputedStyle(sp).webkitMaskImage,
              };
            }, sel);

            assert.ok(hostCheck.hostW <= maxHostW, `Expected ${sel} width <= ${maxHostW}px, got ${hostCheck.hostW}px`);
            assert.ok(
              hostCheck.overflowX <= maxOverflow,
              `${density} ${dir} ${sel} overflow should be minimized (got ${hostCheck.overflowX}px)`,
            );
            assert.ok(hostCheck.satVis >= 0.6, `${density} ${dir} ${sel} Saturday should remain >=60% visible, got ${hostCheck.satVis}`);
            if (hostCheck.overflowX > 0.5) {
              assert.equal(hostCheck.hasHint, true, `${density} ${dir} ${sel} overflowing Calendar must expose scroll hint`);
              assert.ok(hostCheck.hintHeight > 0);
              // Small overflow (309/320/Region) keeps the hint with no mask over
              // the partially visible trailing digits; mask only for large overflow.
              if (hostCheck.overflowX > 20) assert.notEqual(hostCheck.maskImage, 'none');
            }
          }

          // 280px host: clear overflow -> visible hint, edge mask, and live sync on horizontal scroll
          const beforeScroll = await page.evaluate(() => {
            const cal = document.querySelector<HTMLElement>('#custom-host [data-slot="calendar"]')!;
            const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
            const hint = cal.querySelector<HTMLElement>('[data-slot="calendar-scroll-hint"]');
            const thumb = cal.querySelector<HTMLElement>('[data-slot="calendar-scroll-thumb"]');
            return {
              overflowX: sp.scrollWidth - sp.clientWidth,
              hasHint: hint !== null,
              hintH: hint?.getBoundingClientRect().height ?? 0,
              hintOpacity: hint ? parseFloat(getComputedStyle(hint).opacity) : 0,
              canLeft: hint?.getAttribute('data-can-scroll-left'),
              canRight: hint?.getAttribute('data-can-scroll-right'),
              thumbStart: thumb?.style.insetInlineStart ?? '',
              mask: getComputedStyle(sp).maskImage || getComputedStyle(sp).webkitMaskImage,
            };
          });

          assert.ok(beforeScroll.overflowX >= 20, `${density} ${dir} 280px host should overflow, got ${beforeScroll.overflowX}`);
          assert.equal(beforeScroll.hasHint, true);
          assert.ok(beforeScroll.hintH > 0 && beforeScroll.hintOpacity > 0.5);
          assert.notEqual(beforeScroll.mask, 'none');
          if (dir === 'ltr') {
            assert.equal(beforeScroll.canLeft, 'false');
            assert.equal(beforeScroll.canRight, 'true');
          } else {
            assert.equal(beforeScroll.canLeft, 'true');
            assert.equal(beforeScroll.canRight, 'false');
          }

          // Scroll to the end of the horizontal track and verify cue + Saturday visibility sync
          await page.evaluate((direction) => {
            const sp = document.querySelector<HTMLElement>('#custom-host [data-slot="calendar-scrollport"]')!;
            const max = sp.scrollWidth - sp.clientWidth;
            sp.scrollLeft = direction === 'rtl' ? -max : max;
          }, dir);

          await page.waitForFunction((direction) => {
            const hint = document.querySelector<HTMLElement>('#custom-host [data-slot="calendar-scroll-hint"]');
            if (!hint) return false;
            return direction === 'ltr'
              ? hint.getAttribute('data-can-scroll-right') === 'false' && hint.getAttribute('data-can-scroll-left') === 'true'
              : hint.getAttribute('data-can-scroll-left') === 'false' && hint.getAttribute('data-can-scroll-right') === 'true';
          }, dir);

          const afterScroll = await page.evaluate(() => {
            const cal = document.querySelector<HTMLElement>('#custom-host [data-slot="calendar"]')!;
            const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
            const spRect = sp.getBoundingClientRect();
            const sat = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
            const satRect = sat.getBoundingClientRect();
            const satVis = Math.max(0, Math.min(satRect.right, spRect.right) - Math.max(satRect.left, spRect.left)) / satRect.width;
            const thumb = cal.querySelector<HTMLElement>('[data-slot="calendar-scroll-thumb"]')!;
            return { satVis, thumbStart: thumb.style.insetInlineStart };
          });

          assert.ok(afterScroll.satVis >= 0.99, `${density} ${dir} scrolled Saturday visibility ${afterScroll.satVis}`);
          assert.notEqual(afterScroll.thumbStart, beforeScroll.thumbStart);
        } finally {
          await context.close();
        }
      }
    }
  });

  it('coarse touchscreen.tap selects exact day without neighbor theft and preserves fine-pointer 360px/900px parity', async () => {
    // 1. Coarse real touchscreen.tap ownership across adjacent cells
    {
      const context = await browser.newContext({
        hasTouch: true,
        viewport: { width: 360, height: 900 },
      });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial&hostWidth=344`, { waitUntil: 'load' });
        await waitForPageReady(page, '#custom-host [data-slot="calendar"]');
        await assertCoarseMedia(page, true);

        const targets = await page.evaluate(() => {
          const row = [...document.querySelectorAll<HTMLButtonElement>('#custom-host tbody tr:nth-child(3) td button')];
          return row.slice(4, 7).map((btn) => {
            const r = btn.getBoundingClientRect();
            return {
              label: btn.getAttribute('aria-label') ?? '',
              cx: r.left + r.width / 2,
              cy: r.top + r.height / 2,
            };
          });
        });
        assert.equal(targets.length, 3);
        assert.ok(Math.abs(targets[1]!.cx - targets[0]!.cx) >= TOUCH_MIN_PX + 1.5);
        assert.ok(Math.abs(targets[2]!.cx - targets[1]!.cx) >= TOUCH_MIN_PX + 1.5);

        for (const t of targets) {
          await page.touchscreen.tap(t.cx, t.cy);
          await page.waitForFunction((ariaLabel) => {
            const td = [...document.querySelectorAll<HTMLTableCellElement>('#custom-host tbody tr:nth-child(3) td')].find(
              (cell) => cell.querySelector('button')?.getAttribute('aria-label') === ariaLabel,
            );
            return td?.getAttribute('aria-selected') === 'true';
          }, t.label);
        }

        // Also tap Saturday inside floating DatePicker popover on 360px coarse
        const beforeDpText = (await page.locator('#region-dp').textContent())?.trim() ?? '';
        await page.touchscreen.tap(
          ...(await page.evaluate(() => {
            const r = document.getElementById('region-dp')!.getBoundingClientRect();
            return [r.left + r.width / 2, r.top + r.height / 2] as const;
          })),
        );
        await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'visible' });
        await page.waitForFunction(() => {
          const btn = document.querySelector<HTMLButtonElement>('[data-slot="date-picker-content"] tbody tr:first-child td:last-child button');
          return Boolean(btn && btn.getBoundingClientRect().width >= 43.5);
        });
        const satCenter = await page.evaluate(() => {
          const btn = document.querySelector<HTMLButtonElement>('[data-slot="date-picker-content"] tbody tr:first-child td:last-child button')!;
          const r = btn.getBoundingClientRect();
          return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: btn.getAttribute('aria-label') ?? '' };
        });
        assert.ok(satCenter.label.length > 0, 'Saturday cell must expose an aria-label');
        await page.touchscreen.tap(satCenter.x, satCenter.y);
        await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'detached' });
        const afterDpText = (await page.locator('#region-dp').textContent())?.trim() ?? '';
        assert.notEqual(afterDpText, beforeDpText, 'DatePicker display value must update after tapping Saturday');
        await page.locator('#region-dp').click();
        await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'visible' });
        const selectedSatLabel = await page.evaluate(() => {
          const td = document.querySelector<HTMLTableCellElement>('[data-slot="date-picker-content"] td[aria-selected="true"]');
          return td?.querySelector('button')?.getAttribute('aria-label') ?? '';
        });
        assert.equal(
          selectedSatLabel,
          satCenter.label,
          `DatePicker must select tapped Saturday (${satCenter.label}), got ${selectedSatLabel}`,
        );
        await page.keyboard.press('Escape');
        await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'detached' });
      } finally {
        await context.close();
      }
    }

    // 2. Fine pointer 360px & 900px parity (Editorial & Dense)
    for (const viewport of [360, 900] as const) {
      for (const density of ['editorial', 'dense'] as const) {
        const context = await browser.newContext({
          hasTouch: false,
          viewport: { width: viewport, height: 900 },
        });
        const page = await context.newPage();
        try {
          await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
          await waitForPageReady(page, '#inline-region-calendar [data-slot="calendar"]');
          await assertCoarseMedia(page, false);

          const fine = await page.evaluate(() => {
            const cal = document.querySelector<HTMLElement>('#inline-region-calendar [data-slot="calendar"]')!;
            const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
            const sat = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
            const spRect = sp.getBoundingClientRect();
            const satRect = sat.getBoundingClientRect();
            return {
              overflowX: sp.scrollWidth - sp.clientWidth,
              satVis: Math.max(0, Math.min(satRect.right, spRect.right) - Math.max(satRect.left, spRect.left)) / satRect.width,
              hasHint: cal.querySelector('[data-slot="calendar-scroll-hint"]') !== null,
            };
          });
          assert.ok(fine.overflowX <= 0.5, `Fine ${density} ${viewport}px overflowed by ${fine.overflowX}px`);
          assert.ok(fine.satVis >= 0.99, `Fine ${density} ${viewport}px Saturday visibility ${fine.satVis}`);
          assert.equal(fine.hasHint, false);
        } finally {
          await context.close();
        }
      }
    }
  });

  it('VIS-CAL-02 focus ring contour remains unclipped across 360px coarse DatePicker popover and inline Calendar', async () => {
    const context = await browser.newContext({
      hasTouch: true,
      viewport: { width: 360, height: 900 },
    });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
      await waitForPageReady(page, '#inline-region-calendar [data-slot="calendar"]');

      // Inline calendar ArrowRight -> Saturday focus ring check
      await page.locator('#inline-region-calendar tbody tr:first-child td:nth-child(6) button').focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Shift');
      await page.waitForFunction(() => {
        const sat = document.querySelector<HTMLButtonElement>('#inline-region-calendar tbody tr:first-child td:last-child button');
        return Boolean(sat && document.activeElement === sat && sat.matches(':focus-visible'));
      });

      const inlineRing = await page.evaluate(() => {
        const cal = document.querySelector<HTMLElement>('#inline-region-calendar [data-slot="calendar"]')!;
        const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
        const sat = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
        const spRect = sp.getBoundingClientRect();
        const satRect = sat.getBoundingClientRect();
        const afterCs = getComputedStyle(sat, '::after');
        const inset = parseFloat(afterCs.left) || 0;
        return {
          afterContent: afterCs.content,
          borderW: parseFloat(afterCs.borderTopWidth) || 0,
          clippedRight: satRect.right - inset - spRect.right,
          clippedLeft: spRect.left - (satRect.left + inset),
        };
      });
      assert.ok(inlineRing.afterContent !== 'none' && inlineRing.borderW >= 2);
      assert.ok(inlineRing.clippedRight <= 0.5 && inlineRing.clippedLeft <= 0.5);

      // Floating DatePicker popover ArrowRight -> Saturday focus ring check
      await page.locator('#region-dp').click();
      await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'visible' });
      await page.locator('[data-slot="date-picker-content"] tbody tr:first-child td:nth-child(6) button').focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Shift');
      await page.waitForFunction(() => {
        const sat = document.querySelector<HTMLButtonElement>('[data-slot="date-picker-content"] tbody tr:first-child td:last-child button');
        return Boolean(sat && document.activeElement === sat && sat.matches(':focus-visible'));
      });

      const popupRing = await page.evaluate(() => {
        const cal = document.querySelector<HTMLElement>('[data-slot="date-picker-content"] [data-slot="calendar"]')!;
        const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
        const sat = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
        const spRect = sp.getBoundingClientRect();
        const satRect = sat.getBoundingClientRect();
        const afterCs = getComputedStyle(sat, '::after');
        const inset = parseFloat(afterCs.left) || 0;
        return {
          afterContent: afterCs.content,
          borderW: parseFloat(afterCs.borderTopWidth) || 0,
          clippedRight: satRect.right - inset - spRect.right,
          clippedLeft: spRect.left - (satRect.left + inset),
        };
      });
      assert.ok(popupRing.afterContent !== 'none' && popupRing.borderW >= 2);
      assert.ok(popupRing.clippedRight <= 0.5 && popupRing.clippedLeft <= 0.5);
    } finally {
      await context.close();
    }
  });

  it('VIS-CAL-01 stress: wide weekday font cannot expand grid or overlap headers; 309 shows both trailing digits without mask (LTR & RTL)', async () => {
    for (const dir of ['rtl', 'ltr'] as const) {
      const context = await browser.newContext({
        hasTouch: true,
        viewport: { width: 360, height: 1000 },
      });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial&dir=${dir}&with309=1`, { waitUntil: 'load' });
        await waitForPageReady(page, '#region-dp');
        await assertCoarseMedia(page, true);
        const failures: string[] = [];
        type StressedMeasure = {
          tableW: number;
          overflow: number;
          hint: boolean;
          pitches: number[];
          minSide: number;
          mask: string;
          spLeft: number;
          spRight: number;
          headerGlyphs: Array<{ text: string; left: number; right: number }>;
          headerLabels: string[];
          twoDigit: { text: string; left: number; right: number } | null;
        };
        const measureStressed = async (scopeSel: string) =>
          page.evaluate(
            (sel: string) => {
              const cal = document.querySelector<HTMLElement>(sel + ' [data-slot="calendar"]')!;
              const ths = Array.from(cal.querySelectorAll<HTMLElement>('th'));
              // Deterministic wide-font stress: th min-content far beyond the 44px column.
              ths.forEach((th) => {
                th.style.fontFamily = "'DejaVu Sans', sans-serif";
                th.style.fontSize = '30px';
              });
              return new Promise<StressedMeasure>((resolve) =>
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => {
                    const sp = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
                    const tbl = cal.querySelector<HTMLElement>('table[role="grid"]')!;
                    const row = Array.from(
                      cal.querySelectorAll<HTMLButtonElement>('tbody tr:first-child td button'),
                    );
                    const centers = row.map((b) => {
                      const br = b.getBoundingClientRect();
                      return br.left + br.width / 2;
                    });
                    const pitches: number[] = [];
                    for (let i = 1; i < centers.length; i++) pitches.push(Math.abs(centers[i]! - centers[i - 1]!));
                    const spRect = sp.getBoundingClientRect();
                    const textRangeOf = (el: HTMLElement) => {
                      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
                      const n = walker.nextNode() as Text | null;
                      if (!n) return { text: '', left: 0, right: 0 };
                      const r = document.createRange();
                      r.selectNodeContents(n);
                      const gr = r.getBoundingClientRect();
                      return { text: n.nodeValue || '', left: gr.left, right: gr.right };
                    };
                    const twoBtn = Array.from(
                      cal.querySelectorAll<HTMLButtonElement>('tbody tr td:last-child button'),
                    ).find((b) => (b.textContent || '').trim().length >= 2);
                    const tg = twoBtn ? textRangeOf(twoBtn) : null;
                    const twoDigit =
                      tg && tg.text.trim().length >= 2 ? { text: tg.text, left: tg.left, right: tg.right } : null;
                    resolve({
                      tableW: tbl.getBoundingClientRect().width,
                      overflow: sp.scrollWidth - sp.clientWidth,
                      hint: cal.querySelector('[data-slot="calendar-scroll-hint"]') !== null,
                      pitches,
                      minSide: Math.min(...row.map((b) => Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height))),
                      mask: getComputedStyle(sp).maskImage || 'none',
                      spLeft: spRect.left,
                      spRight: spRect.right,
                      headerGlyphs: ths.map((th) => textRangeOf(th)),
                      headerLabels: ths.map((th) => th.getAttribute('aria-label') || ''),
                      twoDigit,
                    });
                  }),
                ),
              );
            },
            scopeSel,
          );
        const settlePopup = async () => {
          await page.evaluate(async () => {
            await document.fonts.ready;
            await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
          });
        };
        const checkFixedGrid = (label: string, m: StressedMeasure) => {
          if (Math.abs(m.tableW - 322) > 0.5) failures.push(`${label} tableW ${m.tableW.toFixed(2)} != 322 under wide-font stress`);
          if (!m.pitches.every((p: number) => Math.abs(p - 46) <= 0.5)) failures.push(`${label} pitches ${m.pitches.join(',')} != 46`);
          if (!(m.minSide >= 43.5)) failures.push(`${label} minSide ${m.minSide} < 43.5`);
          const sortedHeaders = [...m.headerGlyphs].sort((a, b) => a.left - b.left);
          for (let i = 1; i < sortedHeaders.length; i++) {
            const prev = sortedHeaders[i - 1]!;
            const cur = sortedHeaders[i]!;
            if (cur.left < prev.right - 0.01)
              failures.push(
                `${label} header glyphs overlap under stress: '${prev.text}' [${prev.left.toFixed(2)},${prev.right.toFixed(2)}] vs '${cur.text}' [${cur.left.toFixed(2)},${cur.right.toFixed(2)}]`,
              );
          }
          sortedHeaders.forEach((g) => {
            if (g.right - g.left > 46.5) failures.push(`${label} header glyph '${g.text}' width ${(g.right - g.left).toFixed(2)}px > column 46px`);
          });
          m.headerLabels.forEach((full, i) => {
            if (!full || full === m.headerGlyphs[i]!.text)
              failures.push(`${label} header ${i} full accessible name missing (visible='${m.headerGlyphs[i]!.text}', aria='${full}')`);
          });
        };

        await page.locator('#region-dp').click();
        await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'visible' });
        await settlePopup();
        const dp = await measureStressed('[data-slot="date-picker-content"]');
        checkFixedGrid('DP', dp);
        if (!(dp.overflow <= 0.5)) failures.push(`DP overflow ${dp.overflow}px > 0.5 under wide-font stress (tableW ${dp.tableW})`);
        await page.keyboard.press('Escape');
        await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'detached' });

        await page.locator('#region-drp').click();
        await page.waitForSelector('[data-slot="date-range-picker-content"]', { state: 'visible' });
        await settlePopup();
        const drp = await measureStressed('[data-slot="date-range-picker-content"]');
        checkFixedGrid('DRP', drp);
        if (!(drp.overflow <= 0.5)) failures.push(`DRP overflow ${drp.overflow}px > 0.5 under wide-font stress (tableW ${drp.tableW})`);
        await page.keyboard.press('Escape');
        await page.waitForSelector('[data-slot="date-range-picker-content"]', { state: 'detached' });

        const inl = await measureStressed('#host-309');
        checkFixedGrid('309', inl);
        if (!inl.hint) failures.push('309 scroll hint missing under stress');
        if (!(inl.overflow > 0.5 && inl.overflow <= 17)) failures.push(`309 overflow ${inl.overflow}px outside (0.5, 17] under stress`);
        // At 309 the trailing column is only partially scrolled off: keep the
        // independent scroll hint, but no edge mask over the visible digits.
        if (inl.mask !== 'none')
          failures.push(`309 mask must be absent so both trailing digits stay opaque (mask='${inl.mask}')`);
        const td = inl.twoDigit;
        if (!td) {
          failures.push('309 two-digit trailing date button not found');
        } else if (dir === 'ltr') {
          if (!(td.left >= inl.spLeft + 0.5 && td.right <= inl.spRight + 2))
            failures.push(`309 LTR two-digit '${td.text}' both digits must be readable (<=2px viewport-edge clip, no mask): glyph [${td.left.toFixed(2)},${td.right.toFixed(2)}] scrollport [${inl.spLeft.toFixed(2)},${inl.spRight.toFixed(2)}]`);
        } else {
          if (!(td.right <= inl.spRight - 0.5 && td.left >= inl.spLeft - 2))
            failures.push(`309 RTL two-digit '${td.text}' both digits must be readable (<=2px viewport-edge clip, no mask): glyph [${td.left.toFixed(2)},${td.right.toFixed(2)}] scrollport [${inl.spLeft.toFixed(2)},${inl.spRight.toFixed(2)}]`);
        }
        assert.deepEqual(failures, [], failures.join(' | '));
      } finally {
        await context.close();
      }
    }
  });
});
