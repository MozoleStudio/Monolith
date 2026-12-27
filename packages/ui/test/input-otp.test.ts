import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, PRECISION_MIN_PX, TOUCH_MIN_PX, cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Button, InputOTP, MonolithProvider, Region } from './src/index.ts';

function OtpQaStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';

  const [controlled, setControlled] = useState('603142');
  const [completed, setCompleted] = useState('');
  const [sparse, setSparse] = useState('');

  return (
    <MonolithProvider theme="dark" density={density}>
      <Region>
        <div id="otp-controlled-host" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <InputOTP
            length={6}
            value={controlled}
            onChange={setControlled}
            onComplete={setCompleted}
            name="otp-field"
            aria-label="Controlled OTP"
          />
          <output id="otp-controlled-val">{controlled}</output>
          <output id="otp-controlled-complete">{completed}</output>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button id="btn-reset" type="button" onClick={() => setControlled('')}>Reset</Button>
            <Button id="btn-external" type="button" onClick={() => setControlled('987654')}>External</Button>
          </div>
        </div>

        <div id="otp-uncontrolled-host">
          <InputOTP length={6} defaultValue="603142" aria-label="Uncontrolled OTP" />
        </div>

        <div id="otp-sparse-host">
          <InputOTP length={6} value={sparse} onChange={setSparse} aria-label="Sparse OTP" />
          <output id="otp-sparse-val">{sparse}</output>
        </div>

        <div id="otp-ultra-narrow-host" style={{ width: 250, maxWidth: '100%' }}>
          <InputOTP length={6} defaultValue="123456" aria-label="Narrow OTP" />
        </div>
      </Region>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<OtpQaStage />);
`;

describe('InputOTP slot editing and layout', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'input-otp-harness.tsx' }),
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

  it('OTP-01: controlled InputOTP preserves slot positions on Backspace/Delete, emits gapless strings, and syncs external changes', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#otp-controlled-host input[type="text"]', { state: 'visible' });

      const readSlots = (hostSel: string) =>
        page.locator(`${hostSel} input:not([type="hidden"])`).evaluateAll((els) =>
          els.map((el) => (el as HTMLInputElement).value),
        );

      const focusedIndex = (hostSel: string) =>
        page.locator(`${hostSel} input:not([type="hidden"])`).evaluateAll((els) =>
          els.findIndex((el) => el === document.activeElement),
        );

      // 1. Backspace at slot 1 of "603142" clears only slot 1 (must match uncontrolled)
      await page.locator('#otp-controlled-host input:not([type="hidden"])').nth(1).click();
      await page.keyboard.press('Backspace');

      await page.locator('#otp-uncontrolled-host input:not([type="hidden"])').nth(1).click();
      await page.keyboard.press('Backspace');

      const ctrlAfterBs = await readSlots('#otp-controlled-host');
      const unctrlAfterBs = await readSlots('#otp-uncontrolled-host');
      assert.deepEqual(
        ctrlAfterBs,
        ['6', '', '3', '1', '4', '2'],
        `Controlled Backspace at index 1 must not shift trailing digits left (got ${JSON.stringify(ctrlAfterBs)})`,
      );
      assert.deepEqual(ctrlAfterBs, unctrlAfterBs, 'Controlled and uncontrolled Backspace must match');
      assert.equal(await page.locator('#otp-controlled-val').textContent(), '63142');
      assert.equal(
        await page.locator('#otp-controlled-host input[type="hidden"][name="otp-field"]').inputValue(),
        '63142',
      );

      // 2. Typing into the cleared slot 1 fills it and fires onComplete
      await page.locator('#otp-controlled-host input:not([type="hidden"])').nth(1).click();
      await page.keyboard.type('9');
      assert.deepEqual(await readSlots('#otp-controlled-host'), ['6', '9', '3', '1', '4', '2']);
      assert.equal(await page.locator('#otp-controlled-val').textContent(), '693142');
      assert.equal(await page.locator('#otp-controlled-complete').textContent(), '693142');

      // 3. Delete at slot 2 preserves trailing digits
      await page.locator('#otp-controlled-host input:not([type="hidden"])').nth(2).click();
      await page.keyboard.press('Delete');
      assert.deepEqual(
        await readSlots('#otp-controlled-host'),
        ['6', '9', '', '1', '4', '2'],
        'Delete at slot 2 must leave slot 2 empty without shifting trailing digits',
      );
      assert.equal(await page.locator('#otp-controlled-val').textContent(), '69142');

      // 4. Backspace on an empty slot steps back and clears previous slot
      await page.locator('#otp-controlled-host input:not([type="hidden"])').nth(2).click();
      await page.keyboard.press('Backspace');
      assert.deepEqual(await readSlots('#otp-controlled-host'), ['6', '', '', '1', '4', '2']);
      assert.equal(await focusedIndex('#otp-controlled-host'), 1);
      assert.equal(await page.locator('#otp-controlled-val').textContent(), '6142');

      // 5. Programmatic parent reset ("") and external value update ("987654") sync cleanly
      await page.click('#btn-reset');
      assert.deepEqual(await readSlots('#otp-controlled-host'), ['', '', '', '', '', '']);
      assert.equal(await page.locator('#otp-controlled-val').textContent(), '');

      await page.click('#btn-external');
      assert.deepEqual(await readSlots('#otp-controlled-host'), ['9', '8', '7', '6', '5', '4']);
      assert.equal(await page.locator('#otp-controlled-val').textContent(), '987654');

      // 6. Sparse typing + middle paste preserves empty gap
      await page.locator('#otp-sparse-host input:not([type="hidden"])').nth(0).click();
      await page.keyboard.type('1');
      await page.locator('#otp-sparse-host input:not([type="hidden"])').nth(3).evaluate((el) => {
        (el as HTMLInputElement).focus();
        const dt = new DataTransfer();
        dt.setData('text/plain', '4-5');
        el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      });
      assert.deepEqual(await readSlots('#otp-sparse-host'), ['1', '', '', '4', '5', '']);
      assert.equal(await page.locator('#otp-sparse-val').textContent(), '145');
    } finally {
      await context.close();
    }
  });

  it('OTP-02: 6-slot InputOTP avoids 5+1 wrapping at 360px, preserves >=44px coarse targets and concentric --r across densities', async () => {
    const inspectHost = async (
      page: import('playwright').Page,
      hostSelector: string,
      density: 'editorial' | 'dense',
      isCoarse: boolean,
    ) => {
      const floor = isCoarse ? TOUCH_MIN_PX : PRECISION_MIN_PX;
      const reach = floor / 2 - 0.5;
      const res = await page.evaluate(
        ({ sel, reachPx }) => {
          const host = document.querySelector<HTMLElement>(sel)!;
          const group = host.querySelector<HTMLElement>('[data-slot="input-otp"]')!;
          const inputs = [...group.querySelectorAll<HTMLInputElement>('input:not([type="hidden"])')];
          const hostRect = host.getBoundingClientRect();
          const groupRect = group.getBoundingClientRect();

          const rowMap = new Map<number, number>();
          const boxes = inputs.map((el) => {
            const r = el.getBoundingClientRect();
            const rowKey = Math.round(r.top);
            rowMap.set(rowKey, (rowMap.get(rowKey) ?? 0) + 1);
            const inlineR = parseFloat(el.style.getPropertyValue('--r'));
            return {
              w: r.width,
              h: r.height,
              left: r.left,
              right: r.right,
              top: r.top,
              rAttr: inlineR,
            };
          });

          const offsets: Array<[number, number]> = [
            [-reachPx, 0],
            [reachPx, 0],
            [0, -reachPx],
            [0, reachPx],
          ];
          const misses: string[] = [];
          const cross: string[] = [];
          inputs.forEach((el, idx) => {
            el.scrollIntoView({ block: 'center', inline: 'center' });
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            for (const [dx, dy] of offsets) {
              const hit = document.elementFromPoint(cx + dx, cy + dy);
              if (hit !== el) {
                const other = hit?.closest('input');
                if (other && other !== el) cross.push(`slot ${idx} (cx=${cx.toFixed(2)} probe=${(cx + dx).toFixed(2)}, slot1.left=${other.getBoundingClientRect().left.toFixed(2)}) stolen by slot ${inputs.indexOf(other)} at (${dx},${dy})`);
                else misses.push(`slot ${idx} missed at (${dx},${dy}) hit=${hit?.tagName ?? 'null'}`);
              }
            }
          });

          return {
            docOverflow: document.documentElement.scrollWidth - window.innerWidth,
            hostWidth: hostRect.width,
            groupRightOverflow: groupRect.right - hostRect.right,
            rowCounts: [...rowMap.values()],
            boxes,
            misses,
            cross,
          };
        },
        { sel: hostSelector, reachPx: reach },
      );

      assert.ok(res.docOverflow <= 0.5, `${density}/coarse=${isCoarse} ${hostSelector} doc overflow ${res.docOverflow}px`);
      assert.ok(
        res.groupRightOverflow <= 0.5,
        `${density}/coarse=${isCoarse} ${hostSelector} overflowed host by ${res.groupRightOverflow}px`,
      );
      assert.ok(
        !res.rowCounts.includes(1),
        `${density}/coarse=${isCoarse} ${hostSelector} stranded a single slot on a row: rowCounts=${JSON.stringify(res.rowCounts)}`,
      );

      for (const b of res.boxes) {
        assert.ok(
          b.w >= floor - 0.1 && b.h >= floor - 0.1,
          `${density}/coarse=${isCoarse} ${hostSelector} slot ${b.w.toFixed(1)}x${b.h.toFixed(1)} < ${floor} (all=${JSON.stringify(res.boxes.map((x) => `${x.w.toFixed(1)}x${x.h.toFixed(1)}@${x.left.toFixed(1)}`))})`,
        );
        const s0 = Math.min(b.w, b.h);
        const expectedR = cornerRadius(s0, 0, density);
        assert.ok(
          Math.abs(b.rAttr - expectedR) <= 1.5,
          `${density}/coarse=${isCoarse} ${hostSelector} SELF_RADIUS_MISMATCH: --r=${b.rAttr.toFixed(2)} vs expected=${expectedR.toFixed(2)} for ${b.w.toFixed(1)}x${b.h.toFixed(1)}`,
        );
      }

      assert.deepEqual(res.misses, [], `${density}/coarse=${isCoarse} ${hostSelector} hit misses`);
      assert.deepEqual(res.cross, [], `${density}/coarse=${isCoarse} ${hostSelector} cross triggers`);

      return res;
    };

    // 1. 360px Editorial Fine Pointer: all 6 slots cleanly on 1 row
    {
      const ctx = await browser.newContext({ hasTouch: false, viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#otp-controlled-host input:not([type="hidden"])');
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const res = await inspectHost(page, '#otp-controlled-host', 'editorial', false);
        assert.deepEqual(res.rowCounts, [6], `360px fine editorial must keep all 6 slots on 1 row, got ${JSON.stringify(res.rowCounts)}`);
      } finally {
        await ctx.close();
      }
    }

    // 2. 360px Editorial Coarse Pointer: >=44px non-overlapping slots, no 5+1 wrap, plus 250px ultra-narrow 3+3 grouping
    {
      const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 900 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#otp-controlled-host input:not([type="hidden"])');
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await inspectHost(page, '#otp-controlled-host', 'editorial', true);
        const narrowRes = await inspectHost(page, '#otp-ultra-narrow-host', 'editorial', true);
        assert.deepEqual(
          narrowRes.rowCounts,
          [3, 3],
          `250px coarse editorial must group cleanly 3+3, got ${JSON.stringify(narrowRes.rowCounts)}`,
        );
      } finally {
        await ctx.close();
      }
    }

    // 3. 360px Dense Coarse Pointer: >=44px non-overlapping slots, matching --r, no 5+1 wrap
    {
      const ctx = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 900 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?density=dense`, { waitUntil: 'load' });
        await page.waitForSelector('#otp-controlled-host input:not([type="hidden"])');
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        await inspectHost(page, '#otp-controlled-host', 'dense', true);
      } finally {
        await ctx.close();
      }
    }

    // 4. 1280px Desktop Editorial Fine Pointer: preserves full CONTROL_HEIGHTS.editorial.lg (48px) on 1 row
    {
      const ctx = await browser.newContext({ hasTouch: false, viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#otp-controlled-host input:not([type="hidden"])');
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const res = await inspectHost(page, '#otp-controlled-host', 'editorial', false);
        assert.deepEqual(res.rowCounts, [6]);
        assert.ok(Math.abs(res.boxes[0]!.w - CONTROL_HEIGHTS.editorial.lg) <= 0.5);
      } finally {
        await ctx.close();
      }
    }
  });
});
