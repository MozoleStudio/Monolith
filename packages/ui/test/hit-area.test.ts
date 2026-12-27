import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser, type Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PRECISION_MIN_PX, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';
import { IconButton, MonolithProvider } from '../src/index.ts';
import { HIT_AREA_CLASS, withHitArea } from '../src/utils/hit-area.ts';

/**
 * Coarse-pointer hit area (`docs/07-bindings/web-and-react.md`, `docs/04-human/pointing-and-motor-control.md`).
 *
 * A `9.6 mm` hand floor maps to `--touch-min` on the Web. The expansion lives in a `::before` layer,
 * so `getBoundingClientRect()` never reports it: only `elementFromPoint()` can prove the target is
 * reachable. These tests therefore measure the real hit area in Chromium, in both pointer profiles,
 * and check that the visual box is identical in each.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const componentsDir = resolve(uiRoot, 'src/components');

const HIT_AREA_COMPONENTS = [
  'wave1-surfaces-actions/Button.tsx',
  'wave1-surfaces-actions/IconButton.tsx',
  'wave1-surfaces-actions/Toggle.tsx',
  'wave4-navigation/Tabs.tsx',
  'wave4-navigation/Pagination.tsx',
  'wave4-navigation/Breadcrumb.tsx',
  'wave4-navigation/Menubar.tsx',
  'wave2-core-forms/Checkbox.tsx',
  'wave2-core-forms/Switch.tsx',
  'wave2-core-forms/RadioGroup.tsx',
  'wave6-data-feedback/Carousel.tsx',
  'wave6-data-feedback/DataTable.tsx',
];

/** Splits the stylesheet into blocks matching `marker` and everything outside them. */
function splitMediaBlocks(css: string, marker: string): { inside: string; outside: string } {
  let inside = '';
  let outside = '';
  let cursor = 0;
  for (;;) {
    const start = css.indexOf(marker, cursor);
    if (start === -1) {
      outside += css.slice(cursor);
      break;
    }
    outside += css.slice(cursor, start);
    const open = css.indexOf('{', start);
    let depth = 0;
    let end = open;
    for (; end < css.length; end += 1) {
      if (css[end] === '{') depth += 1;
      if (css[end] === '}') {
        depth -= 1;
        if (depth === 0) {
          end += 1;
          break;
        }
      }
    }
    inside += css.slice(start, end);
    cursor = end;
  }
  return { inside, outside };
}

interface ProbeResult {
  id: string;
  box: { width: number; height: number };
  token: number;
  precisionToken: number;
  coarse: boolean;
  beforeContent: string;
  points: Array<{ dx: number; dy: number; inside: boolean; hit: boolean }>;
}

/** The measured contract: the four cardinal midpoints of the `--touch-min` / `--precision-min` box around the control's centre. */
const FIXTURES = `
<main class="stage">
  <button id="icon" data-fixture class="monolith-shape monolith-focusable ${HIT_AREA_CLASS}"
    style="--r:12px;width:40px;height:40px"></button>
  <a id="link" data-fixture class="monolith-shape monolith-focusable ${HIT_AREA_CLASS}"
    style="--r:10px;width:102px;height:20px"></a>
  <button id="menubar" data-fixture class="monolith-shape monolith-focusable ${HIT_AREA_CLASS}"
    style="--r:12px;width:39px;height:30px"></button>
  <button id="inert" data-fixture class="monolith-shape monolith-focusable ${HIT_AREA_CLASS}"
    style="--r:12px;width:40px;height:40px;pointer-events:none"></button>
  <div class="stack">
    <label id="row-a" data-fixture class="${HIT_AREA_CLASS} monolith-touch-target"
      style="width:222px;height:22px"></label>
    <label id="row-b" data-fixture class="${HIT_AREA_CLASS} monolith-touch-target"
      style="width:222px;height:22px"></label>
  </div>
</main>`;

/** Stacked form rows sit 13px apart in dense layouts, so the fixtures reproduce that pitch exactly. */
const FIXTURE_STYLES = `
html, body { margin: 0; padding: 0; background: #0b0b0c; color: #eee; font: 14px/1.2 sans-serif; }
.stage { display: flex; flex-direction: column; align-items: flex-start; gap: 64px; padding: 64px; }
.stage > [data-fixture] { display: inline-flex; }
.stack { display: flex; flex-direction: column; align-items: flex-start; gap: 13.1px; }
.stack > [data-fixture] { display: inline-flex; }`;

function fixturePage(css: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style><style>${FIXTURE_STYLES}</style></head><body>${FIXTURES}</body></html>`;
}

async function probePage(page: Page): Promise<ProbeResult[]> {
  return page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const rawTouch = root.getPropertyValue('--touch-min').trim();
    const rawPrecision = root.getPropertyValue('--precision-min').trim();
    const token = Number.parseFloat(rawTouch);
    const precisionToken = Number.parseFloat(rawPrecision);
    if (!Number.isFinite(token) || token <= 0) {
      throw new Error(`Expected positive --touch-min CSS custom property, got ${JSON.stringify(rawTouch)}`);
    }
    if (!Number.isFinite(precisionToken) || precisionToken <= 0) {
      throw new Error(`Expected positive --precision-min CSS custom property, got ${JSON.stringify(rawPrecision)}`);
    }
    const coarse = matchMedia('(pointer: coarse)').matches;
    const reach = (coarse ? token : precisionToken) / 2 - 0.5;
    const results: Array<{
      id: string;
      box: { width: number; height: number };
      token: number;
      precisionToken: number;
      coarse: boolean;
      beforeContent: string;
      points: Array<{ dx: number; dy: number; inside: boolean; hit: boolean }>;
    }> = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-fixture]')) {
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const offsets: Array<[number, number]> = [
        [-reach, 0],
        [reach, 0],
        [0, -reach],
        [0, reach],
      ];
      results.push({
        id: el.id,
        box: { width: Math.round(rect.width), height: Math.round(rect.height) },
        token,
        precisionToken,
        coarse,
        beforeContent: getComputedStyle(el, '::before').content,
        points: offsets.map(([dx, dy]) => {
          const x = cx + dx;
          const y = cy + dy;
          const node = document.elementFromPoint(x, y);
          return {
            dx,
            dy,
            inside:
              x > rect.left && x < rect.right && y > rect.top && y < rect.bottom,
            hit: Boolean(node) && (node === el || el.contains(node)),
          };
        }),
      });
    }
    return results;
  });
}

describe('coarse-pointer hit area', () => {
  it('publishes one class name and a cn() helper', () => {
    assert.equal(HIT_AREA_CLASS, 'monolith-hit-area');
    assert.equal(withHitArea('monolith-shape', false, null), 'monolith-shape monolith-hit-area');
    assert.equal(withHitArea('px-2', 'px-4'), 'px-4 monolith-hit-area');
  });

  it('renders hit-area layers only under @media (pointer: coarse) (--touch-min) and @media (pointer: fine) (--precision-min)', () => {
    const css = generateMonolithCss();
    const coarse = splitMediaBlocks(css, '@media (pointer: coarse)');
    const fine = splitMediaBlocks(coarse.outside, '@media (pointer: fine)');

    assert.match(coarse.inside, /\.monolith-hit-area\b/);
    assert.match(fine.inside, /\.monolith-hit-area\b/);
    assert.equal(
      fine.outside.includes('.monolith-hit-area'),
      false,
      'the hit area must not leak outside explicit pointer media queries',
    );
    assert.match(
      coarse.inside,
      new RegExp(
        `\\.monolith-hit-area::before\\s*{[^}]*inset: min\\(0px, calc\\(\\(var\\(--touch-min, ${TOUCH_MIN_PX}px\\) - 100%\\) / -2\\)\\)`,
      ),
      'coarse layer must complete compact axes to --touch-min without shrinking axes wider than --touch-min',
    );
    assert.match(
      fine.inside,
      new RegExp(
        `\\.monolith-hit-area::before\\s*{[^}]*inset: min\\(0px, calc\\(\\(var\\(--precision-min, ${PRECISION_MIN_PX}px\\) - 100%\\) / -2\\)\\)`,
      ),
      'precision layer must expand compact hosts to --precision-min without shrinking larger hosts',
    );
    assert.match(coarse.inside, /pointer-events: inherit/, 'coarse layer must not resurrect an inert host');
    assert.match(fine.inside, /pointer-events: inherit/, 'precision layer must not resurrect an inert host');
    assert.match(css, new RegExp(`--touch-min: ${TOUCH_MIN_PX}px;`));
    assert.match(css, new RegExp(`--precision-min: ${PRECISION_MIN_PX}px;`));
  });

  it('[WEB-01] takes --touch-min from the number the binding document prints', () => {
    const doc = readFileSync(
      resolve(uiRoot, '../../docs/07-bindings/web-and-react.md'),
      'utf8',
    );
    const printed = doc.match(/--touch-min:\s*(\d+)px/);
    assert.ok(printed, 'the binding document must print --touch-min');
    // The document is the authority: if it moves, the token has to move with it.
    assert.equal(
      Number(printed[1]),
      TOUCH_MIN_PX,
      `docs/07 prints --touch-min: ${printed[1]}px, code publishes ${TOUCH_MIN_PX}px`,
    );
    assert.match(
      generateMonolithCss(),
      new RegExp(`--touch-min: ${printed[1]}px;`),
      'the generated token must emit the documented floor',
    );
  });

  it('wires the hit-area class into every owned component', () => {
    for (const relative of HIT_AREA_COMPONENTS) {
      const source = readFileSync(join(componentsDir, relative), 'utf8');
      assert.match(
        source,
        /withHitArea\(|HIT_AREA_CLASS/,
        `${relative} does not apply the coarse-pointer hit area`,
      );
    }
  });

  it('stamps the class on the rendered control, not only in the source', () => {
    const html = renderToStaticMarkup(
      React.createElement(MonolithProvider, {
        theme: 'dark',
        density: 'editorial',
        children: React.createElement(IconButton, { 'aria-label': 'Add', children: 'x' }),
      }),
    );
    assert.match(
      html,
      new RegExp(`<button[^>]*class="[^"]*\\b${HIT_AREA_CLASS}\\b`),
      'the rendered control must carry the hit-area class next to its focusable classes',
    );
  });

  describe('measured in Chromium', () => {
    let browser: Browser;

    before(async () => {
      browser = await acquireBrowser();
    });

    after(async () => {
      await browser.close();
    });

    async function measure(touch: boolean): Promise<ProbeResult[]> {
      const context = await browser.newContext({
        hasTouch: touch,
        viewport: { width: 900, height: 1000 },
      });
      try {
        const page = await context.newPage();
        await page.setContent(fixturePage(generateMonolithCss()), { waitUntil: 'load' });
        return await probePage(page);
      } finally {
        await context.close();
      }
    }

    const flat = (results: ProbeResult[]) => results.filter((r) => !r.id.startsWith('row-'));

    it('[WEB-03] reaches ±touch-min/2 in four directions on a coarse pointer', async () => {
      // `inert` carries pointer-events: none on purpose; it has its own assertion below.
      const results = (await measure(true)).filter((r) => r.id !== 'inert');
      for (const result of results) {
        assert.equal(result.coarse, true, `${result.id}: expected a coarse pointer profile`);
        assert.equal(result.token, TOUCH_MIN_PX, `${result.id}: --touch-min must resolve`);
        assert.equal(
          result.beforeContent,
          '""',
          `${result.id}: the hit layer must exist on a coarse pointer`,
        );
        assert.deepEqual(
          result.points.map((p) => p.hit),
          [true, true, true, true],
          `${result.id}: elementFromPoint must find the control at ±${result.token / 2 - 0.5}px`,
        );
      }
    });

    it('leaves the visual box untouched for flat controls', async () => {
      const coarse = flat(await measure(true));
      const precision = flat(await measure(false));
      for (const [index, result] of coarse.entries()) {
        assert.deepEqual(
          result.box,
          precision[index]!.box,
          `${result.id}: the coarse hit layer must not move the box`,
        );
      }
      assert.deepEqual(
        coarse.map((r) => `${r.id}:${r.box.width}×${r.box.height}`),
        ['icon:40×40', 'link:102×20', 'menubar:39×30', 'inert:40×40'],
      );
    });

    it('[POINTER-03] precision pointers reach the 24u minimum on both axes', async () => {
      const results = await measure(false);
      for (const result of results) {
        assert.equal(result.coarse, false);
        assert.equal(result.precisionToken, PRECISION_MIN_PX, `${result.id}: --precision-min must resolve`);
        for (const point of result.points) {
          assert.equal(
            point.hit,
            result.id !== 'inert',
            `${result.id}: ${result.precisionToken}u precision probe at (${point.dx}, ${point.dy})`,
          );
        }
      }
    });

    it('keeps a pointer-events:none host inert on a coarse pointer', async () => {
      const inert = (await measure(true)).find((r) => r.id === 'inert');
      assert.ok(inert);
      assert.deepEqual(
        inert.points.map((p) => p.hit),
        [false, false, false, false],
        'a pending/disabled host must not regain hits through the layer',
      );
    });

    it('lifts stacked rows to the 44px pitch instead of overlapping a neighbour', async () => {
      const coarse = (await measure(true))
        .filter((r) => r.id.startsWith('row-'))
        .map((r) => ({ id: r.id, box: r.box, hits: r.points.map((p) => p.hit) }));


      // Coarse: the row itself reaches the floor, so the lower row's layer cannot win the probe.
      for (const row of coarse) {
        assert.equal(row.box.height, TOUCH_MIN_PX, `${row.id}: stacked rows use the pitch rule`);
        assert.deepEqual(row.hits, [true, true, true, true], `${row.id}: row must own its 44px box`);
      }

    });
  });
});
