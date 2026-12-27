import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SPRING,
  springAngularFrequency,
  springSettleMs,
} from '@mozole/monolith-core';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { releaseVelocity, springKeyframes } from '../src/utils/spring-settle.ts';

/**
 * Engine 1 at the gesture boundary.
 *
 * `docs/03-physics/motion-and-kinematics.md` makes the interruptible damped harmonic oscillator a
 * MUST for gesture-driven, draggable and interruptible spatial transitions, and says the pointer
 * release velocity `v0` enters the settling trajectory directly ("gesture releases inherit the
 * exact pointer/finger release velocity"). It also says the release path may not be an easing
 * curve: a `transition-…` on `transform` resets velocity to zero and snaps mechanically the moment
 * the finger leaves.
 *
 * `packages/core` already owns the solver (`springStep`, RK4) and the 2 % settle time
 * (`springSettleMs`). These specs pin the glue that carries them into the DOM:
 *
 *   - the sampled keyframes must reproduce the closed-form critically damped trajectory, so a
 *     hand-rolled integrator or an eased curve cannot pass;
 *   - the first frame must move in the direction and with the magnitude of `v0·dt`;
 *   - the last frame must land on the resting position exactly, since the animation is applied
 *     with `fill: forwards` and would otherwise freeze the surface short of its target;
 *   - drawn-out mass must lengthen the settle monotonically;
 *   - in Chromium, a drawn Drawer and a swiped Carousel must settle through `element.animate`
 *     (no CSS transition on the release path) and settle with inherited velocity;
 *   - reduced motion must not start the spring at all.
 */

function keyframePx(transform: string): number {
  const match = transform.match(/translate3d\(\s*(-?[0-9.]+)px/);
  assert.ok(match, `Unparsable spring keyframe transform: ${transform}`);
  return Number(match[1]);
}

describe('Spring settle sampler', () => {
  const FROM = 0;
  const TO = 100;
  const MASS = SPRING.massMax;

  it('starts in the release direction with the release velocity (v0 = +800 px/s)', () => {
    const plan = springKeyframes({ from: FROM, to: TO, v0: 800, mass: MASS });
    const frames = plan.keyframes.length;
    const dtMs = plan.durationMs / frames;
    assert.equal(keyframePx(plan.keyframes[0]!.transform), FROM, 'offset 0 must be the release position');
    const first = keyframePx(plan.keyframes[1]!.transform);
    const expected = (800 * dtMs) / 1000;

    assert.ok(first > 0, `The first frame must travel in the release direction: got ${first}px`);
    assert.ok(
      Math.abs(first - expected) <= expected * 0.2,
      `The first frame must carry v0·dt (${expected.toFixed(2)}px ± 20%), got ${first}px`,
    );
  });

  it('retrograde release (v0 = -800 px/s) first moves away from the target, then returns to it', () => {
    const plan = springKeyframes({ from: FROM, to: TO, v0: -800, mass: MASS });
    const frames = plan.keyframes.length;
    const dtMs = plan.durationMs / frames;
    assert.equal(keyframePx(plan.keyframes[0]!.transform), FROM, 'offset 0 must be the release position');
    const values = plan.keyframes.slice(1).map((frame) => keyframePx(frame.transform));
    const expected = (800 * dtMs) / 1000;

    assert.ok(
      values[0]! < 0,
      `A retrograde release must dip before the target pulls it back: got ${values[0]}px`,
    );
    assert.ok(
      Math.abs(values[0]!) <= expected * 1.2 && Math.abs(values[0]!) >= expected * 0.8,
      `The retrograde first frame must carry v0·dt (${expected.toFixed(2)}px ± 20%), got ${values[0]}px`,
    );
    // The dip is where the inherited velocity overpowers the spring: earlier than the crossing.
    assert.ok(
      Math.min(...values) < values[0]!,
      'The trajectory must keep moving in the release direction for the first frames',
    );
    assert.ok(
      Math.abs(values[values.length - 1]! - TO) <= 0.5,
      'A retrograde release must still come home to the target',
    );
  });

  it('matches the reference settle time for releases from rest', () => {
    const plan = springKeyframes({ from: FROM, to: TO, v0: 0, mass: MASS });
    const last = keyframePx(plan.keyframes[plan.keyframes.length - 1]!.transform);

    assert.ok(Math.abs(last - TO) <= 0.5, `Last frame must rest on the target, got ${last}px`);
    assert.equal(plan.durationMs, springSettleMs(MASS));
    assert.equal(plan.durationMs, springSettleMs(MASS, SPRING.structural));
    assert.equal(
      springKeyframes({ from: FROM, to: TO, mass: MASS, damping: SPRING.tactile }).durationMs,
      springSettleMs(MASS, SPRING.tactile),
    );
  });

  it('[MOTION-03] a retrograde release must reach the 2% envelope before committing rest', () => {
    const v0 = -6000;
    const y = FROM - TO;
    const omega = 30 / Math.sqrt(MASS);
    const t = springKeyframes({ from: FROM, to: TO, v0, mass: MASS }).durationMs / 1000;
    const residual = Math.abs((y + (v0 + omega * y) * t) * Math.exp(-omega * t) / y);
    assert.ok(residual <= 0.02, `inherited release snaps at ${t}s with ${residual * 100}% residual`);
  });

  it('lengthens monotonically as mass grows', () => {
    const durations = [SPRING.massMin, 1, 2, SPRING.massMax].map(
      (mass) => springKeyframes({ from: FROM, to: TO, mass }).durationMs,
    );
    for (let index = 1; index < durations.length; index++) {
      assert.ok(
        durations[index]! > durations[index - 1]!,
        `Settle time must grow with mass: ${durations[index - 1]}ms -> ${durations[index]}ms`,
      );
    }
    assert.ok(durations[0] === springSettleMs(SPRING.massMin));
  });

  it('samples the core damped oscillator instead of a hand-rolled curve', () => {
    const v0 = 800;
    const plan = springKeyframes({ from: FROM, to: TO, v0, mass: MASS });
    const frames = plan.keyframes.length;
    // One extra keyframe is the t = 0 anchor; the solver still takes `frames - 1` steps.
    const steps = frames - 1;
    const dtSeconds = plan.durationMs / steps / 1000;
    const omega = springAngularFrequency(MASS);
    const y0 = FROM - TO;
    const slope = v0 + omega * y0;

    plan.keyframes.forEach((frame, index) => {
      // Frame 0 is the release anchor (t = 0); the last frame commits the resting position.
      if (index === 0) return;
      if (index === frames - 1) return;
      const t = index * dtSeconds;
      const expected = TO + (y0 + slope * t) * Math.exp(-omega * t);
      assert.ok(
        Math.abs(keyframePx(frame.transform) - expected) < 0.01,
        `Frame ${index} must follow the critically damped response: expected ${expected.toFixed(2)}px, got ${frame.transform}`,
      );
    });
  });

  it('reads release velocity from the last two pointer samples, in their own direction', () => {
    assert.equal(releaseVelocity([{ x: 0, t: 0 }, { x: 12, t: 10 }]), 1200);
    assert.equal(releaseVelocity([{ x: 0, t: 0 }, { x: -12, t: 10 }]), -1200);

    // A reversal in the tail wins: the last two samples own the direction.
    assert.equal(releaseVelocity([{ x: 0, t: 0 }, { x: 12, t: 10 }, { x: 6, t: 20 }]), -600);

    // Not enough movement, or no measurable interval, is a dead stop rather than a guess.
    assert.equal(releaseVelocity([{ x: 12, t: 10 }]), 0);
    assert.equal(releaseVelocity([]), 0);
    assert.equal(releaseVelocity([{ x: 5, t: 10 }, { x: 5, t: 10 }]), 0);
    assert.equal(releaseVelocity([{ x: 5, t: 10 }, { x: 5, t: 20 }]), 0);
  });
});

/* -------------------------------------------------------------------------- */
/* Chromium: the release path is `element.animate`, not a CSS transition.     */
/* -------------------------------------------------------------------------- */

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreSrcEntry = resolve(repoRoot, 'packages/core/src/index.ts');
const tokensCssPath = resolve(repoRoot, 'packages/core/tokens/monolith.css');

const DRAWER_SLAB = '[data-slot="drawer-content"]';
const CAROUSEL_TRACK = '[data-slot="carousel"] > div:first-child > div:first-child';
const SPRING_ANIMATION_ID = 'monolith-spring-settle';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Carousel } from './src/components/wave6-data-feedback/Carousel.tsx';
import { Drawer, DrawerContent, DrawerTrigger } from './src/components/wave5-overlays/Drawer.tsx';
import { MonolithProvider } from './src/context/MonolithProvider.tsx';

function HarnessApp() {
  const [open, setOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <Carousel
        ariaLabel="Spring carousel"
        slides={[
          { id: 'a', label: 'Slide A', content: <div style={{ height: 200 }}>Slide A</div> },
          { id: 'b', label: 'Slide B', content: <div style={{ height: 200 }}>Slide B</div> },
          { id: 'c', label: 'Slide C', content: <div style={{ height: 200 }}>Slide C</div> },
        ]}
      />

      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger data-testid="drawer-trigger">Open drawer</DrawerTrigger>
        <DrawerContent side="right" dismissThresholdPx={400}>
          <div data-testid="drawer-body" style={{ height: 240 }}>Drawer drag surface</div>
        </DrawerContent>
      </Drawer>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<HarnessApp />);
`;

/**
 * Scaffolding only: the compiled Tailwind utility layer is not available here (the package
 * stylesheet is a build artifact), so this restores the layout the utilities produce — a clipped
 * horizontal carousel track and a fixed drawer slab of a known footprint, which is what decides
 * the inertial mass through the cube-root area law.
 */
const HARNESS_CSS = `
html, body { margin: 0; background: #000; color: #fff; font: 14px system-ui, sans-serif; }
#root { width: 640px; padding: 16px; }
[data-slot="carousel"] > div:first-child { width: 640px; overflow: hidden; }
[data-slot="carousel"] > div:first-child > div:first-child { display: flex; }
[data-slot="carousel"] > div:first-child > div:first-child > [role="group"] { flex: 0 0 100%; width: 100%; }
[data-slot="drawer-content"] {
  position: fixed;
  top: 40px;
  right: 40px;
  width: 340px;
  height: 340px;
  overflow: auto;
  background: #141414;
  color: #fff;
}
`;

const requireFromUi = createRequire(join(uiRoot, 'package.json'));
const requireFromRepo = createRequire(join(repoRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith spring settle harness</title>
  <link rel="stylesheet" href="/tokens.css" />
  <link rel="stylesheet" href="/harness.css" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

async function buildHarnessBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'spring-settle-harness.tsx',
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

let browser: Browser | undefined;
let page: Page | undefined;
let server: Server | undefined;
let harnessUrl = '';
let skipReason: string | undefined;

interface SpringProbe {
  duration: number;
  easing: string | undefined;
  fill: string | undefined;
  count: number;
  first: string;
  second: string;
  last: string;
}

describe('Spring release in Chromium', () => {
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
      // A missing Chromium is an environment gap, not a conformance result.
      skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
      return;
    }
    page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  });

  after(async () => {
    await browser?.close();
    if (server) {
      await new Promise<void>((resolveClose) => server!.close(() => resolveClose()));
    }
  });

  async function openHarness(reducedMotion: boolean): Promise<Page> {
    assert.ok(page, 'Harness page is not available');
    await page.emulateMedia({ reducedMotion: reducedMotion ? 'reduce' : 'no-preference' });
    await page.goto(harnessUrl, { waitUntil: 'load' });
    await page.waitForSelector('[data-slot="carousel"]');
    return page;
  }

  /** Horizontal offset of a computed transform, expressed as matrix or matrix3d. */
  async function readTranslateX(target: Page, selector: string): Promise<number> {
    return target.evaluate((sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return 0;
      const transform = getComputedStyle(el).transform;
      if (!transform || transform === 'none') return 0;
      const matrix3d = transform.match(/matrix3d\(([^)]+)\)/);
      if (matrix3d) return Number(matrix3d[1]!.split(',')[12]);
      const matrix = transform.match(/matrix\(([^)]+)\)/);
      return matrix ? Number(matrix[1]!.split(',')[4]) : 0;
    }, selector);
  }

  /**
   * Drags with a real inter-move gap (~12ms) so the sampler records a physical release speed and
   * not a synthetic burst of moves sharing one timestamp.
   */
  async function dragBy(
    target: Page,
    options: { selector: string; hitSelector?: string; deltaX: number; grab?: number },
  ): Promise<{ releasedTx: number; releaseAt: number; trace: Array<{ t: number; tx: number }> }> {
    const box = await target.locator(options.hitSelector ?? options.selector).first().boundingBox();
    assert.ok(box, `No bounding box for ${options.hitSelector ?? options.selector}`);
    const startX = box.x + box.width * 0.5;
    const startY = box.y + box.height * (options.grab ?? 0.5);
    const steps = 10;

    await target.evaluate((sel) => {
      const scope = window as unknown as {
        __trace?: Array<{ t: number; tx: number }>;
        __traceStop?: boolean;
      };
      scope.__trace = [];
      scope.__traceStop = false;
      const el = document.querySelector<HTMLElement>(sel);
      const started = performance.now();
      const tick = () => {
        if (!el) return;
        const transform = getComputedStyle(el).transform;
        let tx = 0;
        if (transform && transform !== 'none') {
          const matrix3d = transform.match(/matrix3d\(([^)]+)\)/);
          if (matrix3d) tx = Number(matrix3d[1]!.split(',')[12]);
          else {
            const matrix = transform.match(/matrix\(([^)]+)\)/);
            if (matrix) tx = Number(matrix[1]!.split(',')[4]);
          }
        }
        scope.__trace!.push({ t: performance.now(), tx });
        if (!scope.__traceStop && performance.now() - started < 2000) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    }, options.selector);

    await target.mouse.move(startX, startY);
    await target.mouse.down();
    for (let step = 1; step <= steps; step++) {
      await target.mouse.move(startX + (options.deltaX * step) / steps, startY);
      if (step < steps) await target.waitForTimeout(12);
    }

    const { releasedTx, releaseAt } = await target.evaluate((sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      let tx = 0;
      if (el) {
        const transform = getComputedStyle(el).transform;
        if (transform && transform !== 'none') {
          const matrix3d = transform.match(/matrix3d\(([^)]+)\)/);
          if (matrix3d) tx = Number(matrix3d[1]!.split(',')[12]);
          else {
            const matrix = transform.match(/matrix\(([^)]+)\)/);
            if (matrix) tx = Number(matrix[1]!.split(',')[4]);
          }
        }
      }
      return { releasedTx: tx, releaseAt: performance.now() };
    }, options.selector);
    await target.mouse.up();
    await target.waitForTimeout(40);

    const trace = await target.evaluate(() => {
      const scope = window as unknown as {
        __trace?: Array<{ t: number; tx: number }>;
        __traceStop?: boolean;
      };
      scope.__traceStop = true;
      return scope.__trace ?? [];
    });
    return { releasedTx, releaseAt, trace };
  }

  async function readSpringProbe(target: Page): Promise<SpringProbe | null> {
    return target.evaluate((animationId) => {
      const running = document.getAnimations().find((animation) => animation.id === animationId);
      if (!running) return null;
      const effect = running.effect as KeyframeEffect;
      const timing = effect.getTiming();
      const frames = effect.getKeyframes() as Array<{ transform?: string | null }>;
      return {
        duration: Number(timing.duration),
        easing: timing.easing,
        fill: timing.fill,
        count: frames.length,
        first: String(frames[0]?.transform ?? ''),
        second: String(frames[1]?.transform ?? ''),
        last: String(frames[frames.length - 1]?.transform ?? ''),
      };
    }, SPRING_ANIMATION_ID);
  }

  it('settles a drawn drawer through element.animate, in the release direction', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(false);
    await harness.getByTestId('drawer-trigger').click();
    await harness.waitForSelector(DRAWER_SLAB);
    await harness.waitForTimeout(150);

    const box = await harness.locator(DRAWER_SLAB).boundingBox();
    assert.ok(box, 'Drawer slab has no bounding box');

    // Pulled 180px back toward the over-scroll side is rubber-banded; pulling it 180px out of its
    // rest position with a threshold above that stays 1:1 and gives the sampler a real speed.
    const { releasedTx, releaseAt, trace } = await dragBy(harness, {
      selector: DRAWER_SLAB,
      deltaX: 180,
      grab: 0.65,
    });

    assert.ok(
      Math.abs(releasedTx - 180) <= 1,
      `Normal dragging must track the pointer 1:1: expected ~180px, got ${releasedTx}px`,
    );

    const probe = await readSpringProbe(harness);
    assert.ok(probe, 'The release must run a Web Animation, not a CSS transition');
    assert.ok(Number.isFinite(probe.duration) && probe.duration > 0, 'finite spring duration');
    assert.equal(probe.easing, 'linear', 'The sampled keyframes carry the curve; easing must be linear');
    assert.equal(probe.fill, 'forwards', 'The settle must hold its resting frame');
    assert.ok(probe.count > 10, `The settle must be sampled, got ${probe.count} keyframes`);
    assert.ok(
      keyframePx(probe.first) > 0 && keyframePx(probe.last) === 0,
      `Settle keyframes must run from the dragged offset to rest: ${probe.first} -> ${probe.last}`,
    );

    const transitionProperty = await harness.evaluate(
      (sel) => getComputedStyle(document.querySelector<HTMLElement>(sel)!).transitionProperty,
      DRAWER_SLAB,
    );
    assert.ok(
      !transitionProperty.includes('transform'),
      `The release path may not be a CSS transition: transform is in "${transitionProperty}"`,
    );

    // The structural spring is critically damped, so the velocity signature is not a large
    // overshoot: it is the *sign* of the first sampled frame. With `v0 = 0` the spring pulls the
    // slab toward rest from the very first step, so the first frame lands below the release
    // point; carrying `v0 > 0` puts it above. Reading the plan keeps the assertion independent of
    // how fast the pointer happened to be moving, which the trace cannot guarantee headless.
    assert.ok(
      keyframePx(probe.first) === releasedTx && keyframePx(probe.second) > releasedTx,
      `Offset 0 must sit exactly on the release point and the next frame carry v0: ${probe.first} / ${probe.second} against ${releasedTx}px`,
    );

    // A release that snapped to rest instead of settling would already sit at 0 a frame later.
    // The window is wide because a loaded machine can starve the rAF sampler: the claim is that
    // the settle plays out, not that it hands us a particular number of frames.
    const early = trace.filter((sample) => sample.t >= releaseAt && sample.t <= releaseAt + 250);
    assert.ok(early.length >= 1, 'The release trace must record the settle');
    const earlyLow = early.reduce((lowest, sample) => Math.min(lowest, sample.tx), Infinity);
    assert.ok(
      earlyLow > releasedTx * 0.25,
      `The settle must play out rather than snap to rest: ${earlyLow.toFixed(2)}px within 250ms of ${releasedTx}px`,
    );

    await harness.waitForTimeout(probe.duration + 200);
    const settled = await readTranslateX(harness, DRAWER_SLAB);
    assert.ok(Math.abs(settled) <= 0.5, `The slab must come to rest on the target, got ${settled}px`);
    assert.equal(
      await readSpringProbe(harness),
      null,
      'The settle must release its hold once it lands, so the resting style owns the position',
    );
  });

  it('settles a swiped carousel through element.animate onto the next slide', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(false);
    const box = await harness.locator(CAROUSEL_TRACK).boundingBox();
    assert.ok(box, 'Carousel track has no bounding box');

    const { releasedTx } = await dragBy(harness, { selector: CAROUSEL_TRACK, deltaX: -120 });
    assert.ok(
      Math.abs(releasedTx + 120) <= 1,
      `Normal swiping must track the pointer 1:1: expected ~-120px, got ${releasedTx}px`,
    );

    const probe = await readSpringProbe(harness);
    assert.ok(probe, 'The swipe release must run a Web Animation, not a CSS transition');
    assert.ok(Number.isFinite(probe.duration) && probe.duration > 0, 'finite spring duration');
    assert.equal(probe.easing, 'linear');
    assert.ok(
      keyframePx(probe.last) < keyframePx(probe.first),
      `The swipe settle must travel forward to the next slide: ${probe.first} -> ${probe.last}`,
    );

    await harness.waitForTimeout(probe.duration + 200);
    assert.ok(
      Math.abs((await readTranslateX(harness, CAROUSEL_TRACK)) + box.width) <= 1,
      'The track must come to rest on the second slide',
    );
    assert.equal(
      await harness.locator('button[aria-label="Go to slide 2"]').getAttribute('aria-current'),
      'true',
    );
  });

  it('starts the settle spring from the live release transform on a nonzero slide (LTR and RTL)', async (t) => {
    if (skipReason) return t.skip(skipReason);

    for (const dir of ['ltr', 'rtl'] as const) {
      const harness = await openHarness(false);
      await harness.evaluate((d) => {
        document.documentElement.dir = d;
      }, dir);
      await harness.waitForTimeout(40);

      // Move to slide 2 (index 1) first so slideBasePx is nonzero.
      await harness.locator('button[aria-label="Go to slide 2"]').click();
      await harness.waitForTimeout(360);

      const box = await harness.locator(CAROUSEL_TRACK).boundingBox();
      assert.ok(box, `Carousel track missing bounding box in ${dir}`);

      const deltaX = dir === 'ltr' ? -80 : 80;
      const { releasedTx } = await dragBy(harness, {
        selector: CAROUSEL_TRACK,
        hitSelector: '[data-slot="carousel"] > div',
        deltaX,
      });
      const expectedRelease = (dir === 'ltr' ? -1 : 1) * box.width + deltaX;
      assert.ok(
        Math.abs(releasedTx - expectedRelease) <= 2,
        `${dir} slide 2 drag must track pointer from slide 2 base: expected ~${expectedRelease.toFixed(1)}px, got ${releasedTx.toFixed(1)}px`,
      );

      const probe = await readSpringProbe(harness);
      assert.ok(probe, `${dir} slide 2 swipe must start a settle spring`);
      const firstPx = keyframePx(probe.first);
      assert.ok(
        Math.abs(firstPx - releasedTx) <= 4,
        `${dir} first spring keyframe must start at live release transform (${releasedTx.toFixed(1)}px), not jump a slide (got ${probe.first})`,
      );

      const expectedTarget = (dir === 'ltr' ? -2 : 2) * box.width;
      const lastPx = keyframePx(probe.last);
      assert.ok(
        Math.abs(lastPx - expectedTarget) <= 2,
        `${dir} last spring keyframe must land on slide 3 (${expectedTarget.toFixed(1)}px), got ${probe.last}`,
      );
    }
  });

  it('finishes a running spring the moment reduced motion arrives mid-flight', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(false);
    // A real flick starts Engine 1 on the carousel track.
    await dragBy(harness, { selector: CAROUSEL_TRACK, deltaX: -120 });
    assert.notEqual(
      await readSpringProbe(harness),
      null,
      'the flick must start a settle spring before the preference arrives',
    );

    // The reader turns reduced motion on while the spring is still in the air.
    await harness.emulateMedia({ reducedMotion: 'reduce' });
    await harness.waitForTimeout(32);
    const atSwitch = await readTranslateX(harness, CAROUSEL_TRACK);
    await harness.waitForTimeout(180);
    const settled = await readTranslateX(harness, CAROUSEL_TRACK);

    assert.ok(
      Math.abs(settled - atSwitch) <= 1,
      `an in-flight spring must jump to its target when the preference arrives: moved ${(settled - atSwitch).toFixed(2)} px over 180 ms`,
    );
  });

  it('never starts the spring while reduced motion is requested', async (t) => {
    if (skipReason) return t.skip(skipReason);

    const harness = await openHarness(true);
    await harness.getByTestId('drawer-trigger').click();
    await harness.waitForSelector(DRAWER_SLAB);
    await harness.waitForTimeout(150);

    const drawer = await dragBy(harness, { selector: DRAWER_SLAB, deltaX: 180, grab: 0.65 });
    assert.equal(
      await readSpringProbe(harness),
      null,
      'Reduced motion must suppress the settle spring entirely',
    );
    assert.ok(
      Math.abs(drawer.releasedTx) <= 1,
      `Reduced motion must not translate the slab: got ${drawer.releasedTx}px`,
    );

    await harness.keyboard.press('Escape');
    await harness.waitForTimeout(60);

    const carousel = await dragBy(harness, { selector: CAROUSEL_TRACK, deltaX: -120 });
    assert.equal(
      await readSpringProbe(harness),
      null,
      'Reduced motion must suppress the carousel settle spring entirely',
    );
    assert.ok(
      Math.abs(carousel.releasedTx) <= 1,
      `Reduced motion must not translate the track: got ${carousel.releasedTx}px`,
    );
  });
});
