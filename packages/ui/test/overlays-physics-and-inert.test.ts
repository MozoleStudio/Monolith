import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { releaseVelocity, springKeyframes } from '../src/utils/spring-settle.ts';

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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Carousel,
  Combobox,
  CommandPalette,
  DataTable,
  DensityScope,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  FloatingNav,
  FloatingNavLink,
  MonolithProvider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sidebar,
  SidebarItem,
  SidebarSection,
  SidebarToggle,
  Slider,
  ToastProvider,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
} from './src/index.ts';

const COMBO_OPTS = Array.from({ length: 10 }, (_, i) => ({
  value: 'opt-' + i,
  label: 'Option ' + i,
}));

function ComboboxAndTableStage() {
  const [val, setVal] = useState<string | null>(null);
  const [bottomVal, setBottomVal] = useState<string | null>(null);
  const rows = Array.from({ length: 36 }, (_, i) => ({
    id: 'row-' + i,
    name: 'Item ' + i,
    metric: String(i * 10),
  }));

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div
          id="clip-host"
          style={{
            overflow: 'hidden',
            height: '80px',
            border: '1px solid var(--border-subtle)',
            padding: '12px',
          }}
        >
          <Combobox
            id="clipped-combo"
            options={COMBO_OPTS}
            value={val}
            onValueChange={setVal}
            ariaLabel="Clipped Combobox"
          />
        </div>
        <div id="selected-val">{val ?? 'none'}</div>

        <div style={{ marginTop: '420px' }}>
          <Combobox
            id="bottom-combo"
            options={COMBO_OPTS}
            value={bottomVal}
            onValueChange={setBottomVal}
            ariaLabel="Bottom Combobox"
          />
        </div>

        <div id="sticky-table-wrap" style={{ marginTop: '40px', paddingBottom: '900px' }}>
          <DataTable
            stickyHeader
            columns={[
              { id: 'name', header: 'Name', accessor: (r: { id: string; name: string; metric: string }) => r.name },
              { id: 'metric', header: 'Metric', accessor: (r: { id: string; name: string; metric: string }) => r.metric },
            ]}
            data={rows}
            getRowId={(r) => r.id}
          />
        </div>
      </div>
    </MonolithProvider>
  );
}

function FloatingNavStage() {
  const [dlgOpen, setDlgOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div id="fn-page" style={{ minHeight: '180vh', padding: '16px' }}>
        <DensityScope density="dense">
          <div id="dense-unified">
            <FloatingNav
              layout="unified"
              brand={<span>Monolith</span>}
              links={
                <>
                  <FloatingNavLink href="#docs">Docs</FloatingNavLink>
                  <FloatingNavLink href="#api">API</FloatingNavLink>
                </>
              }
            />
          </div>
          <div id="dense-split" style={{ marginTop: '16px' }}>
            <FloatingNav
              layout="split"
              brand={<span>Split</span>}
              links={
                <>
                  <FloatingNavLink href="#docs">Docs</FloatingNavLink>
                  <FloatingNavLink href="#api">API</FloatingNavLink>
                  <FloatingNavLink href="#lab">Lab</FloatingNavLink>
                </>
              }
              actions={<Button id="open-fn-dialog" size="sm" onClick={() => setDlgOpen(true)}>Dlg</Button>}
            />
          </div>
        </DensityScope>
        <main id="fn-main" style={{ marginTop: '40px' }}>
          <Button id="bg-btn">Background Action</Button>
        </main>
        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nested Dialog</DialogTitle>
              <DialogDescription>Tests single-active frost with FloatingNav menu</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </div>
    </MonolithProvider>
  );
}

function ToastReopenProbe() {
  const toast = useToast();
  const [lastId, setLastId] = useState<string>('');
  return (
    <div style={{ display: 'flex', gap: '8px' }}>
      <Button
        id="toast-add-same"
        onClick={() => {
          const id = toast.add({ title: 'Saved', description: 'Changes committed', type: 'success' });
          setLastId(String(id));
        }}
      >
        Save
      </Button>
      <Button
        id="toast-close-last"
        onClick={() => {
          if (lastId) toast.close(lastId);
        }}
      >
        Close Last
      </Button>
    </div>
  );
}

function PhysicsAndStateStage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bottomDrawerOpen, setBottomDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [sidebarClicks, setSidebarClicks] = useState(0);
  const [panelSizes, setPanelSizes] = useState<number[]>([30, 70]);
  const [sizesChangeCalls, setSizesChangeCalls] = useState(0);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <ToastProvider>
        <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Toast reopen */}
          <ToastReopenProbe />

          {/* Drawer (right + bottom with inner scroll) */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button id="open-right-drawer" onClick={() => setDrawerOpen(true)}>Right Drawer</Button>
            <Button id="open-bottom-drawer" onClick={() => setBottomDrawerOpen(true)}>Bottom Drawer</Button>
          </div>
          <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
            <DrawerContent id="test-right-drawer" side="right">
              <DrawerHeader>
                <DrawerTitle>Right Sheet</DrawerTitle>
                <DrawerDescription>Tests 4px dead zone and modal lock</DrawerDescription>
              </DrawerHeader>
            </DrawerContent>
          </Drawer>
          <Drawer open={bottomDrawerOpen} onOpenChange={setBottomDrawerOpen}>
            <DrawerContent id="test-bottom-drawer" side="bottom">
              <DrawerHeader>
                <DrawerTitle>Scrollable Sheet</DrawerTitle>
                <DrawerDescription>Inner list scroll must not drag sheet</DrawerDescription>
              </DrawerHeader>
              <div
                id="drawer-inner-scroll"
                style={{ height: '140px', overflowY: 'auto', border: '1px solid var(--border-subtle)' }}
              >
                {Array.from({ length: 24 }, (_, i) => (
                  <div key={i} style={{ padding: '10px' }}>Scroll row {i}</div>
                ))}
              </div>
            </DrawerContent>
          </Drawer>

          {/* Carousel */}
          <div id="test-carousel" style={{ width: '400px' }}>
            <Carousel
              slides={[
                { id: 'c1', content: <div style={{ height: '120px' }}>C1</div> },
                { id: 'c2', content: <div style={{ height: '120px' }}>C2</div> },
              ]}
            />
          </div>

          {/* Vertical Slider */}
          <div id="test-vslider" style={{ height: '180px' }}>
            <Slider orientation="vertical" defaultValue={50} label="Volume" />
          </div>

          {/* Sidebar narrow collapsed + desktop disabled */}
          <div id="narrow-sidebar-host" style={{ width: '480px', border: '1px solid var(--border-subtle)' }}>
            <Sidebar collapsed={true} drawerBelow={720} drawerLabel="Open Narrow Nav">
              <SidebarSection title="Menu">
                <SidebarItem label="Dashboard Label" />
              </SidebarSection>
            </Sidebar>
          </div>

          <div id="disabled-sidebar-host" style={{ width: '900px', height: '200px' }}>
            <Sidebar disabled drawerBelow={null} header={<SidebarToggle id="disabled-sb-toggle" />}>
              <SidebarSection title="Nav">
                <SidebarItem
                  id="disabled-sb-item"
                  label="Settings"
                  onClick={() => setSidebarClicks((c) => c + 1)}
                />
              </SidebarSection>
            </Sidebar>
            <span id="disabled-sb-clicks">{sidebarClicks}</span>
          </div>

          {/* Controlled ResizableGroup */}
          <div id="ctrl-resizable" style={{ width: '400px', height: '100px' }}>
            <Button id="set-sizes-60-40" onClick={() => setPanelSizes([60, 40])}>60/40</Button>
            <span id="sizes-change-count">{sizesChangeCalls}</span>
            <ResizableGroup
              orientation="horizontal"
              {...({
                sizes: panelSizes,
                onSizesChange: (next: number[]) => {
                  setPanelSizes(next);
                  setSizesChangeCalls((c) => c + 1);
                },
              } as Record<string, unknown>)}
            >
              <ResizablePanel>Left</ResizablePanel>
              <ResizableHandle id="ctrl-res-handle" aria-label="Resize" />
              <ResizablePanel>Right</ResizablePanel>
            </ResizableGroup>
          </div>

          {/* CommandPalette + contentEditable */}
          <div id="test-editor" contentEditable suppressContentEditableWarning style={{ padding: '8px', border: '1px solid var(--border-subtle)' }}>
            Rich editor content
          </div>
          <Button id="test-outside-focus">Outside Focus</Button>
          <CommandPalette
            open={cmdOpen}
            onOpenChange={setCmdOpen}
            items={[{ id: 'cmd-1', label: 'Run Task', group: 'Tasks' }]}
          />

          {/* AlertDialogAction custom render destructive preservation */}
          <Button id="open-alert-custom" onClick={() => setAlertOpen(true)}>Open Alert</Button>
          <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
            <AlertDialogContent destructive>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete item?</AlertDialogTitle>
                <AlertDialogDescription>Irreversible action</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel id="alert-cancel-btn">Cancel</AlertDialogCancel>
                <AlertDialogAction render={<button type="button" id="alert-custom-action" />}>
                  Delete Forever
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </ToastProvider>
    </MonolithProvider>
  );
}

function ZIndexAndInertStage() {
  const [selectOpen, setSelectOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <TooltipProvider>
        <ToastProvider>
          <div id="z-stage" style={{ padding: '24px' }}>
            <FloatingNav
              id="z-nav"
              sticky
              brand={<span>Z</span>}
              links={<FloatingNavLink href="#h">Home</FloatingNavLink>}
            />
            <Dialog open>
              <DialogContent id="z-dialog">
                <DialogHeader>
                  <DialogTitle>Modal Host</DialogTitle>
                  <DialogDescription>Contains nested Select, Popover, and Combobox</DialogDescription>
                </DialogHeader>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '12px' }}>
                  <Select open={selectOpen} onOpenChange={setSelectOpen} defaultValue="a">
                    <SelectTrigger id="z-select-trig" aria-label="Nested Select"><SelectValue /></SelectTrigger>
                    <SelectContent id="z-select-content">
                      <SelectItem value="a">Alpha</SelectItem>
                    </SelectContent>
                  </Select>
                  <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
                    <PopoverTrigger render={<Button id="z-pop-trig" variant="secondary" />}>Nested Popover</PopoverTrigger>
                    <PopoverContent id="z-pop-content">Inside dialog</PopoverContent>
                  </Popover>
                  <Combobox id="z-combo" options={COMBO_OPTS} ariaLabel="Nested Combo" />
                  <Tooltip open>
                    <TooltipTrigger render={<Button id="z-tip-trig" variant="ghost" />}>Tip</TooltipTrigger>
                    <TooltipContent id="z-tip-content">Above all</TooltipContent>
                  </Tooltip>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </ToastProvider>
      </TooltipProvider>
    </MonolithProvider>
  );
}

const stage = new URLSearchParams(window.location.search).get('stage') || 'combo';
const mountEl = document.getElementById('root') || document.getElementById('app-shell');
if (mountEl) {
  createRoot(mountEl).render(
    stage === 'nav'
      ? <FloatingNavStage />
      : stage === 'physics'
        ? <PhysicsAndStateStage />
        : stage === 'zindex'
          ? <ZIndexAndInertStage />
          : <ComboboxAndTableStage />,
  );
}
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'overlays-physics-and-inert-harness.tsx',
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

describe('Overlays, Physics, State Machines, and Z-Index / Inert', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
    const { readFileSync } = requireFromRepo('node:fs') as typeof import('node:fs');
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
      const mountId = url.searchParams.get('rootless') === '1' ? 'app-shell' : 'root';
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        `<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="${mountId}"></div><script src="/app.js"></script></body></html>`,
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

  it('portals Combobox outside overflow-hidden with viewport flip and touch-safe selection, and keeps page-level DataTable stickyHeader', async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 640 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=combo`, { waitUntil: 'load' });
      await page.waitForSelector('#clipped-combo');

      // 1. Open Combobox inside 80px overflow-hidden container: popup must portal outside and stay unclipped
      await page.click('#clipped-combo');
      await page.waitForSelector('[data-slot="combobox-content"]');
      const clippedInfo = await page.evaluate(() => {
        const host = document.getElementById('clip-host')!;
        const popup = document.querySelector<HTMLElement>('[data-slot="combobox-content"]')!;
        const pr = popup.getBoundingClientRect();
        return {
          insideClipHost: host.contains(popup),
          popupHeight: pr.height,
        };
      });
      assert.equal(clippedInfo.insideClipHost, false, 'Combobox popup must portal outside overflow-hidden host');
      assert.ok(clippedInfo.popupHeight > 100, `Portaled Combobox popup must not be clipped to 80px host, got ${clippedInfo.popupHeight}px`);

      // 2. Touch-scroll drag over option must NOT commit on mousedown; normal click commits
      const firstOpt = page.locator('[data-slot="combobox-content"] [role="option"]').first();
      const optBox = (await firstOpt.boundingBox())!;
      await page.mouse.move(optBox.x + 20, optBox.y + optBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(optBox.x + 20, optBox.y + optBox.height / 2 + 24, { steps: 4 });
      await page.mouse.up();
      assert.equal(
        await page.locator('#selected-val').textContent(),
        'none',
        'Combobox must not commit selection on pointerdown/touch-scroll drag',
      );

      // Re-open if needed and cleanly click option 1
      if (!(await page.locator('[data-slot="combobox-content"]').isVisible())) {
        await page.click('#clipped-combo');
        await page.waitForSelector('[data-slot="combobox-content"]');
      }
      await page.locator('[data-slot="combobox-content"] [role="option"]').nth(1).click();
      assert.equal(await page.locator('#selected-val').textContent(), 'opt-1');

      // 3. Bottom Combobox near viewport bottom flips ABOVE trigger
      await page.click('#bottom-combo');
      await page.waitForSelector('[data-slot="combobox-content"]');
      const flipInfo = await page.evaluate(() => {
        const input = document.getElementById('bottom-combo')!.getBoundingClientRect();
        const popup = document.querySelector<HTMLElement>('[data-slot="combobox-content"]')!.getBoundingClientRect();
        return { inputTop: input.top, popupBottom: popup.bottom, popupTop: popup.top, vh: window.innerHeight };
      });
      assert.ok(
        flipInfo.popupBottom <= flipInfo.inputTop + 4 && flipInfo.popupTop >= 0,
        `Bottom Combobox must flip above trigger inside 360x640 viewport, got ${JSON.stringify(flipInfo)}`,
      );
      await page.keyboard.press('Escape');

      // 4. DataTable stickyHeader without maxHeight sticks on page-level scroll
      await page.evaluate(() => {
        const table = document.querySelector<HTMLElement>('#sticky-table-wrap [data-slot="data-table"]')!;
        window.scrollTo(0, table.offsetTop + 260);
      });
      await page.waitForTimeout(80);
      const stickyHead = await page.evaluate(() => {
        const thead = document.querySelector<HTMLElement>('#sticky-table-wrap thead')!;
        const tableRect = document.querySelector<HTMLElement>('#sticky-table-wrap [data-slot="data-table"]')!.getBoundingClientRect();
        const headRect = thead.getBoundingClientRect();
        return { headTop: headRect.top, tableTop: tableRect.top, tableBottom: tableRect.bottom };
      });
      assert.ok(
        stickyHead.tableTop < -100 && stickyHead.headTop >= -2 && stickyHead.headTop <= 8,
        `DataTable stickyHeader without maxHeight must stick to viewport top on page scroll, got ${JSON.stringify(stickyHead)}`,
      );
    } finally {
      await context.close();
    }
  });

  it('inherits Dense on unified and split FloatingNav and enforces modal scroll-lock, inertness, focus trap, and single frost on mobile menu', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 700 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=nav`, { waitUntil: 'load' });
      await page.waitForSelector('#dense-unified');

      // 1. Both unified and split FloatingNav inherit Dense
      const densities = await page.evaluate(() => ({
        unified: document.querySelector('#dense-unified [data-slot="floating-nav"]')?.getAttribute('data-density'),
        split: document.querySelector('#dense-split [data-slot="floating-nav"]')?.getAttribute('data-density'),
      }));
      assert.equal(densities.unified, 'dense', `FloatingNav layout="unified" must inherit Dense, got ${densities.unified}`);
      assert.equal(densities.split, 'dense', `FloatingNav layout="split" must inherit Dense, got ${densities.split}`);

      // 2. Open split FloatingNav mobile menu: check scroll-lock, background inertness, focus trap, and clean restore
      const menuBtn = page.locator('#dense-split button[aria-expanded]').first();
      await menuBtn.click();
      await page.waitForSelector('[data-slot="floating-nav-menu"]');
      await page.waitForTimeout(80);

      const modalState = await page.evaluate(() => {
        const root = document.getElementById('root')!;
        const overlay = document.querySelector<HTMLElement>('[data-slot="floating-nav-menu"]')!;
        return {
          bodyOverflow: document.body.style.overflow,
          rootInert: root.hasAttribute('inert'),
          rootAriaHidden: root.getAttribute('aria-hidden'),
          overlayInsideRoot: root.contains(overlay),
        };
      });
      assert.equal(modalState.bodyOverflow, 'hidden', 'FloatingNav mobile menu must lock body scroll');
      assert.equal(modalState.rootInert, true, 'FloatingNav mobile menu must mark background root inert');
      assert.equal(modalState.overlayInsideRoot, false, 'FloatingNav mobile overlay must portal outside #root');

      // Tab cycling stays inside overlay (focus trap)
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Tab');
      }
      const focusInsideOverlay = await page.evaluate(() => {
        const overlay = document.querySelector<HTMLElement>('[data-slot="floating-nav-menu"]');
        return Boolean(overlay && document.activeElement && overlay.contains(document.activeElement));
      });
      assert.equal(focusInsideOverlay, true, 'FloatingNav mobile menu must trap Tab focus inside the overlay');

      // Single-active frosted glass while mobile menu is open, and when opening the nested Dialog from inside it
      const countLiveFrosted = () =>
        page.evaluate(() => {
          return [...document.querySelectorAll<HTMLElement>('.glass-meniscus-frosted')].filter((el) => {
            const cs = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0;
          }).map((el) => el.getAttribute('data-slot') ?? el.tagName.toLowerCase());
        });
      const menuOnlyFrosted = await countLiveFrosted();
      assert.ok(
        menuOnlyFrosted.length <= 1,
        `FloatingNav mobile menu must keep <= 1 live .glass-meniscus-frosted visible, got ${JSON.stringify(menuOnlyFrosted)}`,
      );

      await page.locator('[data-slot="floating-nav-menu"] #open-fn-dialog').click();
      await page.waitForSelector('[data-slot="dialog-content"]', { state: 'visible' });
      await page.waitForTimeout(80);
      const nestedFrosted = await countLiveFrosted();
      assert.ok(
        nestedFrosted.length <= 1,
        `Opening Dialog while FloatingNav mobile menu is open must keep <= 1 live .glass-meniscus-frosted visible, got ${JSON.stringify(nestedFrosted)}`,
      );

      // Dismiss nested Dialog first, then FloatingNav mobile menu
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="dialog-content"]', { state: 'hidden' });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      const afterClose = await page.evaluate(() => ({
        bodyOverflow: document.body.style.overflow,
        rootInert: document.getElementById('root')?.hasAttribute('inert'),
      }));
      assert.equal(afterClose.bodyOverflow, '', 'Closing FloatingNav menu must restore body overflow');
      assert.equal(afterClose.rootInert, false, 'Closing FloatingNav menu must remove background inertness');
    } finally {
      await context.close();
    }
  });

  it('fixes spring velocity clamp, 4u dead zone, Drawer scroll/inert, Toast reopen, vertical Slider drag, Sidebar mobile/disabled, controlled ResizablePanel, CommandPalette contentEditable, and AlertDialogAction destructive render', async () => {
    // 1. Pure spring-settle micro-dt velocity clamp (no 4000ms runaway)
    const jitterV0 = releaseVelocity([
      { x: 0, t: 10 },
      { x: 2, t: 10.05 },
    ]);
    assert.ok(Math.abs(jitterV0) <= 6000, `releaseVelocity must clamp micro-dt jitter spikes, got ${jitterV0}`);
    const plan = springKeyframes({ from: 0, to: 100, v0: jitterV0 });
    assert.ok(plan.durationMs < 1500, `Spring settle duration must not hit 4s runaway on jitter, got ${plan.durationMs}ms`);

    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=physics`, { waitUntil: 'load' });
      await page.waitForSelector('#toast-add-same');

      // 2. Toast coalescingAdd: dismissing a toast then immediately re-adding the same title must show a fresh toast
      await page.click('#toast-add-same');
      await page.waitForSelector('[data-slot="toast"]');
      await page.click('#toast-close-last');
      await page.waitForTimeout(260);
      assert.equal(await page.locator('[data-slot="toast"]').count(), 0, 'Toast should close after close(id)');
      await page.click('#toast-add-same');
      await page.waitForSelector('[data-slot="toast"]', { timeout: 2000 });
      assert.equal(await page.locator('[data-slot="toast"]').count(), 1, 'Re-triggering closed toast within 2000ms must mount a fresh toast');

      // 3. Drawer: 4u (4px) dead zone, modal scroll lock + inert
      await page.click('#open-right-drawer');
      await page.waitForSelector('#test-right-drawer');
      await page.waitForFunction(
        () => {
          const el = document.getElementById('test-right-drawer');
          return Boolean(
            el &&
              !el.hasAttribute('data-starting-style') &&
              el.getAnimations().every((a) => a.playState !== 'running'),
          );
        },
        undefined,
        { timeout: 2000 },
      );
      const drawerModal = await page.evaluate(() => ({
        bodyOverflow: document.body.style.overflow,
        rootInert: document.getElementById('root')?.hasAttribute('inert'),
      }));
      assert.equal(drawerModal.bodyOverflow, 'hidden', 'Open Drawer must lock body scroll');
      assert.equal(drawerModal.rootInert, true, 'Open Drawer must mark background #root inert');

      const dBox = (await page.locator('#test-right-drawer').boundingBox())!;
      const dx = dBox.x + dBox.width / 2;
      const dy = dBox.y + dBox.height / 2;
      await page.mouse.move(dx, dy);
      await page.mouse.down();
      await page.mouse.move(dx + 6, dy, { steps: 2 });
      await page.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
      );
      const offsetAt6 = await page.evaluate(() => {
        const el = document.getElementById('test-right-drawer')!;
        return getComputedStyle(el).transform;
      });
      await page.mouse.up();
      assert.notEqual(offsetAt6, 'none', `Drawer drag of 6px (> 4u dead zone) must arm drag, got transform=${offsetAt6}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(260);

      // 4. Bottom Drawer: inner scrollable list scrolled down must NOT drag/dismiss the drawer
      await page.click('#open-bottom-drawer');
      await page.waitForSelector('#drawer-inner-scroll');
      await page.waitForTimeout(260);
      await page.evaluate(() => {
        document.getElementById('drawer-inner-scroll')!.scrollTop = 120;
      });
      const listBox = (await page.locator('#drawer-inner-scroll').boundingBox())!;
      await page.mouse.move(listBox.x + 60, listBox.y + 40);
      await page.mouse.down();
      await page.mouse.move(listBox.x + 60, listBox.y + 220, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(200);
      assert.equal(
        await page.locator('#test-bottom-drawer').isVisible(),
        true,
        'Dragging inside a scrolled inner list must not dismiss bottom Drawer',
      );
      await page.keyboard.press('Escape');
      await page.waitForTimeout(260);

      // 5. Carousel 4u dead zone: 6px drag arms immediately
      const carBox = (await page.locator('#test-carousel [data-slot="carousel"]').boundingBox())!;
      await page.mouse.move(carBox.x + 150, carBox.y + 60);
      await page.mouse.down();
      await page.mouse.move(carBox.x + 144, carBox.y + 60, { steps: 2 });
      const carDragging = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#test-carousel [data-slot="carousel"] > div > div')!;
        return track.style.transform;
      });
      await page.mouse.up();
      assert.match(carDragging, /-6(\.\d+)?px/, `Carousel 6px drag (> 4u dead zone) must arm immediately, got "${carDragging}"`);

      // 6. Vertical Slider drag transition is 0ms on vertical position
      const vThumb = page.locator('#test-vslider .monolith-slider-thumb');
      const vBox = (await vThumb.boundingBox())!;
      await page.mouse.move(vBox.x + vBox.width / 2, vBox.y + vBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(vBox.x + vBox.width / 2, vBox.y + vBox.height / 2 - 30, { steps: 3 });
      const vSliderTransition = await page.evaluate(() => {
        const thumb = document.querySelector<HTMLElement>('#test-vslider .monolith-slider-thumb')!;
        const cs = getComputedStyle(thumb);
        return {
          dragging: thumb.hasAttribute('data-dragging'),
          props: cs.transitionProperty,
          durs: cs.transitionDuration,
        };
      });
      await page.mouse.up();
      assert.equal(vSliderTransition.dragging, true);
      const propsList = vSliderTransition.props.split(',').map((s) => s.trim());
      const dursList = vSliderTransition.durs.split(',').map((s) => parseFloat(s.trim()));
      for (let i = 0; i < propsList.length; i++) {
        if (/^(top|bottom|inset-block|left|inset-inline|all)$/.test(propsList[i]!)) {
          assert.equal(dursList[i], 0, `Vertical slider dragging must have 0ms position transition for ${propsList[i]}, got ${dursList[i]}s`);
        }
      }

      // 7. Sidebar: narrow mobile drawer ignores desktop collapsed={true}, and desktop disabled blocks clicks
      await page.locator('#narrow-sidebar-host [data-slot="sidebar-trigger"]').click();
      await page.waitForSelector('[data-slot="drawer-content"]');
      const mobileLabelVisible = await page.locator('[data-slot="drawer-content"]').textContent();
      assert.match(mobileLabelVisible ?? '', /Dashboard Label/, 'Mobile Sidebar drawer must ignore desktop collapsed={true} and render labels');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(260);

      await page.click('#disabled-sb-item', { force: true });
      assert.equal(await page.locator('#disabled-sb-clicks').textContent(), '0', 'Disabled desktop Sidebar must block SidebarItem clicks');
      assert.equal(await page.locator('#disabled-sb-toggle').isDisabled(), true, 'Disabled desktop Sidebar must disable SidebarToggle');

      // 8. ResizableGroup controlled sizes + clean onSizesChange
      await page.click('#set-sizes-60-40');
      const controlledFlex = await page.evaluate(() => {
        const panels = [...document.querySelectorAll<HTMLElement>('#ctrl-resizable [data-slot="resizable-panel"]')];
        return panels.map((p) => p.style.flex);
      });
      assert.match(controlledFlex[0] ?? '', /^60\b/, `Controlled ResizableGroup must honor sizes={[60, 40]}, got ${JSON.stringify(controlledFlex)}`);
      await page.locator('#ctrl-res-handle').focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#sizes-change-count').textContent(), '1', 'Keyboard step should fire onSizesChange cleanly once');

      // 9. CommandPalette ignores Ctrl+K inside contentEditable, works outside
      await page.click('#test-editor');
      await page.keyboard.press('Control+k');
      await page.waitForTimeout(120);
      assert.equal(await page.locator('[data-slot="command-palette"]').count(), 0, 'CommandPalette must not steal Ctrl+K inside contentEditable');
      await page.click('#test-outside-focus');
      await page.keyboard.press('Control+k');
      await page.waitForSelector('[data-slot="command-palette"]');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);

      // 10. AlertDialogAction preserves data-variant="destructive" even with custom render
      await page.click('#open-alert-custom');
      await page.waitForSelector('#alert-custom-action');
      await page.waitForTimeout(100);
      const alertInfo = await page.evaluate(() => ({
        actionVariant: document.getElementById('alert-custom-action')?.getAttribute('data-variant'),
        activeId: document.activeElement?.id ?? null,
      }));
      assert.equal(alertInfo.actionVariant, 'destructive', 'AlertDialogAction with custom render must preserve data-variant="destructive"');
      assert.notEqual(alertInfo.activeId, 'alert-custom-action', 'Destructive AlertDialogAction must not receive initial focus');
    } finally {
      await context.close();
    }
  });

  it('elevates popups above modal Dialog, supports --z-base offset, and handles rootless Next.js inertness safely', async () => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      // Mount WITHOUT #root (Next.js App Router style #app-shell)
      await page.goto(`${baseUrl}/?stage=zindex&rootless=1`, { waitUntil: 'load' });
      await page.waitForSelector('#z-dialog');
      await page.waitForTimeout(100);

      // 1. Rootless inertness: #app-shell is inert, but active Dialog portal and MeniscusGlassFilter are NOT inert
      const inertCheck = await page.evaluate(() => {
        const shell = document.getElementById('app-shell')!;
        const dlg = document.getElementById('z-dialog')!;
        const glassSvg = document.getElementById('monolith-meniscus-refract')?.closest('svg');
        return {
          shellInert: shell.hasAttribute('inert'),
          dlgHasInertAncestor: Boolean(dlg.closest('[inert]')),
          glassHasInertAncestor: Boolean(glassSvg?.closest('[inert]')),
        };
      });
      assert.equal(inertCheck.shellInert, true, 'Rootless app container #app-shell must be marked inert while modal is open');
      assert.equal(inertCheck.dlgHasInertAncestor, false, 'Open Dialog portal must never be marked inert');
      assert.equal(inertCheck.glassHasInertAncestor, false, 'MeniscusGlassFilter must never be marked inert');

      // 2. Popups opened INSIDE Dialog stack strictly ABOVE Dialog viewport
      await page.click('#z-select-trig');
      await page.waitForSelector('#z-select-content');
      const selectVsDlg = await page.evaluate(() => {
        const readZ = (el: HTMLElement | null) => {
          let cur = el;
          while (cur && cur !== document.body) {
            const z = getComputedStyle(cur).zIndex;
            if (z !== 'auto') return Number(z);
            cur = cur.parentElement;
          }
          return 0;
        };
        return {
          dialogZ: readZ(document.getElementById('z-dialog')),
          selectZ: readZ(document.getElementById('z-select-content')),
          tipZ: readZ(document.getElementById('z-tip-content')),
        };
      });
      assert.ok(selectVsDlg.selectZ > selectVsDlg.dialogZ, `Select inside Dialog must stack above Dialog: ${JSON.stringify(selectVsDlg)}`);
      assert.ok(selectVsDlg.tipZ > selectVsDlg.selectZ, `Tooltip must stack above nested Select: ${JSON.stringify(selectVsDlg)}`);
      await page.keyboard.press('Escape');

      await page.click('#z-pop-trig');
      await page.waitForSelector('#z-pop-content');
      const popVsDlg = await page.evaluate(() => {
        const readZ = (el: HTMLElement | null) => {
          let cur = el;
          while (cur && cur !== document.body) {
            const z = getComputedStyle(cur).zIndex;
            if (z !== 'auto') return Number(z);
            cur = cur.parentElement;
          }
          return 0;
        };
        return {
          dialogZ: readZ(document.getElementById('z-dialog')),
          popZ: readZ(document.getElementById('z-pop-content')),
        };
      });
      assert.ok(popVsDlg.popZ > popVsDlg.dialogZ, `Popover inside Dialog must stack above Dialog: ${JSON.stringify(popVsDlg)}`);

      // 3. Setting --z-base: 2000 offsets the entire z-stack cleanly
      await page.evaluate(() => {
        document.documentElement.style.setProperty('--z-base', '2000');
      });
      const offsetZ = await page.evaluate(() => {
        const readZ = (el: HTMLElement | null) => {
          let cur = el;
          while (cur && cur !== document.body) {
            const z = getComputedStyle(cur).zIndex;
            if (z !== 'auto') return Number(z);
            cur = cur.parentElement;
          }
          return 0;
        };
        return {
          navZ: readZ(document.getElementById('z-nav')),
          dialogZ: readZ(document.getElementById('z-dialog')),
          popZ: readZ(document.getElementById('z-pop-content')),
          tipZ: readZ(document.getElementById('z-tip-content')),
        };
      });
      assert.equal(offsetZ.navZ, 2020, `FloatingNav must respect --z-base=2000, got ${offsetZ.navZ}`);
      assert.equal(offsetZ.dialogZ, 2040, `Dialog must respect --z-base=2000, got ${offsetZ.dialogZ}`);
      assert.ok(offsetZ.popZ > offsetZ.dialogZ, `Nested Popover must stay above Dialog under --z-base=2000, got ${JSON.stringify(offsetZ)}`);
      assert.equal(offsetZ.tipZ, 2050, `Tooltip must respect --z-base=2000, got ${offsetZ.tipZ}`);
    } finally {
      await context.close();
    }
  });
});
