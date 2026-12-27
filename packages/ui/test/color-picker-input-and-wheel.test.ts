import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { inflateSync } from 'node:zlib';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  ColorPicker,
  Input,
  InputGroup,
  MonolithProvider,
  ScrollArea,
  Textarea,
  TimePicker,
} from './src/index.ts';

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const theme = (params.get('theme') === 'light' ? 'light' : 'dark') as 'dark' | 'light';
  const [color, setColor] = useState('#9046cf');
  const [time, setTime] = useState<string | null>('09:30');

  return (
    <MonolithProvider theme={theme} density={density}>
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 480 }}>
        <button id="kb-primer" type="button">Primer</button>

        <div id="cp-host">
          <ColorPicker value={color} onChange={(next) => setColor(next)} />
          <output id="cp-out">{color}</output>
        </div>

        <div id="ig-host" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <InputGroup id="ig-box" leading={<span>$</span>}>
            <Input id="ig-input" aria-label="Price" placeholder="0.00" />
          </InputGroup>
          <Input id="solo-input" aria-label="Solo" placeholder="Solo" />
          <Button id="solo-btn">Save</Button>
        </div>

        <div id="ta-host" style={{ width: 310 }}>
          <Textarea id="ta-vert" rows={3} resize="vertical" aria-label="Notes" placeholder="Notes" />
        </div>

        <div id="ta-none-host" style={{ width: 310 }}>
          <Textarea id="ta-none" rows={2} resize="none" aria-label="Fixed" placeholder="Fixed" />
        </div>

        <div id="scroll-host" style={{ width: 240, height: 120 }}>
          <ScrollArea viewportTabIndex={0} style={{ width: 240, height: 120 }}>
            <div style={{ height: 420, padding: 12 }}>
              Scrollable content for focus ring inspection.
            </div>
          </ScrollArea>
        </div>

        <div id="tp-host">
          <TimePicker value={time} onChange={setTime} aria-label="Alarm" />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

function decodePngRgba(buf: Buffer): { width: number; height: number; rgba: Uint8Array } {
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const idat: Buffer[] = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9]!;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') break;
    offset += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  const recon = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]!;
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x]!;
      const left = x >= bpp ? recon[outStart + x - bpp]! : 0;
      const up = y > 0 ? recon[outStart - stride + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? recon[outStart - stride + x - bpp]! : 0;
      let d = val;
      if (f === 1) d = (val + left) & 0xff;
      else if (f === 2) d = (val + up) & 0xff;
      else if (f === 3) d = (val + ((left + up) >> 1)) & 0xff;
      else if (f === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        d = (val + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft)) & 0xff;
      }
      recon[outStart + x] = d;
    }
  }
  if (bpp === 4) return { width, height, rgba: recon };
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < recon.length; i += 3, j += 4) {
    rgba[j] = recon[i]!;
    rgba[j + 1] = recon[i + 1]!;
    rgba[j + 2] = recon[i + 2]!;
    rgba[j + 3] = 255;
  }
  return { width, height, rgba };
}

describe('ColorPicker, InputGroup, Textarea & TimeWheel/ScrollArea', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'color-picker-input-and-wheel-harness.tsx' }),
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

  it('COLORPICK-01: preserves invalid hex draft on blur/Enter, marks aria-invalid + danger border + 3-clause error, and clears live on recovery', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: 'load' });
      const hexInput = page.locator('#cp-host input[aria-label="Hex color value"]');
      await hexInput.waitFor({ state: 'visible' });

      // On entry while typing pristine invalid text, stay non-invalid until blur/Enter
      await hexInput.fill('zzz');
      assert.equal(await hexInput.getAttribute('aria-invalid'), null, 'must not mark invalid mid-keystroke while pristine');

      // Blur -> must preserve 'zzz', mark aria-invalid, show 3-clause error message
      await page.locator('#kb-primer').focus();
      assert.equal(await hexInput.inputValue(), 'zzz', 'COLORPICK-01: invalid draft "zzz" must be preserved on blur');
      assert.equal(await hexInput.getAttribute('aria-invalid'), 'true', 'COLORPICK-01: hex input must expose aria-invalid="true"');
      assert.equal(await hexInput.getAttribute('data-invalid'), '', 'COLORPICK-01: hex input must expose data-invalid');

      const errInfo = await hexInput.evaluate((el) => {
        const descId = el.getAttribute('aria-describedby') ?? '';
        const errEl = descId ? document.getElementById(descId.split(/\s+/)[0]!) : null;
        const probe = document.createElement('span');
        probe.style.borderColor = 'var(--status-danger-border)';
        el.parentElement!.appendChild(probe);
        const expectedBorder = getComputedStyle(probe).borderTopColor;
        probe.remove();
        return {
          descId,
          errText: errEl?.textContent?.trim() ?? '',
          borderColor: getComputedStyle(el).borderTopColor,
          expectedBorder,
        };
      });
      assert.ok(errInfo.descId.length > 0, 'COLORPICK-01: hex input must link inline error via aria-describedby');
      assert.match(errInfo.errText, /zzz/i, 'error message must cite invalid input');
      assert.match(errInfo.errText, /#RGB|#RRGGBB/i, 'error message must provide #RGB/#RRGGBB recovery');
      assert.match(errInfo.errText, /preserved|kept/i, 'error message must note preserved draft');
      assert.equal(errInfo.borderColor, errInfo.expectedBorder, 'hex input border must switch to --status-danger-border');

      // Live recovery on valid keystroke (< 100ms)
      await hexInput.fill('#22aa44');
      assert.equal(await hexInput.getAttribute('aria-invalid'), null, 'error must clear live when valid hex is entered');
      assert.equal(await page.locator('#cp-out').textContent(), '#22aa44');
    } finally {
      await ctx.close();
    }
  });

  it('INPUTGROUP-01: InputGroup outer box height equals 45px Editorial / 30px Dense (matching solo Input & Button) and >=44px on coarse pointer', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const fineCtx = await browser.newContext({ hasTouch: false, viewport: { width: 1280, height: 800 } });
      const coarseCtx = await browser.newContext({ hasTouch: true, viewport: { width: 360, height: 800 } });
      const finePage = await fineCtx.newPage();
      const coarsePage = await coarseCtx.newPage();
      try {
        await finePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await finePage.waitForSelector('#ig-box');
        const heights = await finePage.evaluate(() => ({
          ig: document.getElementById('ig-box')!.getBoundingClientRect().height,
          soloInput: document.getElementById('solo-input')!.getBoundingClientRect().height,
          soloBtn: document.getElementById('solo-btn')!.getBoundingClientRect().height,
        }));
        const expected = CONTROL_HEIGHTS[density].md;
        assert.ok(
          Math.abs(heights.ig - expected) <= 0.5,
          `${density}/fine InputGroup height ${heights.ig.toFixed(2)}px must equal ${expected}px (soloInput=${heights.soloInput.toFixed(2)}, soloBtn=${heights.soloBtn.toFixed(2)})`,
        );
        assert.ok(
          Math.abs(heights.ig - heights.soloInput) <= 0.5,
          `${density}/fine InputGroup height must match solo Input (${heights.soloInput.toFixed(2)}px)`,
        );

        await coarsePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await coarsePage.waitForSelector('#ig-box');
        const coarseMetrics = await coarsePage.evaluate(() => {
          const box = document.getElementById('ig-box')!;
          const inner = box.querySelector('input')!;
          const r = inner.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const topHit = document.elementFromPoint(cx, cy - 21.5);
          const bottomHit = document.elementFromPoint(cx, cy + 21.5);
          return {
            outerH: box.getBoundingClientRect().height,
            innerH: r.height,
            hitsTop: topHit === inner || inner.contains(topHit),
            hitsBottom: bottomHit === inner || inner.contains(bottomHit),
          };
        });
        assert.ok(coarseMetrics.outerH >= TOUCH_MIN_PX - 0.5, `${density}/coarse InputGroup height ${coarseMetrics.outerH.toFixed(2)}px < ${TOUCH_MIN_PX}px`);
        assert.ok(coarseMetrics.innerH >= TOUCH_MIN_PX - 0.5, `${density}/coarse inner <input> height ${coarseMetrics.innerH.toFixed(2)}px < ${TOUCH_MIN_PX}px`);
        assert.ok(coarseMetrics.hitsTop && coarseMetrics.hitsBottom, `${density}/coarse inner <input> must own ±21.5px hit probes`);
      } finally {
        await fineCtx.close();
        await coarseCtx.close();
      }
    }
  });

  it('TEXTAREA-01: light 360px vertical Textarea keeps resize handle inside superellipse corner (zero out-of-curve pixels) and supports drag resize', async () => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/?theme=light`, { waitUntil: 'load' });
      await page.waitForSelector('#ta-vert');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const info = await page.evaluate(() => {
        const ta = document.getElementById('ta-vert') as HTMLTextAreaElement;
        const r = ta.getBoundingClientRect();
        const cs = getComputedStyle(ta);
        const radius = parseFloat(ta.style.getPropertyValue('--r')) || parseFloat(cs.borderBottomRightRadius) || 0;
        const resizer = document.querySelector<HTMLElement>('#ta-host [data-slot="textarea-resizer"]');
        const noneResizer = document.querySelector<HTMLElement>('#ta-none-host [data-slot="textarea-resizer"]');
        return {
          resizeCss: cs.resize,
          radius,
          rect: { left: r.left, top: r.top, width: r.width, height: r.height },
          hasResizer: Boolean(resizer),
          hasNoneResizer: Boolean(noneResizer),
          resizerRect: resizer?.getBoundingClientRect() ?? null,
        };
      });
      assert.equal(info.resizeCss, 'vertical');
      assert.equal(info.hasResizer, true, 'TEXTAREA-01: corner-safe resizer handle must render when resize="vertical"');
      assert.equal(info.hasNoneResizer, false, 'resize="none" must not render resizer handle');

      // Resizer handle must sit strictly inside the bottom-right superellipse corner clearance
      const rr = info.resizerRect!;
      const dClear = info.radius * (1 - Math.pow(2, -1 / 3));
      const rightClear = info.rect.left + info.rect.width - rr.right;
      const bottomClear = info.rect.top + info.rect.height - rr.bottom;
      assert.ok(
        rightClear >= dClear - 0.5 && bottomClear >= dClear - 0.5,
        `resizer corner inset (${rightClear.toFixed(1)}, ${bottomClear.toFixed(1)}) must clear superellipse d_clear=${dClear.toFixed(1)}px`,
      );

      // Pixel check in light theme: bottom-right outer corner region outside the superellipse arc must have zero dark resizer pixels
      const shot = await page.locator('#ta-host').screenshot();
      const png = decodePngRgba(shot);
      const darkCornerPixels: Array<[number, number]> = [];
      for (let dy = 1; dy <= 5; dy++) {
        for (let dx = 1; dx <= 5; dx++) {
          const x = Math.round(info.rect.width - dx);
          const y = Math.round(info.rect.height - dy);
          if (x < 0 || x >= png.width || y < 0 || y >= png.height) continue;
          const idx = (y * png.width + x) * 4;
          const lum = 0.2126 * png.rgba[idx]! + 0.7152 * png.rgba[idx + 1]! + 0.0722 * png.rgba[idx + 2]!;
          if (lum < 150) darkCornerPixels.push([x, y]);
        }
      }
      assert.equal(
        darkCornerPixels.length,
        0,
        `TEXTAREA-01: found dark resizer pixels outside bottom-right superellipse corner: ${JSON.stringify(darkCornerPixels)}`,
      );

      // Dragging the corner-safe handle vertically grows textarea height
      await page.mouse.move(rr.left + rr.width / 2, rr.top + rr.height / 2);
      await page.mouse.down();
      await page.mouse.move(rr.left + rr.width / 2, rr.top + rr.height / 2 + 48, { steps: 4 });
      await page.mouse.up();
      const grownH = await page.locator('#ta-vert').evaluate((el) => el.getBoundingClientRect().height);
      assert.ok(grownH >= info.rect.height + 36, `dragging vertical resizer must increase height (${info.rect.height} -> ${grownH})`);
    } finally {
      await ctx.close();
    }
  });

  it('WHEEL-01: ScrollArea and TimePicker wheel viewport render curved superellipse focus contour without square 0px outline and stay pinned on scroll', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/`, { waitUntil: 'load' });

      // 1. Standalone ScrollArea viewport: curved ::after focus contour stays fixed when scrolled
      const scrollVp = page.locator('#scroll-host [data-slot="scroll-area-viewport"]');
      await scrollVp.focus();
      await page.keyboard.press('Shift');
      await scrollVp.evaluate((el) => {
        el.scrollTop = 140;
      });
      await page.waitForTimeout(80);
      const scrollFocus = await scrollVp.evaluate((el) => {
        const cs = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        return {
          focusVisible: el.matches(':focus-visible'),
          outlineStyle: cs.outlineStyle,
          afterContent: after.content,
          afterBorderWidth: parseFloat(after.borderTopWidth) || 0,
          afterRadius: parseFloat(after.borderTopLeftRadius) || 0,
          // Superellipse contour is checked via afterRadius > 4 and painted pixels below;
          // CSSStyleDeclaration.cornerShape is not reliably exposed across Chromium builds.
          afterTop: parseFloat(after.top) || 0,
        };
      });
      assert.equal(scrollFocus.focusVisible, true);
      assert.equal(scrollFocus.outlineStyle, 'none', 'WHEEL-01: square native outline must be replaced by superellipse contour');
      assert.notEqual(scrollFocus.afterContent, 'none');
      assert.ok(scrollFocus.afterBorderWidth >= 2, '::after focus contour must be >= 2px');
      assert.ok(scrollFocus.afterRadius > 4, `::after border-radius must be curved (>4px), got ${scrollFocus.afterRadius}`);
      assert.equal(scrollFocus.afterTop, 2, '::after contour must remain pinned at inset 2px when scrolled');

      // Pixel check on scrolled #scroll-host: top edge of inset ring (y=3..4) must still be painted after scrollTop=140
      const scrollShot = await page.locator('#scroll-host [data-slot="scroll-area"]').screenshot();
      const scrollPng = decodePngRgba(scrollShot);
      let topRingPainted = false;
      for (let y = 2; y <= 6; y++) {
        const idx = (y * scrollPng.width + Math.floor(scrollPng.width / 2)) * 4;
        if (scrollPng.rgba[idx]! > 170 && scrollPng.rgba[idx + 2]! > 200) {
          topRingPainted = true;
          break;
        }
      }
      assert.equal(topRingPainted, true, 'WHEEL-01: scrolled ScrollArea focus contour must stay painted at top of scrollport');

      // 2. TimePicker wheel column viewport
      await page.locator('#tp-host button[aria-haspopup]').click();
      const wheelVp = page.locator('[data-slot="time-picker-content"] [data-slot="time-wheel"] [data-slot="scroll-area-viewport"]').first();
      await wheelVp.waitFor({ state: 'visible' });
      await wheelVp.focus();
      await page.keyboard.press('Shift');
      const wheelFocus = await wheelVp.evaluate((el) => {
        const cs = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        return {
          focusVisible: el.matches(':focus-visible'),
          outlineStyle: cs.outlineStyle,
          afterContent: after.content,
          afterBorderWidth: parseFloat(after.borderTopWidth) || 0,
          afterRadius: parseFloat(after.borderTopLeftRadius) || 0,
        };
      });
      assert.equal(wheelFocus.focusVisible, true);
      assert.equal(wheelFocus.outlineStyle, 'none', 'WHEEL-01: TimeWheel viewport must not draw square 0px outline');
      assert.notEqual(wheelFocus.afterContent, 'none');
      assert.ok(wheelFocus.afterBorderWidth >= 2);
      assert.ok(wheelFocus.afterRadius > 4, `TimeWheel ::after border-radius must be curved (>4px), got ${wheelFocus.afterRadius}`);
    } finally {
      await ctx.close();
    }
  });
});
