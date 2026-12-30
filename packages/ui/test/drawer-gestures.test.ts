import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  MonolithProvider,
  ScrollArea,
} from './src/index.ts';

function App() {
  const [rightOpen, setRightOpen] = useState(false);
  const [interruptOpen, setInterruptOpen] = useState(false);
  const [bottomScrollAreaOpen, setBottomScrollAreaOpen] = useState(false);
  const [bottomTouchOpen, setBottomTouchOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button id="open-right" onClick={() => setRightOpen(true)}>Open Right</Button>
        <Button id="open-interrupt" onClick={() => setInterruptOpen(true)}>Open Interrupt</Button>
        <Button id="open-bottom-sa" onClick={() => setBottomScrollAreaOpen(true)}>Open Bottom ScrollArea</Button>
        <Button id="open-bottom-touch" onClick={() => setBottomTouchOpen(true)}>Open Bottom Touch</Button>
      </div>

      <Drawer open={rightOpen} onOpenChange={setRightOpen}>
        <DrawerContent id="right-drawer" side="right" dismissThresholdPx={240}>
          <DrawerHeader>
            <DrawerTitle>Right Sheet</DrawerTitle>
            <DrawerDescription>Mid-settle grab and reduced-motion recovery.</DrawerDescription>
          </DrawerHeader>
          <div style={{ height: 240 }}>Drag target area</div>
        </DrawerContent>
      </Drawer>

      <Drawer
        open={interruptOpen}
        onOpenChange={(next) => {
          setInterruptOpen(next);
          if (!next) {
            window.setTimeout(() => setInterruptOpen(true), 90);
          }
        }}
      >
        <DrawerContent
          id="interrupt-drawer"
          side="right"
          dismissThresholdPx={100}
          style={{ transition: 'opacity 777ms linear', translate: '0px' } as React.CSSProperties}
        >
          <DrawerHeader>
            <DrawerTitle>Interrupt Sheet</DrawerTitle>
            <DrawerDescription>Reopens during dismissal.</DrawerDescription>
          </DrawerHeader>
          <div style={{ height: 200 }}>Interrupt target area</div>
        </DrawerContent>
      </Drawer>

      <Drawer open={bottomScrollAreaOpen} onOpenChange={setBottomScrollAreaOpen}>
        <DrawerContent id="bottom-sa-drawer" side="bottom">
          <DrawerHeader>
            <DrawerTitle>ScrollArea Sheet</DrawerTitle>
            <DrawerDescription>Scrollbar drag must not drag or dismiss drawer.</DrawerDescription>
          </DrawerHeader>
          <ScrollArea
            id="drawer-scroll-area"
            scrollbarVisibility="present"
            maxHeight={140}
          >
            {Array.from({ length: 30 }, (_, i) => (
              <div key={i} style={{ padding: '10px 12px' }}>Scroll row {i}</div>
            ))}
          </ScrollArea>
        </DrawerContent>
      </Drawer>

      <Drawer open={bottomTouchOpen} onOpenChange={setBottomTouchOpen}>
        <DrawerContent id="bottom-touch-drawer" side="bottom">
          <DrawerHeader id="bottom-touch-header">
            <DrawerTitle id="bottom-touch-title">Touch Sheet</DrawerTitle>
            <DrawerDescription>Swipe down from header on touch to dismiss.</DrawerDescription>
          </DrawerHeader>
          <div
            id="bottom-touch-inner-scroll"
            style={{ height: 140, overflowY: 'auto' }}
          >
            {Array.from({ length: 24 }, (_, i) => (
              <div key={i} style={{ padding: '10px 12px' }}>Touch row {i}</div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

async function waitForDrawerSettled(page: import('playwright').Page, id: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    (elId) => {
      const el = document.getElementById(elId);
      if (!el) return false;
      return !el.hasAttribute('data-starting-style') && el.getAnimations().length === 0;
    },
    id,
    { timeout: 3000 },
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
}

async function readTransformX(page: import('playwright').Page, id: string): Promise<number> {
  return page.evaluate((elId) => {
    const el = document.getElementById(elId);
    if (!el) return 0;
    const tr = getComputedStyle(el).transform;
    if (!tr || tr === 'none') return 0;
    const m3 = tr.match(/matrix3d\(([^)]+)\)/);
    if (m3) return Number(m3[1]!.split(',')[12]);
    const m = tr.match(/matrix\(([^)]+)\)/);
    return m ? Number(m[1]!.split(',')[4]) : 0;
  }, id);
}

describe('Drawer physics and gestures', { concurrency: 2 }, () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'drawer-gestures-harness.tsx' }),
      Promise.resolve(readTestCss()),
    ]);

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
        `<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('DRW-C1: mid-settle grab preserves offset without snap, uncommitted release resumes settle, and drag delta combines with dragBase', async () => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.locator('#open-right').click();
      await page.locator('#right-drawer').waitFor({ state: 'visible' });
      await waitForDrawerSettled(page, 'right-drawer');

      const box = (await page.locator('#right-drawer').boundingBox())!;
      const startX = box.x + 80;
      const startY = box.y + box.height / 2;

      // 1. Drag +180px and release to start Engine 1 spring settle
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 180, startY, { steps: 6 });
      await page.mouse.up();

      // Grab mid-settle once the spring is clearly returning from +180px toward 0
      await page.waitForFunction(() => {
        const el = document.getElementById('right-drawer');
        if (!el) return false;
        const tr = getComputedStyle(el).transform;
        if (!tr || tr === 'none') return false;
        const m3 = tr.match(/matrix3d\(([^)]+)\)/);
        const x = m3
          ? Number(m3[1]!.split(',')[12])
          : Number(tr.match(/matrix\(([^)]+)\)/)?.[1]?.split(',')[4] ?? 0);
        return x < 175 && x > 60;
      }, undefined, { timeout: 600 });
      const midX = await readTransformX(page, 'right-drawer');
      assert.ok(midX > 30, `Drawer should still be settling mid-flight, got ${midX}`);

      await page.mouse.move(startX + midX, startY);
      await page.mouse.down();
      // Immediately after pointerdown (before React async commit), offset must NOT jump back to 0
      const rightAfterGrab = await readTransformX(page, 'right-drawer');
      assert.ok(
        rightAfterGrab > 20 && rightAfterGrab <= midX + 5,
        `Mid-settle grab must hold offset without jumping to 0 (mid=${midX}, afterGrab=${rightAfterGrab})`,
      );

      // 2. Uncommitted release (< 4px move) must resume spring settle to 0 instead of stalling mid-air
      await page.mouse.up();
      await page.waitForFunction(() => {
        const el = document.getElementById('right-drawer');
        if (!el) return false;
        const tr = getComputedStyle(el).transform;
        if (!tr || tr === 'none') return true;
        const m3 = tr.match(/matrix3d\(([^)]+)\)/);
        const x = m3 ? Number(m3[1]!.split(',')[12]) : Number(tr.match(/matrix\(([^)]+)\)/)?.[1]?.split(',')[4] ?? 0);
        return Math.abs(x) < 1;
      }, undefined, { timeout: 1500 });
      const afterUncommittedRelease = await readTransformX(page, 'right-drawer');
      assert.ok(
        Math.abs(afterUncommittedRelease) < 2,
        `Uncommitted release from mid-settle must finish settling to 0, got ${afterUncommittedRelease}`,
      );

      // 3. Grab mid-settle and drag -30px back toward rest: offset must reflect dragBase - 30 (no rubber-band distortion)
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 180, startY, { steps: 6 });
      await page.mouse.up();

      await page.waitForFunction(() => {
        const el = document.getElementById('right-drawer');
        if (!el) return false;
        const tr = getComputedStyle(el).transform;
        if (!tr || tr === 'none') return false;
        const m3 = tr.match(/matrix3d\(([^)]+)\)/);
        const x = m3
          ? Number(m3[1]!.split(',')[12])
          : Number(tr.match(/matrix\(([^)]+)\)/)?.[1]?.split(',')[4] ?? 0);
        return x < 175 && x > 60;
      }, undefined, { timeout: 600 });
      const baseBeforeDrag = await readTransformX(page, 'right-drawer');
      assert.ok(baseBeforeDrag > 50, `Expected base > 50px mid-settle, got ${baseBeforeDrag}`);

      await page.mouse.move(startX + baseBeforeDrag, startY);
      await page.mouse.down();
      const capturedBase = await readTransformX(page, 'right-drawer');
      await page.mouse.move(startX + baseBeforeDrag - 30, startY, { steps: 4 });
      const afterMinus30 = await readTransformX(page, 'right-drawer');
      const expected = capturedBase - 30;
      assert.ok(
        Math.abs(afterMinus30 - expected) <= 6,
        `Dragging -30px from mid-settle ${capturedBase.toFixed(1)}px must yield ~${expected.toFixed(1)}px (linear 1:1, no rubber-band distortion), got ${afterMinus30.toFixed(1)}px`,
      );

      // 4. From mid-settle capturedBase, dragging +delta so (capturedBase + delta >= 240) must dismiss
      await page.mouse.move(startX + baseBeforeDrag + (245 - capturedBase), startY, { steps: 5 });
      await page.mouse.up();
      await page.locator('#right-drawer').waitFor({ state: 'hidden' });
    } finally {
      await context.close();
    }
  });

  it('DRW-C4: drag dismissal keeps visible offset and v0 in an Engine 1 spring instead of snapping to CSS exit', async () => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.locator('#open-right').click();
      await page.locator('#right-drawer').waitFor({ state: 'visible' });
      await waitForDrawerSettled(page, 'right-drawer');

      const box = (await page.locator('#right-drawer').boundingBox())!;
      const startX = box.x + 80;
      const startY = box.y + box.height / 2;
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      for (let step = 1; step <= 8; step += 1) {
        await page.mouse.move(startX + (260 * step) / 8, startY);
        if (step < 8) await page.waitForTimeout(12);
      }
      const releasedX = await readTransformX(page, 'right-drawer');
      assert.ok(releasedX >= 250, `dismiss drag must reach the threshold at the release point, got ${releasedX}`);
      await page.mouse.up();

      const probe = await page.evaluate(() => {
        const el = document.getElementById('right-drawer');
        if (!el) return null;
        const parseX = (transform: string) => {
          const m3 = transform.match(/matrix3d\(([^)]+)\)/);
          if (m3) return Number(m3[1]!.split(',')[12]);
          const m = transform.match(/matrix\(([^)]+)\)/);
          return m ? Number(m[1]!.split(',')[4]) : 0;
        };
        const parseKeyX = (transform: string) => {
          const m = transform.match(/translate3d\(\s*([-0-9.]+)px/);
          return m ? Number(m[1]) : NaN;
        };
        const anim = el
          .getAnimations()
          .find((animation) => animation.id === 'monolith-spring-settle' && animation.playState === 'running');
        const cs = getComputedStyle(el);
        if (!anim) {
          return {
            missing: true,
            x: parseX(cs.transform),
            transition: cs.transitionProperty,
            translate: cs.translate,
          };
        }
        const timing = anim.effect!.getTiming();
        const frames = (anim.effect as KeyframeEffect).getKeyframes() as Array<{ transform?: string | null }>;
        return {
          missing: false,
          easing: timing.easing,
          fill: timing.fill,
          first: parseKeyX(String(frames[0]?.transform ?? '')),
          last: parseKeyX(String(frames[frames.length - 1]?.transform ?? '')),
          x: parseX(cs.transform),
          transition: cs.transitionProperty,
          translate: cs.translate,
        };
      });
      assert.ok(probe, 'drawer disappeared before the dismissal spring could be observed');
      assert.equal(probe.missing, false, `dismissal must run the WAAPI spring; got ${JSON.stringify(probe)}`);
      const springFirst = probe.first;
      const springLast = probe.last;
      assert.ok(springFirst !== undefined && springLast !== undefined, `spring keyframes missing: ${JSON.stringify(probe)}`);
      assert.ok(Math.abs(springFirst - releasedX) <= 2, `spring starts at visible release ${releasedX}, got ${springFirst}`);
      assert.ok(springLast > springFirst + 50, `spring must travel toward the closed edge, got ${springFirst} -> ${springLast}`);
      assert.equal(probe.easing, 'linear');
      assert.equal(probe.fill, 'forwards');
      assert.ok(!String(probe.transition).includes('translate'), `no second CSS translate exit may run (${probe.transition})`);
      assert.equal(probe.translate, 'none', 'CSS ending translation should be suppressed during the spring dismissal');
      assert.ok(probe.x > 150, `drawer must not snap to 0 on release (x=${probe.x})`);
      await page.waitForTimeout(25);
      const stillMoving = await readTransformX(page, 'right-drawer');
      assert.ok(stillMoving > 150, `dismissal must stay away from 0 while springing out (x=${stillMoving})`);
      await page.locator('#right-drawer').waitFor({ state: 'hidden', timeout: 3000 });
    } finally {
      await context.close();
    }
  });

  it('DRW-C5: reopening during drag dismissal preserves visible offset/velocity and restores caller styles', async () => {
    for (const reducedMotion of [false, true] as const) {
      const context = await browser.newContext({
        viewport: { width: 1200, height: 900 },
        reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
      });
      const page = await context.newPage();
      try {
        await page.goto(baseUrl, { waitUntil: 'load' });
        await page.locator('#open-interrupt').click();
        await page.locator('#interrupt-drawer').waitFor({ state: 'visible' });
        await waitForDrawerSettled(page, 'interrupt-drawer');

        const box = (await page.locator('#interrupt-drawer').boundingBox())!;
        const startX = box.x + 60;
        const startY = box.y + box.height / 2;
        await page.mouse.move(startX, startY);
        await page.mouse.down();
        for (let step = 1; step <= 6; step += 1) {
          await page.mouse.move(startX + (160 * step) / 6, startY);
          if (step < 6) await page.waitForTimeout(12);
        }
        await page.mouse.up();

        if (!reducedMotion) {
          await page.waitForTimeout(120);
          const midX = await readTransformX(page, 'interrupt-drawer');
          assert.ok(midX > 10, `reopen must continue from the live visible offset, not snap to 0 (x=${midX})`);
        }

        await page.waitForFunction(
          () => {
            const el = document.getElementById('interrupt-drawer');
            if (!el) return false;
            return (
              el.hasAttribute('data-open') &&
              !el.hasAttribute('data-ending-style') &&
              el.getAnimations().length === 0
            );
          },
          undefined,
          { timeout: 2500 },
        );

        const final = await page.evaluate(() => {
          const el = document.getElementById('interrupt-drawer')!;
          const rect = el.getBoundingClientRect();
          const transform = getComputedStyle(el).transform;
          let tx = 0;
          if (transform && transform !== 'none') {
            const m3 = transform.match(/matrix3d\(([^)]+)\)/);
            const m = transform.match(/matrix\(([^)]+)\)/);
            tx = m3 ? Number(m3[1]!.split(',')[12]) : m ? Number(m[1]!.split(',')[4]) : 0;
          }
          return {
            left: rect.left,
            transform: tx,
            transition: el.style.transition,
            translate: el.style.translate,
            animations: el.getAnimations().length,
            open: el.hasAttribute('data-open'),
          };
        });
        assert.ok(
          Math.abs(final.left - box.x) <= 1,
          `${reducedMotion ? 'reduced-motion ' : ''}reopened drawer must rest at its open position ${box.x}, got ${final.left}`,
        );
        assert.ok(
          Math.abs(final.transform) <= 1,
          `${reducedMotion ? 'reduced-motion ' : ''}reopened drawer must clear the dismissal transform, got ${final.transform}`,
        );
        assert.equal(final.transition, 'opacity 777ms linear', 'caller transition style must be restored after dismissal cleanup');
        assert.equal(final.translate, '0px', 'caller translate style must be restored after dismissal cleanup');
        assert.equal(final.animations, 0, 'interrupted dismissal must leave no finished/canceled spring animation attached');
        assert.equal(final.open, true, 'interrupting the close must leave the drawer open');
      } finally {
        await context.close();
      }
    }
  });

  it('DRW-C3: toggling prefers-reduced-motion on then off clears settle WAAPI fill cleanly so subsequent drags move normally', async () => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.locator('#open-right').click();
      await page.locator('#right-drawer').waitFor({ state: 'visible' });
      await waitForDrawerSettled(page, 'right-drawer');

      const box = (await page.locator('#right-drawer').boundingBox())!;
      const startX = box.x + 80;
      const startY = box.y + box.height / 2;

      // Start a settle spring
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 100, startY, { steps: 4 });
      await page.mouse.up();
      await page.waitForFunction(
        () => {
          const el = document.getElementById('right-drawer');
          return Boolean(
            el?.getAnimations().some((a) => a.id === 'monolith-spring-settle' && a.playState === 'running'),
          );
        },
        undefined,
        { timeout: 2000 },
      );

      // Toggle reduced-motion ON mid-settle, then wait for finish() + cancel() cleanup before restoring
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.waitForFunction(
        () => {
          const el = document.getElementById('right-drawer');
          return Boolean(el) && !el!.getAnimations().some((a) => a.id === 'monolith-spring-settle');
        },
        undefined,
        { timeout: 2000 },
      );
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.waitForFunction(
        () => {
          const raw = getComputedStyle(document.documentElement).getPropertyValue('--dur-md').trim();
          const ms = raw.endsWith('ms') ? Number.parseFloat(raw) : raw.endsWith('s') ? Number.parseFloat(raw) * 1000 : 0;
          return ms > 1;
        },
        undefined,
        { timeout: 2000 },
      );
      await page.evaluate(
        () =>
          new Promise<void>((resolve) => {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
          }),
      );

      // Now perform a real drag +60px and verify the slab tracks +60px (not pinned by lingering WAAPI fill)
      await page.mouse.move(startX, startY);
      await page.mouse.down();
      await page.mouse.move(startX + 60, startY, { steps: 4 });
      const draggedX = await readTransformX(page, 'right-drawer');
      await page.mouse.up();

      assert.ok(
        draggedX >= 50,
        `Drawer must move ~60px on drag after reduced-motion toggle, got ${draggedX}px`,
      );
    } finally {
      await context.close();
    }
  });

  it('DRW-04: dragging inner ScrollArea vertical scrollbar thumb inside bottom Drawer scrolls content and never moves or closes Drawer', async () => {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.locator('#open-bottom-sa').click();
      await page.locator('#bottom-sa-drawer').waitFor({ state: 'visible' });
      await waitForDrawerSettled(page, 'bottom-sa-drawer');

      // Hover ScrollArea so Base UI mounts its vertical scrollbar track, then drag thumb down 120px
      const saBox = (await page.locator('#bottom-sa-drawer [data-slot="scroll-area"]').boundingBox())!;
      await page.mouse.move(saBox.x + saBox.width / 2, saBox.y + saBox.height / 2);
      const scrollbar = page.locator('#bottom-sa-drawer [data-slot="scroll-area"] [data-orientation="vertical"]').last();
      await scrollbar.waitFor({ state: 'visible' });
      const sbBox = (await scrollbar.boundingBox())!;

      const dragX = sbBox.x + sbBox.width / 2;
      const dragY = sbBox.y + 12;
      await page.mouse.move(dragX, dragY);
      await page.mouse.down();
      await page.mouse.move(dragX, dragY + 120, { steps: 8 });

      const midDragTransform = await page.evaluate(() =>
        getComputedStyle(document.getElementById('bottom-sa-drawer')!).transform,
      );
      await page.mouse.up();
      await page.waitForTimeout(150);

      const state = await page.evaluate(() => {
        const drawer = document.getElementById('bottom-sa-drawer');
        const viewport = document.querySelector<HTMLElement>('#bottom-sa-drawer [data-slot="scroll-area-viewport"]');
        return {
          drawerVisible: Boolean(drawer),
          scrollTop: viewport?.scrollTop ?? 0,
        };
      });

      assert.equal(
        midDragTransform,
        'none',
        `Dragging ScrollArea scrollbar thumb must not move bottom Drawer, got transform=${midDragTransform}`,
      );
      assert.equal(state.drawerVisible, true, 'Dragging ScrollArea scrollbar thumb must not close bottom Drawer');
      assert.ok(state.scrollTop > 0, `ScrollArea should scroll on thumb drag, got scrollTop=${state.scrollTop}`);
    } finally {
      await context.close();
    }
  });

  it('DRW-05: touch-dragging bottom Drawer from its header/title 150px down under hasTouch emulation does not pointercancel and closes Drawer', async () => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 700 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.locator('#open-bottom-touch').click();
      await page.locator('#bottom-touch-drawer').waitFor({ state: 'visible' });
      await waitForDrawerSettled(page, 'bottom-touch-drawer');

      await page.evaluate(() => {
        (window as unknown as { __cancelCount: number }).__cancelCount = 0;
        document.getElementById('bottom-touch-drawer')!.addEventListener('pointercancel', () => {
          (window as unknown as { __cancelCount: number }).__cancelCount += 1;
        });
      });

      const titleBox = (await page.locator('#bottom-touch-title').boundingBox())!;
      const startX = Math.round(titleBox.x + titleBox.width / 2);
      const startY = Math.round(titleBox.y + titleBox.height / 2);

      const cdp = await context.newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: startX, y: startY, id: 1 }],
      });
      for (let step = 1; step <= 10; step += 1) {
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: startX, y: startY + step * 15, id: 1 }],
        });
        await page.waitForTimeout(12);
      }
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        touchPoints: [],
      });

      await page.locator('#bottom-touch-drawer').waitFor({ state: 'hidden' });
      const cancelCount = await page.evaluate(
        () => (window as unknown as { __cancelCount: number }).__cancelCount,
      );
      assert.equal(cancelCount, 0, `Touch swipe from DrawerTitle must not emit pointercancel, got ${cancelCount}`);
    } finally {
      await context.close();
    }
  });
});
