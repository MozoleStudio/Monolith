import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  Calendar,
  DatePicker,
  DateRangePicker,
  Dialog,
  DialogContent,
  DialogTrigger,
  MonolithProvider,
  Region,
} from './src/index.ts';

function DatesQaStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const [date, setDate] = useState<Date | null>(new Date(2026, 4, 15));
  const [range, setRange] = useState<{ start: Date | null; end: Date | null }>({
    start: new Date(2026, 4, 10),
    end: new Date(2026, 4, 20),
  });
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density={density}>
      <Region>
        <div id="standalone-pickers" style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
          <DatePicker
            id="standalone-dp"
            value={date}
            onChange={setDate}
            aria-label="Standalone date"
          />
          <DateRangePicker
            id="standalone-drp"
            value={range}
            onChange={setRange}
            aria-label="Standalone range"
          />
        </div>

        <div id="narrow-picker-host" style={{ width: 160, maxWidth: '100%' }}>
          <DateRangePicker
            id="clamped-drp"
            value={range}
            onChange={setRange}
            aria-label="Clamped range"
          />
        </div>

        <div id="dialog-picker-host">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger render={<Button id="open-dialog-btn">Open Modal</Button>} />
            <DialogContent title="Schedule" description="Choose date">
              <div style={{ paddingTop: 120 }}>
                <DatePicker
                  id="dialog-dp"
                  value={date}
                  onChange={setDate}
                  aria-label="Dialog date"
                />
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div id="inline-calendar-host">
          <Calendar
            mode="single"
            selected={date}
            onSelect={setDate}
            defaultMonth={new Date(2026, 4, 1)}
          />
        </div>
      </Region>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<DatesQaStage />);
`;

describe('DatePicker, DateRangePicker, and inline Calendar layout', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'date-pickers-and-calendar-harness.tsx' }),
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

  it('DATE-01: DatePicker and DateRangePicker clamp Popover.Popup vertically on 360x380 viewports (standalone and inside Dialog) with focused Previous month visible', async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 380 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#standalone-dp', { state: 'visible' });

      for (const [triggerSel, popupSlot] of [
        ['#standalone-dp', 'date-picker-content'],
        ['#standalone-drp', 'date-range-picker-content'],
      ] as const) {
        await page.locator(triggerSel).click();
        const popup = page.locator(`[data-slot="${popupSlot}"]`);
        await popup.waitFor({ state: 'visible' });
        await page.waitForTimeout(220);

        const metrics = await page.evaluate((slot) => {
          const pop = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;
          const prev = pop.querySelector<HTMLButtonElement>('button[aria-label="Previous month"]')!;
          const pr = pop.getBoundingClientRect();
          const prevR = prev.getBoundingClientRect();
          const cs = getComputedStyle(pop);
          return {
            top: pr.top,
            bottom: pr.bottom,
            height: pr.height,
            scrollHeight: pop.scrollHeight,
            clientHeight: pop.clientHeight,
            overflowY: cs.overflowY,
            prevTop: prevR.top,
            prevBottom: prevR.bottom,
          };
        }, popupSlot);

        assert.ok(metrics.top >= 0, `${popupSlot} overflowed top: ${metrics.top}`);
        assert.ok(metrics.bottom <= 380.5, `${popupSlot} overflowed bottom at 380px: ${metrics.bottom}`);
        assert.ok(
          metrics.prevTop >= 0 && metrics.prevBottom <= 380.5,
          `${popupSlot} Previous month outside viewport: [${metrics.prevTop}, ${metrics.prevBottom}]`,
        );
        assert.ok(
          metrics.overflowY === 'auto' || metrics.overflowY === 'scroll',
          `${popupSlot} must be scrollable vertically (overflowY=${metrics.overflowY})`,
        );

        await page.keyboard.press('Escape');
        await page.waitForTimeout(160);
      }

      // Inside Dialog at 360x380
      await page.click('#open-dialog-btn');
      await page.waitForSelector('#dialog-dp', { state: 'visible' });
      await page.locator('#dialog-dp').scrollIntoViewIfNeeded();
      await page.click('#dialog-dp');
      const modalPopup = page.locator('[data-slot="date-picker-content"]').last();
      await modalPopup.waitFor({ state: 'visible' });
      await page.waitForTimeout(220);

      const modalMetrics = await page.evaluate(() => {
        const pops = [...document.querySelectorAll<HTMLElement>('[data-slot="date-picker-content"]')];
        const pop = pops[pops.length - 1]!;
        const prev = pop.querySelector<HTMLButtonElement>('button[aria-label="Previous month"]')!;
        const pr = pop.getBoundingClientRect();
        const prevR = prev.getBoundingClientRect();
        return {
          top: pr.top,
          bottom: pr.bottom,
          prevTop: prevR.top,
          prevBottom: prevR.bottom,
        };
      });

      assert.ok(
        modalMetrics.top >= 0 && modalMetrics.bottom <= 380.5,
        `Dialog DatePicker popup outside 380px viewport: [${modalMetrics.top}, ${modalMetrics.bottom}]`,
      );
      assert.ok(
        modalMetrics.prevTop >= 0 && modalMetrics.prevBottom <= 380.5,
        `Dialog DatePicker Previous month outside viewport: [${modalMetrics.prevTop}, ${modalMetrics.prevBottom}]`,
      );
    } finally {
      await context.close();
    }
  });

  it('DATE-02: standalone DatePicker (>=22ch) and DateRangePicker (>=28ch) do not shrink-wrap below ch reservations while clamping cleanly in narrow hosts', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.waitForSelector('#standalone-dp', { state: 'visible' });

        const report = await page.evaluate(() => {
          const measureCh = (el: HTMLElement, chCount: number) => {
            const probe = document.createElement('span');
            probe.style.width = `${chCount}ch`;
            probe.style.position = 'absolute';
            probe.style.visibility = 'hidden';
            el.append(probe);
            const px = probe.getBoundingClientRect().width;
            probe.remove();
            return px;
          };

          const dpRoot = document.querySelector<HTMLElement>('[data-slot="date-picker"]:has(#standalone-dp)')!;
          const drpRoot = document.querySelector<HTMLElement>('[data-slot="date-range-picker"]:has(#standalone-drp)')!;
          const clampedRoot = document.querySelector<HTMLElement>('#narrow-picker-host [data-slot="date-range-picker"]')!;
          const narrowHost = document.getElementById('narrow-picker-host')!;

          return {
            dpWidth: dpRoot.getBoundingClientRect().width,
            dpMin22Ch: measureCh(dpRoot, 22),
            drpWidth: drpRoot.getBoundingClientRect().width,
            drpMin28Ch: measureCh(drpRoot, 28),
            clampedWidth: clampedRoot.getBoundingClientRect().width,
            narrowHostWidth: narrowHost.getBoundingClientRect().width,
          };
        });

        assert.ok(
          report.dpWidth >= report.dpMin22Ch - 0.5,
          `${density} standalone DatePicker width ${report.dpWidth.toFixed(1)}px < 22ch (${report.dpMin22Ch.toFixed(1)}px)`,
        );
        assert.ok(
          report.drpWidth >= report.drpMin28Ch - 0.5,
          `${density} standalone DateRangePicker width ${report.drpWidth.toFixed(1)}px < 28ch (${report.drpMin28Ch.toFixed(1)}px)`,
        );
        assert.ok(
          report.clampedWidth <= report.narrowHostWidth + 0.5,
          `${density} DateRangePicker overflowed 160px host (${report.clampedWidth.toFixed(1)}px > ${report.narrowHostWidth.toFixed(1)}px)`,
        );
      } finally {
        await context.close();
      }
    }
  });

  it('VIS-CAL-01 & VIS-CAL-02: inline Editorial Calendar fits all 7 columns inside 360px Region without clipping Saturday or focus contour, while preserving 44px coarse targets', async () => {
    // 1. 360px Fine Editorial: Saturday 100% visible + zero clipped focus contour
    {
      const context = await browser.newContext({ hasTouch: false, viewport: { width: 360, height: 900 } });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#inline-calendar-host [data-slot="calendar"]', { state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        // Keyboard-focus Friday cell, then ArrowRight onto Saturday and wait deterministically for :focus-visible
        await page.keyboard.press('Tab');
        const fridayBtn = page.locator('#inline-calendar-host tbody tr:first-child td:nth-child(6) button');
        await fridayBtn.focus();
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Shift');
        await page.waitForFunction(() => {
          const sat = document.querySelector<HTMLButtonElement>(
            '#inline-calendar-host tbody tr:first-child td:last-child button',
          );
          return Boolean(sat && document.activeElement === sat && sat.matches(':focus-visible'));
        });

        const check = await page.evaluate(() => {
          const cal = document.querySelector<HTMLElement>('#inline-calendar-host [data-slot="calendar"]')!;
          const scrollport = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
          const sat = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
          const calRect = cal.getBoundingClientRect();
          const spRect = scrollport.getBoundingClientRect();
          const satRect = sat.getBoundingClientRect();
          const afterCs = getComputedStyle(sat, '::after');
          const afterInset = parseFloat(afterCs.left) || 0;
          const afterRight = satRect.right - afterInset;
          const calInlineR = parseFloat(cal.style.getPropertyValue('--r'));
          const satInlineR = parseFloat(sat.style.getPropertyValue('--r'));

          return {
            docOverflow: document.documentElement.scrollWidth - window.innerWidth,
            scrollportOverflowX: scrollport.scrollWidth - scrollport.clientWidth,
            satRightOverflow: satRect.right - spRect.right,
            satVisibleRatio: Math.max(0, Math.min(satRect.right, spRect.right) - Math.max(satRect.left, spRect.left)) / satRect.width,
            afterContent: afterCs.content,
            afterBorderW: parseFloat(afterCs.borderTopWidth) || 0,
            afterClippedRight: afterRight - spRect.right,
            calW: calRect.width,
            calH: calRect.height,
            calInlineR,
            satW: satRect.width,
            satH: satRect.height,
            satInlineR,
          };
        });

        assert.ok(check.docOverflow <= 0.5, `360px fine Calendar caused doc overflow ${check.docOverflow}px`);
        assert.ok(
          check.scrollportOverflowX <= 0.5,
          `360px fine Editorial Calendar scrollport overflowed by ${check.scrollportOverflowX.toFixed(1)}px`,
        );
        assert.ok(
          check.satVisibleRatio >= 0.99,
          `Saturday cell visibility was ${(check.satVisibleRatio * 100).toFixed(1)}% (expected 100%)`,
        );
        assert.ok(
          check.afterContent !== 'none' && check.afterBorderW >= 2,
          `Saturday cell must render >=2px ::after focus contour (content=${check.afterContent}, borderW=${check.afterBorderW})`,
        );
        assert.ok(
          check.afterClippedRight <= 0.5,
          `Saturday focus contour clipped on right by ${check.afterClippedRight.toFixed(2)}px`,
        );

        const expCalR = cornerRadius(Math.min(check.calW, check.calH), 0, 'editorial');
        const expSatR = cornerRadius(Math.min(check.satW, check.satH), 0, 'editorial');
        assert.ok(Math.abs(check.calInlineR - expCalR) <= 1.5, `Calendar --r mismatch: ${check.calInlineR} vs ${expCalR}`);
        assert.ok(Math.abs(check.satInlineR - expSatR) <= 1.5, `Day button --r mismatch: ${check.satInlineR} vs ${expSatR}`);
      } finally {
        await context.close();
      }
    }

    // 2. 360px Coarse Editorial: strictly preserves >=44px day touch targets and unclipped inset focus contour
    {
      const context = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 900 } });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#inline-calendar-host [data-slot="calendar"]', { state: 'visible' });

        await page.keyboard.press('Tab');
        const sat = page.locator('#inline-calendar-host tbody tr:first-child td:last-child button');
        await sat.focus();
        await page.keyboard.press('Shift');
        await page.waitForFunction(() => {
          const satEl = document.querySelector<HTMLButtonElement>(
            '#inline-calendar-host tbody tr:first-child td:last-child button',
          );
          return Boolean(satEl && document.activeElement === satEl && satEl.matches(':focus-visible'));
        });

        const coarse = await page.evaluate(() => {
          const cal = document.querySelector<HTMLElement>('#inline-calendar-host [data-slot="calendar"]')!;
          const scrollport = cal.querySelector<HTMLElement>('table[role="grid"]')!.parentElement!;
          const spRect = scrollport.getBoundingClientRect();
          const days = [...cal.querySelectorAll<HTMLButtonElement>('tbody td button')];
          const minSide = days.reduce((min, b) => {
            const r = b.getBoundingClientRect();
            return Math.min(min, r.width, r.height);
          }, Infinity);
          const satEl = cal.querySelector<HTMLButtonElement>('tbody tr:first-child td:last-child button')!;
          const satRect = satEl.getBoundingClientRect();
          const afterCs = getComputedStyle(satEl, '::after');
          const afterInset = parseFloat(afterCs.left) || 0;
          return {
            minSide,
            satClass: satEl.className,
            afterClippedRight: satRect.right - afterInset - spRect.right,
          };
        });

        assert.ok(coarse.minSide >= 43.5, `Coarse Calendar day button shrank below 44px: ${coarse.minSide}px`);
        assert.ok(coarse.satClass.includes('pointer-coarse:min-w-[var(--touch-min)]'));
        assert.ok(coarse.satClass.includes('pointer-coarse:min-h-[var(--touch-min)]'));
        assert.ok(coarse.afterClippedRight <= 0.5, `Coarse Saturday focus ring clipped by ${coarse.afterClippedRight}px`);
      } finally {
        await context.close();
      }
    }
  });
});
