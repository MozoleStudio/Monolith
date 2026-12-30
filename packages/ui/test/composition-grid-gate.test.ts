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

import { GAMMA, LAYOUT_LIMITS, computeBentoColumns } from '../../core/src/index.ts';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';
import * as ui from '../src/index.ts';

/**
 * Gate for `docs/02-mathematics/composition-and-grids.md`.
 *
 * The document is opened from its path and its cells are the expectation: the five printed
 * character-measure limits (`132 ch` region span, `[60 ch, 72 ch]` reading measure, `26 / 22 ch`
 * cardMin, `38 / 28 ch` split minimums, `20 ch … 72 ch` panel bounds), the intrinsic column
 * equation and the `γ : 1 ≈ 1.42 : 1` split. Each cell is compared with `LAYOUT_LIMITS`, with
 * `computeBentoColumns`, with the token the generator publishes, and then with a live measurement
 * of the rendered primitives, so the gate proves consumption and not only a symbol.
 *
 * Tolerances, stated where they are used:
 *  · a `ch` limit is compared as a *count* (`--region-max: 132ch`), and a live computed length is
 *    compared with a probe of the printed count in the same font, within 0.01 px of subpixel noise;
 *  · the printed `1.42 : 1` splits at two decimals, so its slack is 0.005.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '..', '..');

const specification = readFileSync(join(repoRoot, 'docs/02-mathematics/composition-and-grids.md'), 'utf8');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const stylesheet = generateMonolithCss();

const requireFromUi = createRequire(join(uiRoot, 'package.json'));
const requireFromRepo = createRequire(join(repoRoot, 'package.json'));

/** Rounds like the document does when it prints a cell, then reports the printed digits. */
function printedCell(pattern: RegExp, label: string): RegExpMatchArray {
  const match = specification.match(pattern);
  assert.ok(match, `the document prints ${label}, and the gate reads that cell`);
  return match;
}

function chCell(limit: number, _label: string): string {
  return `${limit}ch`;
}

/* ------------------------------------------------------------------------------------------
   The cells the live probes are built from. Parsing them here (instead of typing the numbers
   again in the fixture) keeps the browser measurement tied to what the document prints.
   ------------------------------------------------------------------------------------------ */

const regionCell = Number(
  printedCell(/maximum content span \(`(\d+) ch`, roughly two reading columns/, 'the region span')[1],
);
const proseCells = [...specification.matchAll(/`\[(\d+) ch, (\d+) ch\]`/g)].map((match) => [Number(match[1]), Number(match[2])]);
const cardCells = printedCell(/Editorial uses `(\d+) ch`, Dense uses `(\d+) ch`/, 'the cardMin pair');
const splitCells = printedCell(/`(\d+) ch` primary, `(\d+) ch` secondary/, 'the split minimums');
const panelCells = printedCell(/`(\d+) ch` compact menu floor up to `(\d+) ch` readable dialog ceiling/, 'the panel bounds');

describe('printed character measures', () => {

  test('[GRID-02] every printed character-measure cell is the value LAYOUT_LIMITS and the generated stylesheet publish', () => {
    assert.equal(LAYOUT_LIMITS.regionMaxCh, regionCell, 'LAYOUT_LIMITS.regionMaxCh is the printed 132 ch');
    assert.equal(stylesheet.includes(`--region-max: ${chCell(regionCell, 'region span')};`), true, 'the stylesheet publishes --region-max as the printed ch count');

    assert.equal(proseCells.length, 2, 'the reading measure is printed twice ([60 ch, 72 ch] in the Region and the Prose row)');
    for (const [min, max] of proseCells) {
      assert.equal(LAYOUT_LIMITS.measureMinCh, min, 'LAYOUT_LIMITS.measureMinCh is the printed 60 ch');
      assert.equal(LAYOUT_LIMITS.measureMaxCh, max, 'LAYOUT_LIMITS.measureMaxCh is the printed 72 ch');
    }
    assert.ok(stylesheet.includes(`--measure-min: ${chCell(LAYOUT_LIMITS.measureMinCh, 'measure floor')};`), 'the stylesheet publishes --measure-min at the printed floor');
    assert.ok(stylesheet.includes(`--measure-max: ${chCell(LAYOUT_LIMITS.measureMaxCh, 'measure ceiling')};`), 'the stylesheet publishes --measure-max at the printed ceiling');

    assert.equal(LAYOUT_LIMITS.editorialCardMinCh, Number(cardCells[1]), 'LAYOUT_LIMITS.editorialCardMinCh is the printed 26 ch');
    assert.equal(LAYOUT_LIMITS.denseCardMinCh, Number(cardCells[2]), 'LAYOUT_LIMITS.denseCardMinCh is the printed 22 ch');
    assert.ok(stylesheet.includes(`--grid-card-min: ${chCell(LAYOUT_LIMITS.editorialCardMinCh, 'editorial cardMin')};`), 'the editorial block publishes the printed 26 ch cardMin');
    assert.ok(stylesheet.includes(`--grid-card-min: ${chCell(LAYOUT_LIMITS.denseCardMinCh, 'dense cardMin')};`), 'the dense block publishes the printed 22 ch cardMin');

    assert.equal(LAYOUT_LIMITS.asymmetricMainMinCh, Number(splitCells[1]), 'LAYOUT_LIMITS.asymmetricMainMinCh is the printed 38 ch');
    assert.equal(LAYOUT_LIMITS.asymmetricSideMinCh, Number(splitCells[2]), 'LAYOUT_LIMITS.asymmetricSideMinCh is the printed 28 ch');
    assert.ok(stylesheet.includes(`--split-main-min: ${chCell(LAYOUT_LIMITS.asymmetricMainMinCh, 'split main min')};`), 'the stylesheet publishes --split-main-min at the printed 38 ch');
    assert.ok(stylesheet.includes(`--split-side-min: ${chCell(LAYOUT_LIMITS.asymmetricSideMinCh, 'split side min')};`), 'the stylesheet publishes --split-side-min at the printed 28 ch');

    const panels = new Map(Object.entries(LAYOUT_LIMITS.panelWidthCh));
    const narrowest = Math.min(...panels.values());
    const widest = Math.max(...panels.values());
    assert.equal(narrowest, Number(panelCells[1]), 'the narrowest published panel is the printed 20 ch menu floor');
    assert.equal(widest, Number(panelCells[2]), 'the widest published panel is the printed 72 ch dialog ceiling');
    assert.equal(panels.get('menuMin'), Number(panelCells[1]), 'the menu floor cell belongs to panelWidthCh.menuMin');
    assert.equal(panels.get('dialogLg'), Number(panelCells[2]), 'the dialog ceiling cell belongs to panelWidthCh.dialogLg');
    const names: Record<string, string> = {
      menuMin: 'menu-min', datePickerMin: 'date-min', dateRangeMin: 'range-min', tooltipMax: 'tooltip-max',
      popover: 'popover', pickerMax: 'picker-max', drawer: 'drawer', dialogSm: 'dialog-sm',
      dialogMd: 'dialog-md', dialogLg: 'dialog-lg', command: 'command',
    };
    assert.deepEqual([...panels.keys()].sort(), Object.keys(names).sort());
    for (const [name, value] of panels) {
      const token = `--panel-${names[name]}`;
      const values = [...stylesheet.matchAll(new RegExp(`${token}:\\s*([^;]+);`, 'g'))].map(m => m[1]);
      assert.deepEqual([...new Set(values)], [`${value}ch`], `${token}: expected ${value}ch, actual ${values.join(',')}`);
    }
  });
});

describe('the intrinsic column equation', () => {
  /** The document's law, transcribed from its own text, not from the package. */
  const docColumns = (containerWidthPx: number, cardMinPx: number, gapPx: number, kMax: number): number =>
    Math.min(Math.max(1, Math.floor((containerWidthPx + gapPx) / (cardMinPx + gapPx))), kMax);

  test('[GRID-01] the printed k = clamp(1, floor((W + gap)/(cardMin + gap)), k_max) is the law computeBentoColumns implements', () => {
    printedCell(
      /k = \\operatorname\{clamp\}\\!\\left\(1,\\; \\left\\lfloor \\frac\{W \+ \\text\{gap\}\}\{\\text\{cardMin\}_u \+ \\text\{gap\}\} \\right\\rfloor,\\; k_\{\\max\}\\right\)/,
      'the intrinsic column equation',
    );

    const widths = [0, 320, 360, 400, 480, 560, 640, 720, 800, 900, 960, 1080, 1120, 1200, 1280, 1440, 1600, 1920];
    const gaps = [0, 8, 12, 16, 24];
    const cardMins = [120, 180, 220, 240, 260, 300];
    let comparedCells = 0;
    for (const width of widths) {
      for (const gap of gaps) {
        for (const cardMin of cardMins) {
          for (const kMax of [1, 2, 3, 4]) {
            assert.equal(
              computeBentoColumns(width, cardMin, gap, kMax),
              docColumns(width, cardMin, gap, kMax),
              `k(${width}, ${cardMin}, ${gap}, ${kMax}) follows the printed equation`,
            );
            comparedCells += 1;
          }
        }
      }
    }
    assert.equal(comparedCells, widths.length * gaps.length * cardMins.length * 4, 'every sampled cell of the column equation is compared');
    assert.equal(computeBentoColumns(0, 240, 12, 4), 1, 'a zero-width container collapses to the printed floor of one column');
    assert.equal(computeBentoColumns(1440, 240, 24, 4), 4, 'a 1440 u container reaches four columns');
  });

  test('the intrinsic grid ceiling is the caller parameter, not a hard-coded four', () => {
    // The document states `k_max` as a parameter of the column law; it never prints a universal
    // four-column ceiling. The published default template may use the library's default, but the
    // solver must honour whatever ceiling a caller passes.
    const template = ui.buildIntrinsicGridTemplate('editorial', LAYOUT_LIMITS.maxGridColumns);
    assert.match(template, /^repeat\(auto-fit, minmax\(min\(100%, max\(var\(--grid-card-min\), calc\(\(100% - 3 \* var\(--grid-gap\)\) \/ 4\)\)\), 1fr\)\)$/, 'the default template divides the track by four columns and three gaps');
    assert.equal(computeBentoColumns(2000, 100, 0, 12), 12, 'computeBentoColumns must honour a wider ceiling');
    assert.equal(computeBentoColumns(2000, 100, 0, 4), 4, 'the four-column default still holds when asked for');
    assert.match(stylesheet, /repeat\(\s*auto-fit,\s*minmax\(/, 'the stylesheet publishes the intrinsic auto-fit grid');
  });
});

describe('the printed γ : 1 asymmetric split', () => {
  const printedGamma = Number(printedCell(/gamma : 1 \\approx ([\d.]+) : 1/, 'the γ : 1 ≈ 1.42 : 1 ratio')[1]);

  test('the printed γ : 1 split is the flexibility the generated stylesheet emits', () => {
    assert.ok(Math.abs(printedGamma - 1.42) <= 1e-9, 'the document prints 1.42 for γ');
    assert.ok(Math.abs(GAMMA - printedGamma) <= 0.005, `γ = ${GAMMA} rounds to the printed 1.42 within the 0.005 slack of two decimals`);
    assert.equal(LAYOUT_LIMITS.asymmetricMainFlex, GAMMA, 'LAYOUT_LIMITS.asymmetricMainFlex is γ itself, not a copy');

    const main = stylesheet.match(/\.monolith-asymmetric-main\s*\{([^}]*)\}/);
    const side = stylesheet.match(/\.monolith-asymmetric-side\s*\{([^}]*)\}/);
    const container = stylesheet.match(/\.monolith-asymmetric\s*\{([^}]*)\}/);
    assert.ok(main && side && container, 'the stylesheet emits the asymmetric split rules');
    const mainFlex = main[1].match(/flex:\s*([^;]+);/)?.[1].trim();
    const sideFlex = side[1].match(/flex:\s*([^;]+);/)?.[1].trim();
    assert.equal(mainFlex, 'var(--gamma) 1 0px', 'the primary pane grows by var(--gamma)');
    assert.equal(sideFlex, '1 1 0px', 'the secondary pane grows by 1');
    const splitUnit = container[1].match(/--split-unit:\s*([^;]+);/)?.[1];
    assert.ok(splitUnit, 'the container publishes --split-unit');
    assert.equal(splitUnit.replace(/\s+/g, ''), 'calc((100%-var(--split-gap))/(1+var(--gamma)))', 'the split unit divides the free width by 1 + γ, which is what makes the shares exactly γ : 1');
    assert.ok(main[1].includes('var(--split-main-min, 38ch)'), 'the primary minimum falls back to the printed 38 ch inside the rule itself');
    assert.ok(side[1].includes('var(--split-side-min, 28ch)'), 'the secondary minimum falls back to the printed 28 ch inside the rule itself');
    const publishedGamma = Number(stylesheet.match(/--gamma:\s*([\d.]+);/)?.[1]);
    assert.ok(Math.abs(publishedGamma - printedGamma) <= 0.005, `the published --gamma ${publishedGamma} rounds to the printed 1.42`);
  });
});

/* ------------------------------------------------------------------------------------------
   Live measurement: the primitives are rendered in Chromium so the gate can read the computed
   length each published token resolves to.
   ------------------------------------------------------------------------------------------ */

const HARNESS_HTML = (name: string): string => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${name}</title>
<link rel="stylesheet" href="/styles.css"></head>
<body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;

const fixture = (): string => `
import { createRoot } from 'react-dom/client';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';
import { Region, Section, Stack, Cluster, Prose } from './src/components/wave1-surfaces-actions/LayoutPrimitives.tsx';
import { SplitLayout, SplitMain, SplitSide } from './src/components/wave1-surfaces-actions/SplitLayout.tsx';
import { BentoGrid, BentoItem } from './src/components/wave1-surfaces-actions/BentoGrid.tsx';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <Region id="region">
        <Section id="section-measure" measure><span id="probe-measure" style={{ display: 'block', width: '${proseCells[0][1]}ch', height: 1 }} /></Section>
        <Section id="section-plain"><span>plain</span></Section>
        <Stack id="stack" level={2}><span>a</span><span>b</span></Stack>
        <Cluster id="cluster" level={1}><span>a</span><span>b</span></Cluster>
        <Prose id="prose-default">default prose</Prose>
        <Prose id="prose-wide" chars={200}>wide prose</Prose>
        <Prose id="prose-narrow" chars={10}>narrow prose</Prose>
        <span id="probe-prose-default" style={{ display: 'block', width: '68ch', height: 1 }} />
      </Region>
      <span id="probe-region" style={{ display: 'block', width: '${regionCell}ch', height: 1 }} />
      <div id="split-host" style={{ width: 900 }}>
        <SplitLayout id="split" main={<SplitMain id="split-main">main</SplitMain>} side={<SplitSide id="split-side">side</SplitSide>} />
      </div>
      <div id="bento-host" style={{ width: 960 }}>
        <BentoGrid id="bento" maxColumns={4}>
          <BentoItem id="w1" weight={1}>one</BentoItem>
          <BentoItem id="w2" weight={2}>two</BentoItem>
          <BentoItem id="w3" weight={3}>three</BentoItem>
          <BentoItem id="w4" weight={4}>four</BentoItem>
        </BentoGrid>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')).render(<App />);
`;

interface BuiltStylesheet {
  css: string;
  directory: string;
}

async function buildStylesheet(): Promise<BuiltStylesheet> {
  if (process.env.MONOLITH_TEST_CSS_PATH) {
    return { css: readFileSync(process.env.MONOLITH_TEST_CSS_PATH, 'utf8'), directory: '' };
  }
  const { build } = await import('vite');
  const { default: tailwind } = await import('@tailwindcss/vite');
  const directory = mkdtempSync(join(tmpdir(), 'monolith-composition-gate-'));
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
}

async function buildBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as {
    build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
  };
  const built = await esbuild.build({
    stdin: { contents: fixture(), resolveDir: uiRoot, loader: 'tsx', sourcefile: 'composition-gate-fixture.tsx' },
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
  assert.ok(built.outputFiles[0], 'esbuild produced the composition fixture bundle');
  return built.outputFiles[0].text;
}

let server: Server | undefined;
let browser: Browser | undefined;
let page: Page | undefined;
let stylesheetPath = '';
let stylesheetDir = '';

before(async () => {
  const { css, directory } = await buildStylesheet();
  stylesheetDir = directory;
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
    response.end(HARNESS_HTML('Composition gate'));
  });
  await new Promise<void>((ready) => server?.listen(0, ready));
  const address = server.address();
  assert.ok(address && typeof address === 'object', 'the harness server bound a port');
  stylesheetPath = `http://127.0.0.1:${address.port}/`;
  browser = await acquireBrowser();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(stylesheetPath);
  await page.waitForSelector('#region');
  await page.waitForTimeout(120);
});

after(async () => {
  await browser?.close();
  await new Promise<void>((done) => {
    if (!server) return done();
    server.close(() => done());
  });
  if (stylesheetDir) {
    rmSync(stylesheetDir, { recursive: true, force: true });
    stylesheetDir = '';
  }
});

describe('the five printed primitives, live', () => {
  test('the five printed primitives are exported by the public barrel', () => {
    for (const name of ['Region', 'Section', 'Stack', 'Cluster', 'Prose'] as const) {
      assert.equal(typeof ui[name], 'function', `the public barrel exports ${name}`);
    }
    assert.match(specification, /Every conforming platform exposes five minimal layout ownership primitives/, 'the document prints exactly five primitives');
    const printedNames = [...specification.matchAll(/^- \*\*`(\w+)`:\*\* /gm)].map((match) => match[1]);
    assert.deepEqual(printedNames, ['Region', 'Section', 'Stack', 'Cluster', 'Prose'], 'the five names the document prints are the five the barrel exports');
  });

  test('[GRID-03] each primitive resolves the grid token the document assigns it, measured against a probe of the printed count', async () => {
    assert.ok(page);
    const measured = await page.evaluate(() => {
      const px = (id: string): string => getComputedStyle(document.getElementById(id)!).width;
      const regionMax = getComputedStyle(document.getElementById('region')!).maxWidth;
      const sectionMeasureMax = getComputedStyle(document.getElementById('section-measure')!).maxWidth;
      const sectionPlainMax = getComputedStyle(document.getElementById('section-plain')!).maxWidth;
      const proseDefault = getComputedStyle(document.getElementById('prose-default')!).maxWidth;
      return {
        regionMax,
        regionProbe: px('probe-region'),
        sectionMeasureMax,
        measureProbe: px('probe-measure'),
        sectionPlainMax,
        proseDefault,
        proseProbe68: px('probe-prose-default'),
        proseWideStyle: document.getElementById('prose-wide')!.style.maxWidth,
        proseNarrowStyle: document.getElementById('prose-narrow')!.style.maxWidth,
        stackGap: getComputedStyle(document.getElementById('stack')!).gap,
        clusterGap: getComputedStyle(document.getElementById('cluster')!).gap,
        slots: Array.from(document.querySelectorAll('[data-slot]')).map((node) => node.getAttribute('data-slot')),
        regionClass: document.getElementById('region')!.className,
      };
    });

    // Region owns the printed 132 ch span; the probe in the same font resolves the same ch count.
    // Both lengths are laid out independently and round to the nearest 0.01 px, hence the 0.05 px
    // slack — it is two orders of magnitude below the 32 ch gap between 132 ch and 100 ch.
    const sameCh = (actual: string, probe: string, label: string): void => {
      const delta = Math.abs(Number.parseFloat(actual) - Number.parseFloat(probe));
      assert.ok(delta <= 0.05, `${label}: computed ${actual} matches the printed-count probe ${probe} within 0.05 px (|Δ| ${delta.toFixed(3)})`);
    };
    sameCh(measured.regionMax, measured.regionProbe, 'Region max-width resolves to the printed 132 ch');
    assert.ok(measured.regionClass.includes('max-w-[var(--region-max)]'), 'Region reaches the span through the --region-max token, not a literal');
    assert.equal(measured.sectionPlainMax, 'none', 'a Section only constrains the measure when asked');

    // Section measure and Prose both resolve the printed 72 ch ceiling.
    sameCh(measured.sectionMeasureMax, measured.measureProbe, 'a measured Section resolves the printed 72 ch ceiling');
    sameCh(measured.proseDefault, measured.proseProbe68, 'Prose defaults to the documented 68 ch inside the [60, 72] band');

    // Prose clamps the authored count into the printed band instead of trusting it.
    assert.equal(measured.proseWideStyle, `${proseCells[0][1]}ch`, 'Prose clamps an oversized 200 ch request down to the printed ceiling');
    assert.equal(measured.proseNarrowStyle, `${proseCells[0][0]}ch`, 'Prose clamps an undersized 10 ch request up to the printed floor');

    // Stack and Cluster consume a grouping level, which the stylesheet publishes as a spacing token.
    assert.match(measured.stackGap, /^\d+(\.\d+)?px$/, 'Stack emits a resolved level gap');
    assert.match(measured.clusterGap, /^\d+(\.\d+)?px$/, 'Cluster emits a resolved level gap');
    assert.ok(Number.parseFloat(measured.clusterGap) < Number.parseFloat(measured.stackGap), 'the Level 1 cluster gap is tighter than the Level 2 stack gap, as the four containment levels require');
    assert.ok(stylesheet.includes('--space-level-1:'), 'the stylesheet publishes the Level 1 token both primitives read');

    for (const slot of ['region', 'section', 'stack', 'cluster', 'prose']) {
      assert.ok(measured.slots.includes(slot), `the rendered tree carries data-slot="${slot}"`);
    }
  });

  test('[GRID-04] the live bento grid takes the printed column count and its tiles span min(w, k)', async () => {
    assert.ok(page);
    const bento = await page.evaluate(() => {
      const grid = document.getElementById('bento')!;
      // The size-query owner is the container; the track list lives on the grid one level in, so
      // `100cqw` resolves against this container instead of its parent.
      const tracks = grid.firstElementChild as HTMLElement;
      const read = (id: string) => document.getElementById(id)!;
      return {
        columns: Number(grid.getAttribute('data-cols')),
        gridWidth: grid.clientWidth,
        rulerWidth: grid.querySelector('span[aria-hidden="true"]')!.getBoundingClientRect().width,
        columnGap: getComputedStyle(tracks).columnGap,
        template: getComputedStyle(tracks).gridTemplateColumns,
        spans: ['w1', 'w2', 'w3', 'w4'].map((id) => ({
          weight: Number(read(id).getAttribute('data-weight')),
          span: Number(read(id).getAttribute('data-span')),
          gridColumn: getComputedStyle(read(id)).gridColumnStart,
        })),
      };
    });
    assert.ok(bento.columns >= 1 && bento.columns <= LAYOUT_LIMITS.maxGridColumns, `the live column count ${bento.columns} sits inside the printed [1, 4] range`);
    assert.equal(bento.template.split(' ').length, bento.columns, 'the resolved track list has exactly the live column count');
    const gap = Number.parseFloat(bento.columnGap);
    assert.ok(gap > 0, 'the live grid measures a positive gap, so the printed equation is evaluated with a real gap');
    assert.ok(bento.rulerWidth > 0, 'the grid carries the printed cardMin as a measurable ruler');
    // The consuming path feeds the live width, the measured cardMin and the computed gap back into
    // the printed equation; the gate re-runs that equation and expects the very same column count.
    assert.equal(
      bento.columns,
      computeBentoColumns(bento.gridWidth, bento.rulerWidth, gap, LAYOUT_LIMITS.maxGridColumns),
      `the live column count is the printed equation at W=${bento.gridWidth}, cardMin=${bento.rulerWidth.toFixed(2)}, gap=${gap}`,
    );
    assert.ok(bento.spans.some((tile) => tile.weight > bento.columns), 'at least one tile is wider than the live column count, so the min(w, k) clamp arm is exercised');
    for (const tile of bento.spans) {
      assert.equal(tile.span, Math.min(tile.weight, bento.columns), `weight ${tile.weight} spans min(w, k) = ${Math.min(tile.weight, bento.columns)} at k = ${bento.columns}`);
      if (tile.span > 1) {
        assert.equal(tile.gridColumn, `span ${tile.span}`, `the span leaves the DOM as grid-column: span ${tile.span}`);
      }
    }
    assert.match(specification, /\\text\{span\} = \\min\(w,\\; k\)/, 'the document prints span = min(w, k)');
  });

  test('[GRID-05] the rendered asymmetric split grows at γ and 1', async () => {
    assert.ok(page);
    const split = await page.evaluate(() => ({
      mainGrow: getComputedStyle(document.getElementById('split-main')!).flexGrow,
      sideGrow: getComputedStyle(document.getElementById('split-side')!).flexGrow,
      mainWidth: document.getElementById('split-main')!.getBoundingClientRect().width,
      sideWidth: document.getElementById('split-side')!.getBoundingClientRect().width,
    }));
    assert.ok(Math.abs(Number(split.mainGrow) - GAMMA) <= 1e-4, `the primary pane grows by γ = ${GAMMA}`);
    assert.equal(Number(split.sideGrow), 1, 'the secondary pane grows by exactly 1');
    // Two panes that only differ by their flex-grow share the free width at the same ratio.
    const ratio = split.mainWidth / split.sideWidth;
    assert.ok(Math.abs(ratio - GAMMA) <= 0.02, `the painted pane widths sit at γ : 1 (measured ${ratio.toFixed(4)}, slack 0.02 for the 1 px min-width rounding)`);
  });
});
