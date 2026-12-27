import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

import { BODY_GROWTH_RATIO, GAMMA, INV_CUBIC_QUANTUM, N, SQRT_GAMMA } from '../../core/src/constants.ts';
import { APCA_THRESHOLDS } from '../../core/src/color.ts';
import { INTERACTION_STATES } from '../../core/src/elevation.ts';
import { MOTION_DURATIONS, T_DOHERTY } from '../../core/src/motion.ts';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';

/**
 * Gate for `docs/05-communication/states-and-affordances.md`.
 *
 * The document is opened from its path and its nine-row canonical state matrix is the expectation.
 * Every printed cell that names a number is compared three times: with the constant the package
 * exports, with the token the stylesheet publishes, and — because this is a *behaviour* document —
 * with a computed style measured in Chromium on a rendered control.
 *
 * Tolerances, stated where used:
 *  · a cell printed with two decimals (`0.35`, `12.5%`) carries 5 * 10^-3 slack (half a hundredth);
 *  · a cell printed with three decimals (`+0.042`, `-0.035`) carries 5 * 10^-4 slack (half a
 *    thousandth);
 *  · `--hover-delta-l` and `--active-delta-l` are published with six decimals, so a lightness read
 *    back from Chromium is compared with 1.5 * 10^-6 absolute slack (less than one sixth decimal).
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '..', '..');
const specification = readFileSync(join(repoRoot, 'docs/05-communication/states-and-affordances.md'), 'utf8');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const generatedStylesheet = generateMonolithCss();

const requireFromUi = createRequire(join(uiRoot, 'package.json'));
const requireFromRepo = createRequire(join(repoRoot, 'package.json'));

function within(actual: number, printed: number, tolerance: number, label: string): void {
  const delta = Math.abs(actual - printed);
  assert.ok(delta <= tolerance, `${label}: ${actual} vs printed ${printed} — |Δ| ${delta} exceeds the ${tolerance} slack`);
}

interface StateRow {
  name: string;
  surface: string;
  border: string;
  timing: string;
  elevation: string;
}

/** The nine state rows of the canonical matrix, in the order the document prints them. */
const stateRows: StateRow[] = (() => {
  const rows: StateRow[] = [];
  for (const line of specification.split('\n')) {
    if (!line.trimStart().startsWith('| **')) continue;
    // Cells are delimited by ` | ` only: the Rest row contains a literal `|Lc|` inside one cell.
    const cells = line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split(' | ')
      .map((cell) => cell.trim());
    if (cells.length !== 5) continue;
    rows.push({
      name: cells[0].replace(/\*\*/g, '').split('*')[0].trim(),
      surface: cells[1],
      border: cells[2],
      timing: cells[3],
      elevation: cells[4],
    });
  }
  return rows;
})();

function rowOf(name: string): StateRow {
  const row = stateRows.find((candidate) => candidate.name.startsWith(name));
  assert.ok(row, `the document prints a \`${name}\` row of the state matrix`);
  return row;
}

describe('the printed matrix', () => {
  test('the document prints nine orthogonal states and the gate reads all nine rows', () => {
    assert.deepEqual(
      stateRows.map((row) => row.name),
      [
        'Rest',
        'Hover',
        'Active / Pressed',
        'Focus (Keyboard)',
        'Open / Expanded',
        'Selected / Checked',
        'Pending / Busy',
        'Disabled',
        'Invalid / Error',
      ],
      'the nine printed state rows are read in the printed order',
    );
    assert.match(specification, /nine orthogonal or mutually exclusive states/, 'the document says there are nine states');
  });

  test('every printed number of the state matrix is the value the package exports', () => {
    // Rest — "|Lc| >= 30 for inputs".
    within(APCA_THRESHOLDS.borderControl, Number(rowOf('Rest').border.match(/>= (\d+)/)?.[1]), 0, 'the printed |Lc| >= 30 control-border floor');

    // Hover — +ΔL0 dark, -ΔL0 light, dur-micro 100 ms.
    const hover = rowOf('Hover');
    within(INTERACTION_STATES.hoverDeltaL.dark, Number(hover.surface.match(/`\+([\d.]+)` dark/)?.[1]), 5e-4, 'the printed +0.042 hover lift');
    within(INTERACTION_STATES.hoverDeltaL.light, Number(hover.surface.match(/`(-[\d.]+)` light/)?.[1]), 5e-4, 'the printed -0.042 hover sink');
    within(MOTION_DURATIONS.micro, Number(hover.timing.match(/`(\d+) ms`/)?.[1]), 0, 'the printed dur-micro of 100 ms');
    assert.equal(INV_CUBIC_QUANTUM, 1 / (N * Math.pow(2, N)), 'ΔL0 is the printed inverse cubic quantum 1/(n·2^n)');
    within(INV_CUBIC_QUANTUM, 0.0417, 5e-5, 'ΔL0 rounds to the printed 0.0417');

    // Active / Pressed — -ΔL0/√γ, ±0.035, ζ = 1/√γ.
    const active = rowOf('Active');
    within(INTERACTION_STATES.activeDeltaL.dark, Number(active.surface.match(/`(-[\d.]+)` dark/)?.[1]), 5e-4, 'the printed -0.035 pressed shift');
    within(INTERACTION_STATES.activeDeltaL.light, Number(active.surface.match(/\$([+-][\d.]+)\$ \(light\)/)?.[1]), 5e-4, 'the printed +0.035 pressed shift');
    within(Math.abs(INTERACTION_STATES.activeDeltaL.dark), INV_CUBIC_QUANTUM / SQRT_GAMMA, 1e-12, 'the pressed shift is exactly ΔL0/√γ');
    assert.match(active.timing, /\\zeta = 1\/\\sqrt\{\\gamma\}/, 'the pressed row prints ζ = 1/√γ');
    within(Number(active.timing.match(/≤ (\d+) ms/)?.[1]), 30, 0, 'the pressed row prints the Pöppel simultaneity window of 30 ms');

    // Focus — instant 2 u accent-focus ring, 0 ms.
    const focus = rowOf('Focus');
    within(INTERACTION_STATES.focusRingWidthPx, Number(focus.border.match(/Instant `(\d+) u`/)?.[1]), 0, 'the printed 2 u focus ring');
    assert.match(focus.timing, /`0 ms` \(Zero-Ramp Focus Law\)/, 'the focus row prints the 0 ms zero-ramp');

    // Selected / Checked — 2^-n = 12.5% accent blend, 1 u inset contour at 50%, dur-md 250 ms.
    const selected = rowOf('Selected');
    within(BODY_GROWTH_RATIO * 100, Number(selected.surface.match(/2\^\{-n\} = ([\d.]+)\\%/)?.[1]), 0, 'the printed 12.5% selection blend');
    assert.equal(BODY_GROWTH_RATIO, Math.pow(2, -N), 'the 12.5% blend is exactly 2^-n');
    within(Number(selected.border.match(/`(\d+) u` inset contour/)?.[1]), 1, 0, 'the printed 1 u inset contour');
    within(Number(selected.border.match(/\(`(\d+)%` `accent-focus`\)/)?.[1]), 50, 0, 'the printed 50% accent-focus contour');
    within(MOTION_DURATIONS.md, Number(selected.timing.match(/`dur-md` \(`(\d+) ms`\)/)?.[1]), 0, 'the printed dur-md of 250 ms');
    assert.match(selected.timing, /`dur-micro` for toggles/, 'the selection row binds toggles to dur-micro');

    // Pending / Busy — 400 ms Doherty hysteresis.
    within(T_DOHERTY, Number(rowOf('Pending').timing.match(/`(\d+) ms` Doherty/)?.[1]), 0, 'the printed 400 ms Doherty hysteresis');

    // Disabled — γ^-n ≈ 0.35.
    const disabled = rowOf('Disabled');
    within(INTERACTION_STATES.disabledOpacity, Number(disabled.surface.match(/\\approx ([\d.]+)\$/)?.[1]), 5e-3, 'the printed γ^-n ≈ 0.35 opacity ceiling');
    within(INTERACTION_STATES.disabledOpacity, Math.pow(GAMMA, -N), 1e-12, 'the disabled opacity is exactly γ^-n');
    within(INTERACTION_STATES.disabledOpacity, 0.35, 5e-3, 'the disabled opacity rounds to the printed 0.35');
    within(INTERACTION_STATES.disabledOpacity, 0.34944, 5e-6, 'the disabled opacity is γ^-n = 0.34944 at five decimals');
    assert.match(disabled.elevation, /Remove elevation shadow/, 'the disabled row removes the elevation shadow');
    assert.match(disabled.border, /Remove hover\/active transitions/, 'the disabled row removes the hover and active transitions');
  });

  test('the generator publishes the matrix numbers as tokens the components read', () => {
    assert.match(generatedStylesheet, /--disabled-opacity: 0\.349435;/, 'the generated stylesheet publishes --disabled-opacity: 0.349435');
    assert.match(generatedStylesheet, /--focus-ring-width: 2px;/, 'the generated stylesheet publishes --focus-ring-width: 2px');
    assert.match(generatedStylesheet, /--hover-delta-l: 0\.041667;/, 'the generated stylesheet publishes --hover-delta-l: 0.041667');
    assert.match(generatedStylesheet, /--active-delta-l: -0\.034969;/, 'the generated stylesheet publishes --active-delta-l: -0.034969');
    assert.match(generatedStylesheet, /--dur-micro: 100ms;/, 'the generated stylesheet publishes --dur-micro: 100ms');
    assert.match(generatedStylesheet, /--dur-md: 250ms;/, 'the generated stylesheet publishes --dur-md: 250ms');
    const blend = generatedStylesheet.match(/background-color: color-mix\(in oklab, var\(--accent\) ([\d.]+)%, var\(--surface-3\)\)/);
    assert.ok(blend, 'the generated stylesheet mixes the selection tint into Surface 3');
    within(Number(blend[1]), BODY_GROWTH_RATIO * 100, 0, 'the generated selection blend is the printed 12.5%');
  });
});

/* ------------------------------------------------------------------------------------------
   Live measurement in Chromium.
   ------------------------------------------------------------------------------------------ */

const HARNESS_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>State matrix gate</title>
<link rel="stylesheet" href="/styles.css"></head>
<body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;

const FIXTURE = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';
import { Button } from './src/components/wave1-surfaces-actions/Button.tsx';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <button id="plain" data-testid="plain">Plain</button>
      <Button data-testid="button">Primary</Button>
      <Button data-testid="disabled" disabled>Disabled</Button>
      <div id="directional" className="monolith-focus-directional" data-highlighted tabIndex={0}>Selected row</div>
      <div id="directional-plain" className="monolith-focus-directional" tabIndex={0}>Unselected row</div>
      <div id="accent-probe" />
      <div id="tint-probe" />
      <div id="surface-probe" />
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')).render(<App />);
`;

async function buildStylesheet(): Promise<{ css: string; directory: string }> {
  if (process.env.MONOLITH_TEST_CSS_PATH) {
    return { css: readFileSync(process.env.MONOLITH_TEST_CSS_PATH, 'utf8'), directory: '' };
  }
  const { build } = await import('vite');
  const { default: tailwind } = await import('@tailwindcss/vite');
  const directory = mkdtempSync(join(tmpdir(), 'monolith-state-gate-'));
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
    stdin: { contents: FIXTURE, resolveDir: uiRoot, loader: 'tsx', sourcefile: 'state-matrix-fixture.tsx' },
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
  assert.ok(built.outputFiles[0], 'esbuild produced the state-matrix fixture bundle');
  return built.outputFiles[0].text;
}

let server: Server | undefined;
let browser: Browser | undefined;
let page: Page | undefined;
/** The stylesheet the browser is served, so its tokens can be checked before they are measured. */
let servedStylesheet = '';

interface StateMeasurement {
  buttonOpacity: string;
  buttonBackground: string;
  buttonLightness: number;
  buttonTransitionDuration: string;
  ringWidth: string;
  ringTransitionDuration: string;
  directionalRingWidth: string;
  directionalTransitionDuration: string;
  directionalBorderColor: string;
  directionalOpacity: string;
  selectedBackground: string;
  unselectedBackground: string;
  tintProbeBackground: string;
  surfaceProbeBackground: string;
  accentLightness: number;
  disabledOpacity: string;
  disabledBackground: string;
  disabledShadow: string;
  disabledCursor: string;
}

function readStates(): Promise<StateMeasurement> {
  assert.ok(page);
  return page.evaluate(() => {
    const lightness = (value: string): number => Number.parseFloat(value.replace(/^[a-z]+\(/, '').split(/[\s,]+/)[0]);
    const button = document.querySelector('[data-testid="button"]')! as HTMLElement;
    const disabled = document.querySelector('[data-testid="disabled"]')! as HTMLElement;
    const directional = document.getElementById('directional')! as HTMLElement;
    const pseudo = getComputedStyle(button, '::after');
    const directionalPseudo = getComputedStyle(directional, '::after');
    const accentProbe = document.getElementById('accent-probe')! as HTMLElement;
    // Expressing the accent in its own relative OKLCH form lets the browser report the lightness
    // number instead of an sRGB triplet, which is what the printed ΔL0 is measured against.
    accentProbe.style.backgroundColor = 'oklch(from var(--accent) l c h)';
    return {
      buttonOpacity: getComputedStyle(button).opacity,
      buttonBackground: getComputedStyle(button).backgroundColor,
      buttonLightness: lightness(getComputedStyle(button).backgroundColor),
      buttonTransitionDuration: getComputedStyle(button).transitionDuration,
      ringWidth: pseudo.borderTopWidth,
      ringTransitionDuration: pseudo.transitionDuration,
      directionalRingWidth: directionalPseudo.borderTopWidth,
      directionalTransitionDuration: directionalPseudo.transitionDuration,
      directionalBorderColor: directionalPseudo.borderColor,
      directionalOpacity: directionalPseudo.opacity,
      selectedBackground: getComputedStyle(directional).backgroundColor,
      unselectedBackground: getComputedStyle(document.getElementById('directional-plain')! as HTMLElement).backgroundColor,
      tintProbeBackground: getComputedStyle(document.getElementById('tint-probe')! as HTMLElement).backgroundColor,
      surfaceProbeBackground: getComputedStyle(document.getElementById('surface-probe')! as HTMLElement).backgroundColor,
      accentLightness: lightness(getComputedStyle(accentProbe).backgroundColor),
      disabledOpacity: getComputedStyle(disabled).opacity,
      disabledBackground: getComputedStyle(disabled).backgroundColor,
      disabledShadow: getComputedStyle(disabled).boxShadow,
      disabledCursor: getComputedStyle(disabled).cursor,
    };
  });
}

/** Reads one lightness off the live accent fill, which is what a hover or press shifts. */
async function liveFillLightness(selector: string): Promise<number> {
  assert.ok(page);
  return page.evaluate((target) => {
    const value = getComputedStyle(document.querySelector(target)! as HTMLElement).backgroundColor;
    return Number.parseFloat(value.replace(/^[a-z]+\(/, '').split(/[\s,]+/)[0]);
  }, selector);
}

before(async () => {
  const { css } = await buildStylesheet();
  servedStylesheet = css;
  const blend = css.match(/background-color:\s*color-mix\(in oklab,\s*var\(--accent\)\s*([\d.]+)%\s*,\s*var\(--surface-3\)\)/);
  assert.ok(blend, 'the served stylesheet publishes the selection blend recipe');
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
  await page.waitForSelector('[data-testid="button"]');
  await page.evaluate((recipe) => {
    (document.getElementById('tint-probe')! as HTMLElement).style.backgroundColor = recipe;
    (document.getElementById('surface-probe')! as HTMLElement).style.backgroundColor = 'var(--surface-3)';
  }, `color-mix(in oklab, var(--accent) ${blend[1]}%, var(--surface-3))`);
  await page.waitForTimeout(120);
});

after(async () => {
  await browser?.close();
  await new Promise<void>((done) => {
    if (!server) return done();
    server.close(() => done());
  });
});

describe('measured affordance states', () => {
  test('the served stylesheet still carries the token values the source generates', () => {
    assert.match(servedStylesheet, /--disabled-opacity:\s*\.349435/, 'the shipped sheet carries --disabled-opacity: 0.349435');
    assert.match(servedStylesheet, /--focus-ring-width:\s*2px/, 'the shipped sheet carries --focus-ring-width: 2px');
    assert.match(servedStylesheet, /--hover-delta-l:\s*\.041667/, 'the shipped sheet carries --hover-delta-l: .041667');
    assert.match(servedStylesheet, /--active-delta-l:\s*-\.034969/, 'the shipped sheet carries --active-delta-l: -.034969');
    assert.match(servedStylesheet, /--dur-micro:\s*\.1s/, 'the shipped sheet carries --dur-micro: .1s');
    assert.match(servedStylesheet, /--dur-md:\s*\.25s/, 'the shipped sheet carries --dur-md: .25s');
    const servedBlend = servedStylesheet.match(/background-color:\s*color-mix\(in oklab,\s*var\(--accent\)\s*([\d.]+)%\s*,\s*var\(--surface-3\)\)/);
    assert.ok(servedBlend, 'the served sheet publishes the selection blend recipe');
    within(
      Number(servedBlend[1]),
      Number(rowOf('Selected').surface.match(/2\^\{-n\} = ([\d.]+)\\%/)?.[1]),
      0,
      'the served selection blend is the percentage the document prints',
    );
    assert.match(
      servedStylesheet,
      /\.monolith-focusable:not\(input\):not\(textarea\):focus-visible:after\{[^}]*border:var\(--focus-ring-width\) solid var\(--accent-focus\)/,
      'the focus ring is drawn at --focus-ring-width',
    );
    assert.match(
      servedStylesheet,
      /\.monolith-focus-directional:focus-visible:after\{[^}]*transition:none/,
      'the directional contour declares the zero-ramp transition: none',
    );
  });

  test('a button measures its rest state from the published tokens', async () => {
    const rest = await readStates();
    assert.equal(rest.buttonOpacity, '1', 'the rest state is fully opaque');
    assert.match(rest.buttonBackground, /^oklch\(|^rgb/, 'the rest state paints the accent fill');
    const durations = rest.buttonTransitionDuration.split(',').map((value) => Number.parseFloat(value) * 1000);
    assert.ok(durations.length >= 1, 'the button declares at least one transition');
    for (const duration of durations) {
      within(duration, MOTION_DURATIONS.micro, 1, 'every rest transition runs at the printed dur-micro of 100 ms');
    }
  });

  test('[STATE-01] hovering a button applies the printed +ΔL0 lightness lift', async () => {
    const rest = await readStates();
    await page?.hover('[data-testid="button"]');
    await page?.waitForTimeout(220);
    const hover = await readStates();
    const lift = hover.buttonLightness - rest.accentLightness;
    within(lift, INV_CUBIC_QUANTUM, 1.5e-6, 'the measured hover lift is ΔL0');
    within(lift, Number(rowOf('Hover').surface.match(/`\+([\d.]+)` dark/)?.[1]), 5e-4, 'the measured hover lift is the printed +0.042');
    assert.notEqual(hover.buttonBackground, rest.buttonBackground, 'the hovered fill differs from the resting fill');
    await page?.mouse.move(0, 0);
    await page?.waitForTimeout(150);
  });

  test('pressing a button applies the printed -ΔL0/√γ shift', async () => {
    assert.ok(page);
    const rest = await readStates();
    const box = await page.locator('[data-testid="button"]').boundingBox();
    assert.ok(box, 'the button has a box to press');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(120);
    const pressed = await liveFillLightness('[data-testid="button"]');
    await page.mouse.up();
    await page.mouse.move(0, 0);
    await page.waitForTimeout(150);
    const shift = pressed - rest.accentLightness;
    within(shift, INTERACTION_STATES.activeDeltaL.dark, 1.5e-6, 'the measured pressed shift is -ΔL0/√γ');
    within(shift, Number(rowOf('Active').surface.match(/`(-[\d.]+)` dark/)?.[1]), 5e-4, 'the measured pressed shift is the printed -0.035');
  });

  test('[STATE-02] keyboard focus draws the printed 2 u ring with a zero-second transition', async () => {
    assert.ok(page);
    await page.evaluate(() => (document.getElementById('plain')! as HTMLElement).focus());
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement;
      const pseudo = getComputedStyle(active, '::after');
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      const readColor = (value: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return {
          hex: '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''),
          alpha: a,
        };
      };
      const probe = document.createElement('span');
      probe.style.color = 'var(--accent-focus)';
      active.parentElement!.append(probe);
      const expectedBorderColor = getComputedStyle(probe).color;
      probe.remove();
      const actual = readColor(pseudo.borderColor);
      const expected = readColor(expectedBorderColor);
      return {
        tag: active.tagName,
        visible: active.matches(':focus-visible'),
        borderWidth: pseudo.borderTopWidth,
        transitionDuration: pseudo.transitionDuration,
        borderColor: pseudo.borderColor,
        expectedBorderColor,
        actualHex: actual.hex,
        actualAlpha: actual.alpha,
        expectedHex: expected.hex,
      };
    });
    assert.equal(focused.tag, 'BUTTON', 'Tab moved focus onto the button');
    assert.equal(focused.visible, true, 'the button is in the focus-visible state after a Tab press');
    assert.equal(focused.borderWidth, '2px', 'the keyboard ring is the printed 2 u');
    assert.equal(focused.transitionDuration, '0s', 'the ring commits in 0 ms, as the Zero-Ramp Focus Law prints');
    assert.ok(focused.actualAlpha >= 250, `the focus ring must be opaque, got alpha=${focused.actualAlpha} (${focused.borderColor})`);
    assert.equal(focused.actualHex, focused.expectedHex, `the ring must paint --accent-focus (${focused.expectedBorderColor}), got ${focused.borderColor}`);

    // The next tab stop is the directional row, whose contour must commit with no ramp at all.
    await page.keyboard.press('Tab');
    const directional = await page.evaluate(() => {
      const active = document.activeElement as HTMLElement;
      const pseudo = getComputedStyle(active, '::after');
      return {
        id: active.id,
        visible: active.matches(':focus-visible'),
        transitionProperty: pseudo.transitionProperty,
        transitionDuration: pseudo.transitionDuration,
      };
    });
    assert.equal(directional.id, 'directional', 'the second Tab lands on the directional row');
    assert.equal(directional.visible, true, 'the directional row is focus-visible');
    assert.equal(directional.transitionProperty, 'none', 'the directional contour declares transition: none while focused');
    assert.equal(directional.transitionDuration, '0s', 'the directional contour commits in 0 ms, so it never trails the caret');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(120);
  });

  test('[STATE-03] the selected row paints the printed 12.5% accent blend and the 50% one-unit contour', async () => {
    // The highlight contour is the *resting* selection: drop the focus the previous case left on it,
    // otherwise the focused accent-focus rule would be what gets measured instead.
    await page?.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page?.waitForTimeout(150);
    const measured = await readStates();
    assert.equal(measured.selectedBackground, measured.tintProbeBackground, 'the highlighted row paints exactly the published 12.5% accent-into-Surface-3 recipe');
    assert.notEqual(measured.selectedBackground, measured.surfaceProbeBackground, 'the selection tint is visibly distinct from the plain Surface 3 row');
    assert.equal(measured.unselectedBackground, 'rgba(0, 0, 0, 0)', 'an unhighlighted peer paints no tint, so the tint is the selection and not a hover wash');
    assert.notEqual(measured.unselectedBackground, measured.selectedBackground, 'the selected row keeps its tint with the pointer away, as state persistence requires');
    assert.equal(measured.directionalRingWidth, '1px', 'the inset contour is the printed 1 u');
    const alpha = Number.parseFloat(measured.directionalBorderColor.match(/\/\s*([\d.]+)/)?.[1] ?? '1');
    within(alpha, Number(rowOf('Selected').border.match(/\(`(\d+)%` `accent-focus`\)/)?.[1]) / 100, 0, 'the contour alpha is the printed 50% accent-focus');
    assert.equal(measured.directionalOpacity, '1', 'the highlight contour is not faded out');
    // Away from the keyboard the contour rides the printed dur-micro the selection row binds to toggles.
    within(
      Number.parseFloat(measured.directionalTransitionDuration) * 1000,
      MOTION_DURATIONS.micro,
      0.5,
      'the highlighted contour ramps at the printed dur-micro of 100 ms',
    );
  });

  test('[STATE-04] a disabled control measures the printed γ^-n opacity and keeps its footprint', async () => {
    const rest = await readStates();
    within(Number(rest.disabledOpacity), INTERACTION_STATES.disabledOpacity, 5e-7, 'the disabled opacity is γ^-n = 0.349435');
    within(Number(rest.disabledOpacity), Number(rowOf('Disabled').surface.match(/\\approx ([\d.]+)\$/)?.[1]), 5e-3, 'the disabled opacity rounds to the printed 0.35');
    // `Remove elevation shadow` settles the surface flat: every painted shadow layer is transparent.
    if (rest.disabledShadow !== 'none') {
      const parseAlpha = (color: string): number => {
        const value = color.trim().toLowerCase();
        if (value === 'transparent') return 0;
        const slash = value.match(/\/\s*(none|[\d.]+)(%?)\s*\)$/);
        if (slash) {
          if (slash[1] === 'none') return 0;
          const n = Number(slash[1]);
          return slash[2] === '%' ? n / 100 : n;
        }
        const legacy = value.match(/^(?:rgba|hsla)\([^,]+,[^,]+,[^,]+,\s*(none|[\d.]+)\s*\)$/);
        if (legacy) return legacy[1] === 'none' ? 0 : Number(legacy[1]);
        const hex = value.match(/^#([0-9a-f]{4}|[0-9a-f]{8})$/);
        if (hex) {
          const raw = hex[1]!.length === 4 ? hex[1]![3]!.repeat(2) : hex[1]!.slice(6, 8);
          return parseInt(raw, 16) / 255;
        }
        return 1;
      };
      const colorTokens = [
        ...rest.disabledShadow.matchAll(
          /(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-fA-F]{3,8}\b|\btransparent\b/g,
        ),
      ].map((m) => m[0]);
      assert.ok(
        colorTokens.length > 0,
        `could not parse shadow color tokens from disabled box-shadow: ${rest.disabledShadow}`,
      );
      const alphas = colorTokens.map(parseAlpha);
      const opaque = alphas.filter((alpha) => alpha > 0);
      assert.equal(
        opaque.length,
        0,
        `the disabled control paints no shadow layer (tokens ${JSON.stringify(colorTokens)}, alphas ${JSON.stringify(alphas)})`,
      );
    }

    await page?.hover('[data-testid="disabled"]');
    await page?.waitForTimeout(200);
    const hovered = await readStates();
    assert.equal(hovered.disabledOpacity, rest.disabledOpacity, 'hovering a disabled control does not animate its opacity');
    assert.equal(hovered.disabledBackground, rest.disabledBackground, 'hovering a disabled control does not shift its lightness');
    assert.equal(hovered.disabledCursor, 'not-allowed', 'the disabled control reports the non-interactive cursor');
    await page?.mouse.move(0, 0);
    await page?.waitForTimeout(150);
  });
});
