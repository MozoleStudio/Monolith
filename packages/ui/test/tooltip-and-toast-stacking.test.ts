import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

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
  CommandPalette,
  DatePicker,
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
  Input,
  MonolithProvider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  ToastProvider,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
} from './src/index.ts';

function OverlayWave2Stage() {
  const [dlgOpen, setDlgOpen] = useState(false);
  const [ctrlTipOpen, setCtrlTipOpen] = useState(false);
  const [popOpen, setPopOpen] = useState(false);
  const [date, setDate] = useState<Date | null>(new Date(2026, 4, 15));
  const [selectVal, setSelectVal] = useState('eu');
  const [alertOpen, setAlertOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [hideRemovableTrigger, setHideRemovableTrigger] = useState(false);
  const [disableInertTrigger, setDisableInertTrigger] = useState(false);
  const toast = useToast();

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Button id="standalone-anchor">Anchor</Button>
        {!hideRemovableTrigger && (
          <Button
            id="removable-page-trigger"
            onClick={() => toast.add({ title: 'Removed Trigger Toast', timeout: 30000 })}
          >
            Removable Toast
          </Button>
        )}
        <Button
          id="disable-page-trigger"
          disabled={disableInertTrigger}
          onClick={() => toast.add({ title: 'Disabled Trigger Toast', timeout: 30000 })}
        >
          Disableable Toast
        </Button>
        <Button
          id="hide-removable-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setHideRemovableTrigger(true)}
        >
          Hide Trigger
        </Button>
        <Button
          id="disable-trigger-btn"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setDisableInertTrigger(true)}
        >
          Disable Trigger
        </Button>
        <Button
          id="programmatic-toast-btn"
          onClick={() => {
            (document.activeElement as HTMLElement | null)?.blur?.();
            toast.add({ title: 'Programmatic Toast', description: 'Triggered from code', timeout: 30000 });
          }}
        >
          Programmatic Toast
        </Button>
        <Button id="reset-guards-btn" onClick={() => { setHideRemovableTrigger(false); setDisableInertTrigger(false); }}>
          Reset Guards
        </Button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogTrigger id="open-dlg">Open Dialog</DialogTrigger>
          <DialogContent id="dlg-content">
            <DialogHeader>
              <DialogTitle>Tooltip Escape Dialog</DialogTitle>
              <DialogDescription>Verify single Escape closes tooltip without closing dialog.</DialogDescription>
            </DialogHeader>
            <DialogClose id="dlg-close-btn">Close Corner</DialogClose>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Input id="dlg-title-input" aria-label="Draft note" />

              <Tooltip>
                <TooltipTrigger render={<Button id="dlg-tip-trigger" variant="secondary" />}>
                  Hover Tip
                </TooltipTrigger>
                <TooltipContent id="dlg-tip-content">Dialog helper tooltip</TooltipContent>
              </Tooltip>

              <Tooltip open={ctrlTipOpen} onOpenChange={setCtrlTipOpen}>
                <TooltipTrigger render={<Button id="ctrl-tip-trigger" variant="secondary" />}>
                  Controlled Tip
                </TooltipTrigger>
                <TooltipContent id="ctrl-tip-content">Controlled tooltip body</TooltipContent>
              </Tooltip>

              <Popover open={popOpen} onOpenChange={setPopOpen}>
                <PopoverTrigger id="dlg-pop-trigger">Open Nested Popover</PopoverTrigger>
                <PopoverContent id="dlg-pop-content">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <Input id="pop-inner-input" aria-label="Popover field" />
                    <Tooltip>
                      <TooltipTrigger render={<Button id="pop-tip-trigger" variant="secondary" />}>
                        Popover Tip
                      </TooltipTrigger>
                      <TooltipContent id="pop-tip-content">Nested popover tooltip</TooltipContent>
                    </Tooltip>
                  </div>
                </PopoverContent>
              </Popover>

              <DatePicker id="dlg-date" aria-label="Event date" value={date} onChange={setDate} />

              <Select value={selectVal} onValueChange={(v) => v && setSelectVal(v)}>
                <SelectTrigger id="dlg-select-trigger" aria-label="Region">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent id="dlg-select-content">
                  <SelectItem value="eu">Europe</SelectItem>
                  <SelectItem value="us">North America</SelectItem>
                </SelectContent>
              </Select>

              {!hideRemovableTrigger && (
                <Button
                  id="dlg-removable-toast-btn"
                  onClick={() => toast.add({ title: 'Modal Toast', description: 'Inside dialog', timeout: 30000 })}
                >
                  Trigger Modal Toast
                </Button>
              )}
              <Button
                id="dlg-hide-removable-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setHideRemovableTrigger(true)}
              >
                Hide Modal Trigger
              </Button>
              <Button
                id="dlg-programmatic-toast-btn"
                onClick={() => {
                  (document.activeElement as HTMLElement | null)?.blur?.();
                  toast.add({ title: 'Modal Programmatic Toast', timeout: 30000 });
                }}
              >
                Programmatic Modal Toast
              </Button>
            </div>

            <DialogFooter>
              <Button id="dlg-save-btn" onClick={() => setDlgOpen(false)}>Save</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
          <AlertDialogTrigger id="open-alert">Open Alert</AlertDialogTrigger>
          <AlertDialogContent id="alert-content">
            <AlertDialogHeader>
              <AlertDialogTitle>Confirm Action</AlertDialogTitle>
              <AlertDialogDescription>Hover tooltip check inside alert dialog.</AlertDialogDescription>
            </AlertDialogHeader>
            <Tooltip>
              <TooltipTrigger render={<Button id="alert-tip-trigger" variant="secondary" />}>
                Alert Tip
              </TooltipTrigger>
              <TooltipContent id="alert-tip-content">Alert tooltip body</TooltipContent>
            </Tooltip>
            <AlertDialogFooter>
              <AlertDialogCancel id="alert-cancel">Cancel</AlertDialogCancel>
              <AlertDialogAction id="alert-confirm" onClick={() => setAlertOpen(false)}>Confirm</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Drawer open={drawerOpen} onOpenChange={setDrawerOpen} side="right">
          <DrawerTrigger id="open-drawer">Open Drawer</DrawerTrigger>
          <DrawerContent id="drawer-content">
            <DrawerHeader>
              <DrawerTitle>Drawer Panel</DrawerTitle>
              <DrawerClose id="drawer-close" />
            </DrawerHeader>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Input id="drawer-input" aria-label="Drawer input" />
              <Tooltip>
                <TooltipTrigger render={<Button id="drawer-tip-trigger" variant="secondary" />}>
                  Drawer Tip
                </TooltipTrigger>
                <TooltipContent id="drawer-tip-content">Drawer tooltip body</TooltipContent>
              </Tooltip>
            </div>
          </DrawerContent>
        </Drawer>

        <Button id="open-cmd" onClick={() => setCmdOpen(true)}>Open Command</Button>
        <CommandPalette
          open={cmdOpen}
          onOpenChange={setCmdOpen}
          items={[
            { id: 'item-1', label: 'Create Project', onSelect: () => setCmdOpen(false) },
            { id: 'item-2', label: 'Open Settings', onSelect: () => setCmdOpen(false) },
          ]}
        />
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="light" density="editorial">
    <TooltipProvider delay={0} closeDelay={0}>
      <ToastProvider timeout={30000}>
        <OverlayWave2Stage />
      </ToastProvider>
    </TooltipProvider>
  </MonolithProvider>,
);
`;

describe('Tooltip Escape Stacking & Toast Focus Guards', { concurrency: 3 }, () => {
  let server: Server;
  let browser: Browser;
  let baseUrl = '';

  before(async () => {
    const css = readTestCss();
    const { code: js, isModule } = await compileTestHarnessJs(HARNESS_TSX, {
      sourcefile: 'tooltip-and-toast-stacking-harness.tsx',
    });
    const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`;

    server = createServer((req, res) => {
      if (req.url === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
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
    assert.ok(addr && typeof addr === 'object');
    baseUrl = `http://127.0.0.1:${addr.port}`;
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    server?.close();
  });

  async function openCleanPage(viewport = { width: 1280, height: 800 }): Promise<Page> {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    });
    return page;
  }

  it('PORTAL-02: hover Tooltip inside Dialog with focus on input or DialogClose closes ONLY Tooltip on first Escape and Dialog on second Escape', async () => {
    const page = await openCleanPage();
    try {
      // Scenario A: focus on form input inside Dialog, hover TooltipTrigger -> 1st Escape keeps Dialog open, preserves value & focus
      await page.click('#open-dlg');
      await page.locator('#dlg-content').waitFor({ state: 'visible' });
      await page.fill('#dlg-title-input', 'Draft meeting notes');
      await page.focus('#dlg-title-input');

      await page.locator('#dlg-tip-trigger').hover();
      await page.locator('#dlg-tip-content').waitFor({ state: 'visible' });

      await page.keyboard.press('Escape');
      await page.locator('#dlg-tip-content').waitFor({ state: 'detached' });

      const afterFirstEsc = await page.evaluate(() => ({
        dialogOpen: document.querySelector('#dlg-content') !== null,
        activeId: document.activeElement?.id ?? null,
        inputValue: (document.getElementById('dlg-title-input') as HTMLInputElement | null)?.value ?? null,
      }));
      assert.equal(afterFirstEsc.dialogOpen, true, 'PORTAL-02: First Escape must close ONLY hover Tooltip, leaving Dialog open');
      assert.equal(afterFirstEsc.activeId, 'dlg-title-input', 'PORTAL-02: Focus must remain on #dlg-title-input after tooltip Escape');
      assert.equal(afterFirstEsc.inputValue, 'Draft meeting notes', 'PORTAL-02: Form input draft must remain intact');

      // Second Escape closes the Dialog
      await page.keyboard.press('Escape');
      await page.locator('#dlg-content').waitFor({ state: 'detached' });

      // Scenario B: focus on DialogClose inside Dialog, hover TooltipTrigger -> 1st Escape closes ONLY Tooltip
      await page.click('#open-dlg');
      await page.locator('#dlg-content').waitFor({ state: 'visible' });
      await page.focus('#dlg-close-btn');
      await page.locator('#dlg-tip-trigger').hover();
      await page.locator('#dlg-tip-content').waitFor({ state: 'visible' });

      await page.keyboard.press('Escape');
      await page.locator('#dlg-tip-content').waitFor({ state: 'detached' });

      const afterCloseBtnEsc = await page.evaluate(() => ({
        dialogOpen: document.querySelector('#dlg-content') !== null,
        activeId: document.activeElement?.id ?? null,
      }));
      assert.equal(afterCloseBtnEsc.dialogOpen, true, 'PORTAL-02: Dialog must stay open when DialogClose is focused and hover Tooltip closes via Escape');
      assert.equal(afterCloseBtnEsc.activeId, 'dlg-close-btn', 'PORTAL-02: Focus must stay on #dlg-close-btn');

      await page.keyboard.press('Escape');
      await page.locator('#dlg-content').waitFor({ state: 'detached' });
    } finally {
      await page.context().close();
    }
  });

  it('PORTAL-02: focus-opened, controlled, unhover-closed, nested Popover+Tooltip, and DatePicker/Select inside Dialog respect layered Escape', async () => {
    const page = await openCleanPage();
    try {
      await page.click('#open-dlg');
      await page.locator('#dlg-content').waitFor({ state: 'visible' });

      // 1. Focus-opened Tooltip -> Escape #1 closes Tooltip, Escape #2 closes Dialog
      await page.focus('#dlg-title-input');
      await page.keyboard.press('Tab');
      await page.locator('#dlg-tip-content').waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      await page.locator('#dlg-tip-content').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#dlg-content').isVisible(), true, 'Focus-opened Tooltip Escape must keep Dialog open');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'dlg-tip-trigger');

      // 2. Controlled Tooltip inside Dialog -> Escape #1 closes Tooltip, Escape #2 does not leak until tooltip closed
      await page.locator('#ctrl-tip-trigger').hover();
      await page.locator('#ctrl-tip-content').waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      await page.locator('#ctrl-tip-content').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#dlg-content').isVisible(), true, 'Controlled Tooltip Escape must keep Dialog open');

      // 3. Unhover closes Tooltip -> subsequent Escape closes Dialog cleanly (no stale registry)
      await page.locator('#dlg-tip-trigger').hover();
      await page.locator('#dlg-tip-content').waitFor({ state: 'visible' });
      await page.mouse.move(5, 5);
      await page.locator('#dlg-tip-content').waitFor({ state: 'detached' });
      await page.keyboard.press('Escape');
      await page.locator('#dlg-content').waitFor({ state: 'detached' });

      // 4. Nested Dialog -> Popover -> hover Tooltip unwinds 1 layer per Escape (Tooltip -> Popover -> Dialog)
      await page.click('#open-dlg');
      await page.locator('#dlg-content').waitFor({ state: 'visible' });
      await page.click('#dlg-pop-trigger');
      await page.locator('#dlg-pop-content').waitFor({ state: 'visible' });
      await page.fill('#pop-inner-input', 'keep me');
      await page.focus('#pop-inner-input');
      await page.locator('#pop-tip-trigger').hover();
      await page.locator('#pop-tip-content').waitFor({ state: 'visible' });

      await page.keyboard.press('Escape');
      await page.locator('#pop-tip-content').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#dlg-pop-content').isVisible(), true, 'Nested Tooltip Escape must keep Popover open');
      assert.equal(await page.locator('#dlg-content').isVisible(), true, 'Nested Tooltip Escape must keep Dialog open');

      await page.keyboard.press('Escape');
      await page.locator('#dlg-pop-content').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#dlg-content').isVisible(), true, 'Popover Escape must keep Dialog open');

      // 5. DatePicker & Select inside Dialog still unwind one layer per Escape
      await page.click('#dlg-date');
      await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#dlg-content').isVisible(), true, 'DatePicker Escape must keep Dialog open');

      await page.click('#dlg-select-trigger');
      await page.locator('#dlg-select-content').waitFor({ state: 'visible' });
      await page.keyboard.press('Escape');
      await page.locator('#dlg-select-content').waitFor({ state: 'hidden' });
      assert.equal(await page.locator('#dlg-content').isVisible(), true, 'Select Escape must keep Dialog open');

      await page.keyboard.press('Escape');
      await page.locator('#dlg-content').waitFor({ state: 'detached' });
    } finally {
      await page.context().close();
    }
  });

  it('PORTAL-02: hover Tooltip over AlertDialog and Drawer closes ONLY Tooltip on first Escape', async () => {
    const page = await openCleanPage();
    try {
      // AlertDialog + hover Tooltip
      await page.click('#open-alert');
      await page.locator('#alert-content').waitFor({ state: 'visible' });
      await page.focus('#alert-cancel');
      await page.locator('#alert-tip-trigger').hover();
      await page.locator('#alert-tip-content').waitFor({ state: 'visible' });

      await page.keyboard.press('Escape');
      await page.locator('#alert-tip-content').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#alert-content').isVisible(), true, 'First Escape must keep AlertDialog open');

      await page.keyboard.press('Escape');
      await page.locator('#alert-content').waitFor({ state: 'detached' });

      // Drawer + hover Tooltip
      await page.click('#open-drawer');
      await page.locator('#drawer-content').waitFor({ state: 'visible' });
      await page.fill('#drawer-input', 'drawer value');
      await page.focus('#drawer-input');
      await page.locator('#drawer-tip-trigger').hover();
      await page.locator('#drawer-tip-content').waitFor({ state: 'visible' });

      await page.keyboard.press('Escape');
      await page.locator('#drawer-tip-content').waitFor({ state: 'detached' });
      assert.equal(await page.locator('#drawer-content').isVisible(), true, 'First Escape must keep Drawer open');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'drawer-input');

      await page.keyboard.press('Escape');
      await page.locator('#drawer-content').waitFor({ state: 'detached' });
    } finally {
      await page.context().close();
    }
  });

  it('TOAST-01: handles modal-open dismiss, deleted/disabled prevFocusRef fallback, and programmatic triggerless toasts', async () => {
    const page = await openCleanPage();
    try {
      // 1. Triggerless programmatic toast without modal (clean dismiss via Escape)
      await page.click('#programmatic-toast-btn');
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').waitFor({ state: 'visible' });
      await page.focus('[data-slot="toast"] button[aria-label="Dismiss notification"]');
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="toast"]').waitFor({ state: 'detached' });

      // 2. Disabled prevFocusRef target without modal: disable via React state without stealing toast focus
      await page.click('#disable-page-trigger');
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').waitFor({ state: 'visible' });
      await page.focus('[data-slot="toast"] button[aria-label="Dismiss notification"]');
      await page.click('#disable-trigger-btn');
      await page.waitForFunction(() => {
        const el = document.getElementById('disable-page-trigger') as HTMLButtonElement | null;
        return Boolean(el?.disabled);
      });
      assert.equal(
        await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
        'Dismiss notification',
        'TOAST-01: Disabling trigger via #disable-trigger-btn must keep focus on toast dismiss control',
      );
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="toast"]').waitFor({ state: 'detached' });
      assert.notEqual(
        await page.evaluate(() => document.activeElement?.id),
        'disable-page-trigger',
        'TOAST-01: Must not focus disabled prevFocusRef target',
      );

      // 2b. Removed prevFocusRef target without modal: unmount via React state without stealing toast focus
      await page.click('#removable-page-trigger');
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').waitFor({ state: 'visible' });
      await page.focus('[data-slot="toast"] button[aria-label="Dismiss notification"]');
      await page.click('#hide-removable-btn');
      await page.locator('#removable-page-trigger').waitFor({ state: 'detached' });
      assert.equal(
        await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
        'Dismiss notification',
        'TOAST-01: Hiding trigger via #hide-removable-btn must keep focus on toast dismiss control',
      );
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="toast"]').waitFor({ state: 'detached' });
      assert.notEqual(
        await page.evaluate(() => document.activeElement?.id),
        'removable-page-trigger',
        'TOAST-01: Must not focus removed prevFocusRef target',
      );

      await page.click('#reset-guards-btn');
      await page.locator('#removable-page-trigger').waitFor({ state: 'visible' });
      await page.waitForFunction(() => {
        const el = document.getElementById('disable-page-trigger') as HTMLButtonElement | null;
        return Boolean(el && !el.disabled);
      });

      // 3. Inside Dialog: trigger Toast from removable button, unmount trigger via React state while Toast focused, dismiss -> fallback focuses modal interactive element (NOT BODY)
      await page.click('#open-dlg');
      await page.locator('#dlg-content').waitFor({ state: 'visible' });
      await page.click('#dlg-removable-toast-btn');
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').waitFor({ state: 'visible' });
      await page.focus('[data-slot="toast"] button[aria-label="Dismiss notification"]');

      // Unmount trigger inside modal via React state while toast keeps focus
      await page.click('#dlg-hide-removable-btn');
      await page.locator('#dlg-removable-toast-btn').waitFor({ state: 'detached' });
      assert.equal(
        await page.evaluate(() => document.activeElement?.getAttribute('aria-label')),
        'Dismiss notification',
        'TOAST-01: Hiding modal trigger must keep focus on toast dismiss control',
      );

      await page.keyboard.press('Escape');
      await page.locator('[data-slot="toast"]').waitFor({ state: 'detached' });
      await page.waitForFunction(() => {
        const active = document.activeElement;
        const dlg = document.getElementById('dlg-content');
        return Boolean(dlg && active && dlg.contains(active));
      });
      const afterRemovedModalToast = await page.evaluate(() => ({
        dialogOpen: document.getElementById('dlg-content') !== null,
        activeTag: document.activeElement?.tagName ?? null,
        inDialog: Boolean(document.getElementById('dlg-content')?.contains(document.activeElement)),
      }));
      assert.equal(afterRemovedModalToast.dialogOpen, true, 'TOAST-01: Dialog must stay open after Toast Escape');
      assert.equal(afterRemovedModalToast.inDialog, true, 'TOAST-01: Focus must fall back inside Dialog when prevFocusRef was removed');
      assert.notEqual(afterRemovedModalToast.activeTag, 'BODY', 'TOAST-01: Focus must not drop to BODY when modal is open');

      // 4. Programmatic triggerless toast while Dialog is open: Escape dismisses Toast and moves focus cleanly inside Dialog
      await page.click('#dlg-programmatic-toast-btn');
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').waitFor({ state: 'visible' });
      await page.focus('[data-slot="toast"] button[aria-label="Dismiss notification"]');
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="toast"]').waitFor({ state: 'detached' });
      await page.waitForFunction(() => {
        const active = document.activeElement;
        const dlg = document.getElementById('dlg-content');
        return Boolean(dlg && active && dlg.contains(active));
      });
      assert.equal(await page.locator('#dlg-content').isVisible(), true);
    } finally {
      await page.context().close();
    }
  });
});
