import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import * as ChartHelpers from '../src/components/wave7-data-visualization/helpers.ts';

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
  AppShell,
  Avatar,
  AreaChart,
  BarChart,
  Button,
  Calendar,
  Carousel,
  DataTable,
  DatePicker,
  DateRangePicker,
  Field,
  FieldLabel,
  Input,
  LineChart,
  MonolithProvider,
  Sidebar,
  SidebarItem,
  TimePicker,
} = UI;

const SLIDES = [
  { id: 's1', content: React.createElement('div', { style: { height: 120, padding: 16 } }, 'Slide 1') },
  { id: 's2', content: React.createElement('div', { style: { height: 120, padding: 16 } }, 'Slide 2') },
  { id: 's3', content: React.createElement('div', { style: { height: 120, padding: 16 } }, 'Slide 3') },
];

const CHART_SERIES = [
  {
    id: 'eu-core',
    label: 'Avrupa Merkezi Dagitim Hatti',
    data: [
      { label: 'Jan', value: 120 },
      { label: 'Feb', value: 150 },
      { label: 'Mar', value: 180 },
      { label: 'Apr', value: 210 },
    ],
  },
  {
    id: 'us-backup',
    label: 'Kuzey Amerika Yedekleme Kumesi',
    data: [
      { label: 'Jan', value: 90 },
      { label: 'Feb', value: 95 },
      { label: 'Mar', value: 110 },
      { label: 'Apr', value: 115 },
    ],
  },
];

const SHORT_SERIES = [
  {
    id: 'rev',
    label: 'Rev',
    data: [
      { label: 'Q1', value: 80 },
      { label: 'Q2', value: 95 },
      { label: 'Q3', value: 110 },
    ],
  },
];

const STAGGER_BAR_DATA = [
  { label: 'A', value: 123456 },
  { label: 'B', value: 234567 },
  { label: 'C', value: 345678 },
  { label: 'D', value: 456789 },
  { label: 'E', value: 567890 },
  { label: 'F', value: 678901 },
];

const TABLE_COLS = [
  { id: 'name', header: 'Service Name', accessor: (r) => r.name, sortable: true, width: '160px' },
  { id: 'region', header: 'Region', accessor: (r) => r.region, sortable: true, width: '140px' },
  { id: 'latency', header: 'Latency', accessor: (r) => r.latency, sortable: true, width: '140px' },
  { id: 'status', header: 'Status', accessor: (r) => r.status, sortable: true, width: '140px' },
];

const TABLE_ROWS = [
  { id: 'r1', name: 'Gateway Core', region: 'eu-central-1', latency: '14 ms', status: 'Healthy' },
  { id: 'r2', name: 'Edge Proxy', region: 'us-east-1', latency: '21 ms', status: 'Healthy' },
];

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') ?? 'core';
  const [loading, setLoading] = useState(false);
  const [shellWidth, setShellWidth] = useState(900);
  const [preventedClicks, setPreventedClicks] = useState(0);

  window.__setLoading = setLoading;
  window.__setShellWidth = setShellWidth;

  return (
    <MonolithProvider theme="dark" density="editorial">
      {mode === 'core' && (
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24, width: 420 }}>
          <div id="carousel-host">
            <Carousel slides={SLIDES} ariaLabel="Parity carousel" />
          </div>

          <div id="avatar-host">
            <Avatar name="Ada Lovelace" status="online" />
          </div>

          <div id="button-host">
            <Button data-testid="loading-btn" loading={loading}>
              Save changes
            </Button>
          </div>

          <div id="calendar-host">
            <Calendar defaultMonth={new Date(2026, 4, 1)} selected={new Date(2026, 4, 5)} locale="en" />
          </div>

          <div id="pickers-host" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div id="dp-standalone">
              <DatePicker aria-label="Start date" locale="en" />
            </div>
            <div id="dp-standalone-val">
              <DatePicker defaultValue={new Date(2026, 4, 10)} aria-label="Start date" locale="en" />
            </div>
            <div id="drp-standalone">
              <DateRangePicker aria-label="Travel dates" locale="en" />
            </div>
            <div id="tp-standalone">
              <TimePicker defaultValue="09:30" aria-label="Deploy Time" />
            </div>

            <Field data-testid="field-dp">
              <FieldLabel>Launch Date</FieldLabel>
              <DatePicker locale="en" />
            </Field>
            <Field data-testid="field-drp">
              <FieldLabel>Release Window</FieldLabel>
              <DateRangePicker locale="en" />
            </Field>
            <Field data-testid="field-tp">
              <FieldLabel>Deploy Time</FieldLabel>
              <TimePicker defaultValue="09:30" />
            </Field>
          </div>

          <div id="field-labels-host" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Field data-testid="fl-optional">
              <FieldLabel {...({ optionalText: '(istege bagli)' } as Record<string, unknown>)}>Not</FieldLabel>
              <Input />
            </Field>
            <Field data-testid="fl-required-bare">
              <FieldLabel required>E-posta</FieldLabel>
              <Input required />
            </Field>
            <Field data-testid="fl-required-native">
              <FieldLabel required {...({ requiredText: '(zorunlu)' } as Record<string, unknown>)}>E-posta</FieldLabel>
              <Input required />
            </Field>
            <Field data-testid="fl-required-custom">
              <FieldLabel required {...({ requiredText: '(zorunlu)' } as Record<string, unknown>)}>Ozel Alan</FieldLabel>
              <Input />
            </Field>
          </div>
        </div>
      )}

      {mode === 'shell' && (
        <div id="shell-container" style={{ width: shellWidth + 'px', border: '1px solid #333' }}>
          <AppShell
            sidebar={
              <Sidebar drawerBelow={720} drawerLabel="Open navigation">
                <SidebarItem label="Overview" active />
                <SidebarItem
                  label="Stay Open"
                  onClick={(e) => {
                    e.preventDefault();
                    setPreventedClicks((c) => c + 1);
                  }}
                />
              </Sidebar>
            }
          >
            <div id="shell-main-content" data-prevented={String(preventedClicks)}>Workspace</div>
          </AppShell>
        </div>
      )}

      {mode === 'charts' && (
        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div id="chart-touch-host" style={{ width: 520 }}>
            <LineChart
              title="Touch Telemetry"
              summary="Steady upward trend."
              series={SHORT_SERIES}
              height={200}
              {...({
                labels: {
                  keyboardHintSingle: 'Ok tuslari ile gezin, Escape ile kapatin.',
                },
              } as Record<string, unknown>)}
            />
          </div>
          <div id="chart-narrow-line" style={{ width: 340 }}>
            <LineChart title="Narrow Line" series={CHART_SERIES} height={200} />
          </div>
          <div id="chart-narrow-area" style={{ width: 340 }}>
            <AreaChart title="Narrow Area" series={CHART_SERIES} height={200} />
          </div>
          <div id="chart-wide-line" style={{ width: 860 }}>
            <LineChart title="Wide Line" series={SHORT_SERIES} height={200} />
          </div>
          <div id="chart-stagger-bar" style={{ width: 320 }}>
            <BarChart title="Stagger Bar" data={STAGGER_BAR_DATA} showValues height={200} />
          </div>
        </div>
      )}

      {mode === 'table' && (
        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div id="table-ltr" style={{ width: 320 }}>
            <DataTable columns={TABLE_COLS} data={TABLE_ROWS} getRowId={(r) => r.id} />
          </div>
          <div id="table-rtl" dir="rtl" style={{ width: 320 }}>
            <DataTable columns={TABLE_COLS} data={TABLE_ROWS} getRowId={(r) => r.id} />
          </div>
        </div>
      )}
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

describe('Widget interaction and layout contracts', { concurrency: 3 }, () => {
  let browser: Browser;
  let server: Server;
  let baseUrl = '';

  before(async () => {
    const esbuild = requireFromUi('esbuild') as EsbuildLike;
    const bundled = await esbuild.build({
      stdin: {
        contents: HARNESS_TSX,
        resolveDir: uiRoot,
        loader: 'tsx',
        sourcefile: 'widget-parity-contracts-harness.tsx',
      },
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      target: ['es2022'],
      jsx: 'automatic',
      alias: { '@mozole/monolith-core': coreSrcEntry },
      define: { 'process.env.NODE_ENV': '"production"' },
    });
    const js = bundled.outputFiles[0]!.text;
    const css = readFileSync(distCssPath, 'utf8');
    const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${css}</style></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;

    server = createServer((req, res) => {
      if (req.url === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(js);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(html);
    });
    await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Failed to bind parity harness server');
    baseUrl = `http://127.0.0.1:${addr.port}`;
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    server.closeAllConnections?.();
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  });

  async function openMode(mode: 'core' | 'shell' | 'charts' | 'table', viewport = { width: 1024, height: 900 }): Promise<Page> {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/?mode=${mode}`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    return page;
  }

  it('wrapLegendLabel wraps words and breaks oversized tokens cleanly', () => {
    const wrapLegendLabel = (ChartHelpers as Record<string, unknown>).wrapLegendLabel as
      | ((label: string, maxWidthPx: number, fontSizePx: number, fontWeight?: number) => string[])
      | undefined;
    assert.equal(typeof wrapLegendLabel, 'function', 'wrapLegendLabel must be exported from wave7-data-visualization/helpers.ts');
    const wrapped = wrapLegendLabel!('Avrupa Merkezi Dagitim Hatti', 120, 12, 500);
    assert.ok(wrapped.length >= 2, `Expected multi-line wrap, got ${JSON.stringify(wrapped)}`);
    assert.equal(wrapped.join(' '), 'Avrupa Merkezi Dagitim Hatti');
    const broken = wrapLegendLabel!('Supercalifragilisticexpialidocious', 60, 12, 500);
    assert.ok(broken.length >= 3, `Expected character-level break for long token, got ${JSON.stringify(broken)}`);
    assert.equal(broken.join(''), 'Supercalifragilisticexpialidocious');
  });

  it('Carousel enforces <= 4px dead zone and WAI-ARIA group + aria-current dot contract', async () => {
    const page = await openMode('core');
    try {
      const aria = await page.evaluate(() => {
        const host = document.getElementById('carousel-host')!;
        const group = host.querySelector('[aria-label="Slide pagination"]');
        const dots = [...(group?.querySelectorAll('button') ?? [])];
        return {
          containerRole: group?.getAttribute('role'),
          dotRoles: dots.map((d) => d.getAttribute('role')),
          dotCurrents: dots.map((d) => d.getAttribute('aria-current')),
          dotSelecteds: dots.map((d) => d.getAttribute('aria-selected')),
        };
      });
      assert.equal(aria.containerRole, 'group', 'Pagination container must use role="group"');
      assert.deepEqual(aria.dotRoles, [null, null, null], 'Pagination dots must not use role="tab"');
      assert.deepEqual(aria.dotCurrents, ['true', null, null], 'Active dot must expose aria-current="true"');
      assert.deepEqual(aria.dotSelecteds, [null, null, null], 'Dots must not expose aria-selected');

      const viewport = page.locator('#carousel-host [data-slot="carousel"] > div').first();
      const box = await viewport.boundingBox();
      assert.ok(box, 'Carousel viewport bounding box required');
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;

      // Exact 4px drag must remain inert (dead zone is <= 4px)
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - 4, cy);
      const txAt4 = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#carousel-host [data-slot="carousel"] > div > div')!;
        return track.style.transform;
      });
      assert.equal(txAt4, 'translate3d(0%, 0px, 0px)', `Exact 4px move must not arm drag, got ${txAt4}`);

      // 5px drag must arm and translate the track
      await page.mouse.move(cx - 5, cy);
      const txAt5 = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#carousel-host [data-slot="carousel"] > div > div')!;
        return track.style.transform;
      });
      await page.mouse.up();
      assert.notEqual(txAt5, 'translate3d(0%, 0px, 0px)', `5px move must arm drag and translate track, got ${txAt5}`);
    } finally {
      await page.context().close();
    }
  });

  it('Avatar status dot exposes role="img" alongside aria-label', async () => {
    const page = await openMode('core');
    try {
      const status = await page.evaluate(() => {
        const dot = document.querySelector('#avatar-host [aria-label^="Status:"]');
        return { role: dot?.getAttribute('role'), label: dot?.getAttribute('aria-label') };
      });
      assert.equal(status.role, 'img');
      assert.equal(status.label, 'Status: online');
    } finally {
      await page.context().close();
    }
  });

  it('Button loading state disables label opacity transition while spinner is mounted', async () => {
    const page = await openMode('core');
    try {
      await page.evaluate(() => (window as unknown as { __setLoading: (v: boolean) => void }).__setLoading(true));
      await page.waitForSelector('[data-testid="loading-btn"] [data-slot="button-loader"]', { timeout: 2000 });
      const whileLoading = await page.evaluate(() => {
        const btn = document.querySelector('[data-testid="loading-btn"]')!;
        const labelWrap = btn.querySelector('span > span') as HTMLElement;
        return {
          className: labelWrap.className,
          opacity: getComputedStyle(labelWrap).opacity,
          transitionProperty: getComputedStyle(labelWrap).transitionProperty,
        };
      });
      assert.equal(whileLoading.opacity, '0');
      assert.ok(whileLoading.className.includes('transition-none'), `Expected transition-none during showLoader, got ${whileLoading.className}`);
      assert.equal(whileLoading.transitionProperty, 'none');
    } finally {
      await page.context().close();
    }
  });

  it('Calendar uses formatToParts numeric day for visible text and aria-label while preserving 44px coarse touch target', async () => {
    const page = await openMode('core');
    try {
      const cal = await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('#calendar-host td button')].find(
          (b) => b.textContent?.trim() === '5',
        );
        return {
          text: btn?.textContent?.trim() ?? '',
          ariaLabel: btn?.getAttribute('aria-label') ?? '',
          className: btn?.className ?? '',
        };
      });
      assert.equal(cal.text, '5');
      assert.ok(cal.ariaLabel.includes('5') && !cal.ariaLabel.includes('05'), `Expected numeric day "5" without leading zero in "${cal.ariaLabel}"`);
      assert.ok(
        cal.className.includes('pointer-coarse:min-w-[var(--touch-min)]'),
        'Calendar day button must keep pointer-coarse:min-w-[var(--touch-min)]',
      );
      assert.ok(
        cal.className.includes('pointer-coarse:min-h-[var(--touch-min)]'),
        'Calendar day button must keep pointer-coarse:min-h-[var(--touch-min)]',
      );
    } finally {
      await page.context().close();
    }
  });

  it('DatePicker, DateRangePicker, and TimePicker preserve Label-in-Name and FieldLabel wiring without breaking A11Y-05', async () => {
    const page = await openMode('core');
    try {
      const checks = await page.evaluate(() => {
        const readStandalone = (id: string) => {
          const btn = document.querySelector<HTMLButtonElement>(`#${id} button[aria-haspopup]`)!;
          return {
            visible: btn.textContent?.trim() ?? '',
            ariaLabel: btn.getAttribute('aria-label'),
            labelledBy: btn.getAttribute('aria-labelledby'),
          };
        };
        const readField = (testId: string) => {
          const field = document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!;
          const label = field.querySelector<HTMLLabelElement>('label')!;
          const btn = field.querySelector<HTMLButtonElement>('button[aria-haspopup]')!;
          const labelledBy = (btn.getAttribute('aria-labelledby') ?? '').trim();
          const ids = labelledBy ? labelledBy.split(/\s+/) : [];
          const resolvedName = ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ').trim();
          return {
            htmlFor: label.getAttribute('for'),
            controlId: btn.getAttribute('id'),
            labelId: label.getAttribute('id'),
            labelledBy,
            includesLabelId: Boolean(label.id && ids.includes(label.id)),
            visible: btn.textContent?.trim() ?? '',
            resolvedName,
          };
        };
        return {
          dp: readStandalone('dp-standalone'),
          dpVal: readStandalone('dp-standalone-val'),
          drp: readStandalone('drp-standalone'),
          tp: readStandalone('tp-standalone'),
          fDp: readField('field-dp'),
          fDrp: readField('field-drp'),
          fTp: readField('field-tp'),
        };
      });

      assert.equal(checks.dp.ariaLabel, 'Select date: Start date');
      assert.ok(checks.dpVal.ariaLabel?.startsWith(`${checks.dpVal.visible}: Start date`), `Got ${checks.dpVal.ariaLabel}`);
      assert.equal(checks.drp.ariaLabel, 'Select date range: Travel dates');
      assert.equal(checks.tp.ariaLabel, '09:30: Deploy Time');

      for (const [name, f] of [
        ['DatePicker', checks.fDp],
        ['DateRangePicker', checks.fDrp],
        ['TimePicker', checks.fTp],
      ] as const) {
        assert.equal(f.htmlFor, f.controlId, `${name}: label for must match control id`);
        assert.equal(f.includesLabelId, true, `${name}: aria-labelledby (${f.labelledBy}) must include FieldLabel id (${f.labelId})`);
        assert.ok(
          f.resolvedName.startsWith(f.visible),
          `${name}: accessible name "${f.resolvedName}" must start with visible text "${f.visible}"`,
        );
      }
    } finally {
      await page.context().close();
    }
  });

  it('FieldLabel supports localizable optionalText and requiredText without hardcoded English leak or double announcement', async () => {
    const page = await openMode('core');
    try {
      const info = await page.evaluate(() => {
        const read = (testId: string) => {
          const el = document.querySelector(`[data-testid="${testId}"] [data-slot="field-label"]`)!;
          const reqSpan = el.querySelector('[data-slot="field-required"]');
          const optSpan = el.querySelector('[data-slot="field-optional"]');
          const srOnly = el.querySelector('.sr-only');
          return {
            text: el.textContent?.trim() ?? '',
            optText: optSpan?.textContent ?? null,
            reqText: reqSpan?.textContent ?? null,
            reqAriaHidden: reqSpan?.getAttribute('aria-hidden') ?? null,
            srOnlyText: srOnly?.textContent ?? null,
          };
        };
        return {
          optional: read('fl-optional'),
          bare: read('fl-required-bare'),
          native: read('fl-required-native'),
          custom: read('fl-required-custom'),
        };
      });

      assert.equal(info.optional.optText, '(istege bagli)');
      assert.equal(info.bare.srOnlyText, null, 'Bare required FieldLabel must not inject hardcoded English sr-only text');
      assert.equal(info.native.reqText, '(zorunlu)');
      assert.equal(info.native.reqAriaHidden, 'true', 'requiredText must be aria-hidden when bound input already has native required');
      assert.equal(info.custom.reqText, '(zorunlu)');
      assert.equal(info.custom.reqAriaHidden, null, 'requiredText must remain exposed when bound control lacks required/aria-required');
    } finally {
      await page.context().close();
    }
  });

  it('AppShell shares container width with Sidebar, stacks below drawerBelow, renders fullWidth trigger, and closes drawer on item click unless prevented', async () => {
    const page = await openMode('shell');
    try {
      // Wide (900px > 720px): rail mode, horizontal body
      const wide = await page.evaluate(() => {
        const body = document.querySelector<HTMLElement>('[data-slot="app-shell-body"]')!;
        return {
          flexDirection: getComputedStyle(body).flexDirection,
          hasRail: Boolean(document.querySelector('[data-slot="sidebar"]')),
          hasTrigger: Boolean(document.querySelector('[data-slot="sidebar-trigger"]')),
        };
      });
      assert.equal(wide.hasRail, true, 'AppShell at 900px must render Sidebar as rail');
      assert.equal(wide.hasTrigger, false);
      assert.equal(wide.flexDirection, 'row');

      // Narrow (600px <= 720px): stacked column body + fullWidth drawer trigger
      await page.evaluate(() => (window as unknown as { __setShellWidth: (w: number) => void }).__setShellWidth(600));
      await page.waitForSelector('[data-slot="sidebar-trigger"]', { timeout: 2000 });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const narrow = await page.evaluate(() => {
        const body = document.querySelector<HTMLElement>('[data-slot="app-shell-body"]')!;
        const slot = document.querySelector<HTMLElement>('[data-slot="app-shell-sidebar"]')!;
        const trigger = document.querySelector<HTMLElement>('[data-slot="sidebar-trigger"]')!;
        return {
          flexDirection: getComputedStyle(body).flexDirection,
          slotWidth: slot.getBoundingClientRect().width,
          triggerWidth: trigger.getBoundingClientRect().width,
        };
      });
      assert.equal(narrow.flexDirection, 'column', 'AppShell body must stack vertically below drawerBelow');
      assert.ok(
        Math.abs(narrow.slotWidth - narrow.triggerWidth) <= 2,
        `Drawer trigger must be fullWidth (${narrow.triggerWidth} vs slot ${narrow.slotWidth})`,
      );

      // Open drawer, click item with preventDefault() -> stays open
      await page.locator('[data-slot="sidebar-trigger"]').click();
      await page.waitForSelector('[data-slot="drawer-content"]', { timeout: 2000 });
      await page.locator('[data-slot="drawer-content"] button', { hasText: 'Stay Open' }).click();
      await page.waitForTimeout(100);
      assert.equal(await page.locator('[data-slot="drawer-content"]').count(), 1, 'defaultPrevented item click must keep drawer open');

      // Click normal item -> closes drawer
      await page.locator('[data-slot="drawer-content"] button', { hasText: 'Overview' }).click();
      await page.waitForFunction(() => document.querySelector('[data-slot="drawer-content"]') === null, undefined, { timeout: 2000 });
    } finally {
      await page.context().close();
    }
  });

  it('ChartShell supports touch tap readout and customizable sr-only keyboard hint, BarChart staggers values, and Line/Area render narrow bottom legends', async () => {
    const page = await openMode('charts');
    try {
      // 1. Custom keyboard hint in aria-describedby + touch pointerdown readout
      const hintCheck = await page.evaluate(() => {
        const plot = document.querySelector<HTMLElement>('#chart-touch-host [data-slot="chart-plot"]')!;
        const ids = (plot.getAttribute('aria-describedby') ?? '').trim().split(/\s+/).filter(Boolean);
        return ids.map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
      });
      assert.match(hintCheck, /Steady upward trend\./);
      assert.match(hintCheck, /Ok tuslari ile gezin, Escape ile kapatin\./);

      // Dispatch touch pointerdown -> opens readout, focus does not clear it, pointercancel clears it
      await page.evaluate(() => {
        const plot = document.querySelector<HTMLElement>('#chart-touch-host [data-slot="chart-plot"]')!;
        const rect = plot.getBoundingClientRect();
        plot.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true,
          pointerType: 'touch',
          clientX: rect.left + rect.width * 0.5,
          clientY: rect.top + rect.height * 0.5,
        }));
      });
      await page.waitForSelector('#chart-touch-host [data-slot="chart-readout"]', { timeout: 2000 });

      await page.evaluate(() => {
        const plot = document.querySelector<HTMLElement>('#chart-touch-host [data-slot="chart-plot"]')!;
        plot.focus();
      });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
      const afterFocus = await page.locator('#chart-touch-host [data-slot="chart-readout"]').count();
      assert.equal(afterFocus, 1, 'Focus after touch tap must not clear readout');

      await page.evaluate(() => {
        const plot = document.querySelector<HTMLElement>('#chart-touch-host [data-slot="chart-plot"]')!;
        plot.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'touch' }));
      });
      await page.waitForFunction(
        () => document.querySelector('#chart-touch-host [data-slot="chart-readout"]') === null,
        undefined,
        { timeout: 2000 },
      );

      // 2. Narrow LineChart & AreaChart bottom legends (no truncation, swatch lines, no overlap)
      const narrowCheck = await page.evaluate(() => {
        const inspect = (sel: string) => {
          const card = document.querySelector<HTMLElement>(sel)!;
          const svg = card.querySelector<SVGSVGElement>('svg')!;
          const labels = [...svg.querySelectorAll<SVGTextElement>('[data-slot="chart-direct-label"]')];
          const swatches = [...svg.querySelectorAll<SVGLineElement>('g > line[stroke-width="2.5"]')];
          const hasEllipsis = labels.some((t) => (t.textContent ?? '').includes('…'));
          const cardRect = card.getBoundingClientRect();
          const overflows = labels.some((t) => {
            const r = t.getBoundingClientRect();
            return r.right > cardRect.right + 1.5 || r.left < cardRect.left - 1.5;
          });
          return { labelCount: labels.length, swatchCount: swatches.length, hasEllipsis, overflows };
        };
        return {
          narrowLine: inspect('#chart-narrow-line [data-slot="line-chart"]'),
          narrowArea: inspect('#chart-narrow-area [data-slot="area-chart"]'),
          wideLine: inspect('#chart-wide-line [data-slot="line-chart"]'),
        };
      });
      assert.ok(narrowCheck.narrowLine.swatchCount === 2, `Narrow LineChart must render 2 legend swatches, got ${narrowCheck.narrowLine.swatchCount}`);
      assert.equal(narrowCheck.narrowLine.hasEllipsis, false, 'Narrow LineChart bottom legend must wrap instead of truncating');
      assert.equal(narrowCheck.narrowLine.overflows, false, 'Narrow LineChart bottom legend must not overflow card');
      assert.ok(narrowCheck.narrowArea.swatchCount === 2, `Narrow AreaChart must render 2 legend swatches, got ${narrowCheck.narrowArea.swatchCount}`);
      assert.equal(narrowCheck.narrowArea.hasEllipsis, false, 'Narrow AreaChart bottom legend must wrap instead of truncating');
      assert.equal(narrowCheck.narrowArea.overflows, false, 'Narrow AreaChart bottom legend must not overflow card');
      assert.equal(narrowCheck.wideLine.swatchCount, 0, 'Wide LineChart with short labels must keep right-side direct labels');

      // 3. BarChart showValues staggering
      const barStagger = await page.evaluate(() => {
        const svg = document.querySelector<SVGSVGElement>('#chart-stagger-bar svg')!;
        const rects = [...svg.querySelectorAll<SVGRectElement>('[data-slot="chart-bar"]')];
        const labels = [...svg.querySelectorAll<SVGTextElement>('[data-slot="chart-direct-label"]')];
        const offsets = labels.map((t, i) => Number(rects[i]!.getAttribute('y')) - Number(t.getAttribute('y')));
        return { offsets };
      });
      assert.ok(barStagger.offsets.length >= 2);
      assert.ok(
        Math.abs((barStagger.offsets[1]! - barStagger.offsets[0]!) - 13) <= 1,
        `Expected odd bar value label staggered by 13px, got offsets ${JSON.stringify(barStagger.offsets)}`,
      );
    } finally {
      await page.context().close();
    }
  });

  it('DataTable scrolls horizontally to keep focused rows and focus-visible sort buttons in view (LTR and RTL)', async () => {
    const page = await openMode('table');
    try {
      for (const { id, dir } of [
        { id: 'table-ltr', dir: 'ltr' },
        { id: 'table-rtl', dir: 'rtl' },
      ] as const) {
        // Row focus restores start edge into viewport
        const rowScroll = await page.evaluate(
          ({ hostId, direction }) => {
            const host = document.getElementById(hostId)!;
            const scroller = [...host.querySelectorAll<HTMLElement>('div')].find((d) => d.scrollWidth > d.clientWidth)!;
            scroller.scrollLeft = direction === 'rtl' ? -200 : 200;
            const before = scroller.scrollLeft;
            const row = host.querySelector<HTMLTableRowElement>('tbody tr')!;
            row.focus();
            return { before, after: scroller.scrollLeft };
          },
          { hostId: id, direction: dir },
        );
        if (dir === 'ltr') {
          assert.ok(rowScroll.before > 0, `${dir}: test setup must horizontally scroll table`);
          assert.ok(rowScroll.after < rowScroll.before, `${dir}: focusing row must pull start edge back into view (${rowScroll.before} -> ${rowScroll.after})`);
        } else {
          assert.ok(rowScroll.before < 0, `${dir}: test setup must horizontally scroll table negatively`);
          assert.ok(rowScroll.after > rowScroll.before, `${dir}: focusing row must pull start edge back into view (${rowScroll.before} -> ${rowScroll.after})`);
        }

        // Keyboard focus on clipped sort button scrolls it into view
        const sortBtn = page.locator(`#${id} thead th button`).last();
        await page.evaluate((hostId) => {
          const host = document.getElementById(hostId)!;
          const scroller = [...host.querySelectorAll<HTMLElement>('div')].find((d) => d.scrollWidth > d.clientWidth)!;
          scroller.scrollLeft = 0;
        }, id);
        await page.locator(`#${id} thead th button`).first().focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        const sortVisible = await sortBtn.evaluate((el, hostId) => {
          const host = document.getElementById(hostId)!;
          const scroller = [...host.querySelectorAll<HTMLElement>('div')].find((d) => d.scrollWidth > d.clientWidth)!;
          const vr = scroller.getBoundingClientRect();
          const br = el.getBoundingClientRect();
          return {
            inView: br.left >= vr.left - 1 && br.right <= vr.right + 1,
            scrollLeft: scroller.scrollLeft,
          };
        }, id);
        assert.equal(sortVisible.inView, true, `${dir}: focused sort button must be scrolled into view (scrollLeft=${sortVisible.scrollLeft})`);
      }
    } finally {
      await page.context().close();
    }
  });
});
