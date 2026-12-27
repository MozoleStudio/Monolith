import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { APCA_PREFERRED, SURFACE_COLORS, apcaContrast } from '@mozole/monolith-core';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const noPreflightCssPath = join(uiRoot, 'dist/styles-no-preflight.css');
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
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  Button,
  Carousel,
  Input,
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
  TreeView,
} from './src/index.ts';

function CoarseHitStage() {
  return (
    <MonolithProvider theme="dark" density="dense">
      <main style={{ padding: '48px', display: 'flex', flexDirection: 'column', gap: '32px', alignItems: 'flex-start' }}>
        <Button id="wide-dense-btn" size="md" style={{ width: '200px' }}>
          Wide coarse button
        </Button>

        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem><BreadcrumbLink href="#home">Home</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbEllipsis id="bc-ellipsis" onClick={() => {}} /></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>Current</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div style={{ width: '280px', height: '100px' }}>
          <ResizableGroup defaultSizes={[50, 50]}>
            <ResizablePanel index={0}><div>Left</div></ResizablePanel>
            <ResizableHandle index={0} ariaLabel="Resize panes" />
            <ResizablePanel index={1}><div>Right</div></ResizablePanel>
          </ResizableGroup>
        </div>

        <div id="dense-tree" style={{ width: '220px' }}>
          <TreeView items={[{ id: 'r1', label: 'Dense row one' }, { id: 'r2', label: 'Dense row two' }]} />
        </div>

        <div style={{ width: '220px' }}>
          <Input id="dense-input" aria-label="Dense field" defaultValue="abc" />
        </div>

        <div style={{ width: '220px' }}>
          <Select defaultValue="a">
            <SelectTrigger id="dense-select" aria-label="Dense select">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="a">Alpha</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </main>
    </MonolithProvider>
  );
}

function ContrastStage() {
  return (
    <MonolithProvider theme="dark" density="editorial" accent="#007a5e">
      <main style={{ padding: '40px', background: 'var(--surface-1)' }}>
        <Button id="custom-accent-btn" variant="secondary">Focus target</Button>
      </main>
    </MonolithProvider>
  );
}

function PopoverAndMobileStage() {
  const [open, setOpen] = useState(true);
  const slides = Array.from({ length: 8 }, (_, idx) => ({
    id: 's' + idx,
    label: 'Slide ' + (idx + 1),
    content: <div style={{ height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Slide {idx + 1}</div>,
  }));

  return (
    <MonolithProvider theme="dark" density="editorial">
      <main style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '20px', maxWidth: '100%' }}>
        <div style={{ paddingTop: '24px' }}>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger id="pop-trigger">Open info</PopoverTrigger>
            <PopoverContent id="pop-content" showArrow side="bottom">
              <div>Popover body content</div>
            </PopoverContent>
          </Popover>
        </div>

        <Button id="long-german-btn" variant="primary">
          Datenschutzeinstellungen verwalten und exportieren
        </Button>

        <div id="wide-carousel">
          <Carousel slides={slides} showDots ariaLabel="Eight slide deck" />
        </div>

        <div id="acc-host">
          <Accordion defaultValue={['one']}>
            <AccordionItem value="one">
              <AccordionTrigger>Section one</AccordionTrigger>
              <AccordionPanel>Body one</AccordionPanel>
            </AccordionItem>
          </Accordion>
        </div>
      </main>
    </MonolithProvider>
  );
}

function mountDualRoots() {
  const root = document.getElementById('root')!;
  const a = document.createElement('div');
  const b = document.createElement('div');
  root.append(a, b);
  createRoot(a).render(
    <MonolithProvider theme="dark" density="editorial">
      <div id="island-a">Island A</div>
    </MonolithProvider>,
  );
  createRoot(b).render(
    <MonolithProvider theme="dark" density="dense">
      <div id="island-b">Island B</div>
    </MonolithProvider>,
  );
}

const params = new URLSearchParams(window.location.search);
const stage = params.get('stage') ?? 'coarse';
if (stage === 'dual-roots') {
  mountDualRoots();
} else if (stage === 'contrast') {
  createRoot(document.getElementById('root')!).render(<ContrastStage />);
} else if (stage === 'popover-mobile') {
  createRoot(document.getElementById('root')!).render(<PopoverAndMobileStage />);
} else {
  createRoot(document.getElementById('root')!).render(<CoarseHitStage />);
}
`;

function htmlDoc(cssHref: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith RT-1 regressions</title>
  <link rel="stylesheet" href="${cssHref}" />
  <style>html, body { margin: 0; padding: 0; background: var(--surface-1); color: var(--ink-primary); }</style>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;
}

async function buildBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'cascade-layers-and-fallbacks-harness.tsx',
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
  return built.outputFiles[0]!.text;
}

let server: Server | undefined;
let browser: Browser | undefined;
let baseUrl = '';
let skipReason: string | undefined;

before(async () => {
  if (!existsSync(distCssPath) || !existsSync(noPreflightCssPath)) {
    throw new Error('Missing built stylesheets; run pnpm run build:packages first.');
  }
  const stylesCss = readFileSync(distCssPath, 'utf8');
  const noPreflightCss = readFileSync(noPreflightCssPath, 'utf8');
  const tokensCss = generateMonolithCss();
  const bundle = await buildBundle();

  server = createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];
    if (pathname === '/styles.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(stylesCss);
      return;
    }
    if (pathname === '/no-preflight.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(noPreflightCss);
      return;
    }
    if (pathname === '/tokens.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(tokensCss);
      return;
    }
    if (pathname === '/app.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
      res.end(bundle);
      return;
    }
    if (pathname === '/headless-glass') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><html><head><link rel="stylesheet" href="/tokens.css"></head><body style="margin:0;background:#222"><div id="glass" class="glass-meniscus-frosted monolith-shape" style="width:200px;height:80px;--r:20px">Glass</div></body></html>`);
      return;
    }
    if (pathname === '/no-preflight-cascade') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html>
<html>
<head>
  <link rel="stylesheet" href="/no-preflight.css" />
  <style>
    @layer base {
      button { border: 0; }
    }
    @layer utilities {
      .host-override-w { width: 100%; }
    }
  </style>
</head>
<body style="margin:0;width:400px">
  <button id="host-btn" class="monolith-shape glass-meniscus w-fit host-override-w" style="--r:12px">Test</button>
</body>
</html>`);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(htmlDoc('/styles.css'));
  });

  await new Promise<void>((resolveListen) => {
    server!.listen(0, '127.0.0.1', () => resolveListen());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind RT-1 test server');
  baseUrl = `http://127.0.0.1:${addr.port}/`;

  try {
    browser = await acquireBrowser();
  } catch (error) {
    skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
  }
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolveClose) => server!.close(() => resolveClose()));
  }
});

describe('cascade layers, coarse hit area, non-@scope Dense, contrast, glass safety, and mobile layout', { concurrency: true }, () => {
  it('styles-no-preflight.css allows host @layer utilities overrides and protects @layer components from host @layer base resets', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    await page.goto(`${baseUrl}no-preflight-cascade`, { waitUntil: 'load' });
    const result = await page.evaluate(() => {
      const btn = document.getElementById('host-btn')!;
      const cs = getComputedStyle(btn);
      return {
        width: btn.getBoundingClientRect().width,
        borderWidth: parseFloat(cs.borderTopWidth),
      };
    });
    assert.ok(result.width >= 399, `Host @layer utilities override must beat styles-no-preflight w-fit, got width=${result.width}px`);
    assert.equal(result.borderWidth, 1, `Monolith @layer components glass border must beat host @layer base button reset, got ${result.borderWidth}px`);
    await page.close();
  });

  it('wide coarse controls expand vertically across full width and compact controls meet 24px/44px floors', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const cdp = await browser.newContext({
      viewport: { width: 800, height: 900 },
      hasTouch: true,
    });
    const page = await cdp.newPage();
    const session = await cdp.newCDPSession(page);
    await session.send('Emulation.setEmitTouchEventsForMouse', { enabled: true });

    await page.goto(`${baseUrl}?stage=coarse`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const coarseReport = await page.evaluate(() => {
      const hitAt = (el: HTMLElement, x: number, y: number) => {
        const hit = document.elementFromPoint(x, y);
        return Boolean(hit) && (hit === el || el.contains(hit));
      };
      const btn = document.getElementById('wide-dense-btn')!;
      const bRect = btn.getBoundingClientRect();
      const bCy = bRect.top + bRect.height / 2;

      const handle = document.querySelector<HTMLElement>('[data-slot="resizable-handle"]')!;
      const hRect = handle.getBoundingClientRect();
      const hCx = hRect.left + hRect.width / 2;
      const hCy = hRect.top + hRect.height / 2;

      const treeRow = document.querySelector<HTMLElement>('#dense-tree [role="treeitem"]')!;
      const tRect = treeRow.getBoundingClientRect();

      const input = document.getElementById('dense-input')!;
      const select = document.getElementById('dense-select')!;

      const ellipsis = document.getElementById('bc-ellipsis')!;
      const eRect = ellipsis.getBoundingClientRect();
      const eCx = eRect.left + eRect.width / 2;
      const eCy = eRect.top + eRect.height / 2;

      return {
        isCoarse: matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches,
        btnWidth: bRect.width,
        btnHeight: bRect.height,
        btnLeftEdgeTopHit: hitAt(btn, bRect.left + 12, bCy - 18),
        btnRightEdgeBottomHit: hitAt(btn, bRect.right - 12, bCy + 18),
        handleLeftHit: hitAt(handle, hCx - 18, hCy),
        handleRightHit: hitAt(handle, hCx + 18, hCy),
        treeRowHeight: tRect.height,
        treeRowTopHit: hitAt(treeRow, tRect.left + 20, tRect.top + tRect.height / 2 - 18),
        inputHeight: input.getBoundingClientRect().height,
        selectHeight: select.getBoundingClientRect().height,
        ellipsisHitLeft: hitAt(ellipsis, eCx - 10, eCy),
        ellipsisHitRight: hitAt(ellipsis, eCx + 10, eCy),
      };
    });

    assert.equal(coarseReport.isCoarse, true, 'Test context must match coarse or any-pointer: coarse');
    assert.equal(coarseReport.btnLeftEdgeTopHit, true, 'Wide coarse button must remain hittable 18px above center near its left edge');
    assert.equal(coarseReport.btnRightEdgeBottomHit, true, 'Wide coarse button must remain hittable 18px below center near its right edge');
    assert.equal(coarseReport.handleLeftHit && coarseReport.handleRightHit, true, 'ResizableHandle must expand to >= 44px touch reach under coarse pointer');
    assert.ok(
      coarseReport.treeRowHeight >= 44 || coarseReport.treeRowTopHit,
      `Dense TreeView row must reach >= 44px touch floor under coarse pointer (height=${coarseReport.treeRowHeight})`,
    );
    assert.ok(coarseReport.inputHeight >= 44, `Dense Input must expand to >= 44px under coarse pointer, got ${coarseReport.inputHeight}px`);
    assert.ok(coarseReport.selectHeight >= 44, `Dense SelectTrigger must expand to >= 44px under coarse pointer, got ${coarseReport.selectHeight}px`);
    assert.equal(coarseReport.ellipsisHitLeft && coarseReport.ellipsisHitRight, true, 'BreadcrumbEllipsis must satisfy >= 24px precision / 44px coarse hit target');

    await cdp.close();
  });

  it('Dense .monolith-container resolves Dense tokens even when @scope blocks are absent (Firefox ESR / Safari < 17.4)', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const fullCss = generateMonolithCss();
    // Strip all @scope { ... } blocks to simulate browsers without CSS @scope support
    let stripped = '';
    let i = 0;
    while (i < fullCss.length) {
      if (fullCss.startsWith('@scope', i)) {
        const open = fullCss.indexOf('{', i);
        let depth = 0;
        let j = open;
        while (j < fullCss.length) {
          if (fullCss[j] === '{') depth += 1;
          else if (fullCss[j] === '}') {
            depth -= 1;
            if (depth === 0) {
              j += 1;
              break;
            }
          }
          j += 1;
        }
        i = j;
        continue;
      }
      stripped += fullCss[i]!;
      i += 1;
    }

    const page = await browser.newPage({ viewport: { width: 1024, height: 700 } });
    await page.setContent(`<!doctype html><html><head><style>${stripped}</style></head><body>
      <div data-density="dense">
        <section id="nested-container" class="monolith-container" style="width:600px">
          <div id="probe">Probe</div>
        </section>
        <section id="self-container" data-density="dense" class="monolith-container" style="width:600px"></section>
      </div>
    </body></html>`);

    const resolved = await page.evaluate(() => {
      const read = (id: string) => {
        const cs = getComputedStyle(document.getElementById(id)!);
        return {
          mp: cs.getPropertyValue('--mp').trim(),
          ctrlMd: cs.getPropertyValue('--ctrl-md').trim(),
        };
      };
      return {
        nested: read('nested-container'),
        self: read('self-container'),
      };
    });

    assert.equal(resolved.nested.mp, '20', `Dense ancestor .monolith-container must resolve --mp=20 without @scope, got ${resolved.nested.mp}`);
    assert.equal(resolved.nested.ctrlMd, '30px', `Dense ancestor .monolith-container must resolve --ctrl-md=30px without @scope, got ${resolved.nested.ctrlMd}`);
    assert.equal(resolved.self.ctrlMd, '30px', `Self [data-density="dense"].monolith-container must resolve --ctrl-md=30px without @scope, got ${resolved.self.ctrlMd}`);

    await page.close();
  });

  it('prefers-contrast: more upgrades focus contour to >= 90 Lc even when MonolithProvider supplies a custom accent', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    await page.emulateMedia({ contrast: 'more' });
    await page.goto(`${baseUrl}?stage=contrast`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const focusHex = await page.evaluate(() => {
      const btn = document.getElementById('custom-accent-btn')!;
      const probe = document.createElement('span');
      probe.style.color = 'var(--accent-focus)';
      btn.parentElement!.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    });

    const lcOnS3 = Math.abs(apcaContrast(focusHex, SURFACE_COLORS.dark[3]));
    assert.ok(
      lcOnS3 >= APCA_PREFERRED.primary,
      `Custom accent under prefers-contrast: more must yield >= ${APCA_PREFERRED.primary} Lc on dark S3, got ${focusHex} (${lcOnS3.toFixed(1)} Lc)`,
    );
    await page.close();
  });

  it('MeniscusGlassFilter deduplicates across multiple React roots and headless CSS glass retains blur without SVG filter', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
    await page.goto(`${baseUrl}?stage=dual-roots`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const dual = await page.evaluate(() => ({
      filterCount: document.querySelectorAll('#monolith-meniscus-refract').length,
      readyAttr: document.documentElement.getAttribute('data-monolith-glass-filter'),
    }));
    assert.equal(dual.filterCount, 1, `Two independent MonolithProvider roots must mount only 1 #monolith-meniscus-refract SVG, got ${dual.filterCount}`);
    assert.equal(dual.readyAttr, 'ready', 'Mounted MeniscusGlassFilter must mark html[data-monolith-glass-filter="ready"]');

    await page.goto(`${baseUrl}headless-glass`, { waitUntil: 'load' });
    const headless = await page.evaluate(() => {
      const el = document.getElementById('glass')!;
      const cs = getComputedStyle(el);
      return {
        backdropFilter: cs.backdropFilter,
        filterCount: document.querySelectorAll('#monolith-meniscus-refract').length,
      };
    });
    assert.equal(headless.filterCount, 0);
    assert.ok(
      headless.backdropFilter.includes('blur(') && !headless.backdropFilter.includes('monolith-meniscus-refract'),
      `Headless CSS .glass-meniscus-frosted without SVG filter must retain blur fallback, got "${headless.backdropFilter}"`,
    );

    await page.close();
  });

  it('PopoverArrow renders outside scroll clip and 360px mobile keeps long buttons and 8-slide Carousel overflow-free', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${baseUrl}?stage=popover-mobile`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const report = await page.evaluate(() => {
      const arrow = document.querySelector<HTMLElement>('[data-slot="popover-arrow"]');
      const pop = document.getElementById('pop-content');
      const popCs = pop ? getComputedStyle(pop) : null;
      const arrowRect = arrow?.getBoundingClientRect() ?? null;
      const btn = document.getElementById('long-german-btn')!;
      const btnRect = btn.getBoundingClientRect();
      return {
        docScrollWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        hasArrow: Boolean(arrow),
        arrowSize: arrowRect ? Math.min(arrowRect.width, arrowRect.height) : 0,
        popOverflowY: popCs?.overflowY ?? '',
        btnWidth: btnRect.width,
      };
    });

    assert.equal(report.hasArrow, true, 'Popover showArrow must render [data-slot="popover-arrow"]');
    assert.ok(report.arrowSize >= 8, `PopoverArrow must be visibly sized, got ${report.arrowSize}px`);
    assert.notEqual(
      report.popOverflowY,
      'auto',
      'PopoverContent outer popup box holding PopoverArrow must not apply overflow-y: auto clipping',
    );
    assert.ok(
      report.btnWidth <= 360,
      `Long German Button must stay within 360px mobile viewport, got ${report.btnWidth.toFixed(1)}px`,
    );
    assert.ok(
      report.docScrollWidth <= report.viewportWidth + 1,
      `360px mobile viewport must have zero horizontal overflow (including 8-slide Carousel dots), got scrollWidth=${report.docScrollWidth}px`,
    );

    await ctx.close();
  });
});
