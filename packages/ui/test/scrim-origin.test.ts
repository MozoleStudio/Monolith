import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = join(testDir, '..');
const repoRoot = join(uiRoot, '..', '..');
const screenshotDir = join(repoRoot, 'test-results', 'scrim-origin');
const stylesPath = join(uiRoot, 'dist', 'styles.css');

const HARNESS_HTML = `<!doctype html>
<html lang="en" data-theme="dark" data-density="editorial">
  <head>
    <meta charset="utf-8" />
    <title>Scrim origin contract</title>
    <link rel="stylesheet" href="/styles.css" />
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        background:
          radial-gradient(circle at 20% 25%, rgba(168, 146, 237, 0.22), transparent 45%),
          radial-gradient(circle at 80% 75%, rgba(92, 184, 178, 0.20), transparent 48%),
          #16120e;
        color: #f4f1ea;
        font: 14px/1.5 system-ui, sans-serif;
      }
      #root { padding: 48px; display: flex; flex-wrap: wrap; gap: 12px; }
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
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './components/wave5-overlays/Dialog.tsx';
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
} from './components/wave5-overlays/AlertDialog.tsx';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from './components/wave5-overlays/Drawer.tsx';
import { CommandPalette } from './components/wave5-overlays/CommandPalette.tsx';

function App() {
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteNoScrimOpen, setPaletteNoScrimOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <Dialog>
        <DialogTrigger data-testid="dialog-default-trigger">Dialog default</DialogTrigger>
        <DialogContent data-testid="dialog-default-content">
          <DialogHeader>
            <DialogTitle>Centered dialog</DialogTitle>
            <DialogDescription>Radial scrim centers on this panel.</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Dialog radialScrim={false}>
        <DialogTrigger data-testid="dialog-no-scrim-trigger">Dialog no scrim</DialogTrigger>
        <DialogContent data-testid="dialog-no-scrim-content">
          <DialogHeader>
            <DialogTitle>Transparent backdrop dialog</DialogTitle>
            <DialogDescription>No tint, no gradient, still dismisses on outside click.</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>

      <Drawer>
        <DrawerTrigger data-testid="drawer-right-trigger">Drawer right</DrawerTrigger>
        <DrawerContent side="right" data-testid="drawer-right-content">
          <DrawerHeader>
            <DrawerTitle>Right drawer</DrawerTitle>
            <DrawerDescription>Radial scrim centers on the resting right slab.</DrawerDescription>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>

      <Drawer>
        <DrawerTrigger data-testid="drawer-bottom-trigger">Drawer bottom</DrawerTrigger>
        <DrawerContent side="bottom" data-testid="drawer-bottom-content">
          <DrawerHeader>
            <DrawerTitle>Bottom drawer</DrawerTitle>
            <DrawerDescription>Radial scrim centers on the resting bottom slab.</DrawerDescription>
          </DrawerHeader>
          <div style={{ height: 180 }}>Drawer body</div>
        </DrawerContent>
      </Drawer>

      <button type="button" data-testid="palette-trigger" onClick={() => setPaletteOpen(true)}>
        Palette default
      </button>
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        items={[
          { id: 'alpha', label: 'Open workspace' },
          { id: 'beta', label: 'Toggle theme' },
          { id: 'gamma', label: 'Inspect geometry' },
        ]}
      />

      <MonolithProvider theme="dark" density="editorial" radialScrim={false}>
        <MonolithProvider theme="dark" density="editorial">
          <Dialog>
            <DialogTrigger data-testid="provider-off-dialog-trigger">Provider off dialog</DialogTrigger>
            <DialogContent data-testid="provider-off-dialog-content">
              <DialogHeader>
                <DialogTitle>Inherited off</DialogTitle>
                <DialogDescription>Nested provider inherits radialScrim=false.</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>

          <Dialog radialScrim={true}>
            <DialogTrigger data-testid="provider-off-override-trigger">Override on dialog</DialogTrigger>
            <DialogContent data-testid="provider-off-override-content">
              <DialogHeader>
                <DialogTitle>Override on</DialogTitle>
                <DialogDescription>Component prop overrides provider radialScrim=false.</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger data-testid="provider-off-alert-trigger">Provider off alert</AlertDialogTrigger>
            <AlertDialogContent data-testid="provider-off-alert-content">
              <AlertDialogHeader>
                <AlertDialogTitle>No scrim alert</AlertDialogTitle>
                <AlertDialogDescription>Inherits radialScrim=false from provider.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction>Confirm</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <button type="button" data-testid="palette-off-trigger" onClick={() => setPaletteNoScrimOpen(true)}>
            Palette off
          </button>
          <CommandPalette
            open={paletteNoScrimOpen}
            onOpenChange={setPaletteNoScrimOpen}
            items={[{ id: 'one', label: 'Inherited off item' }]}
          />
        </MonolithProvider>
      </MonolithProvider>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

const requireHere = createRequire(import.meta.url);

interface Esbuild {
  build(options: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
}

async function bundleFixture(): Promise<string> {
  const esbuildPath = requireHere.resolve('esbuild');
  const esbuild = (await import(pathToFileURL(esbuildPath).href)) as Esbuild;
  const result = await esbuild.build({
    stdin: {
      contents: FIXTURE_ENTRY,
      resolveDir: join(uiRoot, 'src'),
      sourcefile: 'scrim-origin-fixture.tsx',
      loader: 'tsx',
    },
    bundle: true,
    write: false,
    format: 'esm',
    target: 'es2022',
    jsx: 'automatic',
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: { '@mozole/monolith-core': join(repoRoot, 'packages', 'core', 'src', 'index.ts') },
  });
  const output = result.outputFiles[0];
  assert.ok(output, 'esbuild produced scrim-origin bundle');
  return output.text;
}

interface ScrimMeasurement {
  originX: number;
  originY: number;
  popupCenterX: number;
  popupCenterY: number;
  viewportW: number;
  viewportH: number;
  backgroundColor: string;
  backgroundImage: string;
  rawOriginX: string;
  rawOriginY: string;
}

async function readScrimMeasurement(
  page: Page,
  backdropSelector: string,
  popupSelector: string,
): Promise<ScrimMeasurement> {
  return page.evaluate(
    ({ backdropSel, popupSel }) => {
      const backdrop = document.querySelector<HTMLElement>(backdropSel);
      const popup = document.querySelector<HTMLElement>(popupSel);
      if (!backdrop || !popup) {
        throw new Error(`Missing backdrop (${backdropSel}) or popup (${popupSel})`);
      }
      const bRect = backdrop.getBoundingClientRect();
      const pRect = popup.getBoundingClientRect();
      const bStyle = getComputedStyle(backdrop);
      const rawOriginX = backdrop.style.getPropertyValue('--scrim-origin-x').trim();
      const rawOriginY = backdrop.style.getPropertyValue('--scrim-origin-y').trim();
      return {
        originX: parseFloat(rawOriginX),
        originY: parseFloat(rawOriginY),
        popupCenterX: pRect.left - bRect.left + pRect.width / 2,
        popupCenterY: pRect.top - bRect.top + pRect.height / 2,
        viewportW: bRect.width,
        viewportH: bRect.height,
        backgroundColor: bStyle.backgroundColor,
        backgroundImage: bStyle.backgroundImage,
        rawOriginX,
        rawOriginY,
      };
    },
    { backdropSel: backdropSelector, popupSel: popupSelector },
  );
}

describe('modal radial scrim centering and opt-out', () => {
  let server: Server;
  let browser: Browser;
  let baseUrl = '';
  let bundleCode = '';
  let stylesCss = '';

  before(async () => {
    mkdirSync(screenshotDir, { recursive: true });
    bundleCode = await bundleFixture();
    stylesCss = readFileSync(stylesPath, 'utf8');

    server = createServer((req, res) => {
      if (req.url === '/bundle.js') {
        res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
        res.end(bundleCode);
        return;
      }
      if (req.url === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(stylesCss);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(HARNESS_HTML);
    });

    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        assert.ok(addr && typeof addr === 'object');
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await new Promise<void>((resolve) => server?.close(() => resolve()));
  });

  async function openFreshPage(): Promise<Page> {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    return page;
  }

  it('centers radial scrim on CommandPalette, Drawer (right/bottom), and Dialog', async () => {
    const page = await openFreshPage();
    try {
      // 1. CommandPalette (top-aligned, well above viewport center)
      await page.click('[data-testid="palette-trigger"]');
      await page.waitForSelector('[data-slot="command-palette"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const pal = await readScrimMeasurement(
        page,
        '[data-slot="monolith-portal-scope"] > div:first-child',
        '[data-slot="command-palette"]',
      );
      console.log('SCRIM_PALETTE:', JSON.stringify(pal));
      assert.ok(pal.backgroundImage.includes('radial-gradient'), 'CommandPalette has radial scrim');
      assert.ok(pal.originY < pal.viewportH / 2 - 40, `CommandPalette originY (${pal.originY}) should sit well above viewport center (${pal.viewportH / 2})`);
      assert.ok(Math.abs(pal.originX - pal.popupCenterX) <= 2, `CommandPalette originX mismatch: ${pal.originX} vs ${pal.popupCenterX}`);
      assert.ok(Math.abs(pal.originY - pal.popupCenterY) <= 2, `CommandPalette originY mismatch: ${pal.originY} vs ${pal.popupCenterY}`);
      await page.screenshot({ path: join(screenshotDir, 'command-palette-centered.png') });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);

      // 2. Drawer right
      await page.click('[data-testid="drawer-right-trigger"]');
      await page.waitForSelector('[data-testid="drawer-right-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const drRight = await readScrimMeasurement(
        page,
        '[data-slot="drawer-backdrop"]',
        '[data-testid="drawer-right-content"]',
      );
      console.log('SCRIM_DRAWER_RIGHT:', JSON.stringify(drRight));
      assert.ok(drRight.backgroundImage.includes('radial-gradient'), 'Right Drawer has radial scrim');
      assert.ok(drRight.originX > drRight.viewportW * 0.65, `Right Drawer originX (${drRight.originX}) should track right slab`);
      assert.ok(Math.abs(drRight.originX - drRight.popupCenterX) <= 2, `Right Drawer originX mismatch: ${drRight.originX} vs ${drRight.popupCenterX}`);
      assert.ok(Math.abs(drRight.originY - drRight.popupCenterY) <= 2, `Right Drawer originY mismatch: ${drRight.originY} vs ${drRight.popupCenterY}`);
      await page.screenshot({ path: join(screenshotDir, 'drawer-right-centered.png') });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);

      // 3. Drawer bottom
      await page.click('[data-testid="drawer-bottom-trigger"]');
      await page.waitForSelector('[data-testid="drawer-bottom-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const drBottom = await readScrimMeasurement(
        page,
        '[data-slot="drawer-backdrop"]',
        '[data-testid="drawer-bottom-content"]',
      );
      console.log('SCRIM_DRAWER_BOTTOM:', JSON.stringify(drBottom));
      assert.ok(drBottom.backgroundImage.includes('radial-gradient'), 'Bottom Drawer has radial scrim');
      assert.ok(drBottom.originY > drBottom.viewportH * 0.65, `Bottom Drawer originY (${drBottom.originY}) should track bottom slab`);
      assert.ok(Math.abs(drBottom.originX - drBottom.popupCenterX) <= 2, `Bottom Drawer originX mismatch: ${drBottom.originX} vs ${drBottom.popupCenterX}`);
      assert.ok(Math.abs(drBottom.originY - drBottom.popupCenterY) <= 2, `Bottom Drawer originY mismatch: ${drBottom.originY} vs ${drBottom.popupCenterY}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);

      // 4. Dialog default
      await page.click('[data-testid="dialog-default-trigger"]');
      await page.waitForSelector('[data-testid="dialog-default-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const dlg = await readScrimMeasurement(
        page,
        '[data-slot="dialog-backdrop"]',
        '[data-testid="dialog-default-content"]',
      );
      console.log('SCRIM_DIALOG:', JSON.stringify(dlg));
      assert.ok(dlg.backgroundImage.includes('radial-gradient'), 'Dialog has radial scrim');
      assert.ok(Math.abs(dlg.originX - dlg.popupCenterX) <= 2, `Dialog originX mismatch: ${dlg.originX} vs ${dlg.popupCenterX}`);
      assert.ok(Math.abs(dlg.originY - dlg.popupCenterY) <= 2, `Dialog originY mismatch: ${dlg.originY} vs ${dlg.popupCenterY}`);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);
    } finally {
      await page.context().close();
    }
  });

  it('supports radialScrim={false}, provider inheritance, component overrides, and outside-click dismiss', async () => {
    const page = await openFreshPage();
    try {
      // 1. Dialog with component radialScrim={false}
      await page.click('[data-testid="dialog-no-scrim-trigger"]');
      await page.waitForSelector('[data-testid="dialog-no-scrim-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const noScrim = await readScrimMeasurement(
        page,
        '[data-slot="dialog-backdrop"]',
        '[data-testid="dialog-no-scrim-content"]',
      );
      console.log('SCRIM_DIALOG_OFF:', JSON.stringify(noScrim));
      assert.equal(noScrim.backgroundColor, 'rgba(0, 0, 0, 0)');
      assert.equal(noScrim.backgroundImage, 'none');
      assert.equal(noScrim.rawOriginX, '');
      assert.equal(noScrim.rawOriginY, '');
      await page.screenshot({ path: join(screenshotDir, 'dialog-no-scrim.png') });
      // Click outside on invisible backdrop to verify dismissal still works.
      await page.mouse.click(24, 24);
      await page.waitForTimeout(450);
      assert.equal(await page.locator('[data-testid="dialog-no-scrim-content"]:visible').count(), 0);

      // 2. Dialog inheriting radialScrim={false} across nested MonolithProvider
      await page.click('[data-testid="provider-off-dialog-trigger"]');
      await page.waitForSelector('[data-testid="provider-off-dialog-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const inheritedOff = await readScrimMeasurement(
        page,
        '[data-slot="dialog-backdrop"]',
        '[data-testid="provider-off-dialog-content"]',
      );
      assert.equal(inheritedOff.backgroundColor, 'rgba(0, 0, 0, 0)');
      assert.equal(inheritedOff.backgroundImage, 'none');
      await page.mouse.click(24, 24);
      await page.waitForTimeout(450);
      assert.equal(await page.locator('[data-testid="provider-off-dialog-content"]:visible').count(), 0);

      // 3. Dialog radialScrim={true} overriding provider radialScrim={false}
      await page.click('[data-testid="provider-off-override-trigger"]');
      await page.waitForSelector('[data-testid="provider-off-override-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const overrideOn = await readScrimMeasurement(
        page,
        '[data-slot="dialog-backdrop"]',
        '[data-testid="provider-off-override-content"]',
      );
      assert.ok(overrideOn.backgroundImage.includes('radial-gradient'), 'Component radialScrim={true} overrides provider false');
      assert.ok(overrideOn.rawOriginX.endsWith('px'));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);

      // 4. AlertDialog inheriting radialScrim={false}
      await page.click('[data-testid="provider-off-alert-trigger"]');
      await page.waitForSelector('[data-testid="provider-off-alert-content"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const alertOff = await readScrimMeasurement(
        page,
        '[data-slot="alert-dialog-backdrop"]',
        '[data-testid="provider-off-alert-content"]',
      );
      assert.equal(alertOff.backgroundColor, 'rgba(0, 0, 0, 0)');
      assert.equal(alertOff.backgroundImage, 'none');
      await page.keyboard.press('Escape');
      await page.waitForTimeout(450);

      // 5. CommandPalette inheriting radialScrim={false} + outside-click dismiss
      await page.click('[data-testid="palette-off-trigger"]');
      await page.waitForSelector('[data-slot="command-palette"]', { state: 'visible' });
      await page.waitForTimeout(450);
      const palOff = await readScrimMeasurement(
        page,
        '[data-slot="monolith-portal-scope"] > div:first-child',
        '[data-slot="command-palette"]',
      );
      assert.equal(palOff.backgroundColor, 'rgba(0, 0, 0, 0)');
      assert.equal(palOff.backgroundImage, 'none');
      await page.mouse.click(24, 24);
      await page.locator('[data-slot="command-palette"]').waitFor({ state: 'hidden', timeout: 2000 });
      assert.equal(await page.locator('[data-slot="command-palette"]:visible').count(), 0);
    } finally {
      await page.context().close();
    }
  });
});
