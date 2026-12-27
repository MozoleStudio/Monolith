import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

async function scrollToAndSync(page: Page, y: number, targetSelector: string): Promise<void> {
  await page.evaluate(async (targetY) => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clampedY = Math.max(0, Math.min(targetY, maxScroll));
    if (Math.abs(window.scrollY - clampedY) > 1) {
      await new Promise<void>((resolve) => {
        const onScroll = () => {
          window.removeEventListener('scroll', onScroll);
          resolve();
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        window.scrollTo(0, clampedY);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            window.removeEventListener('scroll', onScroll);
            resolve();
          }),
        );
      });
    } else {
      window.scrollTo(0, clampedY);
    }
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  }, y);

  await page.waitForFunction(
    (selector) => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return false;
      const attr = el.getAttribute('data-scroll-progress');
      const cssVar = el.style.getPropertyValue('--scroll-progress');
      if (!attr || !cssVar) return false;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || document.documentElement.clientHeight;
      const scrollable = rect.height - vh;
      const expected = scrollable > 0 ? Math.min(1, Math.max(0, -rect.top / scrollable)) : 0;
      const attrVal = Number(attr);
      const cssVal = Number(cssVar);
      return (
        Number.isFinite(attrVal) &&
        Number.isFinite(cssVal) &&
        Math.abs(attrVal - expected) <= 0.02 &&
        Math.abs(cssVal - expected) <= 0.02
      );
    },
    targetSelector,
    { timeout: 3000 },
  );
}

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as UI from './src/index.ts';

const { Button, Card, MonolithProvider, Text } = UI;
const MarqueeComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).Marquee;
const ScrollStageComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).ScrollStage;
const ScrollTrackComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).ScrollTrack;
const ScrollTrackItemComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).ScrollTrackItem;

const LOGOS = ['North', 'Meridian', 'Quarry', 'Vellum', 'Helios', 'Kestrel'];
const STEPS = ['Discovery', 'Strategy', 'Presentation', 'Engineering', 'Refinement', 'Delivery'];

function C2BStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div>
        <div id="marquee-host" style={{ padding: '24px' }}>
          {MarqueeComp ? (
            <>
              <MarqueeComp id="mq-forward" direction="forward" durationSec={30} fadeEdges showControls>
                {LOGOS.map((name) => (
                  <Card key={name} padding="md">{name}</Card>
                ))}
              </MarqueeComp>
              <MarqueeComp id="mq-reverse" direction="reverse" durationSec={40} fadeEdges={false}>
                {LOGOS.map((name) => (
                  <Card key={name} padding="md">{name}</Card>
                ))}
              </MarqueeComp>
            </>
          ) : (
            <div id="missing-marquee">Missing Marquee</div>
          )}
        </div>

        <div id="stage-host">
          {ScrollStageComp ? (
            <ScrollStageComp id="hero-stage" runwayVh={260}>
              {(progress: number) => (
                <div id="hero-stage-inner" style={{ padding: '48px' }}>
                  <Text>Stage Progress: {progress.toFixed(2)}</Text>
                </div>
              )}
            </ScrollStageComp>
          ) : (
            <div id="missing-stage">Missing ScrollStage</div>
          )}
        </div>

        <div id="track-host">
          {ScrollTrackComp && ScrollTrackItemComp ? (
            <ScrollTrackComp id="process-track" showProgress aria-label="Process steps">
              {STEPS.map((step, idx) => (
                <ScrollTrackItemComp key={step} style={{ width: '360px' }}>
                  <Card padding="md">
                    <Text as="strong">{step}</Text>
                    <Button id={'step-btn-' + idx} size="sm">Inspect {step}</Button>
                  </Card>
                </ScrollTrackItemComp>
              ))}
            </ScrollTrackComp>
          ) : (
            <div id="missing-track">Missing ScrollTrack</div>
          )}
        </div>

        <div style={{ height: '600px' }} />
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<C2BStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'marquee-and-scroll-harness.tsx',
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    write: false,
    alias: { '@mozole/monolith-core': coreSrcEntry },
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
  });
  return result.outputFiles[0]!.text;
}

describe('Dual-Direction Marquee and Accessible Scroll-Linked Choreography (ScrollStage, ScrollTrack)', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
    const css = readFileSync(distCssPath, 'utf8');

    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
      if (url.pathname === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(bundle);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>',
      );
    });

    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await new Promise<void>((r) => server?.close(() => r()));
  });

  it('Marquee supports forward/reverse motion, edge fade mask, WCAG 2.2.2 Pause/Resume toggle, and reduced-motion static scroll fallback', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#mq-forward[data-slot="marquee"]', { timeout: 3000 });
      await page.evaluate(() => document.fonts.ready);

      const initial = await page.evaluate(() => {
        const fwd = document.getElementById('mq-forward')!;
        const rev = document.getElementById('mq-reverse')!;
        const fwdTrack = fwd.querySelector<HTMLElement>('[data-slot="marquee-track"]')!;
        const revTrack = rev.querySelector<HTMLElement>('[data-slot="marquee-track"]')!;
        const viewport = fwd.querySelector<HTMLElement>('[data-slot="marquee-viewport"]')!;
        const revViewport = rev.querySelector<HTMLElement>('[data-slot="marquee-viewport"]')!;
        const revViewportCs = getComputedStyle(revViewport);
        const clone = fwd.querySelector<HTMLElement>('[data-slot="marquee-group"][aria-hidden="true"]');
        return {
          fwdAnim: getComputedStyle(fwdTrack).animationName,
          fwdPlay: getComputedStyle(fwdTrack).animationPlayState,
          revDir: getComputedStyle(revTrack).animationDirection,
          hasMask: getComputedStyle(viewport).maskImage !== 'none' || getComputedStyle(viewport).webkitMaskImage !== 'none',
          revMaskImage: revViewportCs.maskImage,
          revWebkitMaskImage: revViewportCs.webkitMaskImage,
          hasAriaHiddenClone: clone !== null,
        };
      });

      assert.notEqual(initial.fwdAnim, 'none', 'Marquee track must animate in normal motion mode');
      assert.equal(initial.fwdPlay, 'running');
      assert.equal(initial.revDir, 'reverse', 'Reverse Marquee must run in reverse direction');
      assert.equal(initial.hasMask, true, 'fadeEdges Marquee must apply edge fade mask');
      assert.equal(initial.revMaskImage, 'none', 'fadeEdges={false} Marquee must not apply mask-image');
      assert.equal(initial.revWebkitMaskImage, 'none', 'fadeEdges={false} Marquee must not apply -webkit-mask-image');
      assert.equal(initial.hasAriaHiddenClone, true, 'Marquee must mark duplicated track group aria-hidden=true');

      // WCAG 2.2.2 Pause / Resume toggle
      const toggle = page.locator('#mq-forward [data-slot="marquee-toggle"]');
      assert.equal(await toggle.count(), 1, 'Marquee with showControls must render accessible pause/resume toggle');
      await toggle.click();
      await page.waitForFunction(
        () => {
          const fwd = document.getElementById('mq-forward');
          const track = fwd?.querySelector<HTMLElement>('[data-slot="marquee-track"]');
          return (
            fwd?.getAttribute('data-paused') === 'true' &&
            track !== null &&
            track !== undefined &&
            getComputedStyle(track).animationPlayState === 'paused'
          );
        },
        undefined,
        { timeout: 2000 },
      );
      const pausedState = await page.evaluate(
        () => getComputedStyle(document.querySelector('#mq-forward [data-slot="marquee-track"]')!).animationPlayState,
      );
      assert.equal(pausedState, 'paused', 'Clicking Pause must pause marquee animation');
      await toggle.click();
      await page.waitForFunction(
        () => {
          const fwd = document.getElementById('mq-forward');
          const track = fwd?.querySelector<HTMLElement>('[data-slot="marquee-track"]');
          return (
            fwd?.getAttribute('data-paused') === 'false' &&
            track !== null &&
            track !== undefined &&
            getComputedStyle(track).animationPlayState === 'running'
          );
        },
        undefined,
        { timeout: 2000 },
      );
      const resumedState = await page.evaluate(
        () => getComputedStyle(document.querySelector('#mq-forward [data-slot="marquee-track"]')!).animationPlayState,
      );
      assert.equal(resumedState, 'running', 'Clicking Resume must restart marquee animation');

      // prefers-reduced-motion: reduce collapses animation & hides clone
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(
        () => {
          const fwd = document.getElementById('mq-forward');
          if (!fwd) return false;
          const track = fwd.querySelector<HTMLElement>('[data-slot="marquee-track"]');
          const viewport = fwd.querySelector<HTMLElement>('[data-slot="marquee-viewport"]');
          const clone = fwd.querySelector<HTMLElement>('[data-slot="marquee-group"][aria-hidden="true"]');
          return (
            track !== null &&
            viewport !== null &&
            getComputedStyle(track).animationName === 'none' &&
            getComputedStyle(viewport).overflowX === 'auto' &&
            (clone === null || getComputedStyle(clone).display === 'none')
          );
        },
        undefined,
        { timeout: 2000 },
      );
      const reduced = await page.evaluate(() => {
        const fwd = document.getElementById('mq-forward')!;
        const track = fwd.querySelector<HTMLElement>('[data-slot="marquee-track"]')!;
        const viewport = fwd.querySelector<HTMLElement>('[data-slot="marquee-viewport"]')!;
        const clone = fwd.querySelector<HTMLElement>('[data-slot="marquee-group"][aria-hidden="true"]');
        return {
          animName: getComputedStyle(track).animationName,
          overflowX: getComputedStyle(viewport).overflowX,
          cloneHidden: clone === null || getComputedStyle(clone).display === 'none',
        };
      });
      assert.equal(reduced.animName, 'none', 'Reduced motion must stop Marquee animation');
      assert.equal(reduced.overflowX, 'auto', 'Reduced motion must enable horizontal scroll fallback');
      assert.equal(reduced.cloneHidden, true, 'Reduced motion must hide duplicated track items');
    } finally {
      await context.close();
    }
  });

  it('ScrollStage binds sticky progress 0..1 passively to native scroll and collapses under reduced motion', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#hero-stage[data-slot="scroll-stage"]', { timeout: 3000 });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const geom = await page.evaluate(() => {
        const stage = document.getElementById('hero-stage')!;
        const vp = stage.querySelector<HTMLElement>('[data-slot="scroll-stage-viewport"]')!;
        const rect = stage.getBoundingClientRect();
        return {
          topDoc: rect.top + window.scrollY,
          height: rect.height,
          stickyPos: getComputedStyle(vp).position,
        };
      });

      assert.ok(geom.height >= 900 * 2.4, `runwayVh=260 must produce tall runway, got ${geom.height}px`);
      assert.equal(geom.stickyPos, 'sticky');

      const readProgress = async (scrollY: number) => {
        await scrollToAndSync(page, scrollY, '#hero-stage');
        return page.evaluate(() => {
          const el = document.getElementById('hero-stage')!;
          return {
            attr: Number(el.getAttribute('data-scroll-progress') ?? 'NaN'),
            cssVar: Number(el.style.getPropertyValue('--scroll-progress') || 'NaN'),
          };
        });
      };

      const pStart = await readProgress(Math.max(0, geom.topDoc - 10));
      const pMid = await readProgress(geom.topDoc + (geom.height - 900) * 0.5);
      const pEnd = await readProgress(geom.topDoc + (geom.height - 900) + 20);

      assert.ok(pStart.attr <= 0.05 && pStart.cssVar <= 0.05, `Start progress should be ~0, got ${JSON.stringify(pStart)}`);
      assert.ok(pMid.attr > 0.35 && pMid.attr < 0.65, `Mid progress should be ~0.5, got ${JSON.stringify(pMid)}`);
      assert.ok(pEnd.attr >= 0.95 && pEnd.cssVar >= 0.95, `End progress should be ~1, got ${JSON.stringify(pEnd)}`);

      // Reduced motion collapses tall runway
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(
        () => {
          const vp = document.querySelector<HTMLElement>('#hero-stage [data-slot="scroll-stage-viewport"]');
          return vp !== null && getComputedStyle(vp).position === 'static';
        },
        undefined,
        { timeout: 2000 },
      );
      const reducedGeom = await page.evaluate(() => {
        const stage = document.getElementById('hero-stage')!;
        const vp = stage.querySelector<HTMLElement>('[data-slot="scroll-stage-viewport"]')!;
        return {
          height: stage.getBoundingClientRect().height,
          pos: getComputedStyle(vp).position,
        };
      });
      assert.ok(reducedGeom.height < 900 * 1.3, `Reduced motion must collapse ScrollStage runway, got ${reducedGeom.height}px`);
      assert.equal(reducedGeom.pos, 'static');
    } finally {
      await context.close();
    }
  });

  it('ScrollTrack translates cards horizontally from measured overflow, syncs keyboard focus to scroll, and degrades under reduced motion', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#process-track[data-slot="scroll-track"]', { timeout: 3000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(
        () => {
          const el = document.getElementById('process-track');
          return el !== null && el.getBoundingClientRect().height > 900;
        },
        undefined,
        { timeout: 3000 },
      );
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const trackGeom = await page.evaluate(() => {
        const el = document.getElementById('process-track')!;
        const rect = el.getBoundingClientRect();
        return {
          topDoc: rect.top + window.scrollY,
          height: rect.height,
        };
      });
      assert.ok(trackGeom.height > 1200, `ScrollTrack must auto-size runway from horizontal overflow, got ${trackGeom.height}px`);

      // Scroll to end of track runway and verify horizontal translateX + progressbar update
      await scrollToAndSync(page, trackGeom.topDoc + (trackGeom.height - 900) * 0.85, '#process-track');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const scrolled = await page.evaluate(() => {
        const rail = document.querySelector<HTMLElement>('#process-track [data-slot="scroll-track-rail"]')!;
        const bar = document.querySelector<HTMLElement>('#process-track [role="progressbar"]');
        const m = new DOMMatrixReadOnly(getComputedStyle(rail).transform);
        return {
          tx: m.m41,
          valuenow: Number(bar?.getAttribute('aria-valuenow') ?? '-1'),
        };
      });
      assert.ok(scrolled.tx < -200, `ScrollTrack rail must translate horizontally on scroll, got translateX=${scrolled.tx}px`);
      assert.ok(scrolled.valuenow >= 60, `ScrollTrack progressbar must update aria-valuenow, got ${scrolled.valuenow}`);

      // Reset to start of track and focus last card button -> must scroll runway so last card enters viewport
      await scrollToAndSync(page, trackGeom.topDoc, '#process-track');
      await page.locator('#step-btn-5').focus();
      await page.waitForFunction(
        (startY) => document.activeElement?.id === 'step-btn-5' && window.scrollY > startY,
        trackGeom.topDoc,
        { timeout: 2000 },
      );
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const focusedCardInView = await page.evaluate(() => {
        const btn = document.getElementById('step-btn-5')!;
        const r = btn.getBoundingClientRect();
        return { left: r.left, right: r.right, vw: window.innerWidth };
      });
      assert.ok(
        focusedCardInView.left >= -4 && focusedCardInView.right <= focusedCardInView.vw + 4,
        `Focusing off-screen card inside ScrollTrack must bring it into viewport, got ${JSON.stringify(focusedCardInView)}`,
      );

      // Reduced motion collapses runway and enables native horizontal overflow-x: auto with transform: none
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(
        () => {
          const track = document.getElementById('process-track');
          if (!track) return false;
          const rail = track.querySelector<HTMLElement>('[data-slot="scroll-track-rail"]');
          const vp = track.querySelector<HTMLElement>('[data-slot="scroll-track-viewport"]');
          return (
            rail !== null &&
            vp !== null &&
            track.getBoundingClientRect().height < 900 &&
            getComputedStyle(rail).transform === 'none' &&
            getComputedStyle(vp).overflowX === 'auto'
          );
        },
        undefined,
        { timeout: 2000 },
      );
      const reducedTrack = await page.evaluate(() => {
        const track = document.getElementById('process-track')!;
        const rail = track.querySelector<HTMLElement>('[data-slot="scroll-track-rail"]')!;
        const vp = track.querySelector<HTMLElement>('[data-slot="scroll-track-viewport"]')!;
        return {
          height: track.getBoundingClientRect().height,
          transform: getComputedStyle(rail).transform,
          overflowX: getComputedStyle(vp).overflowX,
        };
      });
      assert.ok(reducedTrack.height < 900, `Reduced motion must collapse ScrollTrack runway, got ${reducedTrack.height}px`);
      assert.equal(reducedTrack.transform, 'none', 'Reduced motion must clear ScrollTrack horizontal transform');
      assert.equal(reducedTrack.overflowX, 'auto', 'Reduced motion must enable horizontal scroll on ScrollTrack viewport');
    } finally {
      await context.close();
    }
  });
});
