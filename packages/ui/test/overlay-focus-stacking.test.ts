import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  FloatingNav,
  FloatingNavLink,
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
  useToast,
} from './src/index.ts';

function PortalDialogStage() {
  const [dlgOpen, setDlgOpen] = useState(false);
  const [mountInstantDlg, setMountInstantDlg] = useState(false);
  const [date, setDate] = useState<Date | null>(new Date(2026, 4, 15));
  const [selectVal, setSelectVal] = useState<string>('eu');
  const toast = useToast();

  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12 }}>
        <Button id="before-toast-btn">Before</Button>
        <Button
          id="toast-btn"
          onClick={() =>
            toast.add({
              title: 'Saved',
              description: 'Item updated',
              actionProps: { children: 'Undo', onClick: () => {} },
            })
          }
        >
          Trigger Toast
        </Button>
        <Button id="after-toast-btn">After</Button>
      </div>

      <div style={{ display: 'flex', gap: 12 }}>
        <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
          <DialogTrigger id="open-portal-dlg">Open Portal Dialog</DialogTrigger>
          <DialogContent id="portal-dlg">
            <DialogHeader>
              <DialogTitle id="portal-dlg-title">Schedule Settings</DialogTitle>
              <DialogDescription>Choose a date, region, and popover options.</DialogDescription>
            </DialogHeader>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Input id="dlg-before" aria-label="Before field" />

              <DatePicker
                id="dlg-date"
                aria-label="Event date"
                value={date}
                onChange={setDate}
              />

              <Popover>
                <PopoverTrigger id="dlg-popover-trig">Open Popover</PopoverTrigger>
                <PopoverContent id="dlg-popover-content">
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button id="pop-btn-1" size="sm">First</Button>
                    <Button id="pop-btn-2" size="sm">Second</Button>
                  </div>
                </PopoverContent>
              </Popover>

              <Select value={selectVal} onValueChange={(v) => setSelectVal(v ?? 'eu')}>
                <SelectTrigger id="dlg-select-trig" aria-label="Region">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent id="dlg-select-content">
                  <SelectItem value="eu">Frankfurt</SelectItem>
                  <SelectItem value="us">Virginia</SelectItem>
                </SelectContent>
              </Select>

              <DropdownMenu>
                <DropdownMenuTrigger id="dlg-menu-trig">Menu</DropdownMenuTrigger>
                <DropdownMenuContent id="dlg-menu-content">
                  <DropdownMenuItem>Edit</DropdownMenuItem>
                  <DropdownMenuItem>Duplicate</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <Input id="dlg-after" aria-label="After field" />

              <Button
                id="dlg-toast-btn"
                onClick={() => toast.add({ title: 'Dialog Notice', description: 'Inside dialog' })}
              >
                Toast In Dialog
              </Button>
            </div>

            <DialogFooter>
              <DialogClose id="dlg-footer-close">Done</DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Button
          id="instant-dlg-trig"
          onClick={() => setMountInstantDlg(true)}
        >
          Mount Instant Dialog
        </Button>
        {mountInstantDlg && (
          <Dialog open onOpenChange={(next) => { if (!next) setMountInstantDlg(false); }}>
            <DialogContent id="instant-dlg">
              <DialogHeader>
                <DialogTitle>Instant Dialog</DialogTitle>
              </DialogHeader>
              <Button id="instant-unmount-btn" onClick={() => setMountInstantDlg(false)}>
                Unmount Now
              </Button>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}

function StackStage() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const toast = useToast();

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 16 }}>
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
        actions={
          <Button id="stack-open-palette" size="sm" onClick={() => setPaletteOpen(true)}>
            Palette
          </Button>
        }
      />

      <Button
        id="stack-toast-btn"
        onClick={() => toast.add({ title: 'Stacked Toast', description: 'Dismiss me' })}
      >
        Show Toast
      </Button>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={[
          { id: 'cmd-1', label: 'Run Check' },
          { id: 'cmd-2', label: 'Open Logs' },
        ]}
        footer={
          <Button
            id="palette-toast-btn"
            size="sm"
            onClick={() => toast.add({ title: 'Palette Toast', description: 'Stacked notice' })}
          >
            Notify
          </Button>
        }
      />
    </div>
  );
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') ?? 'portal';

  return (
    <MonolithProvider theme="dark" density="editorial">
      <ToastProvider>
        {stage === 'stack' ? <StackStage /> : <PortalDialogStage />}
      </ToastProvider>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

describe('Overlay focus trapping, dismissal, and stacking', { concurrency: 3 }, () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'overlay-focus-stacking-harness.tsx' }),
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
        `<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('PORTAL-02: DatePicker inside Dialog keeps Tab inside calendar and Escape closes ONLY DatePicker, returning focus to trigger', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=portal`, { waitUntil: 'load' });
      await page.locator('#open-portal-dlg').click();
      await page.locator('#portal-dlg').waitFor({ state: 'visible' });

      await page.locator('#dlg-date').click();
      await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(60);

      // Tab inside open DatePicker must stay inside the DatePicker popup (never jump to corner DialogClose).
      await page.keyboard.press('Tab');
      const afterTab = await page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        return {
          inDatePicker: Boolean(active?.closest('[data-slot="date-picker-content"]')),
          slot: active?.getAttribute('data-slot') ?? null,
          tag: active?.tagName ?? null,
        };
      });
      assert.equal(
        afterTab.inDatePicker,
        true,
        `Tab inside DatePicker in Dialog must stay inside DatePicker popup, got ${JSON.stringify(afterTab)}`,
      );

      // Single Escape closes ONLY DatePicker; Dialog remains open and focus returns to DatePicker trigger.
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'hidden' });
      assert.equal(
        await page.locator('#portal-dlg').isVisible(),
        true,
        'Single Escape must close only DatePicker, keeping Dialog open',
      );
      const activeIdAfterEsc = await page.evaluate(() => document.activeElement?.id ?? null);
      assert.equal(
        activeIdAfterEsc,
        'dlg-date',
        `Escape from DatePicker must return focus to DatePicker trigger, got ${activeIdAfterEsc}`,
      );
    } finally {
      await context.close();
    }
  });

  it('PORTAL-01: Tab inside Popover, Select, and DropdownMenu within Dialog follows popup & dialog flow instead of jumping to corner Close', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=portal`, { waitUntil: 'load' });
      await page.locator('#open-portal-dlg').click();
      await page.locator('#portal-dlg').waitFor({ state: 'visible' });

      // 1. Popover inside Dialog: Tab visits internal buttons then continues to next dialog control (SelectTrigger)
      await page.locator('#dlg-popover-trig').click();
      await page.locator('#dlg-popover-content').waitFor({ state: 'visible' });
      await page.waitForFunction(() => document.activeElement?.id === 'pop-btn-1');

      const firstPopId = await page.evaluate(() => document.activeElement?.id ?? null);
      assert.equal(firstPopId, 'pop-btn-1', `Popover should focus #pop-btn-1, got ${firstPopId}`);

      await page.keyboard.press('Tab');
      const secondPopId = await page.evaluate(() => document.activeElement?.id ?? null);
      assert.equal(secondPopId, 'pop-btn-2', `Tab inside Popover must move to #pop-btn-2, got ${secondPopId}`);

      await page.keyboard.press('Tab');
      await page.locator('#dlg-popover-content').waitFor({ state: 'hidden' });
      const afterPopTab = await page.evaluate(() => ({
        id: document.activeElement?.id ?? null,
        slot: document.activeElement?.getAttribute('data-slot') ?? null,
      }));
      assert.notEqual(
        afterPopTab.slot,
        'dialog-close',
        `Tabbing out of Popover must not jump to corner dialog-close, got ${JSON.stringify(afterPopTab)}`,
      );
      assert.equal(
        afterPopTab.id,
        'dlg-select-trig',
        `Tabbing out of Popover should advance to next control (#dlg-select-trig), got ${JSON.stringify(afterPopTab)}`,
      );

      // 2. Select inside Dialog: Tab closes Select and advances to next control (#dlg-menu-trig), not corner Close
      await page.locator('#dlg-select-trig').click();
      await page.locator('#dlg-select-content').waitFor({ state: 'visible' });
      await page.waitForFunction(() =>
        Boolean(document.activeElement?.closest('#dlg-select-content')),
      );

      await page.keyboard.press('Tab');
      await page.locator('#dlg-select-content').waitFor({ state: 'hidden' });
      const afterSelectTab = await page.evaluate(() => ({
        id: document.activeElement?.id ?? null,
        slot: document.activeElement?.getAttribute('data-slot') ?? null,
      }));
      assert.notEqual(
        afterSelectTab.slot,
        'dialog-close',
        `Tab out of Select must not jump to corner dialog-close, got ${JSON.stringify(afterSelectTab)}`,
      );
      assert.equal(
        afterSelectTab.id,
        'dlg-menu-trig',
        `Tab out of Select should advance to #dlg-menu-trig, got ${JSON.stringify(afterSelectTab)}`,
      );

      // 3. DropdownMenu inside Dialog: Tab closes menu and advances to #dlg-after, not corner Close
      await page.locator('#dlg-menu-trig').click();
      await page.locator('#dlg-menu-content').waitFor({ state: 'visible' });
      await page.waitForFunction(() =>
        Boolean(document.activeElement?.closest('#dlg-menu-content')),
      );

      await page.keyboard.press('Tab');
      await page.locator('#dlg-menu-content').waitFor({ state: 'hidden' });
      const afterMenuTab = await page.evaluate(() => ({
        id: document.activeElement?.id ?? null,
        slot: document.activeElement?.getAttribute('data-slot') ?? null,
      }));
      assert.notEqual(
        afterMenuTab.slot,
        'dialog-close',
        `Tab out of DropdownMenu must not jump to corner dialog-close, got ${JSON.stringify(afterMenuTab)}`,
      );
      assert.equal(
        afterMenuTab.id,
        'dlg-after',
        `Tab out of DropdownMenu should advance to #dlg-after, got ${JSON.stringify(afterMenuTab)}`,
      );
    } finally {
      await context.close();
    }
  });

  it('PORTAL-03: clicking non-interactive space inside DialogContent closes Popover/DatePicker and returns focus to trigger; transitionless Dialog unmount releases inert before focus return', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=portal`, { waitUntil: 'load' });
      await page.locator('#open-portal-dlg').click();
      await page.locator('#portal-dlg').waitFor({ state: 'visible' });

      const tabIndex = await page.locator('#portal-dlg').getAttribute('tabindex');
      assert.equal(tabIndex, '-1', 'DialogContent must keep tabIndex={-1}');

      // Open Popover, then click DialogTitle (non-interactive area inside DialogContent)
      await page.locator('#dlg-popover-trig').click();
      await page.locator('#dlg-popover-content').waitFor({ state: 'visible' });
      await page.waitForTimeout(60);

      await page.locator('#portal-dlg-title').click();
      await page.locator('#dlg-popover-content').waitFor({ state: 'hidden' });
      await page.waitForTimeout(60);

      const afterTitleClickPop = await page.evaluate(() => ({
        id: document.activeElement?.id ?? null,
        slot: document.activeElement?.getAttribute('data-slot') ?? null,
      }));
      assert.equal(
        afterTitleClickPop.id,
        'dlg-popover-trig',
        `Clicking non-interactive DialogTitle while Popover is open must return focus to #dlg-popover-trig, got ${JSON.stringify(afterTitleClickPop)}`,
      );

      // Open DatePicker, then click DialogTitle
      await page.locator('#dlg-date').click();
      await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(60);

      await page.locator('#portal-dlg-title').click();
      await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'hidden' });
      await page.waitForTimeout(60);

      const afterTitleClickDate = await page.evaluate(() => document.activeElement?.id ?? null);
      assert.equal(
        afterTitleClickDate,
        'dlg-date',
        `Clicking non-interactive DialogTitle while DatePicker is open must return focus to #dlg-date, got ${afterTitleClickDate}`,
      );

      // Close portal dialog
      await page.keyboard.press('Escape');
      await page.locator('#portal-dlg').waitFor({ state: 'hidden' });

      // Transitionless Dialog unmount: mount and immediately unmount via button click
      await page.locator('#instant-dlg-trig').click();
      await page.locator('#instant-dlg').waitFor({ state: 'visible' });
      await page.waitForTimeout(60);
      await page.locator('#instant-unmount-btn').click();
      await page.locator('#instant-dlg').waitFor({ state: 'detached' });
      await page.waitForTimeout(60);

      const afterInstantUnmount = await page.evaluate(() => {
        const root = document.getElementById('root');
        return {
          rootInert: root?.hasAttribute('inert') ?? false,
          rootAriaHidden: root?.getAttribute('aria-hidden') ?? null,
          activeId: document.activeElement?.id ?? null,
        };
      });
      assert.equal(afterInstantUnmount.rootInert, false, '#root must not stay inert after transitionless Dialog unmount');
      assert.equal(afterInstantUnmount.rootAriaHidden, null, '#root must not stay aria-hidden after transitionless Dialog unmount');
      assert.equal(
        afterInstantUnmount.activeId,
        'instant-dlg-trig',
        `Transitionless Dialog unmount must still return focus to trigger, got ${afterInstantUnmount.activeId}`,
      );
    } finally {
      await context.close();
    }
  });

  it('TOAST-01: dismissing a keyboard-focused Toast via Close button Enter or Escape returns focus deterministically and does not bubble Escape to Dialog', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=portal`, { waitUntil: 'load' });

      // 1. Trigger Toast from #toast-btn, Tab to Toast Close button, press Enter
      await page.locator('#toast-btn').focus();
      await page.locator('#toast-btn').click();
      await page.locator('[data-slot="toast"]').waitFor({ state: 'visible' });

      // Tab through page until focused inside Toast close button
      let landedOnClose = false;
      for (let i = 0; i < 15; i += 1) {
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement as HTMLElement | null;
          return {
            isClose: Boolean(el?.closest('[data-slot="toast"] button[aria-label="Dismiss notification"]')),
          };
        });
        if (info.isClose) {
          landedOnClose = true;
          break;
        }
      }
      assert.equal(landedOnClose, true, 'Must be able to Tab to Toast Close button');

      await page.keyboard.press('Enter');
      await page.waitForTimeout(40);

      const afterEnter = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        id: document.activeElement?.id ?? null,
      }));
      assert.notEqual(afterEnter.tag, 'BODY', 'Focus must not drop to BODY after Toast Close Enter');
      assert.equal(
        afterEnter.id,
        'instant-dlg-trig',
        `Focus must return to the last focused control before ToastViewport (#instant-dlg-trig), got ${JSON.stringify(afterEnter)}`,
      );
      // Specifically check Tab continues forward instead of wrapping from document start
      await page.keyboard.press('Tab');
      const nextAfterReturn = await page.evaluate(() => document.activeElement?.id ?? null);
      assert.notEqual(
        nextAfterReturn,
        'before-toast-btn',
        'Next Tab after Toast dismissal must not wrap back to document start (#before-toast-btn)',
      );

      // 2. Escape on focused Toast closes ONLY Toast and does NOT bubble to open Dialog underneath
      await page.locator('#open-portal-dlg').click();
      await page.locator('#portal-dlg').waitFor({ state: 'visible' });
      await page.locator('#dlg-toast-btn').click();
      await page.locator('[data-slot="toast"]:not([data-ending-style])').waitFor({ state: 'visible' });

      // Click/focus the Toast card (or its close button) with keyboard/focus
      await page.locator('[data-slot="toast"]:not([data-ending-style])').focus();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(40);

      const immediatelyAfterEsc = await page.evaluate(() => ({
        activeToastCount: document.querySelectorAll('[data-slot="toast"]:not([data-ending-style])').length,
        dialogVisible: Boolean(document.getElementById('portal-dlg')),
        activeId: document.activeElement?.id ?? null,
      }));
      assert.equal(immediatelyAfterEsc.activeToastCount, 0, `Escape on Toast must immediately close the Toast: ${JSON.stringify(immediatelyAfterEsc)}`);
      assert.equal(immediatelyAfterEsc.dialogVisible, true, 'Escape on Toast must NOT bubble and close underlying Dialog');
      assert.equal(
        immediatelyAfterEsc.activeId,
        'dlg-toast-btn',
        `Escape on Toast must restore focus to #dlg-toast-btn, got ${immediatelyAfterEsc.activeId}`,
      );
      await page.waitForFunction(() => document.querySelectorAll('[data-slot="toast"]').length === 0);
    } finally {
      await context.close();
    }
  });

  it('STACK-01: at 360px with FloatingNav menu + CommandPalette + Toast open, dismissing Toast keeps focus in CommandPalette, Tab stays trapped, and Escape unwinds one layer at a time', async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 700 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=stack`, { waitUntil: 'load' });
      const navTrigger = page.locator('button[aria-label="Toggle navigation menu"]');
      await navTrigger.waitFor({ state: 'visible' });

      // 1. Open FloatingNav mobile menu
      await navTrigger.click();
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(80);

      // 2. Open CommandPalette on top (via button inside FloatingNav menu footer/actions)
      await page.locator('[data-slot="floating-nav-menu"] #stack-open-palette').click();
      await page.locator('[data-slot="command-palette"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(80);

      // 3. Trigger Toast on top of both
      await page.locator('#palette-toast-btn').click();
      await page.locator('[data-slot="toast"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(60);

      // Focus palette input before clicking Toast close button
      await page.locator('[data-slot="command-palette-input"]').focus();

      // 4. Click Toast Close button
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').click();
      await page.waitForTimeout(260);

      const afterToastClick = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        slot: document.activeElement?.getAttribute('data-slot') ?? null,
        inPalette: Boolean(document.activeElement?.closest('[data-slot="command-palette"]')),
      }));
      assert.notEqual(afterToastClick.tag, 'BODY', 'Focus must not fall to BODY after clicking Toast close');
      assert.equal(
        afterToastClick.inPalette,
        true,
        `Focus must return inside CommandPalette after Toast close, got ${JSON.stringify(afterToastClick)}`,
      );

      // 5. Tab / Shift+Tab must remain trapped inside CommandPalette
      for (const key of ['Tab', 'Tab', 'Shift+Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        const insidePalette = await page.evaluate(() =>
          Boolean(document.activeElement?.closest('[data-slot="command-palette"]')),
        );
        assert.equal(insidePalette, true, `${key} must stay trapped inside CommandPalette`);
      }

      // 6. First Escape closes ONLY CommandPalette; FloatingNav mobile menu stays open
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="command-palette"]').waitFor({ state: 'hidden' });
      assert.equal(
        await page.locator('[data-slot="floating-nav-menu"]').isVisible(),
        true,
        'First Escape must close only CommandPalette, leaving FloatingNav mobile menu open',
      );

      // 7. Tab / Shift+Tab now traps inside FloatingNav mobile menu
      for (const key of ['Tab', 'Tab', 'Shift+Tab']) {
        await page.keyboard.press(key);
        const insideNav = await page.evaluate(() =>
          Boolean(document.activeElement?.closest('[data-slot="floating-nav-menu"]')),
        );
        assert.equal(insideNav, true, `${key} must stay trapped inside FloatingNav mobile menu`);
      }

      // 8. Second Escape closes FloatingNav mobile menu and restores focus to menu trigger
      await page.keyboard.press('Escape');
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'hidden' });
      await page.waitForTimeout(60);

      const activeSlotAfterNavEsc = await page.evaluate(() =>
        document.activeElement?.getAttribute('aria-label') ?? null,
      );
      assert.equal(
        activeSlotAfterNavEsc,
        'Toggle navigation menu',
        `Second Escape must restore focus to FloatingNav trigger, got ${activeSlotAfterNavEsc}`,
      );
    } finally {
      await context.close();
    }
  });
});
