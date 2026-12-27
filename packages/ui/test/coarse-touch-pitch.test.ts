import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { CONTROL_HEIGHTS, TOUCH_MIN_PX } from '@mozole/monolith-core';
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
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  Cluster,
  IconButton,
  MonolithProvider,
  Pagination,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
} from './src/index.ts';

function CoarseTouchPitchStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';

  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '36px', maxWidth: '100%', boxSizing: 'border-box' }}>
        <div id="standalone-icon-host">
          <IconButton id="standalone-xs-icon" size="xs" aria-label="Standalone compact action">
            <span>+</span>
          </IconButton>
        </div>

        <div id="dense-cluster-host">
          <Cluster step="hairline">
            <IconButton size="xs" aria-label="Cluster action 1"><span>1</span></IconButton>
            <IconButton size="xs" aria-label="Cluster action 2"><span>2</span></IconButton>
            <IconButton size="xs" aria-label="Cluster action 3"><span>3</span></IconButton>
            <IconButton size="xs" aria-label="Cluster action 4"><span>4</span></IconButton>
            <IconButton size="xs" aria-label="Cluster action 5"><span>5</span></IconButton>
            <IconButton size="xs" aria-label="Cluster action 6"><span>6</span></IconButton>
          </Cluster>
        </div>

        <div id="dense-toolbar-xs-host">
          <Toolbar aria-label="Compact actions toolbar">
            <ToolbarGroup>
              <IconButton size="xs" aria-label="TB xs 1"><span>A</span></IconButton>
              <IconButton size="xs" aria-label="TB xs 2"><span>B</span></IconButton>
              <IconButton size="xs" aria-label="TB xs 3"><span>C</span></IconButton>
              <IconButton size="xs" aria-label="TB xs 4"><span>D</span></IconButton>
            </ToolbarGroup>
          </Toolbar>
        </div>

        <div id="toolbar-buttons-host">
          <Toolbar aria-label="Standard toolbar">
            <ToolbarGroup>
              <ToolbarButton aria-label="Bold">B</ToolbarButton>
              <ToolbarButton aria-label="Italic">I</ToolbarButton>
              <ToolbarButton aria-label="Underline">U</ToolbarButton>
              <ToolbarButton aria-label="Strike">S</ToolbarButton>
            </ToolbarGroup>
          </Toolbar>
        </div>

        <div id="pagination-host">
          <Pagination page={3} totalPages={7} />
        </div>

        <div id="tabs-horiz-host">
          <Tabs defaultValue="t1" variant="pill">
            <TabsList>
              <TabsTrigger value="t1">1</TabsTrigger>
              <TabsTrigger value="t2">2</TabsTrigger>
              <TabsTrigger value="t3">3</TabsTrigger>
            </TabsList>
            <TabsContent value="t1">Panel 1</TabsContent>
            <TabsContent value="t2">Panel 2</TabsContent>
            <TabsContent value="t3">Panel 3</TabsContent>
          </Tabs>
        </div>

        <div id="tabs-vert-host">
          <Tabs defaultValue="v1" orientation="vertical" variant="underline">
            <TabsList>
              <TabsTrigger value="v1">One</TabsTrigger>
              <TabsTrigger value="v2">Two</TabsTrigger>
              <TabsTrigger value="v3">Three</TabsTrigger>
            </TabsList>
            <TabsContent value="v1">Vertical 1</TabsContent>
            <TabsContent value="v2">Vertical 2</TabsContent>
            <TabsContent value="v3">Vertical 3</TabsContent>
          </Tabs>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<CoarseTouchPitchStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'coarse-touch-pitch-harness.tsx',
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

async function probeContainerTargets(
  page: Page,
  containerSelector: string,
  floorPx: number,
): Promise<{ probed: number; misses: string[]; crossTriggers: string[] }> {
  return page.evaluate(
    ({ sel, floor }) => {
      const host = document.querySelector<HTMLElement>(sel);
      if (!host) return { probed: 0, misses: [`missing ${sel}`], crossTriggers: [] };
      const reach = floor / 2 - 0.5;
      const offsets: Array<[number, number]> = [
        [-reach, 0],
        [reach, 0],
        [0, -reach],
        [0, reach],
      ];
      const interactiveSel = 'button:not([disabled]), [role="tab"]:not([disabled])';
      const controls = [...host.querySelectorAll<HTMLElement>(interactiveSel)];
      const misses: string[] = [];
      const crossTriggers: string[] = [];

      for (const el of controls) {
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();

        for (const [dx, dy] of offsets) {
          const hit = document.elementFromPoint(cx + dx, cy + dy);
          const owns = Boolean(hit) && (hit === el || el.contains(hit));
          if (!owns) {
            const other = hit?.closest<HTMLElement>(interactiveSel);
            if (other && other !== el && !el.contains(other)) {
              const otherLabel = (other.getAttribute('aria-label') ?? other.textContent ?? '').trim();
              crossTriggers.push(`${label} (${Math.round(r.width)}x${Math.round(r.height)}) at (${dx},${dy}) stolen by ${otherLabel}`);
            } else {
              misses.push(`${label} (${Math.round(r.width)}x${Math.round(r.height)}) at (${dx},${dy}) hit ${hit?.tagName ?? 'null'}`);
            }
          }
        }
      }
      return { probed: controls.length, misses, crossTriggers };
    },
    { sel: containerSelector, floor: floorPx },
  );
}

describe('Phase 5 — Coarse-pointer container pitch and wrapping without inflating standalone visual chrome', () => {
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

  it('[POINTER-06] dense Cluster, Toolbar, Pagination, and Tabs achieve >=44px non-overlapping coarse touch pitch and wrap at 360px while preserving standalone control visual boxes and compact fine-pointer spacing', async () => {
    const violations: string[] = [];

    for (const density of ['editorial', 'dense'] as const) {
      // 1. Coarse pointer at narrow mobile 360px viewport
      const coarseCtx = await browser.newContext({
        hasTouch: true,
        viewport: { width: 360, height: 1400 },
      });
      const coarsePage = await coarseCtx.newPage();

      // 2. Fine pointer (desktop) for visual-chrome & gap non-regression check
      const fineCtx = await browser.newContext({
        hasTouch: false,
        viewport: { width: 900, height: 1200 },
      });
      const finePage = await fineCtx.newPage();

      try {
        await coarsePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await coarsePage.waitForSelector('#standalone-xs-icon', { state: 'visible' });
        await coarsePage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        await finePage.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await finePage.waitForSelector('#standalone-xs-icon', { state: 'visible' });
        await finePage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        // A. Standalone xs IconButton visual box stays identical between fine and coarse (uses ::before hit layer)
        const expectedXs = CONTROL_HEIGHTS[density].xs;
        const coarseBox = await coarsePage.locator('#standalone-xs-icon').boundingBox();
        const fineBox = await finePage.locator('#standalone-xs-icon').boundingBox();
        assert.ok(coarseBox && fineBox);
        if (Math.abs(coarseBox.width - expectedXs) > 0.6 || Math.abs(coarseBox.height - expectedXs) > 0.6) {
          violations.push(
            `${density}/coarse standalone xs IconButton visual box inflated to ${coarseBox.width.toFixed(1)}x${coarseBox.height.toFixed(1)}px (expected ${expectedXs}x${expectedXs}px)`,
          );
        }
        if (Math.abs(fineBox.width - expectedXs) > 0.6 || Math.abs(fineBox.height - expectedXs) > 0.6) {
          violations.push(
            `${density}/fine standalone xs IconButton visual box changed to ${fineBox.width.toFixed(1)}x${fineBox.height.toFixed(1)}px`,
          );
        }

        // B. Fine-pointer Cluster hairline gap stays compact (< 8px), never inflated on desktop
        const fineClusterGap = await finePage.locator('#dense-cluster-host [data-slot="cluster"]').evaluate((el) => {
          return parseFloat(getComputedStyle(el).columnGap) || 0;
        });
        if (fineClusterGap > 8) {
          violations.push(`${density}/fine Cluster step="hairline" gap unexpectedly inflated to ${fineClusterGap.toFixed(1)}px`);
        }

        // C. Coarse-pointer 360px zero horizontal document overflow
        const coarseOverflow = await coarsePage.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        if (coarseOverflow > 1) {
          violations.push(`${density}/coarse@360px document overflowed horizontally by ${coarseOverflow.toFixed(1)}px`);
        }

        // D. Probe all dense container compositions at ±21.5px (44px touch floor)
        const groups = [
          ['Cluster(xs)', '#dense-cluster-host'],
          ['Toolbar(xs)', '#dense-toolbar-xs-host'],
          ['Toolbar(buttons)', '#toolbar-buttons-host'],
          ['Pagination', '#pagination-host'],
          ['Tabs(horizontal)', '#tabs-horiz-host'],
          ['Tabs(vertical)', '#tabs-vert-host'],
        ] as const;

        for (const [name, sel] of groups) {
          const res = await probeContainerTargets(coarsePage, sel, TOUCH_MIN_PX);
          if (res.probed === 0) {
            violations.push(`${density}/coarse ${name}: probed 0 controls`);
          }
          for (const c of res.crossTriggers) {
            violations.push(`${density}/coarse ${name} CROSS-TRIGGER: ${c}`);
          }
          for (const m of res.misses) {
            violations.push(`${density}/coarse ${name} MISS: ${m}`);
          }
        }
      } finally {
        await coarseCtx.close();
        await fineCtx.close();
      }
    }

    assert.deepEqual(violations, [], `Coarse-pointer container pitch violations:\n${violations.join('\n')}`);
  });
});
