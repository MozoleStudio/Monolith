import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startSharedBrowserPool } from './shared-browser.ts';
import { startComponentHarness } from '../packages/ui/test/harness/server.ts';
import { startSharedTestRuntime } from '../packages/ui/test/helpers/shared-runtime.ts';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

function discoverTests(dir) {
  return readdirSync(join(repoRoot, dir))
    .filter((file) => file.endsWith('.test.ts'))
    .sort()
    .map((file) => join(dir, file));
}

// Longest-processing-time-first ordering prevents heavy Playwright suites from starting last.
const HEAVY_FILES_ORDER = [
  'packages/ui/test/spec-families.test.ts',
  'packages/ui/test/spec-component-sweep.test.ts',
  'packages/ui/test/calendar-coarse-layout.test.ts',
  'packages/ui/test/popup-motion-contracts.test.ts',
  'packages/ui/test/tooltip-and-toast-stacking.test.ts',
  'packages/ui/test/popup-first-paint-geometry.test.ts',
  'packages/ui/test/rtl-submenu-placement.test.ts',
  'packages/ui/test/pagination-anchors.test.ts',
  'packages/ui/test/animated-shell-radius.test.ts',
  'packages/ui/test/popup-function-style.test.ts',
  'packages/ui/test/overlay-focus-stacking.test.ts',
  'packages/ui/test/dismiss-viewport-and-forms.test.ts',
  'packages/ui/test/contrast-scrollbars-and-bidi.test.ts',
  'packages/ui/test/portals-rtl-and-i18n.test.ts',
  'packages/ui/test/drawer-gestures.test.ts',
  'packages/ui/test/overlays-physics-and-inert.test.ts',
  'packages/ui/test/widget-parity-contracts.test.ts',
  'packages/ui/test/combobox-filter-padding.test.ts',
  'packages/ui/test/spring-settle.test.ts',
  'packages/ui/test/a11y-semantics-and-rtl-drawer.test.ts',
  'packages/ui/test/form-and-data-controls.test.ts',
  'packages/ui/test/layout-and-composition-apis.test.ts',
  'packages/ui/test/padding-fonts-and-scrollbars.test.ts',
  'packages/ui/test/cascade-layers-and-fallbacks.test.ts',
  'packages/ui/test/ssr-containers-and-api.test.ts',
  'packages/ui/test/primitives-and-advanced-controls.test.ts',
  'packages/ui/test/charts-accessibility-and-scales.test.ts',
  'packages/ui/test/content-resilience.test.ts',
  'packages/ui/test/coarse-touch-pitch.test.ts',
  'packages/ui/test/aria-and-overlay-trap.test.ts',
  'packages/ui/test/focus-visibility.test.ts',
  'packages/ui/test/form-validation-paste.test.ts',
  'packages/ui/test/surfaces-typography-nav.test.ts',
  'packages/ui/test/marquee-and-scroll.test.ts',
  'packages/ui/test/visual-craft-polish.test.ts',
  'packages/ui/test/reduced-motion.test.ts',
  'packages/ui/test/data-table-keyboard.test.ts',
  'packages/ui/test/loader-hysteresis.test.ts',
  'packages/ui/test/measured-radius.test.ts',
  'packages/ui/test/navigation-stacking-gate.test.ts',
  'packages/ui/test/state-matrix-gate.test.ts',
  'packages/ui/test/composition-grid-gate.test.ts',
  'packages/ui/test/overlay-contract.test.ts',
  'packages/ui/test/spec-consumers.test.ts',
  'packages/ui/test/hit-area.test.ts',
  'packages/core/test/prefers-contrast.test.ts',
];

const extraArgs = process.argv.slice(2);
const isFilteredRun = extraArgs.length > 0;
const discovered = [
  ...discoverTests('packages/core/test'),
  ...discoverTests('packages/ui/test'),
];
const heavyRank = new Map(HEAVY_FILES_ORDER.map((file, idx) => [file, idx]));
const defaultFiles = discovered.sort((a, b) => {
  const ra = heavyRank.get(a) ?? Number.MAX_SAFE_INTEGER;
  const rb = heavyRank.get(b) ?? Number.MAX_SAFE_INTEGER;
  return ra !== rb ? ra - rb : a.localeCompare(b);
});

const envConcurrency = Number(process.env.MONOLITH_TEST_CONCURRENCY);
// Distributing test files across a 3-Chromium server pool pairs cleanly with internal test
// concurrency on 8-core hosts without saturating CPU or starving rAF timing suites.
const concurrency =
  Number.isFinite(envConcurrency) && envConcurrency > 0
    ? Math.trunc(envConcurrency)
    : Math.min(4, Math.max(2, Math.floor((availableParallelism() - 1) / 2)));

const browserPoolSize =
  isFilteredRun && extraArgs.length === 1 ? 1 : Math.min(4, Math.max(2, concurrency));

const [sharedBrowser, sharedRuntime] = await Promise.all([
  startSharedBrowserPool(browserPoolSize),
  startSharedTestRuntime(),
]);
const needsHarness =
  !isFilteredRun ||
  extraArgs.some((arg) => arg.includes('spec-component-sweep'));
const harness = needsHarness ? await startComponentHarness() : null;

const nodeArgs = [
  '--import',
  './packages/ui/test/tsx-loader.mjs',
  '--test',
  `--test-concurrency=${concurrency}`,
  ...(isFilteredRun
    ? extraArgs
    : ['--test-reporter=./scripts/spec/reporter.mjs', ...defaultFiles]),
];

let exitCode = 1;
try {
  exitCode = await new Promise((resolveExit, reject) => {
    const child = spawn(process.execPath, nodeArgs, {
      cwd: repoRoot,
      stdio: 'inherit',
      env: {
        ...process.env,
        MONOLITH_BROWSER_WS_ENDPOINT: sharedBrowser.wsEndpoint,
        MONOLITH_BROWSER_WS_ENDPOINTS: sharedBrowser.wsEndpoints.join(','),
        MONOLITH_TEST_RUNTIME_URL: sharedRuntime.url,
        MONOLITH_TEST_CSS_PATH: sharedRuntime.cssPath,
        ...(harness ? { MONOLITH_HARNESS_URL: harness.url } : {}),
      },
    });
    child.on('error', reject);
    child.on('exit', (code, signal) => {
      resolveExit(signal ? 1 : (code ?? 1));
    });
  });
} finally {
  await harness?.close();
  await sharedRuntime.close();
  await sharedBrowser.close();
}

process.exitCode = exitCode;
