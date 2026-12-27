import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import * as DataTableModule from '../src/components/wave6-data-feedback/DataTable.tsx';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';

/**
 * DataTable keyboard topology and selection contract.
 *
 * `docs/04-human/universal-accessibility.md` (Keyboard Topology, law 2) lists `DataTable` among the
 * composite widgets that expose **exactly one tab stop** in the page's outer `Tab` sequence, with
 * arrows, `Home`/`End` and `PageUp`/`PageDown` moving focus inside. `docs/06-patterns/
 * data-media-and-content.md` (High-Density Data Tables) fixes the other two numbers: numeric
 * columns are right-aligned and tabular, and a selected row is tinted with `2^-n = 12.5%` accent
 * over `Surface 3`.
 *
 * Three layers, because each catches a different drift:
 *
 *   - rendered markup (server-rendered, fast): one `tabindex="0"` in the body, row checkboxes out
 *     of the tab sequence, the `12.5%` tint, numeric-vs-text alignment;
 *   - the roving resolver (pure): the exact index each key selects at each boundary;
 *   - a real Chromium tab walk and key presses: the number of stops the page really yields and the
 *     row that really ends up focused. A table with `n` rows must cost one stop, not `n + 1`.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const tokensCssPath = resolve(repoRoot, 'packages/core/tokens/monolith.css');

const DataTable = DataTableModule.DataTable;

interface Row {
  id: string;
  name: string;
  count: number;
}

const ROWS: Row[] = [
  { id: 'r1', name: 'Alpha', count: 1200 },
  { id: 'r2', name: 'Beta', count: 340 },
  { id: 'r3', name: 'Gamma', count: 91800 },
];

const COLUMNS: DataTableModule.DataTableColumn<Row>[] = [
  { id: 'name', header: 'Name', accessor: (row) => row.name, sortable: true },
  { id: 'count', header: 'Count', accessor: (row) => row.count },
];

function renderTable(overrides: Partial<DataTableModule.DataTableProps<Row>> = {}): string {
  const props: DataTableModule.DataTableProps<Row> = {
    columns: COLUMNS,
    data: ROWS,
    getRowId: (row) => row.id,
    selectable: true,
    ...overrides,
  };
  return renderToStaticMarkup(React.createElement(DataTable<Row>, props));
}

/** The rendered table body, including the `<tbody>` start tag so the row container is counted. */
function tableBody(html: string): string {
  const start = html.indexOf('<tbody');
  const end = html.indexOf('</tbody>');
  assert.ok(start >= 0 && end > start, 'DataTable must render a <tbody>');
  return html.slice(start, end);
}

function countMatches(source: string, pattern: RegExp): number {
  return (source.match(pattern) ?? []).length;
}

function cellClasses(rowHtml: string): string[] {
  return (rowHtml.match(/<td[^>]*class="([^"]*)"/g) ?? []).map(
    (tag) => tag.match(/class="([^"]*)"/)?.[1] ?? '',
  );
}

/* -------------------------------------------------------------------------- */
/* Rendered markup                                                            */
/* -------------------------------------------------------------------------- */

describe('DataTable exposes a single tab stop to the page', () => {
  it('yields exactly one tabindex="0" inside the table body, however many rows it has', () => {
    for (const rowCount of [1, 3, 40]) {
      const data = Array.from({ length: rowCount }, (_, i) => ({
        id: `row-${i}`,
        name: `Row ${i}`,
        count: i,
      }));
      const body = tableBody(renderTable({ data }));
      const stops = countMatches(body, /tabindex="0"/g);
      assert.equal(
        stops,
        1,
        `a ${rowCount}-row table body must contribute exactly 1 tab stop, found ${stops}`,
      );
    }
  });

  it('roves the tab stop across rows: one row at 0, every other row at -1', () => {
    const body = tableBody(renderTable());
    const rowTags = body.match(/<tr[^>]*>/g) ?? [];
    assert.equal(rowTags.length, ROWS.length);
    assert.equal(countMatches(body, /<tr[^>]*tabindex="0"/g), 1);
    assert.equal(countMatches(body, /<tr[^>]*tabindex="-1"/g), ROWS.length - 1);
  });

  it('removes the row checkboxes from the tab sequence and leaves the header checkbox tabbable', () => {
    const html = renderTable();
    const body = tableBody(html);
    const rowCheckboxes = body.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    assert.equal(rowCheckboxes.length, ROWS.length, 'every row renders a checkbox');
    for (const checkbox of rowCheckboxes) {
      assert.match(checkbox, /tabindex="-1"/, `row checkbox must leave the Tab sequence: ${checkbox}`);
    }

    const header = html.slice(html.indexOf('<thead'), html.indexOf('</thead>'));
    const selectAll = header.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
    assert.equal(selectAll.length, 1, 'the header keeps its select-all checkbox');
    assert.doesNotMatch(
      selectAll[0]!,
      /tabindex/,
      'select-all stays in the Tab sequence as the header control it is',
    );
  });

  it('keeps an empty body reachable through its own single tab stop', () => {
    const body = tableBody(renderTable({ data: [] }));
    assert.equal(countMatches(body, /tabindex="0"/g), 1);
    assert.match(body, /<tbody[^>]*tabindex="0"/, 'the row container itself carries the stop');
  });
});

describe('DataTable matches the documented row and column contract', () => {
  it('tints a selected row with 12.5% accent over Surface 3', () => {
    const html = renderTable({ selectedRowIds: new Set(['r2']) });
    const selectedRow = (tableBody(html).match(/<tr[^>]*data-selected[^>]*>/g) ?? [])[0];
    assert.ok(selectedRow, 'the selected row must be marked');
    const classes = selectedRow.match(/class="([^"]*)"/)?.[1] ?? '';

    assert.match(classes, /12\.5%/, `the selected row carries the 12.5% tint: ${classes}`);
    assert.match(classes, /color-mix\(in_oklab,var\(--accent\)_12\.5%,var\(--surface-3\)\)/);
    assert.doesNotMatch(html, /var\(--accent\)_10%/, 'no 10% accent tint may survive');
  });

  it('right-aligns and tabularises numeric columns while text columns stay left', () => {
    const html = renderTable({
      selectable: false,
      columns: [
        { id: 'name', header: 'Name', accessor: (row) => row.name },
        { id: 'count', header: 'Count', accessor: (row) => row.count },
        { id: 'pinned', header: 'Pinned', accessor: (row) => row.count, align: 'left' },
        { id: 'badge', header: 'Badge', accessor: (row) => `#${row.id}`, align: 'center' },
      ],
    });
    const body = tableBody(html);
    const firstRow = (body.match(/<tr[^>]*>[\s\S]*?<\/tr>/) ?? [])[0];
    assert.ok(firstRow, 'expected a rendered row');
    const classes = cellClasses(firstRow);
    assert.equal(classes.length, 4);

    assert.match(classes[0]!, /\btext-start\b/);
    assert.doesNotMatch(classes[0]!, /tabular-nums/);

    assert.match(classes[1]!, /\btext-right\b/);
    assert.match(classes[1]!, /tabular-nums/);

    assert.match(classes[2]!, /\btext-start\b/, 'an explicit align wins over the numeric default');
    assert.doesNotMatch(classes[2]!, /tabular-nums/);

    assert.match(classes[3]!, /\btext-center\b/);
  });

  it('right-aligns formatted quantities, and leaves an identifier on the start edge', () => {
    const html = renderTable({
      selectable: false,
      columns: [
        { id: 'size', header: 'Size', accessor: (row) => `${row.count}px` },
        { id: 'percent', header: 'Share', accessor: (row) => `${row.count} %` },
        { id: 'money', header: 'Cost', accessor: (row) => `$${row.count}` },
        { id: 'code', header: 'Code', accessor: (row) => String(row.count) },
      ],
    });
    const body = tableBody(html);
    const firstRow = (body.match(/<tr[^>]*>[\s\S]*?<\/tr>/) ?? [])[0];
    assert.ok(firstRow, 'expected a rendered row');
    const classes = cellClasses(firstRow);
    assert.equal(classes.length, 4);

    assert.match(classes[0]!, /\btext-right\b/, 'a `px` quantity aligns with the numbers');
    assert.match(classes[0]!, /tabular-nums/);
    assert.match(classes[1]!, /\btext-right\b/, 'a percentage aligns with the numbers');
    assert.match(classes[2]!, /\btext-right\b/, 'a currency amount aligns with the numbers');
    assert.match(classes[3]!, /\btext-start\b/, 'a bare digit string is an identifier, not a quantity');
    assert.doesNotMatch(classes[3]!, /tabular-nums/);
  });
});

/* -------------------------------------------------------------------------- */
/* Roving key matrix                                                          */
/* -------------------------------------------------------------------------- */

interface RoveArgs {
  key: string;
  index: number;
  count: number;
  pageSize: number;
}

const resolveRoveIndex = (
  DataTableModule as unknown as { resolveRoveIndex?: (args: RoveArgs) => number | null }
).resolveRoveIndex;

function rove(args: RoveArgs): number | null {
  assert.equal(
    typeof resolveRoveIndex,
    'function',
    'DataTable.tsx must export resolveRoveIndex so the key matrix is testable without a DOM',
  );
  return resolveRoveIndex!(args);
}

describe('DataTable roving key matrix', () => {
  it('moves one row per arrow key and clamps at both bounds', () => {
    assert.equal(rove({ key: 'ArrowDown', index: 1, count: 10, pageSize: 5 }), 2);
    assert.equal(rove({ key: 'ArrowUp', index: 1, count: 10, pageSize: 5 }), 0);
    assert.equal(rove({ key: 'ArrowDown', index: 9, count: 10, pageSize: 5 }), 9);
    assert.equal(rove({ key: 'ArrowUp', index: 0, count: 10, pageSize: 5 }), 0);
  });

  it('jumps Home to the first row and End to the last', () => {
    assert.equal(rove({ key: 'Home', index: 4, count: 10, pageSize: 5 }), 0);
    assert.equal(rove({ key: 'End', index: 4, count: 10, pageSize: 5 }), 9);
  });

  it('steps PageUp/PageDown by the visible page and clamps at both bounds', () => {
    assert.equal(rove({ key: 'PageDown', index: 0, count: 20, pageSize: 5 }), 5);
    assert.equal(rove({ key: 'PageUp', index: 7, count: 20, pageSize: 5 }), 2);
    assert.equal(rove({ key: 'PageDown', index: 18, count: 20, pageSize: 5 }), 19);
    assert.equal(rove({ key: 'PageUp', index: 2, count: 20, pageSize: 5 }), 0);
    assert.equal(
      rove({ key: 'PageDown', index: 0, count: 20, pageSize: 0 }),
      1,
      'a degenerate page size still advances',
    );
  });

  it('ignores keys that belong to selection or activation, and empty tables', () => {
    assert.equal(rove({ key: 'Enter', index: 0, count: 5, pageSize: 5 }), null);
    assert.equal(rove({ key: ' ', index: 0, count: 5, pageSize: 5 }), null);
    assert.equal(rove({ key: 'Tab', index: 0, count: 5, pageSize: 5 }), null);
    assert.equal(rove({ key: 'Home', index: 0, count: 0, pageSize: 5 }), null);
  });
});

/* -------------------------------------------------------------------------- */
/* Measured keyboard topology in Chromium                                     */
/* -------------------------------------------------------------------------- */

const ROW_COUNT = 24;

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable } from './src/components/wave6-data-feedback/DataTable.tsx';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';

const ROWS = Array.from({ length: ${ROW_COUNT} }, (_, index) => ({
  id: 'r' + (index + 1),
  name: 'Row ' + (index + 1),
  count: (index + 1) * 100,
}));

const COLUMNS = [
  { id: 'name', header: 'Name', accessor: (row) => row.name, sortable: true },
  { id: 'count', header: 'Count', accessor: (row) => row.count },
];

createRoot(document.getElementById('root')).render(
  React.createElement(
    MonolithProvider,
    { theme: 'dark', density: 'editorial' },
    React.createElement(DataTable, {
      columns: COLUMNS,
      data: ROWS,
      getRowId: (row) => row.id,
      selectable: true,
    }),
  ),
);
`;

/**
 * Scaffolding only: the compiled Tailwind layer is a build artifact, so this restores the layout
 * the row utilities produce. The key handling and the roving bookkeeping read the component's own
 * markup and constants, never this stylesheet.
 */
const HARNESS_CSS = `
html, body { margin: 0; background: #000; color: #fff; font: 14px system-ui, sans-serif; }
#root { width: 800px; }
table { border-collapse: separate; border-spacing: 0 4px; width: 100%; }
td, th { height: ${CONTROL_HEIGHTS.editorial.lg}px; text-align: left; }
`;

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith data-table keyboard harness</title>
  <link rel="stylesheet" href="/tokens.css" />
  <link rel="stylesheet" href="/harness.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

const requireFromUi = createRequire(join(uiRoot, 'package.json'));
const requireFromRepo = createRequire(join(repoRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

async function buildHarnessBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'data-table-keyboard-harness.tsx',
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
  return built.outputFiles[0]!.text;
}

let browser: Browser | undefined;
let page: Page | undefined;
let server: Server | undefined;
let harnessUrl = '';
let skipReason: string | undefined;

before(async () => {
  const tokensCss = readFileSync(tokensCssPath, 'utf8');
  const bundle = await buildHarnessBundle();

  server = createServer((req, res) => {
    if (req.url === '/tokens.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(tokensCss);
      return;
    }
    if (req.url === '/harness.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(HARNESS_CSS);
      return;
    }
    if (req.url === '/app.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
      res.end(bundle);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(HTML_DOC);
  });

  await new Promise<void>((resolveListen) => {
    server!.listen(0, '127.0.0.1', () => resolveListen());
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('Harness server did not expose a TCP port');
  }
  harnessUrl = `http://127.0.0.1:${address.port}/`;

  try {
    browser = await acquireBrowser();
  } catch (error) {
    // A missing Chromium is an environment gap, not a conformance result; report it as a skip so
    // `pnpm test` stays runnable on machines that only install the unit-test dependency set.
    skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
    return;
  }
  page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolveClose) => server!.close(() => resolveClose()));
  }
});

async function openHarness(): Promise<Page> {
  assert.ok(page, 'Harness page is not available');
  await page.goto(harnessUrl, { waitUntil: 'load' });
  await page.waitForSelector('[data-slot="data-table"] tbody tr');
  return page;
}

/** Focuses the row the widget currently offers as its tab stop. */
async function focusActiveRow(target: Page): Promise<void> {
  await target.evaluate(() => {
    const row = document.querySelector<HTMLElement>('tbody tr[tabindex="0"]');
    if (!row) throw new Error('The table body exposes no tab stop');
    row.focus();
  });
}

/** Index of the focused row among the body's rows, or -1 when focus sits on something else. */
async function focusedRowIndex(target: Page): Promise<number> {
  return target.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('tbody tr'));
    return rows.indexOf(document.activeElement as HTMLTableRowElement);
  });
}

async function bodyTabStops(target: Page): Promise<number> {
  return target.evaluate(() => document.querySelectorAll('tbody [tabindex="0"]').length);
}

describe('DataTable measured keyboard topology', () => {
  it('[A11Y-01] costs one body stop no matter how many rows the table has', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const harness = await openHarness();

    assert.equal(await harness.getByRole('table').count(), 1, 'header stops belong to a semantic table');
    assert.equal(await harness.getByRole('grid').count(), 0);
    const stops: Array<{ tag: string; inBody: boolean }> = [];
    for (let i = 0; i < ROW_COUNT + 4; i++) {
      await harness.keyboard.press('Tab');
      const stop = await harness.evaluate(() => {
        const element = document.activeElement as HTMLElement | null;
        if (!element || element === document.body) return null;
        return {
          tag: element.tagName.toLowerCase(),
          inBody: Boolean(element.closest('tbody')),
        };
      });
      if (!stop) break;
      stops.push(stop);
    }

    const bodyStops = stops.filter((stop) => stop.inBody);
    assert.equal(
      bodyStops.length,
      1,
      `a ${ROW_COUNT}-row body must cost 1 Tab stop, walked: ${stops
        .map((stop) => `${stop.tag}${stop.inBody ? ':tbody' : ''}`)
        .join(' -> ')}`,
    );
    assert.deepEqual(
      stops.map((stop) => stop.tag),
      ['input', 'button', 'tr'],
      'the walk is select-all, the sort control, then one row',
    );
  });

  it('moves the roving stop with End and Home and keeps exactly one stop behind it', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const harness = await openHarness();
    await focusActiveRow(harness);
    assert.equal(await focusedRowIndex(harness), 0);

    await harness.keyboard.press('End');
    assert.equal(await focusedRowIndex(harness), ROW_COUNT - 1, 'End must reach the last row');
    assert.equal(await bodyTabStops(harness), 1, 'the tab stop roved, it did not multiply');

    await harness.keyboard.press('Home');
    assert.equal(await focusedRowIndex(harness), 0, 'Home must reach the first row');
    assert.equal(await bodyTabStops(harness), 1);
  });

  it('steps PageDown/PageUp by a visible page and clamps at both bounds', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const harness = await openHarness();
    await focusActiveRow(harness);

    await harness.keyboard.press('PageDown');
    const afterOnePage = await focusedRowIndex(harness);
    assert.ok(
      afterOnePage > 1,
      `PageDown must skip a visible page, not one row (landed on ${afterOnePage})`,
    );

    for (let i = 0; i < 8; i++) await harness.keyboard.press('PageDown');
    assert.equal(await focusedRowIndex(harness), ROW_COUNT - 1, 'PageDown clamps at the last row');

    await harness.keyboard.press('PageUp');
    const afterUp = await focusedRowIndex(harness);
    assert.ok(afterUp < ROW_COUNT - 1, 'PageUp must move back towards the first row');

    for (let i = 0; i < 8; i++) await harness.keyboard.press('PageUp');
    assert.equal(await focusedRowIndex(harness), 0, 'PageUp clamps at the first row');
    assert.equal(await bodyTabStops(harness), 1);
  });

  it('still roves one row per arrow key', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const harness = await openHarness();
    await focusActiveRow(harness);

    await harness.keyboard.press('ArrowDown');
    assert.equal(await focusedRowIndex(harness), 1);
    await harness.keyboard.press('ArrowUp');
    assert.equal(await focusedRowIndex(harness), 0);
  });

  it('selects the active row with Space without adding a stop or a checkbox round trip', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const harness = await openHarness();
    await focusActiveRow(harness);

    await harness.keyboard.press('Space');
    const afterSpace = await harness.evaluate(() => ({
      onRow: document.activeElement?.tagName.toLowerCase() === 'tr',
      checked: document.querySelector<HTMLInputElement>('tbody tr input[type="checkbox"]')?.checked,
      bodyStops: document.querySelectorAll('tbody [tabindex="0"]').length,
    }));
    assert.equal(afterSpace.onRow, true, 'Space must not move focus into the checkbox');
    assert.equal(afterSpace.checked, true, 'Space must select the row');
    assert.equal(afterSpace.bodyStops, 1);
  });
});
