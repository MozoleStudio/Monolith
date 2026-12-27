import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as UI from './src/index.ts';

const {
  Button,
  Combobox,
  DataTable,
  Field,
  FieldLabel,
  MonolithProvider,
  Progress,
  Skeleton,
  Spinner,
  TreeView,
} = UI;

const LinkComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).Link;
const VisuallyHiddenComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).VisuallyHidden;
const PasswordInputComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).PasswordInput;
const MultiSelectComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).MultiSelect;
const TimePickerComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).TimePicker;
const BannerComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).Banner;
const AppShellComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).AppShell;

const MULTI_OPTS = [
  { value: 'ts', label: 'TypeScript' },
  { value: 'rs', label: 'Rust' },
  { value: 'go', label: 'Go' },
];

const LARGE_ROWS = Array.from({ length: 500 }, (_, i) => ({
  id: 'r-' + i,
  name: 'Record ' + String(i).padStart(3, '0'),
  score: 500 - i,
}));

function PrimitivesStage() {
  const [msValues, setMsValues] = useState<string[]>(['ts']);
  const [timeVal, setTimeVal] = useState<string | null>('09:30');
  const [bannerOpen, setBannerOpen] = useState(true);
  const [showDelayed, setShowDelayed] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      {AppShellComp ? (
        <AppShellComp
          id="test-shell"
          header={<div id="shell-header">App Header</div>}
          sidebar={<div id="shell-sidebar">App Nav</div>}
          aside={<div id="shell-aside">Inspector</div>}
          footer={<div id="shell-footer">App Footer</div>}
        >
          <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '640px' }}>
            {bannerOpen && BannerComp ? (
              <BannerComp
                id="test-banner"
                variant="warning"
                dismissible
                onDismiss={() => setBannerOpen(false)}
                action={<Button size="sm" variant="secondary">Review</Button>}
              >
                Scheduled maintenance window tonight
              </BannerComp>
            ) : null}

            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              {LinkComp ? (
                <>
                  <LinkComp id="test-link-int" href="#docs">Documentation</LinkComp>
                  <LinkComp id="test-link-ext" href="https://example.com" external>External Spec</LinkComp>
                </>
              ) : null}
              {VisuallyHiddenComp ? (
                <VisuallyHiddenComp id="test-vh" focusable as="span">
                  <a id="test-vh-link" href="#main">Skip action</a>
                </VisuallyHiddenComp>
              ) : null}
            </div>

            {PasswordInputComp ? (
              <Field invalid>
                <FieldLabel>API Secret</FieldLabel>
                <PasswordInputComp id="test-pw" defaultValue="s3cr3t!" />
              </Field>
            ) : null}

            {MultiSelectComp ? (
              <Field invalid>
                <FieldLabel>Languages</FieldLabel>
                <MultiSelectComp
                  id="test-ms"
                  options={MULTI_OPTS}
                  value={msValues}
                  onValueChange={setMsValues}
                  ariaLabel="Languages"
                />
              </Field>
            ) : null}
            <div id="ms-state">{msValues.join(',')}</div>

            {TimePickerComp ? (
              <Field invalid>
                <FieldLabel>Deploy Time</FieldLabel>
                <TimePickerComp
                  id="test-tp"
                  value={timeVal}
                  onChange={setTimeVal}
                  format="24h"
                  minuteStep={15}
                  clearable
                  aria-label="Deploy Time"
                />
              </Field>
            ) : null}
            <div id="tp-state">{timeVal ?? 'empty'}</div>

            <div>
              <Button id="trigger-delay" onClick={() => setShowDelayed(true)}>Mount Delayed</Button>
              {showDelayed ? (
                <div id="delayed-host">
                  <Spinner {...({ delayMs: 250, label: 'Delayed Spinner' } as Record<string, unknown>)} />
                  <Skeleton {...({ delayMs: 250, width: 120, height: 20 } as Record<string, unknown>)} />
                  <Progress {...({ value: 50, delayMs: 250, ariaLabel: 'Delayed Progress' } as Record<string, unknown>)} />
                </div>
              ) : null}
            </div>
          </div>
        </AppShellComp>
      ) : (
        <div id="missing-primitives">Missing RT-5 primitives</div>
      )}
    </MonolithProvider>
  );
}

function UpgradesStage() {
  const [sort, setSort] = useState<{ columnId: string; direction: 'asc' | 'desc' } | null>(null);
  const [page, setPage] = useState(1);
  const [comboVals, setComboVals] = useState<string[]>(['ts']);
  const [asyncQuery, setAsyncQuery] = useState('');

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '28px', maxWidth: '720px' }}>
        {/* 1. DataTable controlled manualSorting + pagination */}
        <div>
          <div id="dt-sort-state">{sort ? sort.columnId + ':' + sort.direction : 'none'}</div>
          <div id="dt-page-state">{String(page)}</div>
          <div id="dt-paged">
            <DataTable
              columns={[
                { id: 'name', header: 'Name', accessor: (r: { id: string; name: string; score: number }) => r.name, sortable: true },
                { id: 'score', header: 'Score', accessor: (r: { id: string; name: string; score: number }) => r.score, sortable: true },
              ]}
              data={LARGE_ROWS.slice(0, 25)}
              getRowId={(r) => r.id}
              {...({
                sort,
                onSortChange: setSort,
                manualSorting: true,
                pagination: {
                  page,
                  pageSize: 5,
                  totalItems: 25,
                  onPageChange: setPage,
                },
              } as Record<string, unknown>)}
            />
          </div>
        </div>

        {/* 2. DataTable virtualized 500 rows */}
        <div id="dt-virtual">
          <DataTable
            maxHeight={240}
            columns={[
              { id: 'name', header: 'Name', accessor: (r: { id: string; name: string; score: number }) => r.name },
              { id: 'score', header: 'Score', accessor: (r: { id: string; name: string; score: number }) => r.score },
            ]}
            data={LARGE_ROWS}
            getRowId={(r) => r.id}
            {...({
              virtualize: true,
              estimateRowHeight: 44,
              overscan: 4,
            } as Record<string, unknown>)}
          />
        </div>

        {/* 3. TreeView unmountCollapsed */}
        <div id="tv-unmount" style={{ width: '320px' }}>
          <TreeView
            {...({ unmountCollapsed: true } as Record<string, unknown>)}
            items={[
              {
                id: 'pkg',
                label: 'packages',
                children: [
                  { id: 'child-core', label: 'core-secret-child' },
                ],
              },
            ]}
          />
        </div>

        {/* 4. Combobox multiple + async */}
        <div id="combo-multi-wrap" style={{ width: '340px' }}>
          <Combobox
            id="combo-multi"
            options={MULTI_OPTS}
            ariaLabel="Multi Async Combo"
            {...({
              multiple: true,
              values: comboVals,
              onValuesChange: setComboVals,
              loading: true,
              onQueryChange: setAsyncQuery,
            } as Record<string, unknown>)}
          />
          <div id="combo-multi-state">{comboVals.join(',')}</div>
          <div id="combo-async-query">{asyncQuery}</div>
        </div>
      </div>
    </MonolithProvider>
  );
}

const stage = new URLSearchParams(window.location.search).get('stage') || 'primitives';
const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(stage === 'upgrades' ? <UpgradesStage /> : <PrimitivesStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'primitives-and-advanced-controls-harness.tsx',
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    write: false,
    alias: { '@mozole/monolith-core': coreSrcEntry },
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
  });
  return result.outputFiles[0]!.text;
}

describe('Spec Alignments and Enterprise Primitives', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
    const css = readFileSync(distCssPath, 'utf8');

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
        '<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>',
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

  it('NavigationMenuContent enters at frame-0 opacity: 1 without backdrop-root starting opacity: 0', () => {
    const navMenuSrc = readFileSync(
      join(uiRoot, 'src/components/wave4-navigation/NavigationMenu.tsx'),
      'utf8',
    );
    assert.equal(
      navMenuSrc.includes('data-[starting-style]:opacity-0'),
      false,
      'NavigationMenuContent must not animate from opacity: 0 inside frosted NavigationMenuViewport',
    );
  });

  it('renders and operates Link, VisuallyHidden, PasswordInput, MultiSelect, TimePicker, Banner, AppShell, and delayMs loaders', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=primitives`, { waitUntil: 'load' });
      await page.waitForSelector('#test-shell', { timeout: 3000 });

      // 1. AppShell landmarks & skip link
      const shellCheck = await page.evaluate(() => ({
        hasSlot: document.querySelector('[data-slot="app-shell"]') !== null,
        hasMain: document.querySelector('#test-shell main') !== null,
        hasHeader: document.querySelector('#shell-header') !== null,
        hasSidebar: document.querySelector('#shell-sidebar') !== null,
        hasAside: document.querySelector('#shell-aside') !== null,
        hasFooter: document.querySelector('#shell-footer') !== null,
      }));
      assert.deepEqual(shellCheck, {
        hasSlot: true,
        hasMain: true,
        hasHeader: true,
        hasSidebar: true,
        hasAside: true,
        hasFooter: true,
      });

      // 2. Banner visible, semantic role, dismissible
      assert.equal(await page.locator('[data-slot="banner"]').count(), 1);
      await page.locator('[data-slot="banner"] button[aria-label*="Dismiss" i], [data-slot="banner"] button[aria-label*="Close" i]').click();
      assert.equal(await page.locator('[data-slot="banner"]').count(), 0, 'Dismissing Banner must remove it');

      // 3. Link internal & external attributes
      const linkInfo = await page.evaluate(() => {
        const ext = document.getElementById('test-link-ext') as HTMLAnchorElement;
        return {
          slot: ext.getAttribute('data-slot'),
          target: ext.getAttribute('target'),
          rel: ext.getAttribute('rel') ?? '',
          hasIcon: ext.querySelector('svg') !== null,
        };
      });
      assert.equal(linkInfo.slot, 'link');
      assert.equal(linkInfo.target, '_blank');
      assert.match(linkInfo.rel, /noopener/);
      assert.equal(linkInfo.hasIcon, true);

      // 4. VisuallyHidden hides visually until focused
      const vhCheck = await page.evaluate(() => {
        const vh = document.getElementById('test-vh')!;
        const r = vh.getBoundingClientRect();
        return { slot: vh.getAttribute('data-slot'), w: r.width, h: r.height };
      });
      assert.equal(vhCheck.slot, 'visually-hidden');
      assert.ok(vhCheck.w <= 2 && vhCheck.h <= 2, `VisuallyHidden must visually collapse, got ${JSON.stringify(vhCheck)}`);

      // 5. PasswordInput starts masked, toggles visibility, inherits <Field invalid>
      const pwInput = page.locator('[data-slot="password-input"] input');
      assert.equal(await pwInput.getAttribute('type'), 'password');
      assert.equal(await pwInput.getAttribute('aria-invalid'), 'true', 'PasswordInput must inherit <Field invalid>');
      await page.locator('[data-slot="password-input"] button').click();
      assert.equal(await pwInput.getAttribute('type'), 'text', 'Clicking toggle must reveal password');
      await page.locator('[data-slot="password-input"] button').click();
      assert.equal(await pwInput.getAttribute('type'), 'password');

      // 6. MultiSelect inherits <Field invalid>, opens portaled listbox, toggles multiple selections
      assert.equal(
        await page.locator('[data-slot="multi-select"] [aria-invalid="true"], [data-slot="multi-select"][data-invalid]').count() > 0,
        true,
        'MultiSelect must inherit <Field invalid>',
      );
      await page.locator('[data-slot="multi-select"] button[aria-haspopup], [data-slot="multi-select"] [role="combobox"]').first().click();
      await page.waitForSelector('[data-slot="multi-select-content"]');
      await page.locator('[data-slot="multi-select-content"] [role="option"]').nth(1).click();
      assert.equal(await page.locator('#ms-state').textContent(), 'ts,rs');
      await page.keyboard.press('Escape');

      // 7. TimePicker inherits <Field invalid>, opens popover, selects new time, clears
      assert.equal(
        await page.locator('[data-slot="time-picker"] [aria-invalid="true"]').count() > 0,
        true,
        'TimePicker must inherit <Field invalid>',
      );
      await page.locator('[data-slot="time-picker"] button[aria-haspopup]').first().click();
      await page.waitForSelector('[data-slot="time-picker-content"]');
      await page.locator('[data-slot="time-picker-content"] button', { hasText: /^14$/ }).first().click();
      await page.locator('[data-slot="time-picker-content"] button', { hasText: /^45$/ }).first().click();
      assert.equal(await page.locator('#tp-state').textContent(), '14:45');

      // 8. delayMs hysteresis on Spinner, Skeleton, Progress
      await page.click('#trigger-delay');
      await page.waitForTimeout(60);
      const beforeDelay = await page.evaluate(() => ({
        spinner: document.querySelectorAll('#delayed-host [data-slot="spinner"]').length,
        skeleton: document.querySelectorAll('#delayed-host [data-slot="skeleton"]').length,
        progress: document.querySelectorAll('#delayed-host [data-slot="progress"]').length,
      }));
      assert.deepEqual(beforeDelay, { spinner: 0, skeleton: 0, progress: 0 }, 'delayMs=250 must suppress loaders at 60ms');
      await page.waitForTimeout(260);
      const afterDelay = await page.evaluate(() => ({
        spinner: document.querySelectorAll('#delayed-host [data-slot="spinner"]').length,
        skeleton: document.querySelectorAll('#delayed-host [data-slot="skeleton"]').length,
        progress: document.querySelectorAll('#delayed-host [data-slot="progress"]').length,
      }));
      assert.deepEqual(afterDelay, { spinner: 1, skeleton: 1, progress: 1 }, 'delayMs=250 must mount loaders once delay elapses');
    } finally {
      await context.close();
    }
  });

  it('upgrades DataTable (controlled sort/pagination/virtualization), TreeView (unmountCollapsed), and Combobox (multiple/async)', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=upgrades`, { waitUntil: 'load' });
      await page.waitForSelector('#dt-paged');

      // 1. DataTable pagination renders 5 rows per page and switches to page 2
      assert.equal(await page.locator('#dt-paged tbody tr').count(), 5, 'DataTable pagination pageSize=5 must render 5 rows');
      const firstRowP1 = await page.locator('#dt-paged tbody tr').first().textContent();
      assert.match(firstRowP1 ?? '', /Record 000/);
      await page.locator('#dt-paged [data-slot="pagination"] button', { hasText: /^2$/ }).click();
      assert.equal(await page.locator('#dt-page-state').textContent(), '2');
      const firstRowP2 = await page.locator('#dt-paged tbody tr').first().textContent();
      assert.match(firstRowP2 ?? '', /Record 005/);

      // 2. DataTable controlled manualSorting fires onSortChange without mutating caller row order
      await page.locator('#dt-paged thead th button', { hasText: 'Score' }).click();
      assert.equal(await page.locator('#dt-sort-state').textContent(), 'score:asc');
      const firstRowAfterManualSort = await page.locator('#dt-paged tbody tr').first().textContent();
      assert.match(firstRowAfterManualSort ?? '', /Record 005/, 'manualSorting must keep caller row order');

      // 3. DataTable virtualize renders a bounded window of DOM rows out of 500 and updates on scroll
      const initialVirtRows = await page.locator('#dt-virtual tbody tr[data-row-index]').count();
      assert.ok(
        initialVirtRows > 0 && initialVirtRows < 40,
        `Virtualized 500-row DataTable must mount < 40 DOM rows initially, got ${initialVirtRows}`,
      );
      await page.evaluate(() => {
        const vp = document.querySelector<HTMLElement>('#dt-virtual [data-slot="scroll-area-viewport"]')!;
        vp.scrollTop = 4400;
        vp.dispatchEvent(new Event('scroll'));
      });
      await page.waitForTimeout(80);
      const scrolledText = await page.locator('#dt-virtual tbody').textContent();
      assert.match(scrolledText ?? '', /Record (09\d|10\d|11\d)/, `Virtualized DataTable must render scrolled window around row ~100, got snippet: ${(scrolledText ?? '').slice(0, 120)}`);

      // 4. TreeView unmountCollapsed removes collapsed children from DOM until expanded
      assert.equal(
        (await page.locator('#tv-unmount').textContent())?.includes('core-secret-child'),
        false,
        'unmountCollapsed TreeView must not mount collapsed descendants in DOM',
      );
      await page.locator('#tv-unmount [role="treeitem"]').first().click();
      assert.equal(
        (await page.locator('#tv-unmount').textContent())?.includes('core-secret-child'),
        true,
        'Expanding node in unmountCollapsed TreeView must mount its children',
      );

      // 5. Combobox multiple + async onQueryChange + loading indicator
      await page.click('#combo-multi');
      await page.waitForSelector('[data-slot="combobox-content"]');
      await page.fill('#combo-multi', 'ru');
      assert.equal(await page.locator('#combo-async-query').textContent(), 'ru', 'Async Combobox must notify onQueryChange');
      assert.ok(
        (await page.locator('[data-slot="combobox-content"] [data-slot="spinner"], [data-slot="combobox-content"] [role="status"]').count()) > 0,
        'Async Combobox with loading={true} must render accessible loading status inside popup',
      );
      await page.locator('[data-slot="combobox-content"] [role="option"]').first().click();
      assert.equal(await page.locator('#combo-multi-state').textContent(), 'ts,rs', 'Multiple Combobox must append selected value');
      assert.equal(await page.locator('[data-slot="combobox-content"]').isVisible(), true, 'Multiple Combobox should remain open after toggling an option');
    } finally {
      await context.close();
    }
  });
});
