import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser, Page } from 'playwright';
import { CONTROL_HEIGHTS, ROW_HEIGHTS, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider, MultiSelect } from './src/index.ts';

const PLATFORMS = [
  { value: 'web', label: 'Web' },
  { value: 'ios', label: 'iOS' },
  { value: 'android', label: 'Android' },
  { value: 'desktop', label: 'Desktop' },
  { value: 'edge', label: 'Edge Worker' },
];

const DESCRIBED_OPTIONS = [
  { value: 'alpha', label: 'Alpha Cluster', description: 'Primary US East zone' },
  { value: 'beta', label: 'Beta Cluster', description: 'EU Central failover' },
  { value: 'gamma', label: 'Gamma Cluster', description: 'Asia Pacific edge' },
];

function MultiSelectStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const [chipValues, setChipValues] = useState<string[]>(['web', 'ios', 'android']);
  const [emptyValues, setEmptyValues] = useState<string[]>([]);
  const [popupValues, setPopupValues] = useState<string[]>([]);
  const [descValues, setDescValues] = useState<string[]>([]);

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
        <div id="ms-three-chips">
          <MultiSelect
            ariaLabel="Target platforms"
            options={PLATFORMS}
            value={chipValues}
            onValueChange={setChipValues}
            searchable
          />
        </div>

        <div id="ms-empty">
          <MultiSelect
            ariaLabel="Empty platforms"
            options={PLATFORMS}
            value={emptyValues}
            onValueChange={setEmptyValues}
            placeholder="Choose platforms..."
            searchable
          />
        </div>

        <div id="ms-popup">
          <MultiSelect
            ariaLabel="Popup touch list"
            options={PLATFORMS}
            value={popupValues}
            onValueChange={setPopupValues}
            searchable
            searchPlaceholder="Filter platforms..."
          />
        </div>

        <div id="ms-described">
          <MultiSelect
            ariaLabel="Described clusters"
            options={DESCRIBED_OPTIONS}
            value={descValues}
            onValueChange={setDescValues}
          />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<MultiSelectStage />);
`;

async function waitForMultiSelectSettled(page: Page): Promise<void> {
  await page.locator('[data-slot="multi-select-content"]').waitFor({ state: 'visible' });
  await page.waitForFunction(
    () => {
      const el = document.querySelector<HTMLElement>('[data-slot="multi-select-content"]');
      if (!el) return false;
      if (el.hasAttribute('data-starting-style')) return false;
      return el.getAnimations({ subtree: true }).every((anim) => anim.playState !== 'running');
    },
    undefined,
    { timeout: 3000 },
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

async function probeInteractiveHits(
  page: Page,
  containerSelector: string,
  floorPx: number,
): Promise<{ probed: number; misses: string[]; crossTriggers: string[] }> {
  return page.evaluate(
    ({ sel, floor }) => {
      const host = document.querySelector<HTMLElement>(sel);
      if (!host) return { probed: 0, misses: [`missing ${sel}`], crossTriggers: [] };
      const reach = floor / 2 - 0.5;
      const offsets: Array<[number, number]> = [
        [-reach, 0],
        [reach, 0],
        [0, -reach],
        [0, reach],
      ];
      const interactiveSel = 'button:not([disabled])';
      const controls = [...host.querySelectorAll<HTMLElement>(interactiveSel)];
      const misses: string[] = [];
      const crossTriggers: string[] = [];

      for (const el of controls) {
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();

        for (const [dx, dy] of offsets) {
          const hit = document.elementFromPoint(cx + dx, cy + dy);
          const owns = Boolean(hit) && (hit === el || el.contains(hit));
          if (!owns) {
            const other = hit?.closest<HTMLElement>(interactiveSel);
            if (other && other !== el && !el.contains(other)) {
              const otherLabel = (other.getAttribute('aria-label') ?? other.textContent ?? '').trim();
              crossTriggers.push(
                `${label} (${Math.round(r.width)}x${Math.round(r.height)}) at (${dx},${dy}) stolen by ${otherLabel}`,
              );
            } else {
              misses.push(
                `${label} (${Math.round(r.width)}x${Math.round(r.height)}) at (${dx},${dy}) hit ${hit?.tagName ?? 'null'}`,
              );
            }
          }
        }
      }
      return { probed: controls.length, misses, crossTriggers };
    },
    { sel: containerSelector, floor: floorPx },
  );
}

describe('MultiSelect touch targets and narrow layout', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'multi-select-touch-and-layout-harness.tsx' }),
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

  it('TOUCH-02: coarse MultiSelect options and search input meet >=44px floor and off-center taps at ±15px/±21px never hit adjacent options while preserving fine-pointer heights', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const coarseCtx = await browser.newContext({
        hasTouch: true,
        viewport: { width: 360, height: 800 },
      });
      const coarsePage = await coarseCtx.newPage();

      const fineCtx = await browser.newContext({
        hasTouch: false,
        viewport: { width: 900, height: 800 },
      });
      const finePage = await fineCtx.newPage();

      try {
        await coarsePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await coarsePage.locator('#ms-popup button[aria-haspopup="listbox"]').click();
        await waitForMultiSelectSettled(coarsePage);

        // 1. Search input meets >= 44px height on coarse pointer
        const searchBox = await coarsePage.locator('[data-slot="multi-select-content"] input[type="search"]').boundingBox();
        assert.ok(searchBox, `${density}/coarse search input missing`);
        assert.ok(
          searchBox.height >= TOUCH_MIN_PX - 0.5,
          `${density}/coarse search input height=${searchBox.height.toFixed(1)}px < ${TOUCH_MIN_PX}px`,
        );

        // 2. Every option item meets >= 44px height & vertical center-to-center pitch >= 44px
        const optionMetrics = await coarsePage.evaluate(() => {
          const items = [...document.querySelectorAll<HTMLElement>('[data-slot="multi-select-content"] [role="option"]')];
          return items.map((el) => {
            const r = el.getBoundingClientRect();
            return {
              label: el.textContent?.trim() ?? '',
              height: r.height,
              top: r.top,
              bottom: r.bottom,
              cy: r.top + r.height / 2,
              cx: r.left + r.width / 2,
            };
          });
        });
        assert.ok(optionMetrics.length >= 4);
        for (const item of optionMetrics) {
          assert.ok(
            item.height >= TOUCH_MIN_PX - 0.5,
            `${density}/coarse option "${item.label}" height=${item.height.toFixed(1)}px < ${TOUCH_MIN_PX}px`,
          );
        }
        for (let i = 1; i < optionMetrics.length; i++) {
          const pitch = optionMetrics[i]!.cy - optionMetrics[i - 1]!.cy;
          assert.ok(
            pitch >= TOUCH_MIN_PX - 0.5,
            `${density}/coarse option pitch between "${optionMetrics[i - 1]!.label}" and "${optionMetrics[i]!.label}" = ${pitch.toFixed(1)}px < ${TOUCH_MIN_PX}px`,
          );
        }

        // 3. Off-center hit-test & real clicks at ±15px and ±21px around middle option (index 1: iOS)
        const middle = optionMetrics[1]!;
        for (const dy of [-21, -15, 15, 21]) {
          const hitInfo = await coarsePage.evaluate(
            ({ x, y }) => {
              const hit = document.elementFromPoint(x, y);
              const opt = hit?.closest<HTMLElement>('[role="option"]');
              return opt ? opt.textContent?.trim() ?? '' : `null(${hit?.tagName ?? 'none'})`;
            },
            { x: middle.cx, y: middle.cy + dy },
          );
          assert.equal(
            hitInfo,
            middle.label,
            `${density}/coarse off-center hit at dy=${dy}px on "${middle.label}" hit "${hitInfo}" instead`,
          );
        }

        // Perform real pointer clicks at +21px and -21px on middle option and verify only middle option toggles
        await coarsePage.mouse.click(middle.cx, middle.cy + 21);
        const afterPlus21 = await coarsePage.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-slot="multi-select-content"] [role="option"]')].map((el) =>
            el.getAttribute('aria-selected'),
          ),
        );
        assert.deepEqual(
          afterPlus21,
          ['false', 'true', 'false', 'false', 'false'],
          `${density}/coarse click at +21px must toggle only middle option, got ${JSON.stringify(afterPlus21)}`,
        );

        await coarsePage.mouse.click(middle.cx, middle.cy - 21);
        const afterMinus21 = await coarsePage.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('[data-slot="multi-select-content"] [role="option"]')].map((el) =>
            el.getAttribute('aria-selected'),
          ),
        );
        assert.deepEqual(
          afterMinus21,
          ['false', 'false', 'false', 'false', 'false'],
          `${density}/coarse click at -21px must toggle only middle option, got ${JSON.stringify(afterMinus21)}`,
        );

        // 4. Fine-pointer compact heights preserved
        await finePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await finePage.locator('#ms-popup button[aria-haspopup="listbox"]').click();
        await waitForMultiSelectSettled(finePage);

        const fineSearchBox = await finePage.locator('[data-slot="multi-select-content"] input[type="search"]').boundingBox();
        const fineOptionBox = await finePage
          .locator('[data-slot="multi-select-content"] [role="option"]')
          .first()
          .boundingBox();
        assert.ok(fineSearchBox && fineOptionBox);
        assert.ok(
          Math.abs(fineSearchBox.height - CONTROL_HEIGHTS[density].sm) <= 1,
          `${density}/fine search input height=${fineSearchBox.height.toFixed(1)}px expected ${CONTROL_HEIGHTS[density].sm}px`,
        );
        assert.ok(
          Math.abs(fineOptionBox.height - ROW_HEIGHTS[density]) <= 1,
          `${density}/fine option height=${fineOptionBox.height.toFixed(1)}px expected ${ROW_HEIGHTS[density]}px`,
        );
      } finally {
        await coarseCtx.close();
        await fineCtx.close();
      }
    }
  });

  it('MULTI-01: at 360px coarse pointer after 3 chips, trigger chevron stays pinned on the trailing edge (never stranded as a wide row-2 pill) with 44px non-overlapping hit targets', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const ctx = await browser.newContext({
        hasTouch: true,
        viewport: { width: 360, height: 800 },
      });
      const page = await ctx.newPage();

      try {
        await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.locator('#ms-three-chips button[aria-haspopup="listbox"]').waitFor({ state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        // 1. Zero horizontal overflow at 360px
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(overflow <= 1, `${density}/coarse@360px horizontal overflow=${overflow}px`);

        // 2. Trigger button must stay pinned at trailing edge as compact chevron slot, NOT stranded alone on row 2
        const layout = await page.evaluate(() => {
          const host = document.getElementById('ms-three-chips')!;
          const shell = host.querySelector<HTMLElement>('[data-slot="multi-select"] > div')!;
          const chips = [...host.querySelectorAll<HTMLElement>('[data-slot="multi-select-chip"]')];
          const trigger = host.querySelector<HTMLElement>('button[aria-haspopup="listbox"]')!;
          const shellRect = shell.getBoundingClientRect();
          const trigRect = trigger.getBoundingClientRect();
          const lastChipRect = chips[chips.length - 1]!.getBoundingClientRect();
          const firstChipRect = chips[0]!.getBoundingClientRect();
          return {
            chipCount: chips.length,
            shellWidth: shellRect.width,
            shellRight: shellRect.right,
            trigWidth: trigRect.width,
            trigHeight: trigRect.height,
            trigTop: trigRect.top,
            trigBottom: trigRect.bottom,
            trigRight: trigRect.right,
            firstChipTop: firstChipRect.top,
            lastChipBottom: lastChipRect.bottom,
            lastChipRight: lastChipRect.right,
          };
        });

        assert.equal(layout.chipCount, 3);
        assert.ok(
          layout.trigWidth <= 64,
          `${density}/coarse@360px trigger width=${layout.trigWidth.toFixed(1)}px wrapped into a wide empty pill (shell=${layout.shellWidth.toFixed(1)}px)`,
        );
        assert.ok(
          layout.trigHeight >= TOUCH_MIN_PX - 0.5,
          `${density}/coarse@360px trigger height=${layout.trigHeight.toFixed(1)}px < ${TOUCH_MIN_PX}px`,
        );
        assert.ok(
          layout.trigWidth >= TOUCH_MIN_PX - 0.5,
          `${density}/coarse@360px trigger width=${layout.trigWidth.toFixed(1)}px < ${TOUCH_MIN_PX}px`,
        );
        assert.ok(
          layout.trigTop < layout.lastChipBottom,
          `${density}/coarse@360px trigger (top=${layout.trigTop.toFixed(1)}) dropped below last chip (bottom=${layout.lastChipBottom.toFixed(1)})`,
        );
        assert.ok(
          layout.shellRight - layout.trigRight <= 16,
          `${density}/coarse@360px trigger not anchored to trailing edge (gap=${(layout.shellRight - layout.trigRight).toFixed(1)}px)`,
        );

        // 3. All chip remove buttons AND trigger button have >=44px non-overlapping coarse hit targets
        const hitReport = await probeInteractiveHits(page, '#ms-three-chips', TOUCH_MIN_PX);
        assert.equal(hitReport.probed, 4, `${density}/coarse expected 3 chip remove buttons + 1 trigger, got ${hitReport.probed}`);
        assert.deepEqual(hitReport.crossTriggers, [], `${density}/coarse cross-triggers:\n${hitReport.crossTriggers.join('\n')}`);
        assert.deepEqual(hitReport.misses, [], `${density}/coarse misses:\n${hitReport.misses.join('\n')}`);

        // 4. Trigger opens popup & preserves A11Y-09 aria-controls, chip remove removes only that chip
        const trig = page.locator('#ms-three-chips button[aria-haspopup="listbox"]');
        assert.equal(await trig.getAttribute('aria-controls'), null);
        await trig.click();
        await page.locator('[data-slot="multi-select-content"]').waitFor({ state: 'visible' });
        const controlsId = await trig.getAttribute('aria-controls');
        assert.ok(controlsId, 'open MultiSelect must set aria-controls');
        assert.equal(await page.locator(`[id="${controlsId}"]`).getAttribute('role'), 'listbox');
        await page.keyboard.press('Escape');
        await page.locator('[data-slot="multi-select-content"]').waitFor({ state: 'hidden' });

        await page.locator('#ms-three-chips button[aria-label="Remove iOS"]').click();
        assert.equal(await page.locator('#ms-three-chips [data-slot="multi-select-chip"]').count(), 2);

        // 5. Empty state still shows full-width placeholder trigger >=44px tall
        const emptyTrig = await page.locator('#ms-empty button[aria-haspopup="listbox"]').boundingBox();
        assert.ok(emptyTrig);
        assert.ok(emptyTrig.width >= 200, `${density}/coarse empty trigger should span shell, got ${emptyTrig.width.toFixed(1)}px`);
        assert.ok(emptyTrig.height >= TOUCH_MIN_PX - 0.5, `${density}/coarse empty trigger height=${emptyTrig.height.toFixed(1)}px < ${TOUCH_MIN_PX}px`);

        // 6. RTL check: trigger pinned at left (trailing) edge
        await page.goto(`${baseUrl}/?density=${density}&dir=rtl`, { waitUntil: 'load' });
        await page.locator('#ms-three-chips button[aria-haspopup="listbox"]').waitFor({ state: 'visible' });
        const rtlLayout = await page.evaluate(() => {
          const host = document.getElementById('ms-three-chips')!;
          const shell = host.querySelector<HTMLElement>('[data-slot="multi-select"] > div')!;
          const chips = host.querySelector<HTMLElement>('[data-slot="multi-select-chip"]')!;
          const trigger = host.querySelector<HTMLElement>('button[aria-haspopup="listbox"]')!;
          return {
            shellLeft: shell.getBoundingClientRect().left,
            trigLeft: trigger.getBoundingClientRect().left,
            trigRight: trigger.getBoundingClientRect().right,
            chipLeft: chips.getBoundingClientRect().left,
          };
        });
        assert.ok(rtlLayout.trigLeft - rtlLayout.shellLeft <= 16, `${density}/RTL trigger not pinned to trailing left edge`);
        assert.ok(rtlLayout.trigRight <= rtlLayout.chipLeft + 1, `${density}/RTL trigger overlaps chip`);
      } finally {
        await ctx.close();
      }
    }
  });
});
