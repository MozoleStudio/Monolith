import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { T_DOHERTY } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

/**
 * Loader hysteresis and the pending state.
 *
 * `docs/04-human/time-and-feedback.md` (Anti-Flicker Hysteresis) makes both sides of the loader
 * temporal: a `Spinner` MUST NOT mount until the request has stayed unresolved past
 * `T_Doherty = 400 ms`, and once it has been painted it MUST stay for at least `400 ms`, so a
 * fast action never strobes an indicator.
 *
 * `docs/05-communication/states-and-affordances.md` (Canonical State Matrix) keeps `Pending` and
 * `Disabled` orthogonal: pending retains the footprint, the boundary and the elevation and only
 * suppresses duplicate triggers, while disabled attenuates opacity and settles flat to the ground.
 * Collapsing the two into one `disabled` attribute therefore erases elevation and lies about the
 * affordance. These specs mount both controls in Chromium and read the real DOM timeline, so a fix
 * that only shortens a CSS transition, or that keeps `disabled={loading}`, stays red.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const tokensCssPath = resolve(repoRoot, 'packages/core/tokens/monolith.css');

/** Doherty threshold imported from `@mozole/monolith-core` (`T_DOHERTY`). */
const T_DOHERTY_MS = T_DOHERTY;

/**
 * Anything that reads as a busy indicator: the component loaders (regardless of their slot name),
 * the shared `Spinner`, or any spinning element the current implementation may fall back to.
 */
const LOADER_SELECTOR = '[data-slot$="-loader"], [data-slot="spinner"], .animate-spin';

const HARNESS_TSX = `
import React, { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from './src/components/wave1-surfaces-actions/Button.tsx';
import { IconButton } from './src/components/wave1-surfaces-actions/IconButton.tsx';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';

let loading = false;
let clicks = 0;
const listeners = new Set();

function subscribe(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

window.__setLoading = (next) => {
  if (next) window.__requested = performance.now();
  loading = next;
  for (const notify of listeners) notify();
};
window.__readClicks = () => clicks;
window.__now = () => performance.now();

function ProbeApp() {
  const busy = useSyncExternalStore(subscribe, () => loading, () => loading);

  return React.createElement(
    MonolithProvider,
    { theme: 'dark', density: 'editorial' },
    React.createElement(
      'div',
      { style: { padding: '24px' } },
      React.createElement(
        Button,
        {
          'data-testid': 'button-probe',
          variant: 'primary',
          size: 'md',
          loading: busy,
          onClick: () => {
            clicks += 1;
          },
        },
        'Save changes',
      ),
      React.createElement(
        IconButton,
        {
          'data-testid': 'icon-probe',
          'aria-label': 'Refresh',
          variant: 'primary',
          size: 'md',
          loading: busy,
          onClick: () => {
            clicks += 1;
          },
        },
        React.createElement('span', null, 'R'),
      ),
      React.createElement(
        Button,
        {
          'data-testid': 'fixed-disabled-probe',
          variant: 'primary',
          size: 'md',
          disabled: true,
        },
        'Locked',
      ),
    ),
  );
}

window.__loaderEvents = [];
const observeTarget = document.getElementById('root');
new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType === 1 && node.matches && node.matches('${LOADER_SELECTOR}')) {
        const id = node.closest('[data-testid]')?.dataset.testid;
        const now = performance.now();
        window.__loaderEvents.push({ kind: 'add', id, at: now, elapsed: now - window.__requested });
        requestAnimationFrame((at) => {
          if (node.checkVisibility({ opacityProperty: true })) {
            window.__loaderEvents.push({ kind: 'paint', id, at });
          }
        });
      }
    }
    for (const node of record.removedNodes) {
      if (node.nodeType === 1 && node.matches && node.matches('${LOADER_SELECTOR}')) {
        const id = record.target.closest('[data-testid]')?.dataset.testid;
        requestAnimationFrame(at => window.__loaderEvents.push({ kind: 'remove', id, at }));
      }
    }
  }
}).observe(observeTarget, { childList: true, subtree: true });

createRoot(observeTarget).render(React.createElement(ProbeApp));
`;

/**
 * Scaffolding only: the compiled Tailwind utility layer is a build artifact, so this restores the
 * utilities these specs read back from `getComputedStyle` — the variant elevation, the pending
 * footprint lock (content stays in flow, the indicator is taken out of it), the disabled
 * attenuation and the pending pointer lock. The assertions never read this stylesheet; they read
 * whether the control still carries the rest-state elevation and geometry or has fallen into the
 * disabled branch.
 */
const HARNESS_CSS = `
html, body { margin: 0; background: #000; color: #fff; font: 14px system-ui, sans-serif; }
[data-slot="button"], [data-slot="icon-button"] { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
[class~="shrink-0"] { flex-shrink: 0; }
[class~="inline-flex"] { display: inline-flex; align-items: center; }
[class~="justify-center"] { justify-content: center; }
[class~="gap-[inherit]"] { gap: inherit; }
[class~="relative"] { position: relative; }
[class~="absolute"] { position: absolute; }
[class~="inset-0"] { inset: 0; }
[class~="m-auto"] { margin: auto; }
[class~="size-3"] { width: 12px; height: 12px; }
[class~="size-4"] { width: 16px; height: 16px; }
[class~="opacity-0"] { opacity: 0; }
[class~="shadow-[var(--shadow-1)]"] { box-shadow: var(--shadow-1); }
[class~="pointer-events-none"] { pointer-events: none; }
[data-slot="button"]:disabled, [data-slot="icon-button"]:disabled { box-shadow: none; opacity: 0.35; }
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
      sourcefile: 'loader-hysteresis-harness.tsx',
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
  <title>Monolith loader hysteresis harness</title>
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
    browser = await acquireBrowser({ isolated: true });
  } catch (error) {
    // A missing Chromium is an environment gap, not a conformance result; report it as a skip so
    // `pnpm test` stays runnable on machines that only install the unit-test dependency set.
    skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
    return;
  }
  page = await browser.newPage({ viewport: { width: 900, height: 600 } });
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolveClose) => server!.close(() => resolveClose()));
  }
});

interface LoaderEvent {
  kind: 'add' | 'paint' | 'remove';
  id: string;
  /** Monotonic document-origin timestamp (`performance.now()` / `requestAnimationFrame` timestamp). */
  at: number;
  /** Elapsed ms since `window.__setLoading(true)` (recorded on `add`). */
  elapsed?: number;
}

interface ProbeSnapshot {
  disabledAttr: string | null;
  ariaDisabled: string | null;
  ariaBusy: string | null;
  pendingAttr: string | null;
  boxShadow: string;
  opacity: string;
  pointerEvents: string;
  width: number;
  height: number;
  inlineHeight: string;
}

async function openHarness(): Promise<Page> {
  assert.ok(page, 'Harness page is not available');
  await page.goto(harnessUrl, { waitUntil: 'load' });
  await page.waitForSelector('[data-testid="button-probe"]');
  return page;
}

/** Lets React commit and the browser paint before the DOM is inspected. */
async function settleFrames(target: Page): Promise<void> {
  await target.evaluate(
    () =>
      new Promise<void>((done) => {
        requestAnimationFrame(() => requestAnimationFrame(() => done()));
      }),
  );
}

async function setLoading(target: Page, next: boolean): Promise<void> {
  await target.evaluate((value) => {
    (window as unknown as { __setLoading: (v: boolean) => void }).__setLoading(value);
  }, next);
  await settleFrames(target);
}

async function countLoaders(target: Page, testId: string): Promise<number> {
  return target.evaluate(
    ({ id, selector }) =>
      document.querySelectorAll(`[data-testid="${id}"] :is(${selector})`).length,
    { id: testId, selector: LOADER_SELECTOR },
  );
}

/**
 * A spinner that is mounted but sits under a faded ancestor is invisible to the user. The DOM
 * presence assertions above cannot see that: `opacity: 0` on a parent still leaves the node in
 * place. This probe multiplies the computed opacity of every ancestor up to the control, so a
 * loader inside the faded label row reads as unpainted.
 */
async function loaderOpacity(target: Page, testId: string): Promise<number> {
  return target.evaluate(
    ({ id, selector }) => {
      const host = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
      const loader = host?.querySelector<HTMLElement>(selector);
      if (!host || !loader) return -1;
      let opacity = 1;
      let node: HTMLElement | null = loader;
      while (node) {
        opacity *= Number.parseFloat(getComputedStyle(node).opacity || '1');
        if (node === host) break;
        node = node.parentElement;
      }
      return Number.isFinite(opacity) ? opacity : -1;
    },
    { id: testId, selector: LOADER_SELECTOR },
  );
}

async function readLoaderEvents(target: Page): Promise<LoaderEvent[]> {
  return target.evaluate(
    () => (window as unknown as { __loaderEvents: LoaderEvent[] }).__loaderEvents.slice(),
  );
}

async function readProbe(target: Page, testId: string): Promise<ProbeSnapshot> {
  return target.evaluate((id) => {
    const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!el) throw new Error(`Missing probe ${id}`);
    const computed = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      disabledAttr: el.getAttribute('disabled'),
      ariaDisabled: el.getAttribute('aria-disabled'),
      ariaBusy: el.getAttribute('aria-busy'),
      pendingAttr: el.getAttribute('data-pending'),
      boxShadow: computed.boxShadow,
      opacity: computed.opacity,
      pointerEvents: computed.pointerEvents,
      width: Math.round(rect.width * 100) / 100,
      height: Math.round(rect.height * 100) / 100,
      inlineHeight: el.style.height,
    };
  }, testId);
}

async function readClicks(target: Page): Promise<number> {
  return target.evaluate(() => (window as unknown as { __readClicks: () => number }).__readClicks());
}

/** Clicks the centre of a probe without Playwright's actionability retries (pointer-events: none). */
async function clickProbe(target: Page, testId: string): Promise<void> {
  const box = await target.locator(`[data-testid="${testId}"]`).boundingBox();
  assert.ok(box, `No bounding box for ${testId}`);
  await target.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await target.waitForTimeout(50);
}

/** Keyboard activation, which `pointer-events` never reaches. */
async function pressEnter(target: Page, testId: string): Promise<void> {
  await target.focus(`[data-testid="${testId}"]`);
  await target.keyboard.press('Enter');
  await target.waitForTimeout(50);
}

describe('Loader hysteresis and the pending state', () => {
  it('[TIME-02] withholds the spinner until the request outlives the 400 ms Doherty threshold', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness();
    await setLoading(harness, true);

    assert.equal(
      await countLoaders(harness, 'button-probe'),
      0,
      'Button must not mount a spinner in the same render as loading=true',
    );
    assert.equal(
      await countLoaders(harness, 'icon-probe'),
      0,
      'IconButton must not mount a spinner in the same render as loading=true',
    );

    await harness.waitForTimeout(T_DOHERTY_MS + 60);
    const starts = (await readLoaderEvents(harness)).filter(event => event.kind === 'add');
    assert.ok(
      starts.length >= 2 && starts.every(event => event.elapsed !== undefined && event.elapsed >= T_DOHERTY_MS),
      JSON.stringify(starts),
    );

    assert.equal(
      await countLoaders(harness, 'button-probe'),
      1,
      'Button must show the spinner once loading has passed 400 ms',
    );
    assert.equal(
      await countLoaders(harness, 'icon-probe'),
      1,
      'IconButton must show the spinner once loading has passed 400 ms',
    );
  });

  it('paints the spinner it mounts: no faded ancestor may swallow it', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness();
    await setLoading(harness, true);
    await harness.waitForFunction(
      (selector) => document.querySelector(`[data-testid="button-probe"] :is(${selector})`) !== null,
      LOADER_SELECTOR,
      { timeout: 4000, polling: 20 },
    );

    for (const id of ['button-probe', 'icon-probe']) {
      const opacity = await loaderOpacity(harness, id);
      assert.ok(
        opacity > 0.99,
        `${id}: the mounted spinner must be painted, not inherited into an opacity-0 ancestor (effective opacity ${opacity})`,
      );
    }
  });

  it('never paints a spinner for work that finishes inside the onset delay', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness();
    await setLoading(harness, true);
    await harness.waitForTimeout(100);
    assert.equal(await countLoaders(harness, 'button-probe'), 0, 'No spinner at 100 ms');
    await setLoading(harness, false);

    await harness.waitForTimeout(T_DOHERTY_MS + 200);

    assert.deepEqual(
      await readLoaderEvents(harness),
      [],
      'A 100 ms job must not add (or flash) a loader at any point',
    );
    assert.equal(await countLoaders(harness, 'button-probe'), 0);
    assert.equal(await countLoaders(harness, 'icon-probe'), 0);
  });

  it('[TIME-03] keeps a visible spinner for the full 400 ms even when the work ends early', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await browser!.newPage();
    t.after(() => harness.close());
    await harness.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await harness.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
    await harness.goto(harnessUrl);
    await harness.waitForSelector('[data-testid="button-probe"]', { timeout: 3000 });
    const request = (next: boolean) => harness.evaluate(value => {
      (window as unknown as { __setLoading: (v: boolean) => void }).__setLoading(value);
    }, next);
    // Separate timer expiry from the first paint opportunity by a busy frame. A hold
    // counted from scheduling instead of visibility will expire one frame too soon.
    await harness.clock.runFor(1);
    await request(true);
    await harness.clock.runFor(T_DOHERTY_MS);
    await harness.waitForSelector('[data-slot="button-loader"]', { state: 'attached', timeout: 3000 });
    await harness.clock.fastForward(80);
    await harness.clock.runFor(100);
    await request(false);

    assert.equal(
      await countLoaders(harness, 'button-probe'),
      1,
      'The spinner must survive a completion that lands 100 ms after it became visible',
    );

    const heldAfterFinish = await harness.evaluate(() => {
      const read = (id: string, loaderSlot: string) => {
        const button = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
        const loader = button?.querySelector<HTMLElement>(`[data-slot="${loaderSlot}"]`);
        return {
          ariaBusy: button?.getAttribute('aria-busy') ?? null,
          pending: button?.getAttribute('data-pending') ?? null,
          animating: loader?.classList.contains('animate-spin') ?? false,
        };
      };
      return {
        button: read('button-probe', 'button-loader'),
        icon: read('icon-probe', 'icon-button-loader'),
      };
    });
    assert.equal(heldAfterFinish.button.ariaBusy, null, 'work completion must clear aria-busy immediately');
    assert.equal(heldAfterFinish.button.pending, null, 'work completion must clear data-pending immediately');
    assert.equal(heldAfterFinish.button.animating, false, 'held loader must stop animating once work completes');
    assert.equal(heldAfterFinish.icon.ariaBusy, null, 'IconButton completion must clear aria-busy immediately');
    assert.equal(heldAfterFinish.icon.pending, null, 'IconButton completion must clear data-pending immediately');
    assert.equal(heldAfterFinish.icon.animating, false, 'IconButton held loader must stop animating once work completes');

    await harness.clock.runFor(T_DOHERTY_MS + 300);
    const events = (await readLoaderEvents(harness)).filter(e => e.id === 'button-probe');
    const shown = events.find((event) => event.kind === 'paint');
    const removed = events.find((event) => event.kind === 'remove');
    assert.ok(shown, 'Expected a visible spinner frame');
    assert.ok(removed, 'Expected the spinner to be removed from the DOM');
    const visibleMs = removed.at - shown.at;
    assert.ok(
      visibleMs >= T_DOHERTY_MS,
      `Minimum visible hold must reach 400 ms, measured ${visibleMs.toFixed(1)} ms`,
    );
    assert.ok(
      visibleMs <= T_DOHERTY_MS + 300,
      `Minimum visible hold must not linger far past 400 ms, measured ${visibleMs.toFixed(1)} ms`,
    );
  });

  it('holds the pending footprint and elevation without ever setting disabled', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness();
    const restButton = await readProbe(harness, 'button-probe');
    const restIcon = await readProbe(harness, 'icon-probe');
    assert.notEqual(restButton.boxShadow, 'none', 'Rest state must carry the variant elevation');
    assert.notEqual(restIcon.boxShadow, 'none', 'Rest state must carry the variant elevation');
    assert.equal(restButton.disabledAttr, null, 'loading=false must not set disabled');
    assert.equal(restButton.pointerEvents, 'auto');

    await clickProbe(harness, 'button-probe');
    assert.equal(await readClicks(harness), 1, 'At rest the control must still receive clicks');
    await pressEnter(harness, 'button-probe');
    assert.equal(await readClicks(harness), 2, 'At rest the control must still activate from the keyboard');

    await setLoading(harness, true);
    await harness.waitForTimeout(T_DOHERTY_MS + 60);

    const pending = await readProbe(harness, 'button-probe');
    const pendingIcon = await readProbe(harness, 'icon-probe');

    assert.equal(pending.disabledAttr, null, 'Pending must not collapse into the disabled attribute');
    assert.equal(pendingIcon.disabledAttr, null, 'Pending must not collapse into the disabled attribute');
    assert.equal(pending.ariaDisabled, 'true', 'Pending must announce aria-disabled');
    assert.equal(pendingIcon.ariaDisabled, 'true', 'Pending must announce aria-disabled');
    assert.equal(pending.ariaBusy, 'true', 'Pending must announce aria-busy');
    assert.equal(pending.pendingAttr, 'true', 'Pending must be exposed as data-pending');

    assert.equal(
      pending.boxShadow,
      restButton.boxShadow,
      'Pending must keep the rest-state box-shadow',
    );
    assert.equal(
      pendingIcon.boxShadow,
      restIcon.boxShadow,
      'Pending must keep the rest-state box-shadow',
    );
    assert.equal(pending.opacity, restButton.opacity, 'Pending must not attenuate opacity');

    assert.equal(pending.width, restButton.width, 'Pending must not change the control width');
    assert.equal(pending.height, restButton.height, 'Pending must not change the control height');
    assert.equal(pending.inlineHeight, restButton.inlineHeight, 'Pending must keep the inline height');
    assert.equal(pendingIcon.width, restIcon.width, 'Pending must not change the control width');
    assert.equal(pendingIcon.height, restIcon.height, 'Pending must not change the control height');

    assert.equal(pending.pointerEvents, 'none', 'Pending must lock interaction with pointer-events');

    await clickProbe(harness, 'button-probe');
    assert.equal(await readClicks(harness), 2, 'A pending control must suppress duplicate pointer triggers');
    await pressEnter(harness, 'button-probe');
    assert.equal(await readClicks(harness), 2, 'A pending control must suppress duplicate keyboard triggers');

    // A genuinely disabled control still owns the attribute and the flat, attenuated branch.
    const fixedDisabled = await readProbe(harness, 'fixed-disabled-probe');
    assert.notEqual(fixedDisabled.disabledAttr, null, 'disabled must still set the disabled attribute');
    assert.equal(fixedDisabled.boxShadow, 'none', 'disabled must settle flat to the ground');
  });
});
