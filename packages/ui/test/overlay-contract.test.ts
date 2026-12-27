import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

/**
 * Overlay contract measured in a real browser.
 *
 * docs/06-patterns/overlays-and-depth.md (zero-shift scroll locking, initial focus placement,
 * background inertness) and docs/04-human/universal-accessibility.md (deterministic overlay
 * lifecycle) are asserted on rendered components rather than on source text: the scrollbar width
 * is read from the live viewport, the lock from `body`'s inline style, the background flag from
 * the attributes of `#root`, and the initial focus from `document.activeElement`.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = join(testDir, '..');
const repoRoot = join(uiRoot, '..', '..');

/** The fixture mounts into `#root` like a consumer app, so Base UI's portal lands outside it. */
const HARNESS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Overlay contract</title>
    <style>
      body { margin: 0; font: 14px/1.4 system-ui, sans-serif; }
      #root { min-height: 260vh; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/bundle.js"></script>
  </body>
</html>`;

const FIXTURE_ENTRY = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider } from './context/MonolithProvider.tsx';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from './components/wave5-overlays/Dialog.tsx';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './components/wave5-overlays/AlertDialog.tsx';
import { CommandPalette } from './components/wave5-overlays/CommandPalette.tsx';

function App() {
  const [fieldOpen, setFieldOpen] = useState(false);
  const [plainOpen, setPlainOpen] = useState(false);
  const [outerOpen, setOuterOpen] = useState(false);
  const [nestedOpen, setNestedOpen] = useState(false);
  const [alertOpen, setAlertOpen] = useState(false);
  const [dangerOpen, setDangerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <Dialog open={fieldOpen} onOpenChange={setFieldOpen}>
        <DialogTrigger data-testid="field-trigger">Field dialog</DialogTrigger>
        <DialogContent data-testid="field-dialog">
          <DialogTitle>Field dialog</DialogTitle>
          <DialogDescription>Focus belongs on the first field.</DialogDescription>
          <input data-testid="dialog-field" defaultValue="" />
          <DialogClose data-testid="field-dismiss">Dismiss</DialogClose>
        </DialogContent>
      </Dialog>

      <Dialog open={plainOpen} onOpenChange={setPlainOpen}>
        <DialogTrigger data-testid="plain-trigger">Plain dialog</DialogTrigger>
        <DialogContent data-testid="plain-dialog" showClose={false}>
          <DialogTitle>Plain dialog</DialogTitle>
          <DialogDescription>Nothing in here is interactive.</DialogDescription>
        </DialogContent>
      </Dialog>

      <Dialog open={outerOpen} onOpenChange={setOuterOpen}>
        <DialogTrigger data-testid="outer-trigger">Outer dialog</DialogTrigger>
        <DialogContent data-testid="outer-dialog">
          <DialogTitle>Outer</DialogTitle>
          <DialogDescription>Outer layer</DialogDescription>
          <Dialog open={nestedOpen} onOpenChange={setNestedOpen}>
            <DialogTrigger data-testid="nested-trigger">Nested dialog</DialogTrigger>
            <DialogContent data-testid="nested-dialog">
              <DialogTitle>Nested</DialogTitle>
              <DialogDescription>Nested layer</DialogDescription>
              <DialogClose data-testid="nested-dismiss">Close nested</DialogClose>
            </DialogContent>
          </Dialog>
          <DialogClose data-testid="outer-dismiss">Close outer</DialogClose>
        </DialogContent>
      </Dialog>

      <AlertDialog open={alertOpen} onOpenChange={setAlertOpen}>
        <AlertDialogTrigger data-testid="alert-trigger">Alert</AlertDialogTrigger>
        <AlertDialogContent data-testid="alert-dialog">
          <AlertDialogTitle>Delete?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          <AlertDialogCancel data-testid="alert-cancel">Cancel</AlertDialogCancel>
          <AlertDialogAction data-testid="alert-confirm">Delete</AlertDialogAction>
        </AlertDialogContent>
      </AlertDialog>

      {/* The destructive action comes first on purpose: the initial focus must skip it. */}
      <AlertDialog open={dangerOpen} onOpenChange={setDangerOpen}>
        <AlertDialogTrigger data-testid="danger-trigger">Danger</AlertDialogTrigger>
        <AlertDialogContent data-testid="danger-dialog">
          <AlertDialogTitle>Delete?</AlertDialogTitle>
          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
          <AlertDialogAction data-testid="danger-confirm">Delete</AlertDialogAction>
          <AlertDialogCancel data-testid="danger-cancel">Cancel</AlertDialogCancel>
        </AlertDialogContent>
      </AlertDialog>

      <button data-testid="palette-trigger" onClick={() => setPaletteOpen(true)}>
        Palette
      </button>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={[
          { id: 'alpha', label: 'Alpha' },
          { id: 'beta', label: 'Beta' },
        ]}
      />
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')).render(<App />);
`;

const requireHere = createRequire(import.meta.url);

function resolveEsbuild(): string {
  return requireHere.resolve('esbuild');
}

interface Esbuild {
  build(options: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
}

async function bundleFixture(): Promise<string> {
  const module = (await import(pathToFileURL(resolveEsbuild()).href)) as Esbuild;
  const result = await module.build({
    stdin: {
      contents: FIXTURE_ENTRY,
      resolveDir: join(uiRoot, 'src'),
      sourcefile: 'overlay-fixture.tsx',
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    // Resolve the workspace package from source so the fixture never depends on a prior build.
    alias: { '@mozole/monolith-core': join(repoRoot, 'packages', 'core', 'src', 'index.ts') },
  });
  const output = result.outputFiles[0];
  assert.ok(output, 'esbuild produced the fixture bundle');
  return output.text;
}

interface OverlayState {
  scrollbarWidth: number;
  canvasWidth: number;
  bodyPaddingRight: string;
  bodyOverflow: string;
  rootInert: boolean;
  rootAriaHidden: string | null;
  activeTestId: string | null;
  activeSlot: string | null;
  activeTabIndex: string | null;
}

function readState(page: Page): Promise<OverlayState> {
  return page.evaluate(() => {
    const root = document.getElementById('root');
    const active = document.activeElement as HTMLElement | null;
    return {
      scrollbarWidth: window.innerWidth - document.documentElement.clientWidth,
      canvasWidth: document.getElementById('root')?.getBoundingClientRect().width ?? 0,
      bodyPaddingRight: (document.body.style.paddingRight || '').trim(),
      bodyOverflow: document.body.style.overflow,
      rootInert: root ? root.hasAttribute('inert') : false,
      rootAriaHidden: root ? root.getAttribute('aria-hidden') : null,
      activeTestId: active?.getAttribute('data-testid') ?? null,
      activeSlot: active?.getAttribute('data-slot') ?? null,
      activeTabIndex: active?.getAttribute('tabindex') ?? null,
    };
  });
}

const LAYER =
  '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="command-palette"]';

let server: Server;
let browser: Browser;
let page: Page;

async function openLayer(page: Page, trigger: string, present: string): Promise<void> {
  await page.click(trigger);
  await page.waitForSelector(present, { state: 'visible' });
  // Let the modal's mount effects settle before the document is measured.
  await page.waitForTimeout(60);
}

/**
 * Opens a layer from a control that already sits inside another popup. The harness ships no
 * component stylesheet, so Base UI's fixed internal backdrop is not layered under the popup and
 * would swallow the pointer; dispatching the click on the element itself still travels the real
 * React handler path and keeps the assertion about the document, not about hit-testing.
 */
async function openNestedLayer(page: Page, trigger: string, present: string): Promise<void> {
  await page.evaluate((selector) => {
    (document.querySelector(selector) as HTMLElement | null)?.click();
  }, trigger);
  await page.waitForSelector(present, { state: 'visible' });
  await page.waitForTimeout(60);
}

/**
 * Closes the topmost layer with `Escape`. The harness ships no component stylesheet, so Base UI's
 * fixed internal backdrop is not layered under the popup and would swallow a pointer click; the
 * keyboard path is the one the overlay lifecycle contract is written against anyway.
 */
async function closeLayer(page: Page, present: string): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForSelector(present, { state: 'detached' });
  await page.waitForTimeout(60);
}

/** Leaves the document in its resting state so one failing case cannot cascade into the next. */
async function closeEveryLayer(page: Page): Promise<void> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if ((await page.locator(LAYER).count()) === 0) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(60);
}

before(async () => {
  const bundle = await bundleFixture();
  server = createServer((request, response) => {
    if (request.url === '/bundle.js') {
      response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      response.end(bundle);
      return;
    }
    if (request.url === '/favicon.ico') {
      response.writeHead(204);
      response.end();
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(HARNESS_HTML);
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object', 'harness server bound a port');

  // Playwright hides scrollbars by default in headless mode, which would collapse the
  // compensated width to zero and make the measurement meaningless.
  browser = await acquireBrowser({ visibleScrollbars: true });
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://127.0.0.1:${address.port}/`);
  await page.waitForSelector('[data-testid="field-trigger"]');
});

after(async () => {
  await browser?.close();
  await new Promise<void>((resolve) => {
    if (!server) return resolve();
    server.close(() => resolve());
  });
});

beforeEach(async () => {
  await closeEveryLayer(page);
});

describe('zero-shift scroll locking', () => {
  it('[OVERLAY-02] locks the canvas, pads by the measured scrollbar width and restores on close', async () => {
    const idle = await readState(page);
    assert.ok(idle.scrollbarWidth > 0, 'the harness page shows a classic scrollbar');
    assert.equal(idle.bodyPaddingRight, '', 'the canvas starts unpadded');

    await openLayer(page, '[data-testid="field-trigger"]', '[data-testid="field-dialog"]');
    const locked = await readState(page);
    assert.equal(locked.bodyOverflow, 'hidden', 'the canvas scroll is locked');
    assert.equal(
      locked.bodyPaddingRight,
      `${idle.scrollbarWidth}px`,
      'the trailing padding equals the width the scroll track gave back',
    );
    assert.equal(
      locked.canvasWidth,
      idle.canvasWidth,
      'the canvas keeps its width, so nothing behind the scrim jumps sideways',
    );

    await closeLayer(page, '[data-testid="field-dialog"]');
    const released = await readState(page);
    assert.equal(released.bodyPaddingRight, '', 'the padding is fully rolled back');
    assert.equal(released.bodyOverflow, '', 'the canvas scroll is released');
    assert.equal(released.scrollbarWidth, idle.scrollbarWidth, 'the scroll track is back');
  });

  it('[OVERLAY-03] keeps one lock across stacked modals and never double-pads', async () => {
    const idle = await readState(page);
    assert.ok(idle.scrollbarWidth > 0, 'a scrollbar exists before the stack opens');

    await openLayer(page, '[data-testid="outer-trigger"]', '[data-testid="outer-dialog"]');
    const outer = await readState(page);
    assert.equal(outer.bodyOverflow, 'hidden', 'the outer layer locks the canvas');
    assert.equal(outer.bodyPaddingRight, `${idle.scrollbarWidth}px`, 'the outer layer pads once');

    await openNestedLayer(page, '[data-testid="nested-trigger"]', '[data-testid="nested-dialog"]');
    const stacked = await readState(page);
    assert.equal(
      stacked.bodyPaddingRight,
      `${idle.scrollbarWidth}px`,
      'the second layer reuses the first measurement instead of padding again',
    );

    await closeLayer(page, '[data-testid="nested-dialog"]');
    const stillLocked = await readState(page);
    assert.equal(stillLocked.bodyOverflow, 'hidden', 'the surviving layer keeps the canvas locked');
    assert.equal(
      stillLocked.bodyPaddingRight,
      `${idle.scrollbarWidth}px`,
      'the surviving layer keeps the compensation',
    );

    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="outer-dialog"]', { state: 'detached' });
    await page.waitForTimeout(60);
    const released = await readState(page);
    assert.equal(released.bodyOverflow, '', 'the last layer releases the canvas');
    assert.equal(released.bodyPaddingRight, '', 'the padding is rolled back to nothing');
  });
});

describe('background inertness', () => {
  it('[OVERLAY-04] marks #root inert and hidden from assistive tech, then unmarks it', async () => {
    const idle = await readState(page);
    assert.equal(idle.rootInert, false, '#root starts interactive');
    assert.equal(idle.rootAriaHidden, null, '#root starts exposed to assistive tech');

    await openLayer(page, '[data-testid="field-trigger"]', '[data-testid="field-dialog"]');
    const open = await readState(page);
    assert.equal(open.rootInert, true, '#root is inert while the modal is up');
    assert.equal(open.rootAriaHidden, 'true', '#root is hidden from assistive tech');

    await closeLayer(page, '[data-testid="field-dialog"]');
    const closed = await readState(page);
    assert.equal(closed.rootInert, false, 'the inert flag is removed');
    assert.equal(closed.rootAriaHidden, null, 'the aria-hidden flag is removed');
  });

  it('marks the background for alert dialogs and command palettes too', async () => {
    await openLayer(page, '[data-testid="alert-trigger"]', '[data-testid="alert-dialog"]');
    const alert = await readState(page);
    assert.equal(alert.rootInert, true, 'an alert dialog inerts the background');
    assert.equal(alert.rootAriaHidden, 'true', 'an alert dialog hides the background');
    assert.equal(alert.bodyOverflow, 'hidden', 'an alert dialog locks the canvas');

    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="alert-dialog"]', { state: 'detached' });
    await page.waitForTimeout(60);
    const afterAlert = await readState(page);
    assert.equal(afterAlert.rootInert, false, 'the alert dialog releases the background');
    assert.equal(afterAlert.rootAriaHidden, null, 'the alert dialog re-exposes the background');
    assert.equal(afterAlert.bodyOverflow, '', 'the alert dialog releases the canvas');

    await openLayer(page, '[data-testid="palette-trigger"]', '[data-slot="command-palette"]');
    const palette = await readState(page);
    assert.equal(palette.rootInert, true, 'a command palette inerts the background');
    assert.equal(palette.rootAriaHidden, 'true', 'a command palette hides the background');
    assert.equal(palette.bodyOverflow, 'hidden', 'a command palette locks the canvas');
    assert.equal(
      palette.activeSlot,
      'command-palette-input',
      'the palette keeps focusing its filter input',
    );

    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-slot="command-palette"]', { state: 'detached' });
    await page.waitForTimeout(60);
    const afterPalette = await readState(page);
    assert.equal(afterPalette.rootInert, false, 'the palette releases the background');
    assert.equal(afterPalette.bodyOverflow, '', 'the palette releases the canvas');
  });
});

describe('initial focus', () => {
  it('[A11Y-02] never lands the initial focus on a destructive action, even when it comes first', async () => {
    assert.ok(page);
    await openLayer(page, '[data-testid="danger-trigger"]', '[data-testid="danger-dialog"]');
    await page.waitForTimeout(150);

    const focused = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement | null;
      return {
        testId: active?.getAttribute('data-testid'),
        inDialog: Boolean(active?.closest('[data-testid="danger-dialog"]')),
      };
    });

    assert.ok(focused.inDialog, `the initial focus must stay inside the dialog (${JSON.stringify(focused)})`);
    assert.notEqual(focused.testId, 'danger-confirm', 'the destructive action must never take the initial focus');
    assert.equal(focused.testId, 'danger-cancel', 'the initial focus must land on the safe cancel action');
  });


  it('lands on the first interactive field, never the dismiss control', async () => {
    await openLayer(page, '[data-testid="field-trigger"]', '[data-testid="field-dialog"]');
    const state = await readState(page);
    assert.equal(state.activeTestId, 'dialog-field', 'focus is on the first field');
    assert.notEqual(state.activeTestId, 'field-dismiss', 'focus is not on the dismiss control');
    assert.notEqual(state.activeSlot, 'dialog-close', 'focus is not on the corner dismiss control');

    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="field-dialog"]', { state: 'detached' });
    await page.waitForTimeout(60);
    const returned = await readState(page);
    assert.equal(returned.activeTestId, 'field-trigger', 'Escape returns focus to the trigger');
  });

  it('falls back to the content container when nothing inside is interactive', async () => {
    await openLayer(page, '[data-testid="plain-trigger"]', '[data-testid="plain-dialog"]');
    const state = await readState(page);
    assert.equal(state.activeSlot, 'dialog-content', 'focus falls back to the content container');
    assert.equal(state.activeTabIndex, '-1', 'the fallback container is focusable, not tabbable');
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-testid="plain-dialog"]', { state: 'detached' });
  });
});
