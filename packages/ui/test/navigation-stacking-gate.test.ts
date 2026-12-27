import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

import { M } from '../../core/src/constants.ts';
import { ELEVATION_Z } from '../../core/src/elevation.ts';
import { MOTION_DURATIONS, Z_INDEX } from '../../core/src/motion.ts';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';

/**
 * Gate for `docs/06-patterns/navigation-and-orientation.md`.
 *
 * The document is opened from its path and its six-row "Six-Tier Spatial Stacking Hierarchy" table
 * is the expectation. The table prints a *rank* (0 … 5), not a pixel, so the gate compares the
 * printed order with the order of the numbers `Z_INDEX` exports, cell by cell, and then measures in
 * Chromium that the live layers really take those numbers: sticky header, drawer, modal viewport,
 * popover and tooltip. The printed scroll threshold (`48 u = 4M/5`) is measured as behaviour too:
 * the floating navigation must stay expanded at 48 u and collapse one travel step past it.
 *
 * Tolerances: the table prints integers and the document prints `48 u = 4M/5`, so every comparison
 * here is exact; the only slack is the 10 px scroll hysteresis the component adds on purpose.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '..', '..');
const specification = readFileSync(join(repoRoot, 'docs/06-patterns/navigation-and-orientation.md'), 'utf8');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const generatedStylesheet = generateMonolithCss();

const requireFromUi = createRequire(join(uiRoot, 'package.json'));
const requireFromRepo = createRequire(join(repoRoot, 'package.json'));

function printedCell(pattern: RegExp, label: string): string {
  const match = specification.match(pattern);
  assert.ok(match, `the document prints ${label}, and the gate reads that cell`);
  return match[1];
}

interface TierRow {
  tier: string;
  rank: number;
  surfaces: string;
}

const tierRows: TierRow[] = (() => {
  const rows: TierRow[] = [];
  let inTable = false;
  for (const line of specification.split('\n')) {
    if (line.includes('| Spatial Tier | Relative Rank | Surfaces Assigned |')) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (!line.trimStart().startsWith('|')) {
      if (rows.length > 0) break;
      continue;
    }
    const cells = line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split(' | ')
      .map((cell) => cell.trim());
    if (cells.length !== 3) continue;
    const rank = Number(cells[1].replace(/[`*]/g, ''));
    if (Number.isNaN(rank)) continue;
    rows.push({ tier: cells[0].replace(/\*\*/g, '').trim(), rank, surfaces: cells[2] });
  }
  return rows;
})();

/** The exported key each printed tier names. `Base Flow` is the implicit layer at rank 0. */
const TIER_TO_Z_KEY: Record<string, keyof typeof Z_INDEX | null> = {
  'Base Flow': null,
  Sticky: 'sticky',
  Header: 'header',
  Drawer: 'drawer',
  Modal: 'modal',
  'Toast / Hint': 'toast',
};

describe('the printed stacking hierarchy', () => {
  test('the document prints six spatial tiers and the gate reads all six rows', () => {
    assert.deepEqual(
      tierRows.map((row) => row.tier),
      ['Base Flow', 'Sticky', 'Header', 'Drawer', 'Modal', 'Toast / Hint'],
      'the six printed tiers are read in the printed order',
    );
    assert.deepEqual(
      tierRows.map((row) => row.rank),
      [0, 1, 2, 3, 4, 5],
      'the printed relative ranks run 0 … 5 without a hole',
    );
    assert.match(specification, /six tiers (?:— an implicit|\(an implicit) base flow at `0` and five named tiers above it/, 'the document says six tiers');
  });

  test('the printed tier order is exactly the order of the numbers Z_INDEX exports', () => {
    const named = tierRows.filter((row) => TIER_TO_Z_KEY[row.tier] !== null);
    assert.equal(named.length, 5, 'five printed tiers map to a named z-depth key');
    assert.deepEqual(
      Object.keys(Z_INDEX),
      named.map((row) => TIER_TO_Z_KEY[row.tier]),
      'Z_INDEX declares exactly the five named tiers, in the printed order',
    );
    assert.equal(Object.hasOwn(Z_INDEX, 'base'), false, 'the printed Base Flow is implicit, so Z_INDEX publishes no key for it');

    for (let index = 1; index < named.length; index += 1) {
      const previous = named[index - 1];
      const current = named[index];
      const previousZ = Z_INDEX[TIER_TO_Z_KEY[previous.tier] as keyof typeof Z_INDEX];
      const currentZ = Z_INDEX[TIER_TO_Z_KEY[current.tier] as keyof typeof Z_INDEX];
      assert.ok(
        currentZ > previousZ,
        `printed rank ${current.rank} (${current.tier}) sits above rank ${previous.rank} (${previous.tier}): ${currentZ} > ${previousZ}`,
      );
    }

    // The two cells the table spells out are the two ends of the ladder.
    assert.match(tierRows[0].surfaces, /Normal document flow/, 'the printed Base Flow row is the static document flow');
    assert.match(tierRows[5].surfaces, /`Toast`.*`Tooltip`|Floating notifications/, 'the printed top row is Toast and Hint');
  });

  test('the printed elevation series stays decoupled from the stacking rank', () => {
    const printedElevation = printedCell(/z_k \\in \\\{(\d+), (\d+), (\d+), (\d+)\\\}\\text\{ u\}/, 'the z_k ∈ {5, 10, 20, 40} u elevation series');
    const expected = [ELEVATION_Z[1], ELEVATION_Z[2], ELEVATION_Z[3], ELEVATION_Z[4]];
    const printed = specification.match(/z_k \\in \\\{(\d+), (\d+), (\d+), (\d+)\\\}\\text\{ u\}/);
    assert.ok(printed, 'the elevation series is read as four cells');
    assert.deepEqual(
      [Number(printed[1]), Number(printed[2]), Number(printed[3]), Number(printed[4])],
      expected,
      'ELEVATION_Z reproduces the printed 5 / 10 / 20 / 40 u octave series',
    );
    assert.match(specification, /Spatial stacking rank is (?:strictly )?independent of physical elevation height/, 'the document decouples rank from elevation');
    assert.notEqual(printedElevation, String(Z_INDEX.toast), 'the printed elevation octave is not the stacking rank');
    // The decoupling paragraph is the cell that names the shadows each end of the ladder casts.
    const toastShadow = specification.match(/cast compact Level 3 \(`(\d+) u`\) and Level 2 \(`(\d+) u`\) shadows/);
    assert.ok(toastShadow, 'the document prints the Level 3 and Level 2 shadows of the top tier');
    assert.equal(Number(toastShadow[1]), ELEVATION_Z[3], 'the top stacking tier casts the printed Level 3 shadow, not the largest one');
    assert.equal(Number(toastShadow[2]), ELEVATION_Z[2], 'the tooltip casts the printed Level 2 shadow');
  });

  test('the printed scroll threshold is 4M/5 and the printed collapse duration is dur-sm', () => {
    const threshold = Number(printedCell(/Scrolling past a modest travel threshold \(`(\d+) u = 4M\/5`\)/, 'the 48 u = 4M/5 scroll threshold'));
    assert.equal(threshold, (4 * M) / 5, `the printed ${threshold} u is exactly 4M/5`);
    assert.equal(threshold, 48, 'M = 60 makes the printed threshold 48 u');
    const collapsed = Number(printedCell(/`dur-sm = (\d+) ms`/, 'the dur-sm = 160 ms collapse duration'));
    assert.equal(MOTION_DURATIONS.sm, collapsed, 'MOTION_DURATIONS.sm is the printed 160 ms');
    assert.match(generatedStylesheet, /--dur-sm: 160ms;/, 'the generated stylesheet publishes --dur-sm: 160ms');
  });

  test('the generated stylesheet publishes the z ladder the table orders', () => {
    for (const [key, value] of Object.entries(Z_INDEX)) {
      assert.match(
        generatedStylesheet,
        new RegExp(`--z-${key}: ${value};`),
        `the generated stylesheet publishes --z-${key}: ${value}`,
      );
    }
    const publishedOrder = [...generatedStylesheet.matchAll(/--z-(\w+): (\d+);/g)].map((match) => match[1]);
    assert.deepEqual(publishedOrder, ['sticky', 'header', 'drawer', 'modal', 'toast'], 'the six-tier ladder is published in the printed order');
  });
});

/* ------------------------------------------------------------------------------------------
   Live measurement.
   ------------------------------------------------------------------------------------------ */

const HARNESS_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Navigation stacking gate</title>
<link rel="stylesheet" href="/styles.css"></head>
<body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;

const FIXTURE = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';
import { Region } from './src/components/wave1-surfaces-actions/LayoutPrimitives.tsx';
import { FloatingNav } from './src/components/wave4-navigation/FloatingNav.tsx';
import { Drawer, DrawerContent, DrawerTitle } from './src/components/wave5-overlays/Drawer.tsx';
import { Dialog, DialogContent, DialogTitle } from './src/components/wave5-overlays/Dialog.tsx';
import { Tooltip, TooltipTrigger, TooltipContent } from './src/components/wave5-overlays/Tooltip.tsx';
import { Popover, PopoverTrigger, PopoverContent } from './src/components/wave5-overlays/Popover.tsx';

function App() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ height: '300vh' }} />
      <FloatingNav
        id="nav"
        brand={<span>Brand</span>}
        switcher={<button type="button">TR</button>}
        links={<a href="#one">One</a>}
        actions={<button type="button">Act</button>}
      />
      <div id="split-frame" style={{ width: 700 }}>
        <FloatingNav
          id="nav-split"
          layout="split"
          brand={<span>Brand</span>}
          links={<a id="split-link" href="#two">Two</a>}
          actions={<button type="button">Act</button>}
        />
      </div>
      <Region id="region"><span>base flow</span></Region>
      <button id="open-drawer" type="button" onClick={() => setDrawerOpen(true)}>drawer</button>
      <button id="open-dialog" type="button" onClick={() => setDialogOpen(true)}>dialog</button>
      <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
        <DrawerContent><DrawerTitle>Drawer</DrawerTitle></DrawerContent>
      </Drawer>
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent><DialogTitle>Dialog</DialogTitle></DialogContent>
      </Dialog>
      <Tooltip>
        <TooltipTrigger id="tip-trigger">tip</TooltipTrigger>
        <TooltipContent>tip body</TooltipContent>
      </Tooltip>
      <Popover>
        <PopoverTrigger id="pop-trigger">pop</PopoverTrigger>
        <PopoverContent>pop body</PopoverContent>
      </Popover>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

async function buildStylesheet(): Promise<{ css: string; directory: string }> {
  if (process.env.MONOLITH_TEST_CSS_PATH) {
    return { css: readFileSync(process.env.MONOLITH_TEST_CSS_PATH, 'utf8'), directory: '' };
  }
  const { build } = await import('vite');
  const { default: tailwind } = await import('@tailwindcss/vite');
  const directory = mkdtempSync(join(tmpdir(), 'monolith-navigation-gate-'));
  try {
    await build({
      configFile: false,
      root: uiRoot,
      // A private cache directory keeps one gate's stylesheet build from being reused by another,
      // so a mutated token file is always read from disk instead of a build cache.
      cacheDir: join(directory, '.vite'),
      logLevel: 'error',
      plugins: [tailwind()],
      build: {
        emptyOutDir: true,
        outDir: directory,
        cssCodeSplit: true,
        rollupOptions: {
          input: resolve(uiRoot, 'src/styles.css'),
          output: { assetFileNames: 'styles.css' },
        },
      },
    });
    return { css: readFileSync(join(directory, 'styles.css'), 'utf8'), directory };
  } catch (error) {
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}

async function buildBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as {
    build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
  };
  const built = await esbuild.build({
    stdin: { contents: FIXTURE, resolveDir: uiRoot, loader: 'tsx', sourcefile: 'navigation-gate-fixture.tsx' },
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
  assert.ok(built.outputFiles[0], 'esbuild produced the navigation fixture bundle');
  return built.outputFiles[0].text;
}

let server: Server | undefined;
let browser: Browser | undefined;
let page: Page | undefined;
let servedStylesheet = '';
let tempCssDir = '';

interface LayerReading {
  z: string;
  slot: string | null;
}

/**
 * Reads the z-index that actually governs a layer: the element's own value when it has one, and
 * otherwise the nearest ancestor that establishes a stacking context for it.
 */
function readLayers(): Promise<Record<string, LayerReading | null>> {
  assert.ok(page);
  return page.evaluate(() => {
    const governingZ = (element: Element | null): { z: string; slot: string | null } | null => {
      if (!element) return null;
      let node: Element | null = element;
      while (node && node !== document.documentElement) {
        const value = getComputedStyle(node).zIndex;
        if (value !== 'auto') return { z: value, slot: node.getAttribute('data-slot') };
        node = node.parentElement;
      }
      return { z: 'auto', slot: element.getAttribute('data-slot') };
    };
    return {
      header: governingZ(document.querySelector('[data-slot="floating-nav"]')),
      baseFlow: governingZ(document.querySelector('[data-slot="region"]')),
      drawer: governingZ(document.querySelector('[data-slot="drawer-content"]')),
      modal: governingZ(document.querySelector('[data-slot="dialog-content"]')),
      popover: governingZ(document.querySelector('[data-slot="popover-positioner"]')),
      tooltip: governingZ(document.querySelector('[data-slot="tooltip-positioner"]')),
    };
  });
}

async function waitForSubtreeSettled(targetPage: Page, selector: string): Promise<void> {
  await targetPage.waitForFunction(
    (sel) => {
      const root = document.querySelector(sel);
      if (!root) return false;
      if (root.getAnimations({ subtree: true }).length > 0) return false;
      const slots = Array.from(root.querySelectorAll<HTMLElement>('button[aria-expanded], nav'))
        .map((el) => el.parentElement?.parentElement)
        .filter((el): el is HTMLElement => el instanceof HTMLElement);
      return slots.every((slot) => {
        const isHiddenAttr = slot.getAttribute('aria-hidden') === 'true';
        const vis = getComputedStyle(slot).visibility;
        return isHiddenAttr ? vis === 'hidden' : vis === 'visible';
      });
    },
    selector,
  );
  await targetPage.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

async function scrollAndSettle(targetPage: Page, targetY: number): Promise<void> {
  await targetPage.evaluate(async (y) => {
    const waitRafs = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    if (Math.abs(window.scrollY - y) >= 0.5) {
      await new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          window.removeEventListener('scroll', onScroll);
          resolve();
        };
        const onScroll = () => finish();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.scrollTo(0, y);
        requestAnimationFrame(() => requestAnimationFrame(finish));
      });
    }
    await waitRafs();
  }, targetY);
  await waitForSubtreeSettled(targetPage, '#nav');
}

async function closeLayers(): Promise<void> {
  assert.ok(page);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const openCount = await page.evaluate(
      () =>
        document.querySelectorAll('[data-slot="drawer-content"], [data-slot="dialog-content"], [data-slot="popover-content"]').length,
    );
    if (openCount === 0) break;
    await page.keyboard.press('Escape');
    await page.waitForFunction(
      (previousCount) => {
        const remaining = document.querySelectorAll(
          '[data-slot="drawer-content"], [data-slot="dialog-content"], [data-slot="popover-content"]',
        );
        return remaining.length < previousCount && document.getAnimations().length === 0;
      },
      openCount,
    );
  }
  await page.mouse.move(1, 1);
  await page.waitForFunction(
    () =>
      document.querySelector('[data-slot="tooltip-positioner"]') === null &&
      document.getAnimations().length === 0,
  );
  await page.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
  );
}

before(async () => {
  const { css, directory } = await buildStylesheet();
  tempCssDir = directory;
  servedStylesheet = css;
  const bundle = await buildBundle();
  server = createServer((request, response) => {
    if (request.url === '/styles.css') {
      response.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      response.end(css);
      return;
    }
    if (request.url === '/app.js') {
      response.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
      response.end(bundle);
      return;
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    response.end(HARNESS_HTML);
  });
  await new Promise<void>((ready) => server?.listen(0, ready));
  const address = server.address();
  assert.ok(address && typeof address === 'object', 'the harness server bound a port');
  browser = await acquireBrowser();
  page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(`http://127.0.0.1:${address.port}/`);
  await page.waitForSelector('#nav');
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  });
});

after(async () => {
  await browser?.close();
  await new Promise<void>((done) => {
    if (!server) return done();
    server.close(() => done());
  });
  if (tempCssDir) {
    rmSync(tempCssDir, { recursive: true, force: true });
    tempCssDir = '';
  }
});

describe('container-driven fold', () => {
  const setFrameWidth = async (width: number): Promise<void> => {
    assert.ok(page);
    await page.evaluate(async (next) => {
      const frame = document.querySelector<HTMLElement>('#split-frame');
      const navSplit = document.getElementById('nav-split');
      if (frame) frame.style.width = `${next}px`;
      if (navSplit && typeof ResizeObserver !== 'undefined') {
        await new Promise<void>((resolve) => {
          const observer = new ResizeObserver(() => {
            observer.disconnect();
            resolve();
          });
          observer.observe(navSplit);
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              observer.disconnect();
              resolve();
            }),
          );
        });
      }
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    }, width);
    await page.waitForFunction((expectedWidth) => {
      const frame = document.querySelector<HTMLElement>('#split-frame');
      const navSplit = document.getElementById('nav-split');
      if (!frame || !navSplit) return false;
      if (Math.round(frame.getBoundingClientRect().width) !== expectedWidth) return false;
      if (navSplit.getAnimations({ subtree: true }).length > 0) return false;
      const slots = Array.from(navSplit.querySelectorAll<HTMLElement>('button[aria-expanded], nav'))
        .map((el) => el.parentElement?.parentElement)
        .filter((el): el is HTMLElement => el instanceof HTMLElement);
      return slots.every((slot) => {
        const isHiddenAttr = slot.getAttribute('aria-hidden') === 'true';
        const vis = getComputedStyle(slot).visibility;
        return isHiddenAttr ? vis === 'hidden' : vis === 'visible';
      });
    }, width);
    await page.evaluate(
      () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
    );
  };

  const readFold = async (): Promise<{ viewport: number; frame: number; linkVisible: boolean; triggerTabIndex: number | null }> => {
    assert.ok(page);
    return page.evaluate(() => {
      const nav = document.querySelector<HTMLElement>('#nav-split')!;
      const link = document.querySelector<HTMLElement>('#split-link');
      const trigger = [...nav.querySelectorAll<HTMLElement>('button')].find(
        (button) => button.getAttribute('aria-expanded') !== null,
      );
      const frame = document.querySelector<HTMLElement>('#split-frame')!;
      return {
        viewport: window.innerWidth,
        frame: Math.round(frame.getBoundingClientRect().width),
        linkVisible: link !== null && link.getBoundingClientRect().width > 0 && getComputedStyle(link).visibility !== 'hidden',
        triggerTabIndex: trigger ? trigger.tabIndex : null,
      };
    });
  };

  test('[NAV-03] the trailing island folds on the container width, not the window', async () => {
    // 10 M = 600 u: the document folds below it. The window stays 1280 px throughout, so a
    // viewport-driven threshold cannot pass this.
    await setFrameWidth(700);
    const wide = await readFold();
    assert.equal(wide.viewport, 1280, 'the window must not move during this test');
    assert.equal(wide.frame, 700, 'the measured container is 700 u wide');
    assert.equal(wide.linkVisible, true, 'a 700 u container keeps the links in the island');

    await setFrameWidth(560);
    const narrow = await readFold();
    assert.equal(narrow.viewport, 1280, 'the window is still 1280 px');
    assert.equal(narrow.frame, 560, 'the measured container is 560 u wide');
    assert.equal(narrow.linkVisible, false, 'a 560 u container folds the links into the menu trigger');
    assert.equal(narrow.triggerTabIndex, 0, 'the folded trigger joins the tab order');
  });
});

describe('measured spatial stacking', () => {
  test('the served stylesheet still carries the z ladder the table orders', () => {
    for (const [key, value] of Object.entries(Z_INDEX)) {
      assert.match(servedStylesheet, new RegExp(`--z-${key}:\\s*${value}`), `the served sheet carries --z-${key}: ${value}`);
    }
    assert.match(servedStylesheet, /z-index:var\(--z-drawer\)/, 'a layer resolves its z through the --z-drawer token');
    assert.match(servedStylesheet, /z-index:var\(--z-toast\)/, 'a layer resolves its z through the --z-toast token');
  });

  test('the sticky header and the base flow sit on the ranks the table assigns them', async () => {
    const reading = await readLayers();
    assert.equal(reading.header?.z, String(Z_INDEX.header), 'the persistent navigation bar takes the printed Header rank');
    assert.equal(reading.header?.slot, 'floating-nav', 'the measured header is the floating navigation bar');
    assert.equal(reading.baseFlow?.z, 'auto', 'a page region stays in the implicit Base Flow layer at 0');
  });

  test('[NAV-02] the drawer and the modal take the printed Drawer and Modal ranks', async () => {
    assert.ok(page);
    await page.click('#open-drawer');
    await page.waitForSelector('[data-slot="drawer-content"]');
    await waitForSubtreeSettled(page, '[data-slot="drawer-content"]');
    const drawer = await readLayers();
    assert.equal(drawer.drawer?.z, String(Z_INDEX.drawer), 'the open drawer takes the printed Drawer rank');
    await closeLayers();

    await page.click('#open-dialog');
    await page.waitForSelector('[data-slot="dialog-content"]');
    await waitForSubtreeSettled(page, '[data-slot="dialog-content"]');
    const modal = await readLayers();
    assert.equal(modal.modal?.z, String(Z_INDEX.modal), 'the open dialog takes the printed Modal rank');
    assert.ok(
      Number(modal.modal?.z) > Number(drawer.drawer?.z),
      'the modal renders above the drawer, so an alert raised from navigation is never occluded',
    );
    await closeLayers();
  });

  test('a transient menu and a tooltip take the Modal and Toast ranks the table lists', async () => {
    assert.ok(page);
    // The Modal row lists "transient menus, selects, popovers"; the Toast / Hint row lists tooltips.
    await page.click('#pop-trigger');
    await page.waitForSelector('[data-slot="popover-positioner"]');
    await waitForSubtreeSettled(page, '[data-slot="popover-positioner"]');
    const popover = await readLayers();
    assert.equal(popover.popover?.z, String(Z_INDEX.modal), 'a popover is a transient menu and takes the printed Modal rank');
    await closeLayers();

    await page.hover('#tip-trigger');
    await page.waitForSelector('[data-slot="tooltip-positioner"]');
    await waitForSubtreeSettled(page, '[data-slot="tooltip-positioner"]');
    const tooltip = await readLayers();
    assert.equal(tooltip.tooltip?.z, String(Z_INDEX.toast), 'a tooltip takes the printed Toast / Hint rank');
    assert.ok(
      Number(tooltip.tooltip?.z) > Number(popover.popover?.z),
      'the hint layer sits above the modal layer, as the table prints',
    );
    await closeLayers();
  });

  test('[NAV-01] the floating navigation collapses one travel step past the printed 48 u threshold', async () => {
    assert.ok(page);
    const compactAt = (): Promise<string | null> =>
      page!.evaluate(() => document.getElementById('nav')!.getAttribute('data-compact'));
    const threshold = Number(printedCell(/Scrolling past a modest travel threshold \(`(\d+) u = 4M\/5`\)/, 'the 48 u scroll threshold'));

    await scrollAndSettle(page, 0);
    assert.equal(await compactAt(), null, 'the bar starts expanded');

    // At exactly the printed threshold the bar must stay expanded: the component collapses only past it.
    await scrollAndSettle(page, threshold);
    assert.equal(await compactAt(), null, `the bar is still expanded at exactly ${threshold} u`);

    // One 10 px travel step past the threshold collapses it, which pins the boundary from above too.
    await scrollAndSettle(page, threshold + 10);
    assert.equal(await compactAt(), '', `the bar collapses at ${threshold + 10} u`);

    await scrollAndSettle(page, threshold);
    assert.equal(await compactAt(), null, `scrolling back to ${threshold} u restores the full island`);
    await scrollAndSettle(page, 0);
  });
});
