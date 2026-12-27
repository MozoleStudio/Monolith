import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

/**
 * Reduced-motion positional suppression.
 *
 * `docs/03-physics/motion-and-kinematics.md` (Motion Hygiene, invariant 3) and
 * `docs/04-human/universal-accessibility.md` (Reduced Motion row) both require that, while
 * `prefers-reduced-motion: reduce` matches, positional translations, zoom scales, spring
 * oscillations and rubber-band deflections are suppressed; state changes then settle through
 * instantaneous commits (the logical `0.01 ms` duration) instead of movement.
 *
 * Collapsing `--dur-*` alone only makes movement fast, it does not remove displacement: a 120 px
 * carousel drag still translated the track by the rubber-band asymptote (60 px) and a drawer drag
 * still moved the slab. These specs drive real pointer gestures in Chromium and measure the
 * resulting positional offset, so a fix that only shortens durations stays red.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const tokensCssPath = resolve(repoRoot, 'packages/core/tokens/monolith.css');

const CAROUSEL_DRAG_PX = 120;
const DRAWER_DRAG_PX = 180;

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Carousel } from './src/components/wave6-data-feedback/Carousel.tsx';
import { Drawer, DrawerContent, DrawerTrigger } from './src/components/wave5-overlays/Drawer.tsx';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';

function HarnessApp() {
  const [open, setOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <Carousel
        ariaLabel="Reduced motion carousel"
        slides={[
          { id: 'a', label: 'Slide A', content: <div data-testid="slide-a" style={{ height: 200 }}>Slide A</div> },
          { id: 'b', label: 'Slide B', content: <div data-testid="slide-b" style={{ height: 200 }}>Slide B</div> },
          { id: 'c', label: 'Slide C', content: <div data-testid="slide-c" style={{ height: 200 }}>Slide C</div> },
        ]}
      />

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger data-testid="drawer-trigger">Open drawer</DrawerTrigger>
        <DrawerContent side="right">
          <div data-testid="drawer-body" style={{ height: 240 }}>
            Drawer body copy used as the drag surface.
          </div>
        </DrawerContent>
      </Drawer>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<HarnessApp />);
`;

/**
 * Scaffolding only: the compiled Tailwind utility layer is not available here (the package
 * stylesheet is a build artifact), so this restores the layout the utilities produce — a clipped
 * horizontal carousel track and a fixed drawer slab. The motion measurement itself reads the
 * component's own inline geometry, never this stylesheet.
 */
const HARNESS_CSS = `
html, body { margin: 0; background: #000; color: #fff; font: 14px system-ui, sans-serif; }
#root { width: 640px; padding: 16px; }
[data-slot="carousel"] > div:first-child { width: 640px; overflow: hidden; }
[data-slot="carousel"] > div:first-child > div:first-child { display: flex; }
[data-slot="carousel"] > div:first-child > div:first-child > [role="group"] { flex: 0 0 100%; width: 100%; }
[data-slot="drawer-content"] {
  position: fixed;
  top: 40px;
  right: 40px;
  width: 340px;
  height: 340px;
  overflow: auto;
  background: #141414;
  color: #fff;
}
`;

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
      sourcefile: 'reduced-motion-harness.tsx',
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
  return built.outputFiles[0].text;
}

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith reduced-motion harness</title>
  <link rel="stylesheet" href="/tokens.css" />
  <link rel="stylesheet" href="/harness.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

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
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolveClose) => server!.close(() => resolveClose()));
  }
});

async function openHarness(reducedMotion: boolean): Promise<Page> {
  assert.ok(page, 'Harness page is not available');
  await page.emulateMedia({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
  await page.goto(harnessUrl, { waitUntil: 'load' });
  await page.waitForSelector('[data-slot="carousel"]');
  return page;
}

/** Horizontal offset of a computed transform, expressed as matrix or matrix3d. */
async function readTranslateX(target: Page, selector: string): Promise<number> {
  const value = await target.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return null;
    const transform = getComputedStyle(el).transform;
    if (!transform || transform === 'none') return 'none';
    return transform;
  }, selector);
  assert.ok(value !== null, `Missing element ${selector}`);
  if (value === 'none') return 0;
  const matrix3d = value.match(/matrix3d\(([^)]+)\)/);
  if (matrix3d) return Number(matrix3d[1].split(',')[12]);
  const matrix = value.match(/matrix\(([^)]+)\)/);
  assert.ok(matrix, `Unparsable transform on ${selector}: ${value}`);
  return Number(matrix[1].split(',')[4]);
}

async function readLeft(target: Page, selector: string): Promise<number> {
  const left = await target.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    return el ? el.getBoundingClientRect().left : null;
  }, selector);
  assert.ok(left !== null, `Missing element ${selector}`);
  return left;
}

async function readDurationToken(target: Page): Promise<string> {
  return target.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--dur-md').trim(),
  );
}

const CAROUSEL_TRACK = '[data-slot="carousel"] > div:first-child > div:first-child';
const DRAWER_SLAB = '[data-slot="drawer-content"]';

interface DragResult {
  transformTx: number;
  rectDeltaPx: number;
}

/** Drives a real pointer gesture on the tracked element and reports its positional displacement. */
async function dragBy(
  target: Page,
  options: { selector: string; deltaX: number; grab?: 'center' | 'upper-middle' },
): Promise<DragResult> {
  const box = await target.locator(options.selector).first().boundingBox();
  assert.ok(box, `No bounding box for ${options.selector}`);
  const startX = box.x + box.width * 0.5;
  const startY = box.y + box.height * (options.grab === 'upper-middle' ? 0.65 : 0.5);
  const before = await readLeft(target, options.selector);

  await target.mouse.move(startX, startY);
  await target.mouse.down();
  await target.mouse.move(startX + options.deltaX, startY, { steps: 10 });
  await target.waitForTimeout(80);

  const transformTx = await readTranslateX(target, options.selector);
  const rectDeltaPx = Math.abs((await readLeft(target, options.selector)) - before);

  await target.mouse.up();
  await target.waitForTimeout(120);
  return { transformTx, rectDeltaPx };
}

describe('Reduced motion suppresses positional displacement', () => {
  it('collapses --dur-md to a logical 0.01ms only while reduced motion is requested', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const reduced = await openHarness(true);
    assert.equal(await readDurationToken(reduced), '0.01ms');

    const normal = await openHarness(false);
    assert.equal(await readDurationToken(normal), '250ms');
  });

  it('[A11Y-04] commits a carousel swipe without moving the track under reduced motion', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(true);

    // Pulling back before the first slide would ride the rubber-band asymptote in normal motion.
    const overscroll = await dragBy(harness, { selector: CAROUSEL_TRACK, deltaX: CAROUSEL_DRAG_PX });
    assert.ok(
      Math.abs(overscroll.transformTx) <= 1,
      `Reduced motion must not translate the carousel track: expected |tx| <= 1px, got ${overscroll.transformTx}px`,
    );
    assert.ok(
      overscroll.rectDeltaPx <= 1,
      `Reduced motion must not displace the carousel track: expected <= 1px, got ${overscroll.rectDeltaPx}px`,
    );

    // The gesture still resolves the slide change; only the movement in between is gone.
    const swipe = await dragBy(harness, { selector: CAROUSEL_TRACK, deltaX: -CAROUSEL_DRAG_PX });
    assert.ok(
      Math.abs(swipe.transformTx) <= 1,
      `Reduced motion must not translate the carousel track: expected |tx| <= 1px, got ${swipe.transformTx}px`,
    );
    assert.equal(
      await harness.locator('button[aria-label="Go to slide 2"]').getAttribute('aria-current'),
      'true',
      'A reduced-motion swipe must still commit the slide change on release',
    );
  });

  it('keeps the carousel rubber-band displacement in normal motion', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(false);
    const drag = await dragBy(harness, { selector: CAROUSEL_TRACK, deltaX: CAROUSEL_DRAG_PX });

    assert.ok(
      drag.transformTx > 10,
      `Normal motion must keep the damped drag displacement: expected > 10px, got ${drag.transformTx}px`,
    );
    assert.ok(
      drag.transformTx <= 2 * 60,
      `Rubber band must asymptote at 2M: expected <= 120px, got ${drag.transformTx}px`,
    );
    assert.ok(drag.rectDeltaPx > 10, `Normal motion must move the carousel track, got ${drag.rectDeltaPx}px`);
  });

  it('holds the drawer slab still while dragging it closed under reduced motion', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(true);
    await harness.getByTestId('drawer-trigger').click();
    await harness.waitForSelector(DRAWER_SLAB);
    await harness.waitForTimeout(80);

    const drag = await dragBy(harness, {
      selector: DRAWER_SLAB,
      deltaX: -DRAWER_DRAG_PX,
      grab: 'upper-middle',
    });

    assert.ok(
      Math.abs(drag.transformTx) <= 1,
      `Reduced motion must not translate the drawer slab: expected |tx| <= 1px, got ${drag.transformTx}px`,
    );
    assert.ok(
      drag.rectDeltaPx <= 1,
      `Reduced motion must not move the drawer slab: expected <= 1px, got ${drag.rectDeltaPx}px`,
    );
  });

  it('keeps the drawer rubber-band deflection in normal motion', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(false);
    await harness.getByTestId('drawer-trigger').click();
    await harness.waitForSelector(DRAWER_SLAB);
    await harness.waitForTimeout(80);

    const drag = await dragBy(harness, {
      selector: DRAWER_SLAB,
      deltaX: -DRAWER_DRAG_PX,
      grab: 'upper-middle',
    });

    assert.ok(
      Math.abs(drag.transformTx) > 10,
      `Normal motion must keep the drawer drag deflection: expected |tx| > 10px, got ${drag.transformTx}px`,
    );
    assert.ok(
      Math.abs(drag.transformTx) <= 2 * 60,
      `Rubber band must asymptote at 2M: expected |tx| <= 120px, got ${drag.transformTx}px`,
    );
  });
});
