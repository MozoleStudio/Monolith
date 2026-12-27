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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
  Button,
  Combobox,
  CommandPalette,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FloatingNav,
  FloatingNavLink,
  Input,
  MonolithProvider,
  MultiSelect,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './src/index.ts';

const OPTIONS = [
  { value: 'eu', label: 'Frankfurt' },
  { value: 'us', label: 'Virginia' },
  { value: 'ap', label: 'Tokyo' },
];

function AriaAndTrapStage() {
  const [outerOpen, setOuterOpen] = useState(false);
  const [nestedOpen, setNestedOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Narrow container (< 600px) forces FloatingNav split hamburger menu trigger active */}
        <div id="nav-host" style={{ width: 420 }}>
          <FloatingNav
            layout="split"
            sticky={false}
            brand={<span>Monolith</span>}
            links={
              <>
                <FloatingNavLink href="#docs">Docs</FloatingNavLink>
                <FloatingNavLink href="#lab">Lab</FloatingNavLink>
              </>
            }
            actions={<Button size="sm">Start</Button>}
          />
        </div>

        <div id="ms-host" style={{ width: 320 }}>
          <MultiSelect ariaLabel="Regions" options={OPTIONS} />
        </div>

        <div id="cb-host" style={{ width: 320 }}>
          <Combobox ariaLabel="Target cluster" options={OPTIONS} />
        </div>

        <div id="select-host" style={{ width: 320 }}>
          <Select defaultValue="eu">
            <SelectTrigger aria-label="Primary region"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="eu">Frankfurt</SelectItem>
              <SelectItem value="us">Virginia</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Field invalid>
          <FieldLabel>API Token</FieldLabel>
          <Input />
          <FieldDescription>Scoped read token</FieldDescription>
          <FieldError>Token is required</FieldError>
        </Field>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Dialog open={outerOpen} onOpenChange={setOuterOpen}>
            <DialogTrigger id="outer-trig">Open Outer Dialog</DialogTrigger>
            <DialogContent id="outer-dialog">
              <DialogHeader>
                <DialogTitle>Outer Dialog</DialogTitle>
                <DialogDescription>Contains a nested dialog trigger.</DialogDescription>
              </DialogHeader>
              <Input id="outer-input" aria-label="Outer note" />
              <Dialog open={nestedOpen} onOpenChange={setNestedOpen}>
                <DialogTrigger id="nested-trig">Open Nested Dialog</DialogTrigger>
                <DialogContent id="nested-dialog">
                  <DialogHeader>
                    <DialogTitle>Nested Dialog</DialogTitle>
                    <DialogDescription>Topmost modal trap test.</DialogDescription>
                  </DialogHeader>
                  <Input id="nested-input" aria-label="Nested confirmation" />
                  <DialogFooter>
                    <Button id="nested-action" variant="secondary">Inspect</Button>
                    <DialogClose id="nested-close">Done</DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <DialogFooter>
                <DialogClose id="outer-close">Close Outer</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
            <AlertDialogTrigger id="alert-trig">Open Alert</AlertDialogTrigger>
            <AlertDialogContent id="alert-dialog">
              <AlertDialogHeader>
                <AlertDialogTitle>Confirm Action</AlertDialogTitle>
                <AlertDialogDescription>Irreversible action check.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel id="alert-cancel">Cancel</AlertDialogCancel>
                <AlertDialogAction id="alert-confirm" variant="destructive">Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
            <DrawerTrigger id="drawer-trig">Open Drawer</DrawerTrigger>
            <DrawerContent id="drawer-dialog" side="right">
              <DrawerHeader>
                <DrawerTitle>Inspector Drawer</DrawerTitle>
              </DrawerHeader>
              <Input id="drawer-input" aria-label="Drawer filter" />
              <DrawerClose id="drawer-close">Close</DrawerClose>
            </DrawerContent>
          </Drawer>

          <Button id="palette-trig" onClick={() => setPaletteOpen(true)}>Open Palette</Button>
          <CommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            items={[
              { id: 'cmd-1', label: 'Run Diagnostics' },
              { id: 'cmd-2', label: 'Export Snapshot' },
            ]}
          />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<AriaAndTrapStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'aria-overlay-trap-harness.tsx',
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

async function findBrokenAriaRefs(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const broken: string[] = [];
    const attrs = ['aria-controls', 'aria-labelledby', 'aria-describedby'] as const;
    for (const attr of attrs) {
      for (const el of document.querySelectorAll<HTMLElement>(`[${attr}]`)) {
        const raw = (el.getAttribute(attr) ?? '').trim();
        if (!raw) continue;
        for (const id of raw.split(/\s+/)) {
          if (!document.getElementById(id)) {
            const slot = el.getAttribute('data-slot') ?? el.tagName.toLowerCase();
            const label = el.getAttribute('aria-label') ?? '';
            broken.push(`${slot}("${label}") ${attr}="${id}" -> missing element`);
          }
        }
      }
    }
    return broken;
  });
}

async function assertRapidTabTrap(
  page: Page,
  containerSelector: string,
  label: string,
  steps = 20,
): Promise<void> {
  const violations: string[] = [];

  for (const dir of ['Tab', 'Shift+Tab'] as const) {
    for (let i = 0; i < steps; i += 1) {
      await page.keyboard.press(dir);
      const state = await page.evaluate((sel) => {
        const container = document.querySelector<HTMLElement>(sel);
        const active = document.activeElement as HTMLElement | null;
        if (!container || !active) {
          return { inside: false, guard: false, tag: active?.tagName ?? 'NONE', slot: '' };
        }
        const guard = active.hasAttribute('data-base-ui-focus-guard');
        const inside = container.contains(active);
        return {
          inside,
          guard,
          tag: active.tagName,
          id: active.id,
          slot: active.getAttribute('data-slot') ?? '',
        };
      }, containerSelector);

      if (state.guard) {
        violations.push(`${label} [${dir} #${i + 1}]: landed on [data-base-ui-focus-guard] sentinel`);
        break;
      }
      if (!state.inside) {
        violations.push(
          `${label} [${dir} #${i + 1}]: focus escaped container ${containerSelector} -> <${state.tag}#${state.id} data-slot="${state.slot}">`,
        );
        break;
      }
    }
  }

  assert.deepEqual(violations, [], `Modal focus trap violations (${label}):\n${violations.join('\n')}`);
}

describe('Phase 6 — Valid ARIA IDREFs and synchronous modal focus traps', () => {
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

  it('[A11Y-09] all aria-controls, aria-labelledby, and aria-describedby references resolve in both closed and open popup states', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#ms-host button', { state: 'visible' });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      // 1. All popups closed: zero dangling IDREFs
      const closedBroken = await findBrokenAriaRefs(page);
      assert.deepEqual(closedBroken, [], `Broken ARIA IDREFs in closed state:\n${closedBroken.join('\n')}`);

      // 2. MultiSelect open -> aria-controls resolves to [role="listbox"]
      const msTrigger = page.locator('#ms-host button[aria-haspopup="listbox"]');
      await msTrigger.click();
      await page.locator('[data-slot="multi-select-content"]').waitFor({ state: 'visible' });
      assert.equal(await msTrigger.getAttribute('aria-expanded'), 'true');
      const msControls = await msTrigger.getAttribute('aria-controls');
      assert.ok(msControls, 'Open MultiSelect must publish aria-controls');
      assert.equal(await page.locator(`[id="${msControls}"]`).getAttribute('role'), 'listbox');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs while MultiSelect open');
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="multi-select-content"]').waitFor({ state: 'hidden' });
      assert.equal(await msTrigger.getAttribute('aria-expanded'), 'false');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs after MultiSelect closes');

      // 3. Combobox open -> aria-controls resolves to [role="listbox"]
      const cbInput = page.locator('#cb-host input[role="combobox"]');
      await cbInput.click();
      await page.locator('[data-slot="combobox-content"]').waitFor({ state: 'visible' });
      assert.equal(await cbInput.getAttribute('aria-expanded'), 'true');
      const cbControls = await cbInput.getAttribute('aria-controls');
      assert.ok(cbControls, 'Open Combobox must publish aria-controls');
      assert.equal(await page.locator(`[id="${cbControls}"]`).getAttribute('role'), 'listbox');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs while Combobox open');
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="combobox-content"]').waitFor({ state: 'hidden' });
      assert.equal(await cbInput.getAttribute('aria-expanded'), 'false');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs after Combobox closes');

      // 4. Select open -> aria-controls resolves to [role="listbox"]
      const selectTrigger = page.locator('#select-host [data-slot="select-trigger"]');
      await selectTrigger.click();
      await page.locator('[data-slot="select-content"]').waitFor({ state: 'visible' });
      assert.equal(await selectTrigger.getAttribute('aria-expanded'), 'true');
      const selectControls = await selectTrigger.getAttribute('aria-controls');
      assert.ok(selectControls, 'Open Select must publish aria-controls');
      assert.equal(await page.locator(`[id="${selectControls}"]`).getAttribute('role'), 'listbox');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs while Select open');
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="select-content"]').waitFor({ state: 'hidden' });
      assert.equal(await selectTrigger.getAttribute('aria-expanded'), 'false');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs after Select closes');

      // 5. FloatingNav mobile menu open -> aria-controls resolves to dialog
      const navTrigger = page.locator('#nav-host button[aria-label="Toggle navigation menu"]');
      await navTrigger.click();
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'visible' });
      assert.equal(await navTrigger.getAttribute('aria-expanded'), 'true');
      const navControls = await navTrigger.getAttribute('aria-controls');
      assert.ok(navControls, 'Open FloatingNav menu trigger must publish aria-controls');
      assert.equal(await page.locator(`[id="${navControls}"]`).getAttribute('role'), 'dialog');
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs while FloatingNav menu open');
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'hidden' });
      assert.deepEqual(await findBrokenAriaRefs(page), [], 'Broken ARIA IDREFs after FloatingNav menu closes');
    } finally {
      await context.close();
    }
  });

  it('[OVERLAY-07] outer dialog, nested dialog, AlertDialog, Drawer, and CommandPalette trap rapid Tab/Shift+Tab without landing on focus-guard sentinels or escaping', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#outer-trig', { state: 'visible' });

      // 1. Outer Dialog + Nested Dialog
      await page.locator('#outer-trig').click();
      await page.locator('#outer-dialog').waitFor({ state: 'visible' });
      await assertRapidTabTrap(page, '#outer-dialog', 'Outer Dialog', 20);

      await page.locator('#nested-trig').click();
      await page.locator('#nested-dialog').waitFor({ state: 'visible' });
      await assertRapidTabTrap(page, '#nested-dialog', 'Nested Dialog', 20);

      // Escape closes ONLY nested dialog; outer dialog remains active & trapped
      await page.keyboard.press('Escape');
      await page.locator('#nested-dialog').waitFor({ state: 'hidden' });
      await page.locator('#outer-dialog').waitFor({ state: 'visible' });
      await assertRapidTabTrap(page, '#outer-dialog', 'Outer Dialog after nested close', 10);

      await page.keyboard.press('Escape');
      await page.locator('#outer-dialog').waitFor({ state: 'hidden' });

      // 2. AlertDialog
      await page.locator('#alert-trig').click();
      await page.locator('#alert-dialog').waitFor({ state: 'visible' });
      await assertRapidTabTrap(page, '#alert-dialog', 'AlertDialog', 16);
      await page.keyboard.press('Escape');
      await page.locator('#alert-dialog').waitFor({ state: 'hidden' });

      // 3. Drawer
      await page.locator('#drawer-trig').click();
      await page.locator('#drawer-dialog').waitFor({ state: 'visible' });
      await assertRapidTabTrap(page, '#drawer-dialog', 'Drawer', 16);
      await page.keyboard.press('Escape');
      await page.locator('#drawer-dialog').waitFor({ state: 'hidden' });

      // 4. CommandPalette
      await page.locator('#palette-trig').click();
      await page.locator('[data-slot="command-palette"]').waitFor({ state: 'visible' });
      await assertRapidTabTrap(page, '[data-slot="command-palette"]', 'CommandPalette', 12);
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="command-palette"]').waitFor({ state: 'hidden' });
    } finally {
      await context.close();
    }
  });
});
