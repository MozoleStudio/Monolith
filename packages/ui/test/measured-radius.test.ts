import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cornerRadius } from '@mozole/monolith-core';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

/**
 * Measured radius must settle.
 *
 * `docs/02-mathematics/geometry-and-continuity.md` makes the corner radius a function of the
 * surface's short side, `R(S₀) = M_p·S₀ / (S₀ + 2M_p)`, and the concentric shells derive their
 * inner padding and their children's radii from that same short side. On a surface that also
 * carries that padding, the measurement closes a loop: short side → radius → padding → short side.
 * The `::before` hit layer has nothing to do with it; the loop lives in the layout.
 *
 * The accordion used to answer its own answer forever — 4px of height and 1px of padding flipped
 * every frame at 420–520px wide, and the trigger flipped 2px with it. These specs pin the two
 * halves of the contract: a mounted surface must not move on its own, and a real resize must still
 * be followed.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const tokensCssPath = resolve(repoRoot, 'packages/core/tokens/monolith.css');

interface EsbuildLike {
  build(options: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
}

const requireFromUi = createRequire(join(uiRoot, 'package.json'));
const requireFromRepo = createRequire(join(repoRoot, 'package.json'));

/** 440px is a width at which the live accordion oscillated: the knob is the shell's own width. */
const HARNESS_WIDTH = 440;

const HARNESS_TSX = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';
import { Accordion, AccordionItem, AccordionTrigger, AccordionPanel } from './src/components/wave6-data-feedback/Accordion.tsx';

function Harness() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div id="frame" style={{ width: ${HARNESS_WIDTH}, padding: 16 }}>
        <Accordion defaultValue={['one']}>
          <AccordionItem value="one">
            <AccordionTrigger>What is the base measure?</AccordionTrigger>
            <AccordionPanel>
              Sixty is a superior highly composite number, so every ladder in the system divides
              into it without a remainder.
            </AccordionPanel>
          </AccordionItem>
          <AccordionItem value="two">
            <AccordionTrigger>How does the corner law work?</AccordionTrigger>
            <AccordionPanel>The radius grows with the short side and never passes M_p.</AccordionPanel>
          </AccordionItem>
        </Accordion>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Harness />);
`;

const HTML_DOC = `<!doctype html>
<html lang="en" data-theme="dark" data-density="editorial">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith measured radius harness</title>
  <link rel="stylesheet" href="/tokens.css" />
  <link rel="stylesheet" href="/harness.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

const HARNESS_CSS = `
html, body { margin: 0; padding: 0; background: var(--surface-1); color: var(--ink-primary); }
#root { padding: 24px; }
`;

let browser: Browser | undefined;
let page: Page | undefined;
let server: Server | undefined;
let harnessUrl = '';
let skipReason: string | undefined;

describe('Measured radius settles', () => {
  before(async () => {
    const esbuild = requireFromRepo('esbuild') as EsbuildLike;
    const built = await esbuild.build({
      stdin: {
        contents: HARNESS_TSX,
        resolveDir: uiRoot,
        loader: 'tsx',
        sourcefile: 'measured-radius-harness.tsx',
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
    const bundle = built.outputFiles[0]!.text;
    const tokensCss = readFileSync(tokensCssPath, 'utf8');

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
    await new Promise<void>((ready) => server!.listen(0, '127.0.0.1', () => ready()));
    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('Harness server did not expose a TCP port');
    }
    harnessUrl = `http://127.0.0.1:${address.port}/`;

    try {
      browser = await acquireBrowser();
    } catch (error) {
      skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
      return;
    }
    page = await browser.newPage({ viewport: { width: 1024, height: 800 } });
  });

  after(async () => {
    await browser?.close();
    if (server) {
      await new Promise<void>((close) => server!.close(() => close()));
    }
  });

  async function openHarness(): Promise<Page> {
    assert.ok(page, 'Harness page is not available');
    await page.goto(harnessUrl, { waitUntil: 'load' });
    await page.waitForSelector('[data-slot="accordion"]');
    // The panel opens on mount; give the entry transition time to finish before sampling.
    await page.waitForTimeout(700);
    return page;
  }

  it('holds the open surface still instead of answering its own measurement', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const target = await openHarness();

    const trace = await target.evaluate(async () => {
      const root = document.querySelector<HTMLElement>('[data-slot="accordion"]')!;
      const trigger = root.querySelector<HTMLElement>('[data-slot="accordion-trigger"] button')!;
      const heights = new Set<string>();
      const triggers = new Set<string>();
      const radii = new Set<string>();
      let styleWrites = 0;
      const observer = new MutationObserver((records) => {
        styleWrites += records.length;
      });
      observer.observe(root, { attributes: true, attributeFilter: ['style'] });
      const started = performance.now();
      // Sixty frames is one second at 60 Hz: a self-answering loop rewrites the style every frame.
      while (performance.now() - started < 1000) {
        heights.add(root.getBoundingClientRect().height.toFixed(2));
        triggers.add(trigger.getBoundingClientRect().height.toFixed(2));
        radii.add(getComputedStyle(root).getPropertyValue('--r').trim());
        await new Promise((next) => requestAnimationFrame(next));
      }
      observer.disconnect();
      return {
        heights: [...heights],
        triggers: [...triggers],
        radii: [...radii],
        styleWrites,
      };
    });

    assert.equal(
      trace.heights.length,
      1,
      `The open accordion must hold one height, saw ${trace.heights.join(' / ')}`,
    );
    assert.equal(
      trace.triggers.length,
      1,
      `The trigger must not be dragged along by the shell, saw ${trace.triggers.join(' / ')}`,
    );
    assert.equal(trace.radii.length, 1, `The radius must settle, saw ${trace.radii.join(' / ')}`);
    assert.equal(
      trace.styleWrites,
      0,
      `A settled surface must stop rewriting its style, saw ${trace.styleWrites} writes in 60 frames`,
    );
  });

  it('keeps the radius on the law for the size it settled at', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const target = await openHarness();

    const measurement = await target.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="accordion"]')!;
      const rect = root.getBoundingClientRect();
      return {
        width: rect.width,
        height: rect.height,
        radius: Number.parseFloat(getComputedStyle(root).getPropertyValue('--r')),
      };
    });

    const expected = cornerRadius(Math.min(measurement.width, measurement.height), 0, 'editorial');
    assert.ok(
      Math.abs(measurement.radius - expected) <= 0.5,
      `The settled radius must follow R(shortSide): expected ${expected.toFixed(2)}px for ` +
        `${Math.min(measurement.width, measurement.height).toFixed(1)}px, got ${measurement.radius}px`,
    );
  });

  it('follows a small reversal once the loop has stopped echoing', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const target = await openHarness();
    const setWidth = (width: number) =>
      target.evaluate((next) => {
        document.querySelector<HTMLElement>('#frame')!.style.width = `${next}px`;
      }, width);

    // Grow, then shrink back by less than the hysteresis band. Away from the echo window this is a
    // user resizing the surface, not the padding loop answering itself, so the radius must follow.
    await setWidth(HARNESS_WIDTH + 40);
    await target.waitForTimeout(250);
    await setWidth(HARNESS_WIDTH + 36);
    await target.waitForTimeout(250);

    const after = await target.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="accordion"]')!;
      const rect = root.getBoundingClientRect();
      return {
        radius: Number.parseFloat(getComputedStyle(root).getPropertyValue('--r')),
        shortSide: Math.min(rect.width, rect.height),
      };
    });
    const expected = cornerRadius(after.shortSide, 0, 'editorial');
    assert.ok(
      Math.abs(after.radius - expected) <= 0.5,
      `a 4 u reversal must not stick: expected R(${after.shortSide.toFixed(1)}) = ${expected.toFixed(2)}px, got ${after.radius}px`,
    );
  });

  it('still follows a real resize instead of freezing at the first reading', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const target = await openHarness();

    const before = await target.evaluate(() =>
      Number.parseFloat(
        getComputedStyle(document.querySelector<HTMLElement>('[data-slot="accordion"]')!)
          .getPropertyValue('--r'),
      ),
    );
    // A genuine layout change is far outside the band the loop needs, so it must be followed: the
    // text collapses to a single line and the short side moves by tens of pixels.
    await target.evaluate((width) => {
      document.querySelector<HTMLElement>('#frame')!.style.width = `${width}px`;
    }, HARNESS_WIDTH + 420);
    await target.waitForTimeout(400);
    const after = await target.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="accordion"]')!;
      const rect = root.getBoundingClientRect();
      return {
        radius: Number.parseFloat(getComputedStyle(root).getPropertyValue('--r')),
        shortSide: Math.min(rect.width, rect.height),
      };
    });

    // A wider panel reflows into fewer lines, so its short side is the height and the radius can
    // shrink: the point is that the reading moved, not that it grew.
    assert.ok(
      Math.abs(after.radius - before) > 0.5,
      `A 420px resize must move the radius, got ${before}px → ${after.radius}px`,
    );
    const expected = cornerRadius(after.shortSide, 0, 'editorial');
    assert.ok(
      Math.abs(after.radius - expected) <= 0.5,
      `The resized radius must still follow R(${after.shortSide.toFixed(1)}): expected ` +
        `${expected.toFixed(2)}px, got ${after.radius}px`,
    );
  });
});
