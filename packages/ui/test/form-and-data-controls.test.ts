import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromRepo = createRequire(join(repoRoot, 'package.json'));
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  CodeBlock,
  ColorPicker,
  DataTable,
  DatePicker,
  DateRangePicker,
  MonolithProvider,
  Stack,
  Toggle,
  ToggleGroup,
} from './src/index.ts';

const LONG_CODE =
  "import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem, Combobox, DatePicker, DateRangePicker, ColorPicker, DataTable } from '@mozole/monolith'; // long line exceeding 420px";

const ROWS = [
  { id: 'a1', sheet: 'Site plan', copies: 2 },
  { id: 'a2', sheet: 'Atrium', copies: 6 },
];

function App() {
  const params = new URLSearchParams(window.location.search);
  const density = params.get('density') === 'dense' ? 'dense' : 'editorial';
  const theme = params.get('theme') === 'light' ? 'light' : 'dark';
  const [selected, setSelected] = useState<Set<string>>(new Set(['a1']));
  const [toggleVal, setToggleVal] = useState<string[]>(['ltr']);

  return (
    <MonolithProvider theme={theme} density={density}>
      <main style={{ padding: '12px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <section id="date-section">
          <DatePicker
            aria-label="Review date"
            locale="en"
            defaultValue={new Date(2026, 9, 16)}
          />
          <DateRangePicker
            aria-label="Review window"
            locale="en"
            defaultValue={{ start: new Date(2026, 9, 12), end: new Date(2026, 9, 18) }}
          />
        </section>

        <section id="table-section" style={{ width: '560px', maxWidth: '100%' }}>
          <DataTable
            data={ROWS}
            getRowId={(r) => r.id}
            selectable
            selectedRowIds={selected}
            onSelectionChange={setSelected}
            columns={[
              { id: 'sheet', header: 'Sheet', accessor: (r) => r.sheet },
              { id: 'copies', header: 'Copies', accessor: (r) => r.copies },
            ]}
          />
        </section>

        <section id="toggle-section" style={{ width: '600px', maxWidth: '100%' }}>
          <Stack>
            <div id="toggle-default-wrap">
              <Stack>
                <ToggleGroup
                  aria-label="Reading direction"
                  value={toggleVal}
                  onValueChange={(next) => { if (next[0]) setToggleVal(next); }}
                >
                  <Toggle value="ltr">LTR</Toggle>
                  <Toggle value="rtl">RTL</Toggle>
                </ToggleGroup>
              </Stack>
            </div>
            <div id="toggle-full-wrap">
              <Stack>
                <ToggleGroup
                  className="w-full"
                  aria-label="Full width direction"
                  value={toggleVal}
                  onValueChange={(next) => { if (next[0]) setToggleVal(next); }}
                >
                  <Toggle value="ltr">LTR</Toggle>
                  <Toggle value="rtl">RTL</Toggle>
                </ToggleGroup>
              </Stack>
            </div>
          </Stack>
        </section>

        <section id="color-section">
          <div id="picker-default">
            <ColorPicker value="#9046CF" />
          </div>
          <div id="picker-bg">
            <ColorPicker value="#9046CF" compareBackground="#0d0a07" />
          </div>
          <div id="picker-explicit-bg">
            <ColorPicker value="#9046CF" {...({ contrastMode: 'on-background' } as Record<string, unknown>)} />
          </div>
        </section>

        <section id="code-section" style={{ width: '420px', maxWidth: '100%' }}>
          <div id="code-scroll">
            <CodeBlock title="Overflow sample" language="tsx" code={LONG_CODE} />
          </div>
          <div id="code-wrap">
            <CodeBlock
              title="Wrapped sample"
              language="tsx"
              code={LONG_CODE}
              {...({ wrap: true } as Record<string, unknown>)}
            />
          </div>
        </section>
      </main>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith Part A1 regressions</title>
  <link rel="stylesheet" href="/styles.css" />
  <style>html, body { margin: 0; padding: 0; background: var(--surface-1); color: var(--ink-primary); }</style>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

async function buildBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'form-and-data-controls-harness.tsx',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    jsx: 'automatic',
    alias: {
      '@mozole/monolith-core': coreSrcEntry,
      react: requireFromUi.resolve('react'),
      'react/jsx-runtime': requireFromUi.resolve('react/jsx-runtime'),
      'react/jsx-dev-runtime': requireFromUi.resolve('react/jsx-dev-runtime'),
      'react-dom': dirname(requireFromUi.resolve('react-dom/package.json')),
      'react-dom/client': requireFromUi.resolve('react-dom/client'),
    },
  });
  return built.outputFiles[0].text;
}

let browser: Browser | undefined;
let server: Server | undefined;
let baseUrl = '';
let skipReason: string | undefined;

describe('DatePicker, DataTable, ToggleGroup, ColorPicker, CodeBlock', { concurrency: true }, () => {
  before(async () => {
    assert.ok(existsSync(distCssPath), 'dist/styles.css missing — run pnpm run build:packages first');
    const css = readFileSync(distCssPath, 'utf8');
    const js = await buildBundle();

    server = createServer((req, res) => {
      const urlPath = (req.url ?? '/').split('?')[0];
      if (urlPath === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
      if (urlPath === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(js);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(HTML_DOC);
    });

    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}/`;

    try {
      browser = await acquireBrowser();
    } catch (err) {
      skipReason = `Chromium unavailable: ${(err as Error).message.split('\n')[0]}`;
    }
  });

  after(async () => {
    await browser?.close();
    if (server) {
      await new Promise<void>((r) => server!.close(() => r()));
    }
  });

  it('keeps DatePicker and DateRangePicker popups within a 360px coarse-pointer viewport without shrinking 44px touch targets', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    for (const density of ['editorial', 'dense'] as const) {
      const ctx = await browser.newContext({
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
      });
      const page = await ctx.newPage();
      await page.goto(`${baseUrl}?density=${density}`, { waitUntil: 'load' });

      for (const [triggerLabel, popupSlot] of [
        ['Review date', 'date-picker-content'],
        ['Review window', 'date-range-picker-content'],
      ] as const) {
        await page.locator(`button[aria-label*="${triggerLabel}"]`).click();
        const popup = page.locator(`[data-slot="${popupSlot}"]`);
        await popup.waitFor({ state: 'visible' });
        await page.waitForTimeout(200);

        const metrics = await page.evaluate((slot) => {
          const pop = document.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
          const cal = pop?.querySelector<HTMLElement>('[data-slot="calendar"]');
          const pr = pop?.getBoundingClientRect();
          const cr = cal?.getBoundingClientRect();
          const days = [...(cal?.querySelectorAll<HTMLButtonElement>('tbody td button') ?? [])];
          const minDaySide = days.reduce((min, b) => {
            const r = b.getBoundingClientRect();
            return Math.min(min, r.width, r.height);
          }, Infinity);
          return {
            docScrollW: document.documentElement.scrollWidth,
            popupLeft: pr ? Math.round(pr.left) : -1,
            popupRight: pr ? Math.round(pr.right) : 9999,
            calRight: cr ? Math.round(cr.right) : 9999,
            minDaySide: Math.round(minDaySide * 10) / 10,
            dayCount: days.length,
          };
        }, popupSlot);

        assert.ok(metrics.dayCount >= 28, `${density} ${popupSlot} rendered calendar grid`);
        assert.ok(
          metrics.popupLeft >= 0 && metrics.popupRight <= 360 && metrics.calRight <= 360,
          `${density} ${popupSlot} overflowed 360px viewport: left=${metrics.popupLeft}, right=${metrics.popupRight}, calRight=${metrics.calRight}`,
        );
        assert.ok(
          metrics.docScrollW <= 360,
          `${density} ${popupSlot} caused horizontal page overflow: scrollWidth=${metrics.docScrollW}`,
        );
        assert.ok(
          metrics.minDaySide >= 43.5,
          `${density} ${popupSlot} shrank coarse touch day target below 44px: ${metrics.minDaySide}px`,
        );

        await page.keyboard.press('Escape');
        await page.waitForTimeout(160);
      }
      await ctx.close();
    }
  });

  it('styles DataTable selection checkboxes with Monolith tokens instead of raw white native inputs', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?theme=dark`, { waitUntil: 'load' });

    const info = await page.evaluate(() => {
      const section = document.querySelector('#table-section')!;
      const surface2 = getComputedStyle(document.documentElement).getPropertyValue('--surface-2').trim();
      const inputs = [...section.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
      return {
        surface2,
        count: inputs.length,
        items: inputs.map((el) => {
          const cs = getComputedStyle(el);
          return {
            checked: el.checked,
            indeterminate: el.indeterminate,
            appearance: cs.appearance,
            bg: cs.backgroundColor,
            radius: parseFloat(cs.borderTopLeftRadius),
            hasShape: el.classList.contains('monolith-shape'),
            tabIndex: el.getAttribute('tabindex'),
          };
        }),
      };
    });

    assert.equal(info.count, 3, '1 header select-all + 2 row checkboxes');
    // Unchecked row checkbox (index 2) must use appearance: none and Monolith surface-2, never native white box
    for (const item of info.items) {
      assert.equal(item.appearance, 'none', `DataTable checkbox must declare appearance: none, got ${item.appearance}`);
      assert.equal(item.hasShape, true, 'DataTable checkbox must use .monolith-shape');
      assert.ok(item.radius > 0, `DataTable checkbox must compute superellipse radius, got ${item.radius}`);
    }
    const uncheckedRow = info.items[2]!;
    assert.equal(uncheckedRow.checked, false);
    assert.notEqual(
      uncheckedRow.bg,
      'rgb(255, 255, 255)',
      'Unchecked DataTable checkbox must not paint raw white in dark mode',
    );
    // Checked row checkbox (index 1) must paint accent background, not transparent/white
    const checkedRow = info.items[1]!;
    assert.equal(checkedRow.checked, true);
    assert.notEqual(checkedRow.bg, uncheckedRow.bg, 'Checked checkbox fill must differ from unchecked fill');
    // Header tabbable, rows removed from tab sequence
    assert.equal(info.items[0]!.tabIndex, null);
    assert.equal(info.items[1]!.tabIndex, '-1');
    assert.equal(info.items[2]!.tabIndex, '-1');

    await page.close();
  });

  it('keeps ToggleGroup at intrinsic width inside stretched Stack unless w-full is explicitly requested', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    const widths = await page.evaluate(() => {
      const defEl = document.querySelector<HTMLElement>('#toggle-default-wrap [data-slot="toggle-group"]');
      const fullEl = document.querySelector<HTMLElement>('#toggle-full-wrap [data-slot="toggle-group"]');
      const parentEl = document.querySelector<HTMLElement>('#toggle-section');
      return {
        parentW: parentEl ? Math.round(parentEl.getBoundingClientRect().width) : 0,
        defaultW: defEl ? Math.round(defEl.getBoundingClientRect().width) : 0,
        fullW: fullEl ? Math.round(fullEl.getBoundingClientRect().width) : 0,
      };
    });

    assert.ok(widths.parentW >= 580, `Expected 600px test container, got ${widths.parentW}px`);
    assert.ok(
      widths.defaultW > 60 && widths.defaultW < 300,
      `Default ToggleGroup inside stretched Stack must stay intrinsic width (<300px), got ${widths.defaultW}px`,
    );
    assert.ok(
      widths.fullW >= widths.parentW - 4,
      `Explicit w-full ToggleGroup must still stretch to container (${widths.parentW}px), got ${widths.fullW}px`,
    );

    await page.close();
  });

  it('defaults ColorPicker APCA readout to on-fill contrast while supporting explicit background comparison', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?theme=dark`, { waitUntil: 'load' });

    const readouts = await page.evaluate(() => {
      const read = (id: string) => {
        const root = document.querySelector(`#${id}`)!;
        return root.textContent ?? '';
      };
      return {
        def: read('picker-default'),
        bg: read('picker-bg'),
        explicitBg: read('picker-explicit-bg'),
      };
    });

    // Default #9046CF in on-fill mode compares against best --on-accent (#ffffff -> Lc -81.1, Primary)
    assert.match(
      readouts.def,
      /Primary\s*\(8[01]\)/,
      `Default ColorPicker on #9046CF must show on-fill Primary (~81) instead of false Low warning; got: ${readouts.def}`,
    );
    assert.doesNotMatch(
      readouts.def,
      /\bLow\b/,
      `Default ColorPicker on #9046CF must not display Low contrast warning; got: ${readouts.def}`,
    );

    // Explicit compareBackground="#0d0a07" switches to on-background and labels what is measured
    assert.match(
      readouts.bg,
      /Low\s*\(2[56]\)/,
      `Explicit compareBackground must still evaluate against background (~26); got: ${readouts.bg}`,
    );
    assert.match(
      readouts.explicitBg,
      /Low\s*\(2[56]\)/,
      `Explicit contrastMode="on-background" must evaluate against theme surface (~26); got: ${readouts.explicitBg}`,
    );

    await page.close();
  });

  it('exposes horizontal overflow state in CodeBlock and supports line wrapping via wrap prop', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    const initial = await page.evaluate(() => {
      const scrollHost = document.querySelector<HTMLElement>('#code-scroll [data-slot="code-block"]')!;
      const scrollPre = scrollHost.querySelector<HTMLElement>('pre')!;
      const wrapHost = document.querySelector<HTMLElement>('#code-wrap [data-slot="code-block"]')!;
      const wrapPre = wrapHost.querySelector<HTMLElement>('pre')!;
      return {
        scrollOverflowX: scrollPre.scrollWidth - scrollPre.clientWidth,
        overflowStart: scrollHost.getAttribute('data-overflow-start'),
        overflowEnd: scrollHost.getAttribute('data-overflow-end'),
        wrapOverflowX: wrapPre.scrollWidth - wrapPre.clientWidth,
      };
    });

    assert.ok(initial.scrollOverflowX > 40, `Expected unwrapped code to overflow horizontally, got ${initial.scrollOverflowX}px`);
    assert.equal(initial.overflowEnd, 'true', 'Unwrapped overflowing CodeBlock must mark data-overflow-end="true"');
    assert.notEqual(initial.overflowStart, 'true', 'At scrollLeft=0, data-overflow-start must not be true');
    assert.ok(
      initial.wrapOverflowX <= 1,
      `CodeBlock with wrap={true} must wrap without horizontal overflow, got ${initial.wrapOverflowX}px`,
    );

    // Scroll to the far right end and verify overflow flags flip cleanly
    const afterScroll = await page.evaluate(async () => {
      const scrollHost = document.querySelector<HTMLElement>('#code-scroll [data-slot="code-block"]')!;
      const scrollPre = scrollHost.querySelector<HTMLElement>('pre')!;
      scrollPre.scrollLeft = scrollPre.scrollWidth;
      scrollPre.dispatchEvent(new Event('scroll'));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return {
        overflowStart: scrollHost.getAttribute('data-overflow-start'),
        overflowEnd: scrollHost.getAttribute('data-overflow-end'),
      };
    });

    assert.equal(afterScroll.overflowStart, 'true', 'After scrolling right, data-overflow-start must be "true"');
    assert.notEqual(afterScroll.overflowEnd, 'true', 'At the right scroll edge, data-overflow-end must clear');

    await page.close();
  });
});
