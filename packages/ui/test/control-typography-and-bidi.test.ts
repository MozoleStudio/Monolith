import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, INV_CUBIC_QUANTUM, M, MIN_LABEL_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Badge,
  Button,
  MonolithProvider,
  Region,
  Text,
} from './src/index.ts';
import { controlType, pinnedControl } from './src/utils/typography.ts';

function TypeRtlStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const [wrapWidth, setWrapWidth] = useState(180);

  return (
    <MonolithProvider theme="dark" density={density}>
      <Region>
        <div id="type-01-host" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <Button id="btn-xs" size="xs" variant="secondary">Save</Button>
            <Button id="btn-sm" size="sm" variant="secondary">Save</Button>
            <Button id="btn-md" size="md" variant="primary">Publish</Button>
            <Button id="btn-lg" size="lg" variant="secondary">Continue</Button>
          </div>
          <div id="wrap-box" style={{ width: wrapWidth, maxWidth: '100%' }}>
            <Button id="btn-wrap-lg" size="lg" variant="primary">
              Deploy Production Release Configuration Now
            </Button>
          </div>
          <div>
            <Button id="btn-widen" type="button" onClick={() => setWrapWidth(600)}>Widen</Button>
          </div>
        </div>

        <div id="type-02-host" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span id="ctrl-primary" className={controlType[density].primary}>Primary Control</span>
          <span id="ctrl-secondary" className={controlType[density].secondary}>Secondary Control</span>
          <span id="ctrl-pinned-sec" className={pinnedControl.denseSecondary}>Pinned 12u</span>
          <span id="ctrl-override" className={\`\${pinnedControl.denseSecondary} tracking-wider\`}>Override</span>
          <span id="ctrl-ar" lang="ar" className={controlType.dense.primary}>عربي</span>
          <span id="ctrl-ja" lang="ja" className={controlType.dense.secondary}>日本語</span>
          <Badge id="badge-sample">Status</Badge>
        </div>

        <div id="rtl-02-host" dir="rtl" lang="ar" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Text id="rtl-pct">النسبة اليوم +5,2% مقارنة بالأمس</Text>
          <Text id="rtl-grouped">الإجمالي 1 234,56 في الحساب</Text>
          <Text id="rtl-tech">التحديث 14:30:05 بتاريخ 2026-05-12 على https://monolith.mozole.studio/docs/rtl</Text>
          <Text id="rtl-already"><bdi dir="ltr">+5,2%</bdi></Text>
        </div>
      </Region>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<TypeRtlStage />);
`;

describe('Control typography, tracking, and RTL isolation', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'control-typography-and-bidi-harness.tsx' }),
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

  it('TYPE-01: single-line Button inner label spans resolve lineHeight === fontSize (leading-none) and wrapped Button switches to leading-tight', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
      const page = await context.newPage();
      try {
        await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.waitForSelector('#btn-md', { state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const singleLine = await page.evaluate(() => {
          return (['xs', 'sm', 'md', 'lg'] as const).map((sz) => {
            const btn = document.getElementById(`btn-${sz}`)!;
            const spans = [...btn.querySelectorAll<HTMLElement>('span')];
            const leafSpan = spans[spans.length - 1]!;
            const rowSpan = leafSpan.parentElement as HTMLElement;
            const bcs = getComputedStyle(btn);
            const rcs = getComputedStyle(rowSpan);
            const lcs = getComputedStyle(leafSpan);
            return {
              size: sz,
              btnHeight: btn.getBoundingClientRect().height,
              fontPx: parseFloat(lcs.fontSize),
              btnLineHeight: parseFloat(bcs.lineHeight),
              rowLineHeight: parseFloat(rcs.lineHeight),
              leafLineHeight: parseFloat(lcs.lineHeight),
            };
          });
        });

        for (const row of singleLine) {
          assert.ok(
            Math.abs(row.btnHeight - CONTROL_HEIGHTS[density][row.size]) <= 0.6,
            `${density} ${row.size} height ${row.btnHeight} != ${CONTROL_HEIGHTS[density][row.size]}`,
          );
          assert.ok(
            Math.abs(row.leafLineHeight - row.fontPx) <= 0.2,
            `${density} ${row.size} inner label lineHeight ${row.leafLineHeight}px != fontSize ${row.fontPx}px`,
          );
          assert.ok(
            Math.abs(row.rowLineHeight - row.fontPx) <= 0.2,
            `${density} ${row.size} label row lineHeight ${row.rowLineHeight}px != fontSize ${row.fontPx}px`,
          );
        }

        // Wrapped Button (even size="lg") must switch to leading-tight (~1.25 * fontSize)
        const wrapped = await page.evaluate(() => {
          const btn = document.getElementById('btn-wrap-lg')!;
          const spans = [...btn.querySelectorAll<HTMLElement>('span')];
          const leafSpan = spans[spans.length - 1]!;
          const lcs = getComputedStyle(leafSpan);
          return {
            fontPx: parseFloat(lcs.fontSize),
            leafLineHeight: parseFloat(lcs.lineHeight),
          };
        });
        assert.ok(
          Math.abs(wrapped.leafLineHeight - wrapped.fontPx * 1.25) <= 0.5,
          `${density} wrapped lg Button lineHeight ${wrapped.leafLineHeight}px expected ~${(wrapped.fontPx * 1.25).toFixed(2)}px`,
        );

        // Widening back to single line restores leading-none
        await page.click('#btn-widen');
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const unwrapped = await page.evaluate(() => {
          const btn = document.getElementById('btn-wrap-lg')!;
          const spans = [...btn.querySelectorAll<HTMLElement>('span')];
          const leafSpan = spans[spans.length - 1]!;
          const lcs = getComputedStyle(leafSpan);
          return {
            fontPx: parseFloat(lcs.fontSize),
            leafLineHeight: parseFloat(lcs.lineHeight),
          };
        });
        assert.ok(
          Math.abs(unwrapped.leafLineHeight - unwrapped.fontPx) <= 0.2,
          `${density} widened Button must restore leading-none (${unwrapped.leafLineHeight}px vs ${unwrapped.fontPx}px)`,
        );
      } finally {
        await context.close();
      }
    }
  });

  it('TYPE-02: controlType applies Bouma tracking at 12.59u (+0.00798em) and 12u (+0.01042em), lets utilities override, and respects CJK/Arabic zero tracking', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=dense`, { waitUntil: 'load' });
      await page.waitForSelector('#ctrl-primary', { state: 'visible' });

      const metrics = await page.evaluate(() => {
        const read = (id: string) => {
          const el = document.getElementById(id)!;
          const cs = getComputedStyle(el);
          return {
            fontSize: parseFloat(cs.fontSize),
            letterSpacing: cs.letterSpacing === 'normal' ? 0 : parseFloat(cs.letterSpacing),
          };
        };
        const readBadge = () => {
          const el = document.getElementById('badge-sample')!;
          const cs = getComputedStyle(el);
          const span = el.querySelector('span')!;
          const scs = getComputedStyle(span);
          const textNode = span.firstChild;
          let lineRects = 0;
          if (textNode && textNode.nodeType === Node.TEXT_NODE) {
            const range = document.createRange();
            range.selectNodeContents(textNode);
            lineRects = range.getClientRects().length;
          }
          return {
            height: el.getBoundingClientRect().height,
            fontSize: parseFloat(cs.fontSize),
            lineHeight: parseFloat(scs.lineHeight),
            lineRects,
          };
        };
        return {
          densePrimary: read('ctrl-primary'),
          denseSecondary: read('ctrl-secondary'),
          pinned12: read('ctrl-pinned-sec'),
          override: read('ctrl-override'),
          ar: read('ctrl-ar'),
          ja: read('ctrl-ja'),
          badge: readBadge(),
        };
      });

      const expected1259 = (M / 4 / 12.59 - 1) * INV_CUBIC_QUANTUM * 12.59;
      const expected12 = (M / 4 / 12 - 1) * INV_CUBIC_QUANTUM * 12;

      assert.ok(
        Math.abs(metrics.densePrimary.letterSpacing - expected1259) <= 0.015,
        `Dense primary (12.59u) letterSpacing=${metrics.densePrimary.letterSpacing.toFixed(4)}px expected ${expected1259.toFixed(4)}px`,
      );
      assert.ok(
        Math.abs(metrics.denseSecondary.letterSpacing - expected12) <= 0.015,
        `Dense secondary (12u) letterSpacing=${metrics.denseSecondary.letterSpacing.toFixed(4)}px expected ${expected12.toFixed(4)}px`,
      );
      assert.ok(
        Math.abs(metrics.pinned12.letterSpacing - expected12) <= 0.015,
        `pinnedControl.denseSecondary letterSpacing=${metrics.pinned12.letterSpacing.toFixed(4)}px expected ${expected12.toFixed(4)}px`,
      );
      assert.ok(
        metrics.override.letterSpacing > 0.5,
        `tracking-wider utility must still override default 12u tracking (got ${metrics.override.letterSpacing}px)`,
      );
      assert.ok(Math.abs(metrics.ar.letterSpacing) <= 0.01, `Arabic control tracking must be 0px, got ${metrics.ar.letterSpacing}`);
      assert.ok(Math.abs(metrics.ja.letterSpacing) <= 0.01, `Japanese control tracking must be 0px, got ${metrics.ja.letterSpacing}`);
      assert.ok(
        Math.abs(metrics.badge.fontSize - MIN_LABEL_PX) <= 0.1,
        `Badge font-size ${metrics.badge.fontSize}px expected MIN_LABEL_PX (${MIN_LABEL_PX}px)`,
      );
      assert.equal(metrics.badge.lineRects, 1, `Badge label must remain single-line, got ${metrics.badge.lineRects} client rects`);
      assert.ok(
        Math.abs(metrics.badge.lineHeight - metrics.badge.fontSize) <= 0.5,
        `Badge line-height ${metrics.badge.lineHeight}px expected ~${metrics.badge.fontSize.toFixed(2)}px (lineHeight = 1.0)`,
      );
      assert.ok(
        Math.abs(metrics.badge.height - CONTROL_HEIGHTS.dense.sm) <= 0.6,
        `Dense chip Badge height ${metrics.badge.height}px expected ${CONTROL_HEIGHTS.dense.sm}px`,
      );
    } finally {
      await context.close();
    }
  });

  it('RTL-02: Text isolates numeric, percentage, grouped, timestamp, and URL runs in RTL via <bdi dir="ltr"> without visual reversal', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#rtl-pct', { state: 'visible' });

      const report = await page.evaluate(() => {
        const charLeft = (el: Node, offset: number) => {
          const range = document.createRange();
          range.setStart(el, offset);
          range.setEnd(el, offset + 1);
          return range.getBoundingClientRect().left;
        };

        const pctEl = document.getElementById('rtl-pct')!;
        const pctBdi = pctEl.querySelector('bdi')!;
        const pctNode = pctBdi?.firstChild;
        const pctText = pctNode?.textContent ?? '';
        const plusLeft = pctNode ? charLeft(pctNode, pctText.indexOf('+')) : -1;
        const digit5Left = pctNode ? charLeft(pctNode, pctText.indexOf('5')) : -1;
        const percentLeft = pctNode ? charLeft(pctNode, pctText.indexOf('%')) : -1;

        const grpEl = document.getElementById('rtl-grouped')!;
        const grpBdi = grpEl.querySelector('bdi')!;
        const grpNode = grpBdi?.firstChild;
        const grpText = grpNode?.textContent ?? '';
        const oneLeft = grpNode ? charLeft(grpNode, grpText.indexOf('1')) : -1;
        const twoLeft = grpNode ? charLeft(grpNode, grpText.indexOf('2')) : -1;

        const techEl = document.getElementById('rtl-tech')!;
        const techBdis = [...techEl.querySelectorAll('bdi')].map((b) => ({
          text: b.textContent,
          dir: b.getAttribute('dir'),
          bidi: getComputedStyle(b).unicodeBidi,
        }));

        const alreadyEl = document.getElementById('rtl-already')!;
        const alreadyNested = alreadyEl.querySelectorAll('bdi').length;

        return {
          pctBdiTag: Boolean(pctBdi),
          pctText,
          pctDir: pctBdi?.getAttribute('dir'),
          pctBidi: pctBdi ? getComputedStyle(pctBdi).unicodeBidi : null,
          plusLeft,
          digit5Left,
          percentLeft,
          grpBdiTag: Boolean(grpBdi),
          grpText,
          oneLeft,
          twoLeft,
          techBdis,
          alreadyNested,
        };
      });

      assert.equal(report.pctBdiTag, true, 'Percentage run must be wrapped in <bdi>');
      assert.equal(report.pctText, '+5,2%');
      assert.equal(report.pctDir, 'ltr');
      assert.equal(report.pctBidi, 'isolate');
      assert.ok(
        report.plusLeft < report.digit5Left && report.digit5Left < report.percentLeft,
        `+5,2% must render physically LTR (+ < 5 < %), got plus=${report.plusLeft}, 5=${report.digit5Left}, %=${report.percentLeft}`,
      );

      assert.equal(report.grpBdiTag, true, 'Space-grouped number must be wrapped in a single <bdi>');
      assert.equal(report.grpText, '1 234,56');
      assert.ok(
        report.oneLeft < report.twoLeft,
        `1 234,56 must render physically LTR (1 < 234,56), got 1=${report.oneLeft}, 2=${report.twoLeft}`,
      );

      assert.deepEqual(
        report.techBdis.map((b) => b.text),
        ['14:30:05', '2026-05-12', 'https://monolith.mozole.studio/docs/rtl'],
      );
      for (const b of report.techBdis) {
        assert.equal(b.dir, 'ltr');
        assert.equal(b.bidi, 'isolate');
      }

      assert.equal(report.alreadyNested, 1, 'Explicit <bdi> children must not be double-wrapped');
    } finally {
      await context.close();
    }
  });
});
