import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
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
import {
  CommandPalette,
  DataTable,
  Input,
  InputGroup,
  LineChart,
  MonolithProvider,
  MultiSelect,
  ScrollArea,
} from './src/index.ts';

const COLUMNS = [
  { id: 'id', header: 'ID', accessor: (r: { id: string; service: string }) => r.id },
  { id: 'service', header: 'Service', accessor: (r: { id: string; service: string }) => r.service },
];

const ROWS = [
  { id: 'svc-1', service: 'Gateway Core' },
  { id: 'svc-2', service: 'Telemetry Hub' },
];

const SERIES = [
  {
    id: 'rps',
    label: 'Throughput',
    data: [
      { label: 'Mon', value: 120 },
      { label: 'Tue', value: 165 },
      { label: 'Wed', value: 148 },
      { label: 'Thu', value: 190 },
    ],
  },
];

const MULTI_OPTIONS = [
  { value: 'eu', label: 'Frankfurt' },
  { value: 'us', label: 'Virginia' },
  { value: 'ap', label: 'Tokyo' },
];

function FocusStage() {
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 680 }}>
        <button id="kb-primer" type="button">Keyboard Primer</button>

        <div id="chart-section">
          <LineChart title="Request Throughput" series={SERIES} height={180} />
        </div>

        <div id="scroll-section" style={{ width: 280, height: 140 }}>
          <ScrollArea viewportTabIndex={0} style={{ width: 280, height: 140 }}>
            <div style={{ height: 420, width: 420, padding: 16 }}>
              Scrollable content panel for keyboard focus ring inspection.
            </div>
          </ScrollArea>
        </div>

        <div id="table-section">
          <DataTable
            columns={COLUMNS}
            data={ROWS}
            getRowId={(r) => r.id}
            searchable
            searchPlaceholder="Filter services"
          />
        </div>

        <div id="multiselect-section" style={{ width: 320 }}>
          <MultiSelect
            ariaLabel="Regions"
            options={MULTI_OPTIONS}
            defaultValues={['eu']}
            searchable
            searchPlaceholder="Filter regions"
          />
        </div>

        <div id="input-group-section" style={{ width: 320 }}>
          <InputGroup leading={<span>https://</span>}>
            <Input id="grouped-input" aria-label="Endpoint host" placeholder="api.example.com" />
          </InputGroup>
        </div>

        <div id="palette-section">
          <button id="open-palette" type="button" onClick={() => setPaletteOpen(true)}>
            Open Command Palette
          </button>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            items={[
              { id: 'deploy', label: 'Deploy Cluster' },
              { id: 'logs', label: 'Open Logs' },
            ]}
          />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<FocusStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'focus-visibility-harness.tsx',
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

interface FocusIndicatorReport {
  matchesFocusVisible: boolean;
  outlineStyle: string;
  outlineWidth: number;
  afterVisible: boolean;
  afterBorderWidth: number;
  visible: boolean;
}

async function inspectFocusRing(page: Page, selector: string): Promise<FocusIndicatorReport> {
  return page.locator(selector).first().evaluate((el) => {
    const hasAlpha = (color: string): boolean => {
      if (!color || color === 'transparent') return false;
      const legacy = color.match(/^(?:rgba|hsla)\([^,]+,[^,]+,[^,]+,\s*(none|[0-9.]+)\s*\)$/i);
      if (legacy) return legacy[1]!.toLowerCase() !== 'none' && parseFloat(legacy[1]!) > 0;
      const slash = color.match(/\/\s*(none|[0-9.]+)%?\s*\)$/i);
      if (slash) return slash[1]!.toLowerCase() !== 'none' && parseFloat(slash[1]!) > 0;
      return true;
    };
    const cs = getComputedStyle(el);
    const outlineWidth = parseFloat(cs.outlineWidth) || 0;
    const hasOutline = cs.outlineStyle !== 'none' && outlineWidth >= 2 && hasAlpha(cs.outlineColor);
    const after = getComputedStyle(el, '::after');
    const sides = [
      { style: after.borderTopStyle, width: parseFloat(after.borderTopWidth) || 0, color: after.borderTopColor },
      { style: after.borderRightStyle, width: parseFloat(after.borderRightWidth) || 0, color: after.borderRightColor },
      { style: after.borderBottomStyle, width: parseFloat(after.borderBottomWidth) || 0, color: after.borderBottomColor },
      { style: after.borderLeftStyle, width: parseFloat(after.borderLeftWidth) || 0, color: after.borderLeftColor },
    ];
    const afterBorderWidth = Math.min(...sides.map((s) => s.width));
    const afterOpacity = parseFloat(after.opacity);
    const afterVisible =
      after.content !== 'none' &&
      sides.every((s) => s.style !== 'none' && s.width >= 2 && hasAlpha(s.color)) &&
      (Number.isNaN(afterOpacity) || afterOpacity > 0.5);
    return {
      matchesFocusVisible: el.matches(':focus-visible'),
      outlineStyle: cs.outlineStyle,
      outlineWidth,
      afterVisible,
      afterBorderWidth,
      visible: hasOutline || afterVisible,
    };
  });
}

describe('Phase 1 — Keyboard focus indicator cascade integrity', () => {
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

  it('[A11Y-08] Chart plot, ScrollArea viewport, DataTable search and row, MultiSelect search, CommandPalette search, and InputGroup shell all show visible keyboard focus indicators', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 960 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#kb-primer', { state: 'visible' });

      // Enter keyboard modality so :focus-visible activates consistently across targets
      await page.locator('#kb-primer').focus();
      await page.keyboard.press('Tab');

      const violations: string[] = [];

      const directTargets: Array<[string, string]> = [
        ['Chart plot', '#chart-section [data-slot="chart-plot"]'],
        ['ScrollArea viewport', '#scroll-section [data-slot="scroll-area-viewport"]'],
        ['DataTable search input', '#table-section input[type="search"]'],
        ['DataTable row', '#table-section tbody tr[tabindex="0"]'],
      ];

      for (const [label, selector] of directTargets) {
        const loc = page.locator(selector).first();
        await loc.focus();
        await page.keyboard.press('Shift');
        const report = await inspectFocusRing(page, selector);
        if (!report.matchesFocusVisible || !report.visible) {
          violations.push(
            `${label}: expected visible >=2px focus ring, got ${JSON.stringify(report)}`,
          );
        }
      }

      // MultiSelect search input inside open popup
      await page.locator('#multiselect-section button[aria-haspopup="listbox"]').click();
      const msSearch = page.locator('[data-slot="multi-select-content"] input[type="search"]');
      await msSearch.waitFor({ state: 'visible' });
      await msSearch.focus();
      await page.keyboard.press('Shift');
      const msReport = await inspectFocusRing(page, '[data-slot="multi-select-content"] input[type="search"]');
      if (!msReport.matchesFocusVisible || !msReport.visible) {
        violations.push(
          `MultiSelect search input: expected visible >=2px focus ring, got ${JSON.stringify(msReport)}`,
        );
      }
      await page.keyboard.press('Escape');

      // CommandPalette search input (or its enclosing search header)
      await page.locator('#open-palette').click();
      const cpInput = page.locator('[data-slot="command-palette-input"]');
      await cpInput.waitFor({ state: 'visible' });
      await cpInput.focus();
      await page.keyboard.press('Shift');
      const cpReport = await cpInput.evaluate((el) => {
        const hasAlpha = (color: string): boolean => {
          if (!color || color === 'transparent') return false;
          const legacy = color.match(/^(?:rgba|hsla)\([^,]+,[^,]+,[^,]+,\s*(none|[0-9.]+)\s*\)$/i);
          if (legacy) return legacy[1]!.toLowerCase() !== 'none' && parseFloat(legacy[1]!) > 0;
          const slash = color.match(/\/\s*(none|[0-9.]+)%?\s*\)$/i);
          if (slash) return slash[1]!.toLowerCase() !== 'none' && parseFloat(slash[1]!) > 0;
          return true;
        };
        const check = (node: HTMLElement | null) => {
          if (!node) return false;
          const cs = getComputedStyle(node);
          const ow = parseFloat(cs.outlineWidth) || 0;
          if (cs.outlineStyle !== 'none' && ow >= 2 && hasAlpha(cs.outlineColor)) return true;
          const after = getComputedStyle(node, '::after');
          const sides = [
            { style: after.borderTopStyle, width: parseFloat(after.borderTopWidth) || 0, color: after.borderTopColor },
            { style: after.borderRightStyle, width: parseFloat(after.borderRightWidth) || 0, color: after.borderRightColor },
            { style: after.borderBottomStyle, width: parseFloat(after.borderBottomWidth) || 0, color: after.borderBottomColor },
            { style: after.borderLeftStyle, width: parseFloat(after.borderLeftWidth) || 0, color: after.borderLeftColor },
          ];
          const op = parseFloat(after.opacity);
          return (
            after.content !== 'none' &&
            sides.every((s) => s.style !== 'none' && s.width >= 2 && hasAlpha(s.color)) &&
            (Number.isNaN(op) || op > 0.5)
          );
        };
        return {
          focusVisible: el.matches(':focus-visible'),
          inputHasRing: check(el as HTMLElement),
          wrapperHasRing: check(el.parentElement),
        };
      });
      if (!cpReport.focusVisible || (!cpReport.inputHasRing && !cpReport.wrapperHasRing)) {
        violations.push(
          `CommandPalette search input: expected visible >=2px focus indicator on input or search wrapper, got ${JSON.stringify(cpReport)}`,
        );
      }
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => {
        const cp = document.querySelector('[data-slot="command-palette"]');
        const root = document.getElementById('root');
        const input = document.getElementById('grouped-input');
        return !cp && !root?.hasAttribute('inert') && !input?.closest('[inert]');
      });

      // InputGroup contract: inner input suppresses outline while outer shell paints >=2px outline
      await page.locator('#grouped-input').focus();
      await page.keyboard.press('Shift');
      await page.waitForFunction(() => document.getElementById('grouped-input')?.matches(':focus-visible'));
      const innerInputReport = await inspectFocusRing(page, '#grouped-input');
      const outerShellReport = await inspectFocusRing(page, '#input-group-section [data-slot="input-group"]');
      if (innerInputReport.outlineStyle !== 'none') {
        violations.push(
          `InputGroup inner input must suppress native outline (delegated to outer shell), got ${innerInputReport.outlineStyle}`,
        );
      }
      if (!outerShellReport.visible) {
        violations.push(
          `InputGroup outer shell must paint >=2px focus ring when inner input is focused, got ${JSON.stringify(outerShellReport)}`,
        );
      }

      assert.deepEqual(violations, [], `Keyboard focus indicator violations:\n${violations.join('\n')}`);
    } finally {
      await context.close();
    }
  });
});
