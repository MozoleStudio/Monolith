import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

// REG-02: on live filter changes the settled radius/padding tokens must not step
// in a single frame. Padding interpolates prev -> settled in sync with the
// size-frame height transition (same duration/easing tokens, CSS only).
const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Combobox, MonolithProvider } from './src/index.ts';

const OPTIONS = [
  { value: 'core', label: 'Core Alpha', description: 'First module' },
  { value: 'beta', label: 'Beta Form', description: 'Second module' },
  { value: 'gamma', label: 'Gamma View', description: 'Third module' },
  { value: 'delta', label: 'Delta Grid', description: 'Fourth module' },
  { value: 'epsilon', label: 'Epsilon List', description: 'Fifth module' },
];

function Stage() {
  const density = new URLSearchParams(window.location.search).get('density') === 'dense' ? 'dense' : 'editorial';
  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: 16 }}>
        <div id="combo-host" style={{ width: '100%', maxWidth: 320, marginLeft: 'auto' }}>
          <Combobox ariaLabel="Search modules" options={OPTIONS} />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

interface Frame {
  t: number;
  count: number;
  firstText: string;
  optL: number;
  ulPadL: number;
  popupH: number;
}

async function installSampler(page: Page): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __reg2: Frame[]; __reg2Done: boolean };
    w.__reg2 = [];
    w.__reg2Done = false;
    const tick = () => {
      const ul = document.querySelector<HTMLElement>('[data-slot="combobox-content"] ul[role="listbox"]');
      const content = document.querySelector<HTMLElement>('[data-slot="combobox-content"]');
      const first = ul?.querySelector<HTMLElement>('li[role="option"]');
      if (content && ul) {
        w.__reg2.push({
          t: performance.now(),
          count: ul.querySelectorAll('li[role="option"]').length,
          firstText: first?.textContent?.trim() ?? '',
          optL: first ? first.offsetLeft : -1,
          ulPadL: parseFloat(getComputedStyle(ul).paddingLeft) || 0,
          popupH: content.offsetHeight,
        });
      }
      if (!w.__reg2Done) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

async function stopSampler(page: Page): Promise<Frame[]> {
  return page.evaluate(() => {
    const w = window as unknown as { __reg2: Frame[]; __reg2Done: boolean };
    w.__reg2Done = true;
    return w.__reg2.slice(-140);
  });
}

// Deterministic settle: expected option count reached, no running animations
// in the popup subtree, and padding/height identical across 3 rAF polls.
async function waitForSettled(page: Page, expectedCount: number): Promise<void> {
  await page.evaluate(() => {
    const w = window as unknown as { __reg2Sig?: string; __reg2Stable?: number };
    w.__reg2Sig = '';
    w.__reg2Stable = 0;
  });
  await page.waitForFunction(
    (expected) => {
      const w = window as unknown as { __reg2Sig?: string; __reg2Stable?: number };
      const content = document.querySelector<HTMLElement>('[data-slot="combobox-content"]');
      const ul = content?.querySelector<HTMLElement>('ul[role="listbox"]');
      if (!content || !ul) return false;
      const count = ul.querySelectorAll('li[role="option"]').length;
      const running = content.getAnimations({ subtree: true }).some((a) => a.playState === 'running');
      const sig = `${count}|${getComputedStyle(ul).paddingLeft}|${content.offsetHeight}`;
      if (count === expected && !running && w.__reg2Sig === sig) {
        w.__reg2Stable = (w.__reg2Stable ?? 0) + 1;
      } else {
        w.__reg2Sig = sig;
        w.__reg2Stable = 0;
      }
      return count === expected && !running && (w.__reg2Stable ?? 0) >= 2;
    },
    expectedCount,
    { timeout: 5000 },
  );
}

async function settledSnapshot(page: Page) {
  return page.evaluate(() => {
    const ul = document.querySelector<HTMLElement>('[data-slot="combobox-content"] ul[role="listbox"]');
    const first = ul?.querySelector<HTMLElement>('li[role="option"]');
    return {
      count: ul?.querySelectorAll('li[role="option"]').length ?? -1,
      firstText: first?.textContent?.trim() ?? '',
      optL: first ? first.offsetLeft : -1,
      ulPadL: ul ? parseFloat(getComputedStyle(ul).paddingLeft) || 0 : -1,
    };
  });
}

function fmt(frames: Frame[], i: number): string {
  const f = frames[i]!;
  return `${Math.round(f.t)}:n${f.count},L${f.optL},P${f.ulPadL},H${f.popupH}`;
}

// Smoothness contract for one filter transition:
// - no >2px pad/option step on frame pairs where the height is stationary
//   (that is the first-frame snap: padding already at target, height unmoved);
// - padding moves monotonically from the old settled value to the new one;
// - for large changes the padding passes through intermediate values while
//   the height animates (synced progress, not a jump).
function assertSmoothTransition(frames: Frame[], label: string, fromPad: number, toPad: number): void {
  assert.ok(frames.length > 5, `${label} frames captured`);
  const dir = Math.sign(toPad - fromPad);
  let restStep = 0;
  let restAt = '';
  let monoViolation = '';
  const intermediates = new Set<number>();
  for (let i = 1; i < frames.length; i += 1) {
    const prev = frames[i - 1]!;
    const cur = frames[i]!;
    if (Math.abs(cur.popupH - prev.popupH) <= 2) {
      const step = Math.max(Math.abs(cur.ulPadL - prev.ulPadL), cur.optL >= 0 && prev.optL >= 0 ? Math.abs(cur.optL - prev.optL) : 0);
      if (step > restStep) {
        restStep = step;
        restAt = `${fmt(frames, i - 1)} -> ${fmt(frames, i)}`;
      }
    }
    if (dir < 0 && cur.ulPadL > prev.ulPadL + 0.5 && !monoViolation) monoViolation = `${fmt(frames, i - 1)} -> ${fmt(frames, i)}`;
    if (dir > 0 && cur.ulPadL < prev.ulPadL - 0.5 && !monoViolation) monoViolation = `${fmt(frames, i - 1)} -> ${fmt(frames, i)}`;
    if (cur.ulPadL > Math.min(fromPad, toPad) && cur.ulPadL < Math.max(fromPad, toPad)) {
      intermediates.add(Math.round(cur.ulPadL));
    }
  }
  assert.ok(restStep <= 2, `${label} padding snap at stationary height: ${restStep}px [${restAt}]`);
  assert.equal(monoViolation, '', `${label} padding must move monotonically ${fromPad} -> ${toPad} [${monoViolation}]`);
  const total = Math.abs(toPad - fromPad);
  assert.ok(total < 4 || intermediates.size >= 2, `${label} padding must pass through intermediate values (${fromPad} -> ${toPad}, intermediates: ${[...intermediates].join(',')})`);
}

const INPUT = '#combo-host input[aria-label="Search modules"]';
const CONTENT = '[data-slot="combobox-content"]';

describe('Combobox live-filter padding continuity', () => {
  let browser: Browser;
  let harness: MountedHarness;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    browser = await acquireBrowser();
  });

  after(async () => {
    try { await browser?.close(); } finally { await harness?.close(); }
  });

  it('5 -> 1 -> 5 (same first item), empty result, and reopen', async () => {
    for (const width of [360, 900] as const) {
      for (const density of ['editorial', 'dense'] as const) {
        const ctx = await browser.newContext({ viewport: { width, height: 800 } });
        try {
          const page = await ctx.newPage();
          await page.goto(`${harness.baseUrl}/?density=${density}`, { waitUntil: 'load' });
          await page.waitForSelector(INPUT);
          await page.evaluate(() => document.fonts.ready);

          await page.locator(INPUT).click();
          await page.waitForSelector(CONTENT, { state: 'visible' });
          await waitForSettled(page, 5);
          const initial = await settledSnapshot(page);
          assert.equal(initial.count, 5, `${width}/${density} initial count`);
          assert.ok(initial.firstText.startsWith('Core Alpha'), `${width}/${density} initial first item: ${initial.firstText}`);

          await installSampler(page);
          await page.locator(INPUT).fill('core');
          await waitForSettled(page, 1);
          const down = await stopSampler(page);
          const one = await settledSnapshot(page);
          assert.equal(one.count, 1, `${width}/${density} filtered count`);
          assert.ok(one.firstText.startsWith('Core Alpha'), `${width}/${density} filtered first item must stay Core Alpha: ${one.firstText}`);
          assertSmoothTransition(down, `${width}/${density} 5->1`, initial.ulPadL, one.ulPadL);

          await installSampler(page);
          await page.locator(INPUT).fill('');
          await waitForSettled(page, 5);
          const up = await stopSampler(page);
          const back = await settledSnapshot(page);
          assert.equal(back.count, 5, `${width}/${density} restored count`);
          assertSmoothTransition(up, `${width}/${density} 1->5`, one.ulPadL, back.ulPadL);
          assert.equal(back.ulPadL, initial.ulPadL, `${width}/${density} settled padding must round-trip (${initial.ulPadL} -> ${back.ulPadL})`);
          assert.equal(back.optL, initial.optL, `${width}/${density} settled option offset must round-trip (${initial.optL} -> ${back.optL})`);

          await installSampler(page);
          await page.locator(INPUT).fill('zzzz-no-match');
          await waitForSettled(page, 0);
          const empty = await stopSampler(page);
          const emptySnap = await settledSnapshot(page);
          assert.equal(emptySnap.count, 0, `${width}/${density} empty count`);
          assertSmoothTransition(empty, `${width}/${density} empty`, back.ulPadL, emptySnap.ulPadL);
          const inVp = await page.evaluate(() => {
            const el = document.querySelector<HTMLElement>('[data-slot="combobox-content"]');
            if (!el) return false;
            const r = el.getBoundingClientRect();
            return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1;
          });
          assert.equal(inVp, true, `${width}/${density} empty popup must stay in viewport`);

          // Reopen: settled padding returns to the initial value (fresh-open
          // first-frame stability is covered by popup-first-paint-geometry).
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => document.querySelector('[data-slot="combobox-content"]') === null, undefined, { timeout: 5000 });
          await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
          await installSampler(page);
          await page.locator(INPUT).click();
          await page.waitForSelector(CONTENT, { state: 'visible' });
          await waitForSettled(page, 5);
          const reopen = await stopSampler(page);
          const reopenSnap = await settledSnapshot(page);
          const firstFrames = reopen.filter((f) => f.count === 5);
          assert.ok(firstFrames.length > 0, `${width}/${density} reopen frames captured`);
          assert.equal(reopenSnap.ulPadL, initial.ulPadL, `${width}/${density} reopen settled padding must equal initial`);
          assert.equal(reopenSnap.optL, initial.optL, `${width}/${density} reopen settled option offset must equal initial`);
          await page.keyboard.press('Escape');
        } finally {
          await ctx.close();
        }
      }
    }
  });

  it('reduced motion settles at the same padding without animation', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 800 }, reducedMotion: 'reduce' });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector(INPUT);
      await page.locator(INPUT).click();
      await page.waitForSelector(CONTENT, { state: 'visible' });
      await waitForSettled(page, 5);
      const full = await settledSnapshot(page);
      await page.evaluate(() => {
        const w = window as unknown as {
          __rmEvents?: string[];
          __rmMaxAnims?: number;
          __rmDone?: boolean;
          __rmCleanup?: () => void;
        };
        const events: string[] = [];
        w.__rmEvents = events;
        w.__rmMaxAnims = 0;
        w.__rmDone = false;
        const onMotion = (ev: Event) => {
          const content = document.querySelector<HTMLElement>('[data-slot="combobox-content"]');
          const target = ev.target instanceof Node ? ev.target : null;
          if (!content || !target || (target !== content && !content.contains(target))) return;
          const detail =
            'propertyName' in ev
              ? `${ev.type}:${String((ev as TransitionEvent).propertyName)}`
              : 'animationName' in ev
                ? `${ev.type}:${String((ev as AnimationEvent).animationName)}`
                : ev.type;
          events.push(detail);
        };
        document.addEventListener('transitionrun', onMotion, true);
        document.addEventListener('transitionstart', onMotion, true);
        document.addEventListener('animationstart', onMotion, true);
        const tick = () => {
          const content = document.querySelector<HTMLElement>('[data-slot="combobox-content"]');
          if (content) {
            const count = content.getAnimations({ subtree: true }).length;
            if (count > (w.__rmMaxAnims ?? 0)) w.__rmMaxAnims = count;
          }
          if (!w.__rmDone) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        w.__rmCleanup = () => {
          w.__rmDone = true;
          document.removeEventListener('transitionrun', onMotion, true);
          document.removeEventListener('transitionstart', onMotion, true);
          document.removeEventListener('animationstart', onMotion, true);
        };
      });
      await page.locator(INPUT).fill('core');
      await waitForSettled(page, 1);
      const motionReport = await page.evaluate(() => {
        const w = window as unknown as {
          __rmEvents?: string[];
          __rmMaxAnims?: number;
          __rmCleanup?: () => void;
        };
        w.__rmCleanup?.();
        return { events: w.__rmEvents ?? [], maxAnims: w.__rmMaxAnims ?? 0 };
      });
      const one = await settledSnapshot(page);
      assert.equal(one.count, 1);
      assert.deepEqual(motionReport.events, [], `reduced motion must not start transitions/animations during fill('core'), got ${motionReport.events.join(', ')}`);
      assert.equal(motionReport.maxAnims, 0, `reduced motion must have 0 active animations during fill('core'), saw ${motionReport.maxAnims}`);
      assert.ok(full.ulPadL > one.ulPadL, `reduced settled padding must shrink for 1 item (${full.ulPadL} -> ${one.ulPadL})`);
      await page.keyboard.press('Escape');
    } finally {
      await ctx.close();
    }
  });
});
