import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { inflateSync } from 'node:zlib';
import type { Browser, Page } from 'playwright';
import { CONTROL_HEIGHTS, GAMMA, ROW_HEIGHTS, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CommandPalette, MonolithProvider } from './src/index.ts';

const ITEMS = [
  { id: 'cmd-1', label: 'Create Deployment', shortcut: ['G', 'D'] },
  { id: 'cmd-2', label: 'Inspect Metrics' },
  { id: 'cmd-3', label: 'Restart Workers' },
  { id: 'cmd-4', label: 'Open Audit Log' },
];

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const theme = (params.get('theme') === 'light' ? 'light' : 'dark') as 'dark' | 'light';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const [open, setOpen] = useState(params.get('open') === '1');
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <div dir={dir}>
      <MonolithProvider theme={theme} density={density}>
        <div style={{ padding: 24 }}>
          <button id="open-cmd" type="button" onClick={() => setOpen(true)}>
            Open Command Palette
          </button>
          <div id="selected-log" data-selected={JSON.stringify(selected)}>
            {selected.join(',')}
          </div>
          <CommandPalette
            open={open}
            onOpenChange={setOpen}
            closeOnSelect={false}
            items={ITEMS}
            onSelect={(item) => setSelected((prev) => [...prev, item.id])}
          />
        </div>
      </MonolithProvider>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

interface DecodedPng {
  width: number;
  height: number;
  rgba: Uint8Array;
}

function decodePngRgba(buf: Buffer): DecodedPng {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (let i = 0; i < sig.length; i++) {
    assert.equal(buf[i], sig[i], 'Invalid PNG signature');
  }
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks: Buffer[] = [];
  while (offset < buf.length) {
    const len = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buf.subarray(offset + 8, offset + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8]!;
      colorType = data[9]!;
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }
  assert.equal(bitDepth, 8, 'Expected 8-bit PNG');
  assert.ok(colorType === 6 || colorType === 2, `Expected RGB/RGBA PNG, got ${colorType}`);
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idatChunks));
  const recon = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    const rowStart = y * (stride + 1) + 1;
    const outStart = y * stride;
    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x]!;
      const left = x >= bpp ? recon[outStart + x - bpp]! : 0;
      const up = y > 0 ? recon[outStart - stride + x]! : 0;
      const upLeft = y > 0 && x >= bpp ? recon[outStart - stride + x - bpp]! : 0;
      let decoded = val;
      if (filter === 1) decoded = (val + left) & 0xff;
      else if (filter === 2) decoded = (val + up) & 0xff;
      else if (filter === 3) decoded = (val + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        const pr = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        decoded = (val + pr) & 0xff;
      }
      recon[outStart + x] = decoded;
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

function parseCssColor(colorStr: string): [number, number, number] {
  const m = colorStr.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  throw new Error(`Unsupported computed color format: ${colorStr}`);
}

function hasAccentPixelNear(
  img: DecodedPng,
  cx: number,
  cy: number,
  radiusPx: number,
  accentRgb: [number, number, number],
  maxDist = 48,
): boolean {
  const x0 = Math.max(0, Math.floor(cx - radiusPx));
  const x1 = Math.min(img.width - 1, Math.ceil(cx + radiusPx));
  const y0 = Math.max(0, Math.floor(cy - radiusPx));
  const y1 = Math.min(img.height - 1, Math.ceil(cy + radiusPx));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * img.width + x) * 4;
      const a = img.rgba[idx + 3]!;
      if (a < 180) continue;
      const dr = img.rgba[idx]! - accentRgb[0];
      const dg = img.rgba[idx + 1]! - accentRgb[1];
      const db = img.rgba[idx + 2]! - accentRgb[2];
      if (Math.hypot(dr, dg, db) <= maxDist) return true;
    }
  }
  return false;
}

async function openPalette(page: Page) {
  await page.locator('#open-cmd').click();
  const input = page.locator('[data-slot="command-palette-input"]');
  await input.waitFor({ state: 'visible' });
  await input.focus();
  await page.keyboard.press('Shift');
  await page.waitForTimeout(260);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

describe('CommandPalette CMD-01 focus ring geometry & CMD-03 coarse touch pitch', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'command-palette-geometry-and-touch-harness.tsx' }),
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

  it('CMD-01: search focus contour is curved superellipse inset clear of popup corner clipping with zero square junctions', async () => {
    const configs = [
      { density: 'editorial', theme: 'dark', width: 1280, height: 800, dir: 'ltr' },
      { density: 'dense', theme: 'dark', width: 1280, height: 800, dir: 'ltr' },
      { density: 'editorial', theme: 'light', width: 360, height: 800, dir: 'rtl' },
    ] as const;

    for (const cfg of configs) {
      const ctx = await browser.newContext({
        viewport: { width: cfg.width, height: cfg.height },
        deviceScaleFactor: 1,
      });
      const page = await ctx.newPage();
      try {
        await page.goto(
          `${baseUrl}/?density=${cfg.density}&theme=${cfg.theme}&dir=${cfg.dir}`,
          { waitUntil: 'load' },
        );
        await openPalette(page);

        const metrics = await page.evaluate(() => {
          const popup = document.querySelector<HTMLElement>('[data-slot="command-palette"]')!;
          const input = document.querySelector<HTMLElement>('[data-slot="command-palette-input"]')!;
          const wrapper = input.parentElement!;

          const probeColor = document.createElement('span');
          probeColor.style.color = 'var(--accent-focus)';
          popup.appendChild(probeColor);
          const resolvedAccent = getComputedStyle(probeColor).color;
          probeColor.remove();

          const readRing = (node: HTMLElement) => {
            const cs = getComputedStyle(node);
            const ow = parseFloat(cs.outlineWidth) || 0;
            const hasOutline = cs.outlineStyle !== 'none' && ow >= 2;
            const after = getComputedStyle(node, '::after');
            const bw = parseFloat(after.borderTopWidth) || 0;
            const op = parseFloat(after.opacity);
            const hasAfter =
              after.content !== 'none' &&
              after.borderTopStyle !== 'none' &&
              bw >= 2 &&
              (Number.isNaN(op) || op > 0.5);
            return {
              hasOutline,
              outlineWidth: ow,
              outlineOffset: parseFloat(cs.outlineOffset) || 0,
              hasAfter,
              afterBorderWidth: bw,
              afterBorderRadius: parseFloat(after.borderTopLeftRadius) || 0,
              // Superellipse contour is verified via rendered corner pixels below;
              // CSSStyleDeclaration.cornerShape is not reliably exposed across Chromium builds.
              afterInsetTop: parseFloat(after.top) || 0,
              rect: node.getBoundingClientRect(),
            };
          };

          const popupRect = popup.getBoundingClientRect();
          const popupCs = getComputedStyle(popup);
          const popupR = parseFloat(popup.style.getPropertyValue('--r')) || parseFloat(popupCs.borderTopLeftRadius) || 0;
          const wrapperR = parseFloat(wrapper.style.getPropertyValue('--r')) || 0;

          return {
            focusVisible: input.matches(':focus-visible'),
            resolvedAccent,
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            popup: {
              left: popupRect.left,
              top: popupRect.top,
              right: popupRect.right,
              bottom: popupRect.bottom,
              width: popupRect.width,
              height: popupRect.height,
              r: popupR,
              borderLeft: parseFloat(popupCs.borderLeftWidth) || 0,
              borderTop: parseFloat(popupCs.borderTopWidth) || 0,
            },
            inputRing: readRing(input),
            wrapperRing: readRing(wrapper),
            wrapperHasMonolithShape: wrapper.classList.contains('monolith-shape'),
            wrapperR,
          };
        });

        const tag = `${cfg.density}/${cfg.theme}/${cfg.width}px/${cfg.dir}`;
        assert.equal(metrics.focusVisible, true, `${tag}: input must match :focus-visible`);
        assert.ok(metrics.overflowX <= 1, `${tag}: horizontal overflow ${metrics.overflowX}px`);

        // Must satisfy [A11Y-08] AND draw the curved superellipse contour (never rectangular outline on unrounded header)
        const usesWrapperAfter = metrics.wrapperRing.hasAfter && !metrics.wrapperRing.hasOutline && !metrics.inputRing.hasOutline;
        assert.equal(
          usesWrapperAfter,
          true,
          `${tag}: search focus ring must render via curved ::after border (not rectangular outline): ${JSON.stringify(metrics)}`,
        );
        assert.equal(metrics.wrapperHasMonolithShape, true, `${tag}: search wrapper must carry .monolith-shape`);
        assert.ok(metrics.wrapperR > 0, `${tag}: search wrapper must publish inline --r > 0`);
        assert.ok(
          metrics.wrapperRing.afterBorderRadius >= 4,
          `${tag}: focus ring ::after border-radius must follow superellipse curve, got ${metrics.wrapperRing.afterBorderRadius}px`,
        );

        // Ring must sit strictly inside the popup's top-left/top-right corner clearance zone (never clipped by popup overflow-hidden)
        const wr = metrics.wrapperRing.rect;
        const insetFromPopupLeft = wr.left - metrics.popup.left - metrics.popup.borderLeft;
        const insetFromPopupRight = metrics.popup.right - wr.right - metrics.popup.borderLeft;
        const insetFromPopupTop = wr.top - metrics.popup.top - metrics.popup.borderTop;
        const dClear = metrics.popup.r * (1 - Math.pow(2, -1 / 3));
        assert.ok(
          insetFromPopupLeft >= dClear && insetFromPopupRight >= dClear && insetFromPopupTop >= dClear,
          `${tag}: search focus ring inset (${insetFromPopupLeft.toFixed(1)}, ${insetFromPopupTop.toFixed(1)}, ${insetFromPopupRight.toFixed(1)}) must clear popup corner d_clear=${dClear.toFixed(1)}px`,
        );

        // Live Chromium pixel verification on the rendered popup screenshot
        const pngBuf = await page.locator('[data-slot="command-palette"]').screenshot();
        const img = decodePngRgba(pngBuf);
        const accentRgb = parseCssColor(metrics.resolvedAccent);

        const relLeft = wr.left - metrics.popup.left;
        const relTop = wr.top - metrics.popup.top;
        const relRight = wr.right - metrics.popup.left;
        const relBottom = wr.bottom - metrics.popup.top;
        const ringR = metrics.wrapperRing.afterBorderRadius;
        const diagOffset = ringR * (1 - Math.pow(2, -1 / 3));

        // 1) Straight top & bottom edges of the focus contour must be painted
        assert.equal(
          hasAccentPixelNear(img, (relLeft + relRight) / 2, relTop + 1, 2, accentRgb),
          true,
          `${tag}: top straight edge of focus ring missing in Chromium pixels`,
        );
        assert.equal(
          hasAccentPixelNear(img, (relLeft + relRight) / 2, relBottom - 1, 2, accentRgb),
          true,
          `${tag}: bottom straight edge of focus ring missing in Chromium pixels`,
        );

        // 2) All 4 superellipse 45-degree corner diagonals must have live painted focus pixels (zero clipping)
        const cornerDiagonals: Array<[string, number, number]> = [
          ['top-left', relLeft + diagOffset, relTop + diagOffset],
          ['top-right', relRight - diagOffset, relTop + diagOffset],
          ['bottom-left', relLeft + diagOffset, relBottom - diagOffset],
          ['bottom-right', relRight - diagOffset, relBottom - diagOffset],
        ];
        for (const [name, px, py] of cornerDiagonals) {
          assert.equal(
            hasAccentPixelNear(img, px, py, 2, accentRgb),
            true,
            `${tag}: ${name} superellipse corner pixel at (${px.toFixed(1)}, ${py.toFixed(1)}) missing/clipped`,
          );
        }

        // 3) Outer 90-degree square vertices outside the superellipse curve must NOT have focus pixels (no sharp square junctions)
        const squareVertices: Array<[string, number, number]> = [
          ['top-left-square', relLeft + 0.5, relTop + 0.5],
          ['bottom-left-square', relLeft + 0.5, relBottom - 0.5],
        ];
        for (const [name, sx, sy] of squareVertices) {
          if (diagOffset >= 2.5) {
            assert.equal(
              hasAccentPixelNear(img, sx, sy, 0.5, accentRgb, 36),
              false,
              `${tag}: ${name} vertex (${sx.toFixed(1)}, ${sy.toFixed(1)}) painted a sharp 90deg square corner instead of superellipse`,
            );
          }
        }
      } finally {
        await ctx.close();
      }
    }
  });

  it('CMD-03: coarse pointer option pitch >= 44px and center/±18px/±21px taps hit only target command while fine pointer preserves Dense/Editorial heights', async () => {
    for (const density of ['dense', 'editorial'] as const) {
      // 1. Coarse pointer at 360px
      const coarseCtx = await browser.newContext({
        hasTouch: true,
        viewport: { width: 360, height: 800 },
      });
      const coarsePage = await coarseCtx.newPage();

      // 2. Fine pointer at 1280px
      const fineCtx = await browser.newContext({
        hasTouch: false,
        viewport: { width: 1280, height: 900 },
      });
      const finePage = await fineCtx.newPage();

      try {
        await coarsePage.goto(`${baseUrl}/?density=${density}&open=1`, { waitUntil: 'load' });
        await coarsePage.locator('[data-slot="command-palette"] [role="option"]').first().waitFor({ state: 'visible' });
        await coarsePage.waitForTimeout(260);

        const boxes = await coarsePage.locator('[data-slot="command-palette"] [role="option"]').evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return {
              id: el.id,
              top: r.top,
              left: r.left,
              width: r.width,
              height: r.height,
              cx: r.left + r.width / 2,
              cy: r.top + r.height / 2,
            };
          }),
        );
        assert.equal(boxes.length, 4, `${density}: expected 4 command options`);

        for (let i = 0; i < boxes.length; i++) {
          assert.ok(
            boxes[i]!.height >= TOUCH_MIN_PX - 0.5,
            `${density}/coarse option ${i} height ${boxes[i]!.height.toFixed(2)}px < ${TOUCH_MIN_PX}px`,
          );
          if (i + 1 < boxes.length) {
            const pitch = boxes[i + 1]!.cy - boxes[i]!.cy;
            assert.ok(
              pitch >= TOUCH_MIN_PX - 0.5,
              `${density}/coarse pitch between options ${i} and ${i + 1} is ${pitch.toFixed(2)}px < ${TOUCH_MIN_PX}px`,
            );
          }
        }

        // Real touch taps on middle options (#1 = cmd-2, #2 = cmd-3) at center and ±18px / ±21px
        const tapPlan: Array<{ idx: number; expectedId: string; dy: number }> = [
          { idx: 1, expectedId: 'cmd-2', dy: 0 },
          { idx: 1, expectedId: 'cmd-2', dy: -18 },
          { idx: 1, expectedId: 'cmd-2', dy: 18 },
          { idx: 1, expectedId: 'cmd-2', dy: -21 },
          { idx: 1, expectedId: 'cmd-2', dy: 21 },
          { idx: 2, expectedId: 'cmd-3', dy: -18 },
          { idx: 2, expectedId: 'cmd-3', dy: 18 },
        ];
        const expectedLog: string[] = [];
        for (const step of tapPlan) {
          const b = boxes[step.idx]!;
          await coarsePage.touchscreen.tap(b.cx, b.cy + step.dy);
          expectedLog.push(step.expectedId);
          const actualLog = await coarsePage.locator('#selected-log').getAttribute('data-selected');
          assert.equal(
            actualLog,
            JSON.stringify(expectedLog),
            `${density}/coarse tap on option ${step.idx} at dy=${step.dy}px triggered wrong command: ${actualLog}`,
          );
        }

        // Fine pointer preserves compact Dense/Editorial option heights
        await finePage.goto(`${baseUrl}/?density=${density}&open=1`, { waitUntil: 'load' });
        await finePage.locator('[data-slot="command-palette"] [role="option"]').first().waitFor({ state: 'visible' });
        const fineHeights = await finePage.locator('[data-slot="command-palette"] [role="option"]').evaluateAll((els) =>
          els.map((el) => el.getBoundingClientRect().height),
        );
        if (density === 'dense') {
          for (const h of fineHeights) {
            assert.ok(h >= ROW_HEIGHTS.dense && h < 36, `dense/fine option height must stay compact (<36px), got ${h.toFixed(1)}px`);
          }
        } else {
          for (const h of fineHeights) {
            assert.ok(h >= ROW_HEIGHTS.editorial && h <= CONTROL_HEIGHTS.editorial.lg, `editorial/fine single-line option height must stay single-line (<=48px), got ${h.toFixed(1)}px`);
          }
        }

        // Verify audit-geometry inVerticalStack concentric deviation <= 1.0px (well below 1.5px WARN)
        const concentricDeviations = await finePage.evaluate((gamma) => {
          const popup = document.querySelector<HTMLElement>('[data-slot="command-palette"]')!;
          const pRect = popup.getBoundingClientRect();
          const pCs = getComputedStyle(popup);
          const bLeft = parseFloat(pCs.borderLeftWidth) || 0;
          const pR = parseFloat(popup.style.getPropertyValue('--r')) || 0;
          const mp = document.documentElement.getAttribute('data-density') === 'dense' ? 20 : 60;
          const expectedR = (s0: number) => (mp * s0) / (s0 + 2 * mp);
          return [...popup.querySelectorAll<HTMLElement>('[role="option"]')].map((el) => {
            const r = el.getBoundingClientRect();
            const padLeft = Math.round(r.left - pRect.left - bLeft);
            const actualR = parseFloat(el.style.getPropertyValue('--r')) || 0;
            const s0 = Math.min(r.width, r.height);
            const stackExpected = Math.max(2, Math.min(expectedR(s0), pR - bLeft - gamma * padLeft));
            return Math.abs(actualR - stackExpected);
          });
        }, GAMMA);
        for (const dev of concentricDeviations) {
          assert.ok(dev <= 1.0, `${density}: CommandPalette option concentric deviation ${dev.toFixed(2)}px > 1.0px`);
        }
      } finally {
        await coarseCtx.close();
        await fineCtx.close();
      }
    }
  });
});
