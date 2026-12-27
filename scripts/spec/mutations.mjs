import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, join } from 'node:path';
import { chapters, readSpec, root } from './catalog.ts';
import { check } from './checks.ts';
import { startSharedBrowserServer } from '../shared-browser.ts';

// Each replacement is local to a single row and validates that chapter contracts catch regressions.
// A stale selector or already-broken baseline invalidates the run.
const controls = {
  MAP: [['[The Three Axes]', 'the-three-axes.md', 'absent.md'], ['(Base Measure)', 'M = 60', 'M = 61']],
  ROOT: [['Wrist / Watch', '5.45', '6.45'], ['Harmonic control sizing:', '2M/5', '7M/12']],
  DENSITY: [['| `900 u`', '0.6081', '0.9000'], ['W = 900', '0.6081', '0.9000']],
  GEO: [['| `24 u` | `10.00', '10.00', '16.00'], ['$$R_{\\text{inner}} =', 'R\\left(S_', '0.8 R\\left(S_']],
  TYPE: [['`15.00 u` | `1.500`', '1.500', '1.900'], ['Editorial controls:', '15.00', '18.00']],
  SPACE: [['Dense `360 u`', '26.13', '36.13'], ['`section`** | capped', 'r^3', 'r^2']],
  GRID: [['Region (Page or Workspace Band)', '132 ch', '152 ch'], ['maximum span (`132 ch`)', '132 ch', '152 ch']],
  COLOR: [['Focus contours and active edges', '48', '62'], ['Focus Accent (`accent-focus`)', '300 -> 200', '200 -> 300']],
  LIGHT: [['75°` (Rim', '25.47', '55.47'], ['live frosted-glass refraction pass', '**one**', '**two**']],
  MOTION: [['`dur-md`**', '250 ms', '215 ms'], ['total cumulative batch stagger', '400', '800']],
  POINTER: [['Monolith Anatomical Floor', '9.6', '19.6'], ['Safe-Triangle Tolerance:', '100', '500']],
  TIME: [['Onset Delay (', '400', '520'], ['Minimum Visible Hold (', '400', '900']],
  A11Y: [['Primary text & headings:', '75', '80'], ['Roving Focus for Composite Widgets:', 'exactly one', 'exactly three']],
  STATE: [['Active / Pressed', '≤ 30', '≤ 48'], ['Open / Expanded', '0 ms', '150 ms']],
  TOAST: [['Auto-dismiss timing:', '6–8 s', '9–10 s'], ['Auto-dismiss timing:', '3–5 s', '10–15 s']],
  INTL: [['Numbers, decimals, and currencies:', 'Format strictly', 'Optionally format'], ['Directional icons (arrows', 'Mirrors', 'Does not mirror']],
  NAV: [['Leading island:', '48 u', '64 u'], ['Tabs (`Tabs`)', '250 ms', '500 ms']],
  OVERLAY: [['Drawer / Sheet', '20 u', '21 u'], ['Drawer / Sheet', 'Level 3 (`20 u`)', 'Level 4 (`40 u`)']],
  FORM: [['Heights bind to harmonic fractions', 'sm = 40', 'sm = 43'], ['On Recovery (Already Invalid)', '100 ms', '500 ms']],
  DATA: [['Local pending at', '400 ms', '530 ms'], ['Corner-Safe Clipping:', '75', '35']],
  DRAG: [['Dead-Zone Threshold', '15 = 4', '15 = 6'], ['1. Lift', '> 4', '> 14']],
  BIND: [['Static Zero-Literal Gate:', 'Rejects raw', 'Allows raw'], ['Rendered Geometry & Concentric Gate:', '15M', '18M']],
  WEB: [['--touch-min: 44px', '44px', '49px'], ['Meniscus displacement map |', '96 x 96', '32 x 32']],
  BIB: [['Line-Height & Tracking', '1 +', '2 +'], ['Focus ring separation', '48 on', '99 on']],
  AXIS: [['every normative numerical constant', 'MUST carry', 'MAY omit']],
  ICON: [['**`xs`** |', '12 u', '14 u']],
  MIND: [['One Primary Focal Action', 'at most one', 'at most three']],
  TRUST: [['Live streaming and immediate halt', '< 100', '< 500']],
  SOUND: [['Temporal Binding (`', '≤ 30', '< 30']],
  CHART: [['Bar and area charts MUST', 'at `0`', 'at `1`']],
};

function documentControls() {
  const spec = readSpec();
  const results = [];
  for (const key of chapters) {
    check(key, spec);
    for (const [anchor, from, to] of controls[key]) {
      const lines = spec[key].split('\n');
      const hits = lines.filter(line => line.includes(anchor) && line.includes(from));
      assert.equal(hits.length, 1, `${key}: ambiguous or stale control: ${anchor}`);
      const line = lines.indexOf(hits[0]);
      lines[line] = hits[0].replace(from, to);
      const mutated = { ...spec, [key]: lines.join('\n') };
      let detected = false;
      try { check(key, mutated); } catch (error) {
        if (error.code !== 'ERR_ASSERTION') throw error;
        detected = true;
      }
      results.push({ key, line: line + 1, from, to, detected });
    }
  }
  return results;
}

const tokens = 'core/src/generate-tokens.ts';
const controlsDir = 'ui/src/components/wave1-surfaces-actions';
const overlaysHelpers = 'ui/src/components/wave5-overlays/helpers.ts';
const formsHelpers = 'ui/src/components/wave3-advanced-forms/helpers.ts';
const toastSrc = 'ui/src/components/wave6-data-feedback/Toast.tsx';

const cases = [
  ['ROOT-03', 'core/src/projection.ts', 'Math.max(visual, HAND_FLOOR_MM)', 'Math.min(12, Math.max(visual, HAND_FLOOR_MM))', /touch.*actual 12/],
  ['DENSITY-01', 'core/src/scale.ts', '(Math.cbrt(Math.max(0, viewportWidth)) - minCbrt) / (maxCbrt - minCbrt)', '(Math.max(0, viewportWidth) - VIEWPORT_MIN) / (VIEWPORT_MAX - VIEWPORT_MIN)', /t\(480\)/],
  ['GEO-03', 'core/src/geometry.ts', 'outerRadius - borderWidth < 2 * innerControlRadius', 'outerRadius - borderWidth <= 2 * innerControlRadius', /"padding":12,"spacious":true\},\{"padding":6,"spacious":false\}\]/],
  ['GEO-04', 'core/src/geometry.ts', 'const innerBorderRadius = Math.max(0, outer - safeBorder);', 'const innerBorderRadius = outer;', /Border-aware R_inner/],
  ['GEO-05', 'core/src/constants.ts', "return density === 'editorial' ? M : M / N;", "return density === 'editorial' ? M - 10 : M / N;", /R\(4,editorial\): expected/],
  ['GEO-06', 'ui/src/components/wave6-data-feedback/Accordion.tsx', "  return cornerRadius(density === 'dense' ? 32 : 44, 0, density);", "  return useConcentricRadius(density === 'dense' ? 32 : 44, 0);", /Accordion oscillated/],
  ['TYPE-03', `${controlsDir}/Text.tsx`, 'max(12, calc(var(--type-base-px) / var(--type-ratio-neg)))', 'calc(var(--type-base-px) / var(--type-ratio-neg))', /dense .*label.*actual 11\.53/],
  ['TYPE-05', 'core/src/scale.ts', 'return 1 + M / Math.pow(2, N) / Math.max(1, fontPx);', 'return 1 + (M / Math.pow(2, N) - 1.5) / Math.max(1, fontPx);', /lineHeight\(.*expected/],
  ['SPACE-05', 'core/src/scale.ts', "const sectionCap = (density === 'editorial' ? M / 12 : N) * block;", 'const sectionCap = 100 * block;', /section cap breached/],
  ['GRID-01', 'core/src/scale.ts', 'Math.floor((containerWidthPx + safeGap) / (cardMinPx + safeGap))', 'Math.floor(containerWidthPx / cardMinPx)', /follows the printed equation/],
  ['GRID-02', tokens, '--panel-dialog-lg: ${LAYOUT_LIMITS.panelWidthCh.dialogLg}ch', '--panel-dialog-lg: 80ch', /--panel-dialog-lg.*actual 80ch/],
  ['COLOR-02', 'core/src/color.ts', '[300, 200, 100] as const', '[200, 300, 100] as const', /#00964c.*actual #94d2a4/],
  ['COLOR-05', 'core/src/color.ts', 'if (initialSigned > 0) return unchanged;', 'return unchanged;', /onAccent .* < 75/],
  ['LIGHT-01', 'core/src/glass.ts', 'return f0 + (1 - f0) * Math.pow(1 - cos, 5);', 'return f0 + (1 - f0) * Math.pow(1 - cos, 3);', /F\(45°\): document prints/],
  ['MOTION-01', 'core/src/motion.ts', 'return TAU_P + (T_DOHERTY - TAU_P) * (d / (d + 4 * M));', 'return TAU_P + (T_DOHERTY - TAU_P) * (d / (d + 2 * M));', /duration at d=60: doc says 160/],
  ['MOTION-04', 'core/src/motion.ts', 'return x * x * x * (x * (x * 6 - 15) + 10);', 'return x * x * (3 - 2 * x);', /C2 (velocity|accel) nonzero/],
  ['TOAST-01', toastSrc, 'export const ACTION_TOAST_TIMEOUT_MS = 7000;', 'export const ACTION_TOAST_TIMEOUT_MS = 4000;', /got 4000/],
  ['TIME-02', `${controlsDir}/Button.tsx`, '      const onset = setTimeout(() => {\n        setVisible(true);\n      }, holdMs);', '      const onset = setTimeout(() => {\n        setVisible(true);\n      }, 200);', /"kind":"add"[^}]*"elapsed":(?:[0-3]?\d{1,2})(?:\.\d+)?[,}]/],
  ['OVERLAY-02', overlaysHelpers, 'body.style.paddingRight = `${currentPadRight + scrollbarWidth}px`;', 'body.style.paddingRight = `${currentPadRight}px`;', /trailing padding equals/],
  ['A11Y-02', overlaysHelpers, ".filter((element) => element.dataset.variant !== 'destructive')", '.filter(() => true)', /destructive action must never take the initial focus/],
  ['INTL-02', formsHelpers, "return new Intl.DateTimeFormat(intlTag(locale), {\n    day: '2-digit',", "return new Intl.DateTimeFormat('en-US', {\n    day: '2-digit',", /May 10, 2026/],
  ['DENSITY-03', tokens, '.monolith-container {\n  --fluid-w: tan(atan2(100cqw, 1px));', '.monolith-container {\n  --fluid-w: tan(atan2(97cqw, 1px));', /editorial .*base.*actual /, true],
  ['SPACE-03', tokens, '--section-y: calc(var(--rhythm) * pow(var(--type-ratio), 3));\n  --space-section: min(var(--section-y), calc(3 * var(--rhythm)));\n${sharedLayoutStepsCss}', '--section-y: calc(var(--rhythm) * pow(var(--type-ratio), 2));\n  --space-section: min(var(--section-y), calc(3 * var(--rhythm)));\n${sharedLayoutStepsCss}', /dense .*section.*actual 23\.93/, true],
  ['STATE-02', tokens, '    border: var(--focus-ring-width) solid var(--accent-focus);\n    border-radius: calc(\n      ((var(--r, 16px) + var(--gamma) * var(--focus-ring-offset)) + var(--focus-ring-width)) * var(--corner-scale)\n    );', '    border: var(--focus-ring-width) solid var(--accent-focus);\n    transition: border-color 150ms linear;\n    border-radius: calc(\n      ((var(--r, 16px) + var(--gamma) * var(--focus-ring-offset)) + var(--focus-ring-width)) * var(--corner-scale)\n    );', /Zero-Ramp Focus Law|0\.15s/, true],
  ['STATE-05', `${controlsDir}/Button.tsx`, 'active:duration-0', 'active:duration-[80ms]', /press ms: 80\//, true],
  ['A11Y-08', 'ui/src/components/chart-shell.tsx', 'className="monolith-focusable-outline isolate relative w-full min-w-0 select-none"', 'className="monolith-focusable-outline isolate relative w-full min-w-0 select-none outline-none"', /Chart plot: expected visible >=2px focus ring/],
  ['A11Y-09', 'ui/src/components/wave2-core-forms/MultiSelect.tsx', 'aria-controls={isOpen ? listboxId : undefined}', 'aria-controls={listboxId}', /Broken ARIA IDREFs in closed state/],
  ['FORM-04', 'ui/src/components/wave2-core-forms/Field.tsx', 'const resolvedMatch = match !== undefined ? match : fieldInvalid ? true : undefined;', 'const resolvedMatch = match;', /must render \[data-slot="field-error"\]/],
  ['CHART-03', 'ui/src/components/wave7-data-visualization/helpers.ts', '  if (count === 0) return [];', "  if (count === 0) return [];\n  return labels.map((fullLabel, index) => ({ index, x: computePointX(index, count, xStart, xEnd, mode), displayLabel: fullLabel, fullLabel, truncated: false, textAnchor: 'middle' }));", /x-axis ticks overlap/],
  ['POINTER-01', 'core/src/projection.ts', 'export const HAND_FLOOR_MM = 9.6;', 'export const HAND_FLOOR_MM = 12;', /the floor is read from the document/, true],
  ['NAV-01', 'ui/src/components/wave4-navigation/FloatingNav.tsx', '  scrollThreshold = 48,', '  scrollThreshold = 32,', /still expanded at exactly 48 u/],
  ['DATA-01', 'ui/src/components/wave6-data-feedback/DataTable.tsx', "stickyHeader && 'sticky top-0 z-[var(--z-sticky)] bg-[var(--surface-2)]',", "stickyHeader && 'relative top-0 z-[var(--z-sticky)] bg-[var(--surface-2)]',", /must carry sticky/],
  ['DRAG-01', 'ui/src/components/wave6-data-feedback/ResizablePanel.tsx', 'const DEAD_ZONE_PX = M / 15;', 'const DEAD_ZONE_PX = 0;', /Values have same structure|deepStrictEqual|-4/],
  ['WEB-01', 'core/src/scale.ts', 'export const TOUCH_MIN_PX = 44;', 'export const TOUCH_MIN_PX = 48;', /the generated token must emit the documented floor|code publishes 48/],
];

const baselineTestFiles = [
  'packages/core/test/spec-boundaries.test.ts',
  'packages/core/test/density-adaptation-gate.test.ts',
  'packages/core/test/geometry-math.test.ts',
  'packages/core/test/spec-properties.test.ts',
  'packages/core/test/fresnel.test.ts',
  'packages/core/test/spec-conformance.test.ts',
  'packages/ui/test/composition-grid-gate.test.ts',
  'packages/ui/test/spec-consumers.test.ts',
  'packages/ui/test/state-matrix-gate.test.ts',
  'packages/ui/test/toast-timeout.test.ts',
  'packages/ui/test/loader-hysteresis.test.ts',
  'packages/ui/test/overlay-contract.test.ts',
  'packages/ui/test/i18n-locale-gate.test.ts',
  'packages/ui/test/focus-visibility.test.ts',
  'packages/ui/test/aria-and-overlay-trap.test.ts',
  'packages/ui/test/form-validation-paste.test.ts',
  'packages/ui/test/charts-accessibility-and-scales.test.ts',
  'packages/ui/test/animated-shell-radius.test.ts',
  'packages/ui/test/pointing-floor-gate.test.ts',
  'packages/ui/test/navigation-stacking-gate.test.ts',
  'packages/ui/test/data-content-gate.test.ts',
  'packages/ui/test/hit-area.test.ts',
];

function runAsync(cwd, cmd, args, { allowFailure = false, env = process.env } = {}) {
  return new Promise((resolveRun, reject) => {
    const chunks = [];
    const child = spawn(cmd, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error(`Timed out after 180s: ${cmd} ${args.join(' ')}`));
    }, 180000);
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      const output = Buffer.concat(chunks).toString('utf8');
      if (signal) {
        reject(new Error(`${cmd} ${args.join(' ')} killed by ${signal}\n${output}`));
        return;
      }
      if (code !== 0 && !(allowFailure && code === 1)) {
        reject(new Error(`${cmd} ${args.join(' ')} exited ${code}\n${output}`));
        return;
      }
      resolveRun(code ?? 0);
    });
  });
}

const SNAPSHOT_PATHS = ['packages/core/tokens', 'packages/core/dist', 'packages/ui/dist'];

function copySnapshot(srcRoot, dstRoot) {
  for (const rel of SNAPSHOT_PATHS) {
    const src = join(srcRoot, rel);
    const dst = join(dstRoot, rel);
    rmSync(dst, { recursive: true, force: true });
    if (existsSync(src)) {
      cpSync(src, dst, { recursive: true });
    }
  }
}

function createWorkerSandbox(workerDir, baseWork) {
  mkdirSync(workerDir, { recursive: true });
  for (const name of ['package.json', 'pnpm-workspace.yaml', 'pnpm-lock.yaml', 'tsconfig.base.json', 'packages', 'scripts']) {
    cpSync(join(baseWork, name), join(workerDir, name), {
      recursive: true,
      filter: (path) => !['node_modules', '.vite'].includes(basename(path)),
    });
  }
  symlinkSync(join(baseWork, 'docs'), join(workerDir, 'docs'), 'dir');

  // Share immutable pnpm store via symlinks while keeping `@mozole/monolith-core` local to this worker.
  const workerNodeModules = join(workerDir, 'node_modules');
  mkdirSync(workerNodeModules, { recursive: true });
  const baseNodeModules = join(baseWork, 'node_modules');
  for (const entry of readdirSync(baseNodeModules)) {
    if (entry === '@mozole' || entry.startsWith('.pnpm-task-run-state')) continue;
    symlinkSync(join(baseNodeModules, entry), join(workerNodeModules, entry));
  }
  mkdirSync(join(workerNodeModules, '@mozole'), { recursive: true });
  symlinkSync('../../packages/core', join(workerNodeModules, '@mozole/monolith-core'), 'dir');

  const uiNodeModules = join(baseWork, 'packages/ui/node_modules');
  if (existsSync(uiNodeModules)) {
    cpSync(uiNodeModules, join(workerDir, 'packages/ui/node_modules'), {
      recursive: true,
      verbatimSymlinks: true,
    });
  }
}

const out = join(root, 'test-results');
mkdirSync(out, { recursive: true });
const documents = documentControls();
console.log(`Document controls: ${documents.filter(m => m.detected).length}/${documents.length}`);
let code = [];
if (!process.argv.includes('--docs-only')) {
  const work = mkdtempSync(join(out, 'mutation-'));
  const workerDirs = [];
  const sharedBrowser = await startSharedBrowserServer();
  const sharedEnv = {
    ...process.env,
    MONOLITH_BROWSER_WS_ENDPOINT: sharedBrowser.wsEndpoint,
  };
  try {
    // Reuse installed node_modules via symlinks when offline pnpm store cache is unavailable,
    // keeping `@mozole/monolith-core` pointed at this isolated sandbox's own `packages/core`.
    for (const name of ['package.json', 'pnpm-workspace.yaml', 'pnpm-lock.yaml', 'tsconfig.base.json', 'packages', 'scripts', 'docs']) {
      cpSync(join(root, name), join(work, name), { recursive: true, filter: path => !['node_modules', 'dist', 'tokens', '.vite'].includes(basename(path)) });
    }
    const workNodeModules = join(work, 'node_modules');
    mkdirSync(workNodeModules, { recursive: true });
    const rootNodeModules = join(root, 'node_modules');
    for (const entry of readdirSync(rootNodeModules)) {
      if (entry === '@mozole' || entry.startsWith('.pnpm-task-run-state')) continue;
      symlinkSync(join(rootNodeModules, entry), join(workNodeModules, entry));
    }
    mkdirSync(join(workNodeModules, '@mozole'), { recursive: true });
    symlinkSync('../../packages/core', join(workNodeModules, '@mozole/monolith-core'), 'dir');
    const rootUiNodeModules = join(root, 'packages/ui/node_modules');
    if (existsSync(rootUiNodeModules)) {
      cpSync(rootUiNodeModules, join(work, 'packages/ui/node_modules'), {
        recursive: true,
        verbatimSymlinks: true,
      });
    }
    const build = (dir) => runAsync(dir, 'pnpm', ['run', 'build:packages'], { env: sharedEnv });
    await build(work);

    const snapshotDir = join(work, '.dist-snapshot');
    copySnapshot(work, snapshotDir);

    async function observe(dir, ids, tests, concurrency) {
      const report = join(dir, 'test-results/spec.json');
      rmSync(report, { force: true });
      await runAsync(
        dir,
        process.execPath,
        [
          '--import',
          './packages/ui/test/tsx-loader.mjs',
          '--test',
          `--test-concurrency=${concurrency}`,
          '--test-reporter=./scripts/spec/reporter.mjs',
          `--test-name-pattern=\\[(${ids.join('|')})\\]`,
          ...tests,
        ],
        { allowFailure: true, env: sharedEnv },
      );
      const { results, regressions } = JSON.parse(readFileSync(report, 'utf8'));
      assert.deepEqual(regressions, [], 'unrelated errors invalidate mutation evidence');
      return results.filter(r => ids.includes(r.id));
    }

    const baselineConcurrency = process.env.CI
      ? 1
      : Math.min(4, Math.max(1, Math.floor(availableParallelism() / 2)));
    const base = await observe(work, cases.map(c => c[0]), baselineTestFiles, baselineConcurrency);

    const envWorkers = Number(process.env.MONOLITH_MUTATION_CONCURRENCY);
    const workerCount =
      Number.isFinite(envWorkers) && envWorkers > 0
        ? Math.min(cases.length, Math.trunc(envWorkers))
        : Math.min(cases.length, Math.max(1, Math.min(4, availableParallelism())));

    for (let i = 0; i < workerCount; i += 1) {
      const workerDir = mkdtempSync(join(out, `mutation-w${i}-`));
      workerDirs.push(workerDir);
      createWorkerSandbox(workerDir, work);
    }

    const orderedResults = new Array(cases.length);
    let nextCaseIndex = 0;

    await Promise.all(
      workerDirs.map(async (workerDir) => {
        for (;;) {
          const idx = nextCaseIndex;
          if (idx >= cases.length) return;
          nextCaseIndex += 1;

          const [id, path, from, to, signal, rebuild] = cases[idx];
          const baseline = base.find(r => r.id === id);
          assert.ok(baseline && baseline.status === 'PASS', `${id}: baseline must PASS (got ${baseline?.status ?? 'missing'})`);
          const file = join(workerDir, 'packages', path);
          const original = readFileSync(file, 'utf8');
          assert.equal(original.split(from).length, 2, `${id}: stale or ambiguous control`);
          writeFileSync(file, original.replace(from, to));
          try {
            if (rebuild) await build(workerDir);
            const [after] = await observe(workerDir, [id], [baseline.file], 1);
            const detected = after.status === 'FAIL' && signal.test(after.detail) && !signal.test(baseline.detail ?? '');
            const entry = {
              id,
              before: baseline.status,
              after: after.status,
              detected,
              evidence: after.detail?.split('\n')[0],
              baseline: baseline.detail?.split('\n')[0],
            };
            orderedResults[idx] = entry;
            console.log(`${id}: ${baseline.status} → ${after.status} ${detected ? 'detected' : 'INCONCLUSIVE'} ${entry.evidence ?? ''}`);
          } finally {
            writeFileSync(file, original);
            if (rebuild) copySnapshot(snapshotDir, workerDir);
          }
        }
      }),
    );

    code = orderedResults;
  } finally {
    await sharedBrowser.close();
    for (const workerDir of workerDirs) {
      rmSync(workerDir, { recursive: true, force: true });
    }
    rmSync(work, { recursive: true, force: true });
  }
  console.log(`Implementation controls: ${code.filter(m => m.detected).length}/${cases.length}`);
}
writeFileSync(join(out, 'spec-mutations.json'), JSON.stringify({ documents, code }, null, 2) + '\n');
const escapes = [...documents, ...code].filter(m => !m.detected);
if (escapes.length) { console.error(escapes); process.exitCode = 1; }
