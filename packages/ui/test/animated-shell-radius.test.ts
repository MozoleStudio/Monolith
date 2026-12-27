import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * A shell whose height animates open or closed resolves its radius against the settled height
 * (`docs/02-mathematics/geometry-and-continuity.md`, Layout-Space Measurement Invariance), so
 * corners and interior padding converge within a few frames and then stay constant instead of drifting.
 *
 * Computed-radius continuity is judged against the browser's own transition model, not per
 * rAF sample. (A computed style read inside rAF is not presented paint; the claim is about the
 * timing model the browser interpolates, sampled at rAF.) Under load no frame may be presented
 * for tens of milliseconds while the timeline still advances, so a per-sample step bound
 * confuses frame starvation with a teleport (7.5-9.1px of 10.71px under CPU throttling, targets
 * constant). Samples carry the WAAPI-derived radius (`getComputedTiming().progress` is the
 * eased progress); the computed value must match it, densely sampled.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger, MonolithProvider, TreeView } from './src/index.ts';
const items = [
  { id: 'root', label: 'monolith', children: [
    { id: 'a', label: 'packages', children: [
      { id: 'a1', label: 'core' }, { id: 'a2', label: 'ui' }, { id: 'a3', label: 'docs' }, { id: 'a4', label: 'scripts' },
    ] },
    { id: 'b', label: 'README.md' },
  ] },
];
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div style={{ padding: 24, width: 360, display: 'grid', gap: 24 }}>
      <TreeView ariaLabel="tree" items={items} defaultExpandedIds={['root']} />
      <Accordion defaultValue={[]}>
        <AccordionItem value="one"><AccordionTrigger>One</AccordionTrigger><AccordionPanel>Body one with several words that wrap onto more than a single line of text.</AccordionPanel></AccordionItem>
        <AccordionItem value="two"><AccordionTrigger>Two</AccordionTrigger><AccordionPanel>Body two.</AccordionPanel></AccordionItem>
      </Accordion>
    </div>
  </MonolithProvider>,
);
`;

interface RadiusSample {
  /** `performance.now()` stamp (settle-window logic only). */
  t: number;
  /** Animation-timeline stamp (ms). */
  tl: number;
  /** Computed `borderTopLeftRadius` read in rAF — not presented paint. */
  computed: number;
  /** WAAPI eased model radius; null when no radius transition is running. */
  model: number | null;
  durMs: number;
  curMs: number;
  /** Resolved target key (`--r|padding`). */
  key: string;
}

/** Records the shell's resolved corner radius and padding every frame while an action runs. */
const SETTLE_MS = 120;

async function waitForSettledShell(page: Page, shellSelector: string): Promise<void> {
  await page.waitForFunction((sel) => {
    const shell = document.querySelector<HTMLElement>(sel);
    return Boolean(shell) && shell!.getAnimations({ subtree: true }).length === 0;
  }, shellSelector);
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
}

async function sampleShell(page: Page, shellSelector: string, act: () => Promise<void>) {
  await waitForSettledShell(page, shellSelector);
  await page.evaluate((sel) => {
    const shell = document.querySelector(sel) as HTMLElement;
    const samples: RadiusSample[] = [];
    const w = window as unknown as { __samples: RadiusSample[]; __stop: boolean; __startedAt: number };
    w.__samples = samples;
    w.__stop = false;
    (window as unknown as { __startedAt: number }).__startedAt = performance.now();
    const tick = () => {
      const cs = getComputedStyle(shell);
      // The resolved targets (inline) must settle; the computed radius may glide to them.
      // The browser's own eased model for the shell's border-radius transition (longhand entry).
      let model: number | null = null;
      let durMs = 0;
      let curMs = 0;
      for (const anim of shell.getAnimations()) {
        if (typeof CSSTransition === 'undefined' || !(anim instanceof CSSTransition)) continue;
        if (anim.transitionProperty !== 'border-top-left-radius') continue;
        const eff = anim.effect as KeyframeEffect | null;
        if (!eff || eff.target !== shell) continue;
        const kfs = eff.getKeyframes() as unknown as Array<Record<string, unknown>>;
        const from = Number.parseFloat(String(kfs[0]?.borderTopLeftRadius ?? ''));
        const to = Number.parseFloat(String(kfs[kfs.length - 1]?.borderTopLeftRadius ?? ''));
        const timing = eff.getComputedTiming();
        if (!Number.isFinite(from) || !Number.isFinite(to) || typeof timing.progress !== 'number') continue;
        model = from + (to - from) * timing.progress;
        durMs = Number(timing.duration ?? 0);
        curMs = typeof anim.currentTime === 'number' ? anim.currentTime : 0;
      }
      samples.push({
        t: performance.now(),
        tl: typeof document.timeline.currentTime === 'number' ? document.timeline.currentTime : performance.now(),
        computed: Number.parseFloat(cs.borderTopLeftRadius),
        model,
        durMs,
        curMs,
        key: `${shell.style.getPropertyValue('--r')}|${shell.style.padding}`,
      });
      if (!w.__stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, shellSelector);
  await act();
  await page.waitForFunction(
    (sel) => {
      const shell = document.querySelector<HTMLElement>(sel);
      const samples = (window as unknown as { __samples?: RadiusSample[] }).__samples ?? [];
      const startedAt = (window as unknown as { __startedAt?: number }).__startedAt ?? 0;
      if (!shell) return false;
      return (
        shell.getAnimations({ subtree: true }).length === 0 &&
        samples.length > 12 &&
        performance.now() - startedAt >= 600
      );
    },
    shellSelector,
  );
  await page.evaluate(
    () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  return page.evaluate((SETTLE_MS) => {
    const w = window as unknown as { __samples: RadiusSample[]; __stop: boolean };
    w.__stop = true;
    const samples = w.__samples;
    let firstChange = -1;
    let lateChanges = 0;
    for (let i = 1; i < samples.length; i++) {
      if (samples[i]!.key === samples[i - 1]!.key) continue;
      if (firstChange < 0) firstChange = samples[i]!.t;
      // Feedback between radius and shell padding may take a few frames to converge; after that the
      // geometry must stay put until the motion ends.
      else if (samples[i]!.t - firstChange > SETTLE_MS) lateChanges++;
    }
    let maxStep = 0;
    for (let i = 1; i < samples.length; i++) maxStep = Math.max(maxStep, Math.abs(samples[i]!.computed - samples[i - 1]!.computed));
    const total = Math.abs(samples[samples.length - 1]!.computed - samples[0]!.computed);
    return {
      maxStep, total,
      distinctRadii: new Set(samples.map((s) => s.computed.toFixed(1))).size,
      changes: lateChanges,
      distinct: new Set(samples.map((s) => s.key)).size,
      frames: samples.length,
      uniq: [...new Set(samples.map((s) => s.key))],
      samples,
    };
  }, SETTLE_MS);
}

/**
 * Keyframe endpoints are 2dp strings, so each model endpoint carries at most 0.005px of
 * rounding; 0.02px covers both endpoints plus float interpolation. (Computed radii
 * themselves are reported at higher precision and need no allowance.)
 */
const EPS_PX = 0.02;

/**
 * Violations are computed-radius motion the transition model cannot explain — deviation from the WAAPI
 * model, movement with no transition on either side, or a transition vanishing before its end
 * (50ms slop: timeline stamps quantize to frame begins) — plus sparse transit sampling (fewer
 * than 3 samples strictly inside the transit, or an animation-time gap over 60% of the duration,
 * where a teleport could hide between samples). Sparse sampling fails; it never passes silently.
 */
function findRadiusViolations(samples: RadiusSample[]): string[] {
  const violations: string[] = [];
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i]!;
    const p = samples[i - 1]!;
    const step = Math.abs(s.computed - p.computed);
    if (s.model !== null && Math.abs(s.computed - s.model) > EPS_PX) {
      violations.push(`sample ${i}: computed ${s.computed.toFixed(2)}px deviates from transition model ${s.model.toFixed(2)}px`);
    } else if (s.model === null && p.model === null && step > EPS_PX) {
      violations.push(`sample ${i}: corner moved ${step.toFixed(2)}px with no transition covering it`);
    } else if (s.model === null && p.model !== null && step > EPS_PX && p.durMs > 0 && p.curMs + Math.max(0, s.tl - p.tl) < p.durMs - 50) {
      violations.push(`sample ${i}: radius transition vanished before its end`);
    }
  }
  if (samples.length >= 2) {
    const first = samples[0]!.computed;
    const last = samples[samples.length - 1]!.computed;
    if (Math.abs(last - first) > 2) {
      const eps = 0.05;
      const intermediates = samples.filter((s) => s.computed > Math.min(first, last) + eps && s.computed < Math.max(first, last) - eps).length;
      const start = samples.findIndex((s) => s.key !== samples[0]!.key);
      let end = samples.length - 1;
      while (end > Math.max(start, 0) && Math.abs(samples[end]!.computed - last) <= eps) end--;
      const durationMs = start >= 0 ? samples[start]!.durMs : 0;
      let maxGapTl = 0;
      if (start >= 0 && end >= start) {
        for (let i = Math.max(1, start); i <= end; i++) maxGapTl = Math.max(maxGapTl, Math.max(0, samples[i]!.tl - samples[i - 1]!.tl));
      }
      if (intermediates < 3) violations.push(`only ${intermediates} samples inside the transit`);
      if (!(durationMs > 0) || maxGapTl > durationMs * 0.6) violations.push(`sampling gap ${maxGapTl.toFixed(1)}ms exceeds 60% of ${durationMs}ms transition`);
    }
  }
  return violations;
}

describe('Animated-height shells keep a settled radius', { concurrency: 2 }, () => {
  let browser: Browser;
  let harness: MountedHarness;
  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function open() {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    const page = await context.newPage();
    await page.goto(harness.baseUrl, { waitUntil: 'load' });
    await page.waitForSelector('[data-slot="tree-view"]');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => {
      const tree = document.querySelector<HTMLElement>('[data-slot="tree-view"]');
      const acc = document.querySelector<HTMLElement>('[data-slot="accordion"]');
      if (!tree || !acc) return false;
      if (!tree.style.getPropertyValue('--r') || !acc.style.getPropertyValue('--r')) return false;
      return (
        tree.getAnimations({ subtree: true }).length === 0 &&
        acc.getAnimations({ subtree: true }).length === 0
      );
    });
    await page.evaluate(
      () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
    return { page, context };
  }

  it('TreeView radius and padding stay constant after settling while rows expand and collapse', async () => {
    const { page, context } = await open();
    try {
      const branch = page.locator('[role="treeitem"][aria-level="2"]').first();
      await branch.hover();
      const expand = await sampleShell(page, '[data-slot="tree-view"]', async () => {
        await page.evaluate(() => {
          const item = document.querySelector<HTMLElement>('[role="treeitem"][aria-level="2"]');
          item?.click();
        });
      });
      assert.ok(expand.frames > 10, 'must sample the animation');
      assert.ok(expand.total > 2, 'expanding must change the computed corner');
      const expandViolations = findRadiusViolations(expand.samples);
      assert.deepEqual(
        expandViolations,
        [],
        `corner teleported in animation time (max sampled step ${expand.maxStep}px of ${expand.total}px): ${expandViolations.join('; ')}`,
      );
      assert.ok(expand.distinctRadii >= 4, 'corner must pass through intermediate radii');
      assert.ok(expand.changes === 0, `expanding changed shell geometry ${expand.changes} times after settling`);
      const collapse = await sampleShell(page, '[data-slot="tree-view"]', async () => {
        await page.evaluate(() => {
          const item = document.querySelector<HTMLElement>('[role="treeitem"][aria-level="2"]');
          item?.click();
        });
      });
      assert.ok(collapse.frames > 10, 'must sample the collapse animation');
      assert.ok(collapse.total > 2, 'collapsing must change the computed corner');
      const collapseViolations = findRadiusViolations(collapse.samples);
      assert.deepEqual(
        collapseViolations,
        [],
        `collapse corner teleported in animation time (max sampled step ${collapse.maxStep}px of ${collapse.total}px): ${collapseViolations.join('; ')}`,
      );
      assert.ok(collapse.distinctRadii >= 4, 'collapse corner must pass through intermediate radii');
      assert.ok(collapse.changes === 0, `collapsing changed shell geometry ${collapse.changes} times after settling`);
    } finally {
      await context.close();
    }
  });

  it('negative control: a deliberately teleported corner is caught', async () => {
    // Synthetic series through the same analyzer: a smooth glide passes, a one-frame snap fails.
    const glide: RadiusSample[] = Array.from({ length: 16 }, (_, i) => {
      const computed = 43.02 + (32.31 - 43.02) * (i / 15);
      return { t: i * 16.7, tl: i * 16.7, computed, model: i > 0 && i < 15 ? computed : null, durMs: 250, curMs: i * 16.7, key: i === 0 ? '43.02px|20px' : '32.31px|12px' };
    });
    assert.deepEqual(findRadiusViolations(glide), [], 'smooth glide must not be flagged');
    const teleport = glide.map((s, i) => (i === 0 ? s : { ...s, computed: 32.31 }));
    assert.ok(findRadiusViolations(teleport).length > 0, 'one-frame snap must be flagged (deviation and/or density)');

    // Browser control: kill the transition and snap --r; the detector must catch the real jump.
    const { page, context } = await open();
    try {
      const run = await sampleShell(page, '[data-slot="tree-view"]', async () => {
        // Let baseline samples land before mutating, so the first recorded computed value is pre-snap.
        await page.evaluate(
          () =>
            new Promise<void>((resolve) => {
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  const shell = document.querySelector<HTMLElement>('[data-slot="tree-view"]')!;
                  shell.style.transitionProperty = 'none';
                  shell.style.setProperty('--r', '8px');
                  resolve();
                }),
              );
            }),
        );
      });
      assert.ok(run.total > 2, 'control must actually move the corner');
      const violations = findRadiusViolations(run.samples);
      assert.ok(
        violations.length > 0,
        `detector missed a forced teleport (max sampled step ${run.maxStep}px of ${run.total}px)`,
      );
    } finally {
      await context.close();
    }
  });

  it('Accordion radius and padding stay constant after settling while a panel opens and closes', async () => {
    const { page, context } = await open();
    try {
      const trigger = page.locator('[data-slot="accordion"] button').first();
      const openRun = await sampleShell(page, '[data-slot="accordion"]', async () => {
        await trigger.click();
      });
      assert.ok(openRun.frames > 10, 'must sample the open animation');
      assert.ok(openRun.total > 2, 'opening must change the computed corner');
      const openViolations = findRadiusViolations(openRun.samples);
      assert.deepEqual(
        openViolations,
        [],
        `accordion open corner teleported in animation time (max sampled step ${openRun.maxStep}px of ${openRun.total}px): ${openViolations.join('; ')}`,
      );
      assert.ok(openRun.distinctRadii >= 4, 'opening corner must pass through intermediate radii');
      assert.ok(openRun.changes === 0, `opening changed shell geometry ${openRun.changes} times`);
      const closeRun = await sampleShell(page, '[data-slot="accordion"]', async () => {
        await trigger.click();
      });
      assert.ok(closeRun.frames > 10, 'must sample the close animation');
      assert.ok(closeRun.total > 2, 'closing must change the computed corner');
      const closeViolations = findRadiusViolations(closeRun.samples);
      assert.deepEqual(
        closeViolations,
        [],
        `accordion close corner teleported in animation time (max sampled step ${closeRun.maxStep}px of ${closeRun.total}px): ${closeViolations.join('; ')}`,
      );
      assert.ok(closeRun.distinctRadii >= 4, 'closing corner must pass through intermediate radii');
      assert.ok(closeRun.changes === 0, `closing changed shell geometry ${closeRun.changes} times`);
    } finally {
      await context.close();
    }
  });

  it('[GEO-06] Multi-item Accordion settles with zero height, padding, or radius oscillation across Editorial and Dense widths', async () => {
    const multiAccHarness = `
import { createRoot } from 'react-dom/client';
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger, MonolithProvider, Text } from './src/index.ts';

function App() {
  const params = new URLSearchParams(location.search);
  const w = Number(params.get('w') || '605');
  const density = (params.get('d') || 'editorial') as 'editorial' | 'dense';
  const openAll = params.get('open') !== '0';
  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ width: w, padding: 0 }}>
        <Accordion multiple defaultValue={openAll ? ['acc-1', 'acc-2', 'acc-3'] : []}>
          <AccordionItem value="acc-1">
            <AccordionTrigger>How are superellipse radii computed?</AccordionTrigger>
            <AccordionPanel>
              <Text variant="muted">Each container measures its own short side and calculates a hyperbolic corner radius, passing concentric offsets to nested shells.</Text>
            </AccordionPanel>
          </AccordionItem>
          <AccordionItem value="acc-2">
            <AccordionTrigger>Why zero visual overrides?</AccordionTrigger>
            <AccordionPanel>
              <Text variant="muted">Keeping styling strictly inside Monolith tokens prevents drift across Dark, Light, Editorial, Dense, and RTL combinations.</Text>
            </AccordionPanel>
          </AccordionItem>
          <AccordionItem value="acc-3">
            <AccordionTrigger>Are overlays keyboard accessible?</AccordionTrigger>
            <AccordionPanel>
              <Text variant="muted">Yes — Base UI primitives manage focus restoration, Escape dismissal, and ARIA semantics consistently.</Text>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;
    const localHarness = await mountHarness(multiAccHarness);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    try {
      const page = await context.newPage();
      const matrix: Array<{ d: 'editorial' | 'dense'; w: number }> = [
        { d: 'editorial', w: 605 },
        { d: 'editorial', w: 620 },
        { d: 'editorial', w: 680 },
        { d: 'dense', w: 410 },
        { d: 'dense', w: 425 },
        { d: 'dense', w: 440 },
      ];
      for (const { d, w } of matrix) {
        await page.goto(`${localHarness.baseUrl}?d=${d}&w=${w}&open=1`, { waitUntil: 'load' });
        await page.waitForSelector('[data-slot="accordion"]');
        await page.waitForTimeout(300);
        const settleSamples = await page.evaluate(async () => {
          const acc = document.querySelector<HTMLElement>('[data-slot="accordion"]')!;
          const out: Array<{ h: number; pad: string; r: string }> = [];
          for (let i = 0; i < 40; i += 1) {
            await new Promise<void>((r) => requestAnimationFrame(() => r()));
            const cs = getComputedStyle(acc);
            out.push({
              h: Number(acc.getBoundingClientRect().height.toFixed(1)),
              pad: acc.style.padding || cs.paddingTop,
              r: acc.style.getPropertyValue('--r') || cs.borderTopLeftRadius,
            });
          }
          return out;
        });
        const heights = settleSamples.map((s) => s.h);
        const minH = Math.min(...heights);
        const maxH = Math.max(...heights);
        const uniquePads = new Set(settleSamples.map((s) => s.pad));
        const uniqueRadii = new Set(settleSamples.map((s) => s.r));
        assert.ok(
          maxH - minH <= 0.5 && uniquePads.size === 1 && uniqueRadii.size === 1,
          `Accordion oscillated at ${d} w=${w}: hs=[${minH}..${maxH}], pads=${JSON.stringify([...uniquePads])}, rs=${JSON.stringify([...uniqueRadii])}`,
        );
      }

      // Interactive expansion of all 3 items at Editorial boundary width (605px)
      await page.goto(`${localHarness.baseUrl}?d=editorial&w=605&open=0`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="accordion"]');
      for (const btn of await page.locator('[data-slot="accordion"] button').all()) {
        await btn.click();
      }
      await waitForSettledShell(page, '[data-slot="accordion"]');
      const interactiveSamples = await page.evaluate(async () => {
        const acc = document.querySelector<HTMLElement>('[data-slot="accordion"]')!;
        const out: Array<{ h: number; pad: string; r: string }> = [];
        for (let i = 0; i < 40; i += 1) {
          await new Promise<void>((r) => requestAnimationFrame(() => r()));
          const cs = getComputedStyle(acc);
          out.push({
            h: Number(acc.getBoundingClientRect().height.toFixed(1)),
            pad: acc.style.padding || cs.paddingTop,
            r: acc.style.getPropertyValue('--r') || cs.borderTopLeftRadius,
          });
        }
        return out;
      });
      const iHeights = interactiveSamples.map((s) => s.h);
      assert.ok(
        Math.max(...iHeights) - Math.min(...iHeights) <= 0.5 &&
          new Set(interactiveSamples.map((s) => s.pad)).size === 1 &&
          new Set(interactiveSamples.map((s) => s.r)).size === 1,
        `Accordion oscillated interactively after expand: hs=${JSON.stringify([...new Set(iHeights)])}, pads=${JSON.stringify([...new Set(interactiveSamples.map((s) => s.pad))])}`,
      );
    } finally {
      await context.close();
      await localHarness.close();
    }
  });
});
