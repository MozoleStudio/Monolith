import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Carousel, MonolithProvider } from './src/index.ts';

const SLIDES = [
  { id: 's1', label: 'Slide 1', content: <div style={{ height: 180, padding: 16 }}>Slide 1</div> },
  { id: 's2', label: 'Slide 2', content: <div style={{ height: 180, padding: 16 }}>Slide 2</div> },
  { id: 's3', label: 'Slide 3', content: <div style={{ height: 180, padding: 16 }}>Slide 3</div> },
  { id: 's4', label: 'Slide 4', content: <div style={{ height: 180, padding: 16 }}>Slide 4</div> },
];

createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div style={{ width: 640, padding: 24, boxSizing: 'border-box' }}>
      <Carousel slides={SLIDES} ariaLabel="Wave 3E Carousel" />
    </div>
  </MonolithProvider>,
);
`;

describe('Carousel kinematics and reduced motion', () => {
  let browser: Browser;
  let harness: MountedHarness;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('CAR-C2: retargeting via dot click mid-spring preserves C1 continuity without a single-frame snap jump', async () => {
    const ctx = await browser.newContext({
      viewport: { width: 900, height: 700 },
      reducedMotion: 'no-preference',
    });

    try {
      const page = await ctx.newPage();
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="carousel"]');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const vpBox = await page.locator('[data-slot="carousel"] > div').first().boundingBox();
      assert.ok(vpBox && vpBox.width > 400);
      const slideWidth = await page.evaluate(
        () => document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!.clientWidth,
      );

      // Swipe forward on slide 1 to start Engine 1 WAAPI settle toward slide 2 (-slideWidth)
      const startX = vpBox.x + vpBox.width * 0.7;
      const startY = vpBox.y + vpBox.height * 0.5;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      for (let i = 1; i <= 5; i += 1) {
        await page.mouse.move(startX - (120 * i) / 5, startY);
      }
      await page.mouse.up();

      // Confirm WAAPI spring is actively running mid-flight toward slide 2
      await page.waitForFunction(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div');
        if (!track) return false;
        const anim = track.getAnimations().find((a) => a.id === 'monolith-spring-settle');
        return Boolean(anim && anim.playState === 'running');
      });
      const beforeRetarget = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const anim = track.getAnimations().find((a) => a.id === 'monolith-spring-settle');
        const tr = getComputedStyle(track).transform;
        const m = tr.match(/matrix\(([^)]+)\)/);
        const tx = m ? Number(m[1].split(',')[4]) : 0;
        return {
          hasRunningSpring: Boolean(anim && anim.playState === 'running'),
          tx,
        };
      });
      assert.equal(beforeRetarget.hasRunningSpring, true, 'Swipe release must start an in-flight spring');
      assert.ok(
        beforeRetarget.tx < -50 && beforeRetarget.tx > -slideWidth + 40,
        `Spring should be mid-flight between 0 and -${slideWidth.toFixed(1)}, got ${beforeRetarget.tx.toFixed(1)}`,
      );

      // Install a rAF sampler right before clicking dot 3 so we observe every animation frame + timestamp
      await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const samples: Array<{ tx: number; t: number }> = [];
        (window as unknown as { __carSamples?: Array<{ tx: number; t: number }>; __carSampling?: boolean }).__carSamples = samples;
        (window as unknown as { __carSampling?: boolean }).__carSampling = true;
        const tick = () => {
          const tr = getComputedStyle(track).transform;
          const m = tr.match(/matrix\(([^)]+)\)/);
          const tx = m ? Number(m[1].split(',')[4]) : 0;
          samples.push({ tx, t: performance.now() });
          if ((window as unknown as { __carSampling?: boolean }).__carSampling) {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      });

      // Mid-flight retarget to slide 3 (target = -2 * slideWidth)
      const txAtClick = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const tr = getComputedStyle(track).transform;
        const m = tr.match(/matrix\(([^)]+)\)/);
        const tx = m ? Number(m[1].split(',')[4]) : 0;
        document.querySelector<HTMLButtonElement>('button[aria-label="Go to slide 3"]')!.click();
        return tx;
      });

      // Immediately inspect the retargeted WAAPI animation keyframes
      const retargetProbe = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const anim = track.getAnimations().find((a) => a.id === 'monolith-spring-settle');
        const effect = anim?.effect as KeyframeEffect | undefined;
        const kfs = effect?.getKeyframes() ?? [];
        const parseKfPx = (s: unknown) => {
          const m = typeof s === 'string' ? s.match(/translate3d\(([-0-9.]+)px/) : null;
          return m ? Number(m[1]) : NaN;
        };
        let maxKeyframeStep = 0;
        for (let i = 1; i < kfs.length; i += 1) {
          const prevPx = parseKfPx(kfs[i - 1]?.transform);
          const currPx = parseKfPx(kfs[i]?.transform);
          if (Number.isFinite(prevPx) && Number.isFinite(currPx)) {
            maxKeyframeStep = Math.max(maxKeyframeStep, Math.abs(currPx - prevPx));
          }
        }
        return {
          hasSpring: Boolean(anim),
          firstTransform: kfs[0]?.transform ?? null,
          lastTransform: kfs[kfs.length - 1]?.transform ?? null,
          keyframeCount: kfs.length,
          maxKeyframeStep,
        };
      });

      assert.equal(retargetProbe.hasSpring, true, 'Mid-flight dot click must hand off to a retargeted Engine 1 spring');
      assert.ok(retargetProbe.keyframeCount >= 10, 'Retargeted spring must generate smooth sampled keyframes');
      assert.ok(
        retargetProbe.maxKeyframeStep < slideWidth * 0.45,
        `WAAPI keyframes must step smoothly without snap jump, maxKeyframeStep=${retargetProbe.maxKeyframeStep.toFixed(1)}px`,
      );
      const parsePx = (s: string | null) => {
        const m = s?.match(/translate3d\(([-0-9.]+)px/);
        return m ? Number(m[1]) : NaN;
      };
      const firstPx = parsePx(retargetProbe.firstTransform as string | null);
      const lastPx = parsePx(retargetProbe.lastTransform as string | null);
      assert.ok(
        Math.abs(firstPx - txAtClick) <= 8,
        `Retargeted spring must start at live position (${txAtClick.toFixed(1)}px), got ${firstPx.toFixed(1)}px`,
      );
      assert.ok(
        Math.abs(lastPx - -2 * slideWidth) <= 2,
        `Retargeted spring must target slide 3 (${(-2 * slideWidth).toFixed(1)}px), got ${lastPx.toFixed(1)}px`,
      );

      await page.waitForFunction(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div');
        return Boolean(track) && track!.getAnimations().length === 0;
      });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const result = await page.evaluate(
        ({ startTx, targetTx }) => {
          (window as unknown as { __carSampling?: boolean }).__carSampling = false;
          const samples = (window as unknown as { __carSamples?: Array<{ tx: number; t: number }> }).__carSamples ?? [];
          const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
          const tr = getComputedStyle(track).transform;
          const m = tr.match(/matrix\(([^)]+)\)/);
          const finalTx = m ? Number(m[1].split(',')[4]) : 0;
          let maxSmoothFrameStep = 0;
          let smoothPairs = 0;
          let maxNormFrameStep = 0;
          const lo = Math.min(startTx, targetTx) + 1;
          const hi = Math.max(startTx, targetTx) - 1;
          let intermediateSamples = 0;
          for (let i = 0; i < samples.length; i += 1) {
            const cur = samples[i]!;
            if (cur.tx > lo && cur.tx < hi) {
              intermediateSamples += 1;
            }
            if (i === 0) continue;
            const prev = samples[i - 1]!;
            const dt = cur.t - prev.t;
            const dx = Math.abs(cur.tx - prev.tx);
            if (dt <= 45) {
              smoothPairs += 1;
              maxSmoothFrameStep = Math.max(maxSmoothFrameStep, dx);
            }
            maxNormFrameStep = Math.max(maxNormFrameStep, (dx / Math.max(dt, 16)) * 16.67);
          }
          return { samplesCount: samples.length, smoothPairs, maxSmoothFrameStep, maxNormFrameStep, intermediateSamples, finalTx };
        },
        { startTx: firstPx, targetTx: -2 * slideWidth },
      );

      assert.ok(result.samplesCount >= 5, 'Must sample frames during retarget settle');
      assert.ok(
        result.intermediateSamples >= 1,
        `Retargeting must sample intermediate positions between ${firstPx.toFixed(1)}px and ${(-2 * slideWidth).toFixed(1)}px`,
      );
      if (result.smoothPairs >= 1) {
        assert.ok(
          result.maxSmoothFrameStep < slideWidth * 0.45,
          `Retargeting must remain C1-continuous with no single-frame snap jump, max frame step=${result.maxSmoothFrameStep.toFixed(1)}px (slideWidth=${slideWidth.toFixed(1)}px)`,
        );
      } else {
        // Sparse rAF fallback under load: check 16.67ms-normalized step velocity so sparse frames cannot pass vacuously.
        assert.ok(
          result.maxNormFrameStep < slideWidth * 0.45,
          `Sparse-frame retargeting exceeded velocity bound, normalized step=${result.maxNormFrameStep.toFixed(1)}px/frame (slideWidth=${slideWidth.toFixed(1)}px)`,
        );
      }
      assert.ok(
        Math.abs(result.finalTx - -2 * slideWidth) <= 1.5,
        `Carousel must settle cleanly at slide 3 (${(-2 * slideWidth).toFixed(1)}px), got ${result.finalTx.toFixed(1)}px`,
      );
    } finally {
      await ctx.close();
    }
  });

  it('CAR-03: enabling prefers-reduced-motion mid-CSS-transition immediately snaps track to final slide without spatial interpolation', async () => {
    const ctx = await browser.newContext({
      viewport: { width: 900, height: 700 },
      reducedMotion: 'no-preference',
    });

    try {
      const page = await ctx.newPage();
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="carousel"]');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const slideWidth = await page.evaluate(
        () => document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!.clientWidth,
      );
      assert.ok(slideWidth > 400);

      // 1. Mid-CSS-transition scenario: click Next slide, wait until CSS transition is visibly mid-flight, then enable reduced motion
      await page.locator('button[aria-label="Next slide"]').click();
      await page.waitForFunction((sw) => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div');
        if (!track) return false;
        const runningCount = track.getAnimations().filter((a) => a.playState === 'running').length;
        const tr = getComputedStyle(track).transform;
        const m = tr.match(/matrix\(([^)]+)\)/);
        const tx = m ? Number(m[1].split(',')[4]) : 0;
        return runningCount >= 1 && tx < -10 && tx > -sw + 10;
      }, slideWidth);

      const midTransition = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const anims = track.getAnimations();
        const tr = getComputedStyle(track).transform;
        const m = tr.match(/matrix\(([^)]+)\)/);
        return {
          runningCount: anims.filter((a) => a.playState === 'running').length,
          tx: m ? Number(m[1].split(',')[4]) : 0,
        };
      });
      assert.ok(midTransition.runningCount >= 1, 'CSS transition should be running 70ms after Next click');
      assert.ok(
        midTransition.tx < -10 && midTransition.tx > -slideWidth + 10,
        `Track should be mid-transition before reduce toggle, got ${midTransition.tx.toFixed(1)}px`,
      );

      // Flip prefers-reduced-motion: reduce while CSS transition is still running
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const immediatelyAfterReduce = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const anims = track.getAnimations();
        const tr = getComputedStyle(track).transform;
        const m = tr.match(/matrix\(([^)]+)\)/);
        return {
          runningCount: anims.filter((a) => a.playState === 'running').length,
          tx: m ? Number(m[1].split(',')[4]) : 0,
        };
      });

      assert.equal(
        immediatelyAfterReduce.runningCount,
        0,
        'No spatial transform animation/transition may remain running once reduced motion is enabled',
      );
      assert.ok(
        Math.abs(immediatelyAfterReduce.tx - -slideWidth) <= 1.5,
        `Track must snap immediately to slide 2 (-${slideWidth.toFixed(1)}px) on reduce toggle, got ${immediatelyAfterReduce.tx.toFixed(1)}px`,
      );

      // 2. Control scenario: Next slide clicked while reduced motion is already enabled
      await page.locator('button[aria-label="Next slide"]').click();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const afterControlClick = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('[data-slot="carousel"] > div > div')!;
        const anims = track.getAnimations();
        const tr = getComputedStyle(track).transform;
        const m = tr.match(/matrix\(([^)]+)\)/);
        return {
          runningCount: anims.filter((a) => a.playState === 'running').length,
          tx: m ? Number(m[1].split(',')[4]) : 0,
        };
      });

      assert.equal(afterControlClick.runningCount, 0, 'No spatial transition may start under reduced motion');
      assert.ok(
        Math.abs(afterControlClick.tx - -2 * slideWidth) <= 1.5,
        `Control click under reduced motion must land immediately on slide 3 (-${(2 * slideWidth).toFixed(1)}px), got ${afterControlClick.tx.toFixed(1)}px`,
      );
    } finally {
      await ctx.close();
    }
  });
});
