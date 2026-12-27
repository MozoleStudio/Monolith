import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Avatar, AvatarGroup, MonolithProvider, Stepper, Timeline } from './src/index.ts';

const STEPS = [
  { id: '1', label: 'Core', description: '@mozole/monolith/core' },
  { id: '2', label: 'Components', description: '70 pieces' },
  { id: '3', label: 'Release', description: 'Verified' },
];

const TIMELINE_COMPACT = [
  { id: '1', title: 'Core Mathematics', timestamp: 'Complete', status: 'success' as const },
  { id: '2', title: 'Optical Glass', timestamp: 'Complete', status: 'success' as const },
  { id: '3', title: 'Component Coverage', timestamp: 'Active', status: 'accent' as const },
];

const TIMELINE_DETAILED = [
  { id: 'a', title: 'Init', timestamp: '10:00', description: 'Scaffolded core geometry tokens.' },
  { id: 'b', title: 'Verify', timestamp: '10:15', description: 'Checked concentric clearance.' },
];

function VisualStripsStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';

  return (
    <MonolithProvider theme="dark" density={density}>
      <div
        style={{
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '32px',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div id="stepper-host" style={{ width: '100%', maxWidth: 'var(--panel-dialog-md)' }}>
          <Stepper steps={STEPS} activeStep={1} />
        </div>

        <div id="timeline-compact-host" style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
          <Timeline items={TIMELINE_COMPACT} />
        </div>

        <div id="timeline-detailed-host" style={{ width: '100%', maxWidth: 'var(--panel-picker-max)' }}>
          <Timeline items={TIMELINE_DETAILED} />
        </div>

        <div id="avatar-group-host">
          <AvatarGroup>
            <Avatar fallback="AL" />
            <Avatar fallback="MN" />
            <Avatar fallback="UI" />
          </AvatarGroup>
        </div>

        <div id="avatar-group-names-host">
          <AvatarGroup max={2}>
            <Avatar name="Maya Novak" />
            <Avatar name="Uma Iyer" />
            <Avatar name="Ada Lovelace" />
          </AvatarGroup>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<VisualStripsStage />);
`;

describe('Stepper, Timeline, and AvatarGroup layout', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'stepper-timeline-and-avatars-harness.tsx' }),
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
        `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1.0"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('STEP-01: horizontal Stepper auto-switches to vertical in narrow 360px container (no stranded trailing 130px connector) and returns to horizontal at 900px', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.locator('#stepper-host [data-slot="stepper"] li').first().waitFor({ state: 'visible' });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const mobile = await page.evaluate(() => {
          const nav = document.querySelector<HTMLElement>('#stepper-host [data-slot="stepper"]')!;
          const items = [...nav.querySelectorAll<HTMLElement>('li')];
          const badges = items.map((li) => li.querySelector('span.monolith-shape')!.getBoundingClientRect());
          const connectors = items
            .map((li) => li.querySelector<HTMLElement>(':scope > div[aria-hidden="true"]'))
            .filter((el): el is HTMLElement => el !== null)
            .map((el) => el.getBoundingClientRect());
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            itemTops: items.map((li) => li.getBoundingClientRect().top),
            badgeCentersX: badges.map((b) => b.left + b.width / 2),
            connectors: connectors.map((c) => ({ w: c.width, h: c.height })),
          };
        });

        assert.ok(mobile.overflow <= 1, `${density}@360px overflow=${mobile.overflow}px`);
        // Vertical layout: each step is strictly below the previous step, badges aligned vertically, connectors vertical (h > w)
        for (let i = 1; i < mobile.itemTops.length; i++) {
          assert.ok(
            mobile.itemTops[i]! > mobile.itemTops[i - 1]! + 10,
            `${density}@360px expected vertical stacking of step ${i}`,
          );
          assert.ok(
            Math.abs(mobile.badgeCentersX[i]! - mobile.badgeCentersX[0]!) <= 1.5,
            `${density}@360px vertical step badges misaligned horizontally`,
          );
        }
        for (const conn of mobile.connectors) {
          assert.ok(
            conn.h > conn.w && conn.w <= 4,
            `${density}@360px expected vertical connector, got ${conn.w.toFixed(1)}x${conn.h.toFixed(1)}px`,
          );
        }

        // Resize to 900px -> switches back to 1-row horizontal
        await page.setViewportSize({ width: 900, height: 800 });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

        const desktop = await page.evaluate(() => {
          const nav = document.querySelector<HTMLElement>('#stepper-host [data-slot="stepper"]')!;
          const items = [...nav.querySelectorAll<HTMLElement>('li')];
          const badges = items.map((li) => li.querySelector('span.monolith-shape')!.getBoundingClientRect());
          const connectors = items
            .map((li) => li.querySelector<HTMLElement>(':scope > div[aria-hidden="true"]'))
            .filter((el): el is HTMLElement => el !== null)
            .map((el) => el.getBoundingClientRect());
          return {
            badgeCentersY: badges.map((b) => b.top + b.height / 2),
            connectors: connectors.map((c) => ({ w: c.width, h: c.height })),
          };
        });

        assert.ok(
          Math.max(...desktop.badgeCentersY) - Math.min(...desktop.badgeCentersY) < 1,
          `${density}@900px Stepper must restore single-row horizontal alignment`,
        );
        for (const conn of desktop.connectors) {
          assert.ok(
            conn.w > conn.h && conn.h <= 4,
            `${density}@900px expected horizontal connector, got ${conn.w.toFixed(1)}x${conn.h.toFixed(1)}px`,
          );
        }
      } finally {
        await ctx.close();
      }
    }
  });

  it('TIME-01: Timeline connector rails continuously bridge the vertical gap between nodes without collapsing to a 1x1.5px stub', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      for (const width of [360, 900] as const) {
        const ctx = await browser.newContext({ viewport: { width, height: 800 } });
        const page = await ctx.newPage();
        try {
          await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
          await page.locator('#timeline-compact-host [data-slot="timeline"] li').first().waitFor({ state: 'visible' });

          for (const hostId of ['timeline-compact-host', 'timeline-detailed-host']) {
            const rails = await page.evaluate((id) => {
              const items = [...document.querySelectorAll<HTMLElement>(`#${id} [data-slot="timeline"] > li`)];
              const results: Array<{
                idx: number;
                connW: number;
                connH: number;
                topGap: number;
                bottomGap: number;
                centerDeltaX: number;
                interNodeDist: number;
              }> = [];
              for (let i = 0; i < items.length - 1; i++) {
                const li = items[i]!;
                const nextLi = items[i + 1]!;
                const railCol = li.firstElementChild as HTMLElement;
                const node = railCol.querySelector<HTMLElement>('span.monolith-shape')!;
                const nextNode = nextLi.firstElementChild!.querySelector<HTMLElement>('span.monolith-shape')!;
                const conn = railCol.children[1] as HTMLElement | undefined;
                const nr = node.getBoundingClientRect();
                const nnr = nextNode.getBoundingClientRect();
                const cr = conn?.getBoundingClientRect();
                results.push({
                  idx: i,
                  connW: cr?.width ?? 0,
                  connH: cr?.height ?? 0,
                  topGap: cr ? cr.top - nr.bottom : 999,
                  bottomGap: cr ? nnr.top - cr.bottom : 999,
                  centerDeltaX: cr ? Math.abs(cr.left + cr.width / 2 - (nr.left + nr.width / 2)) : 999,
                  interNodeDist: nnr.top - nr.bottom,
                });
              }
              return results;
            }, hostId);

            for (const r of rails) {
              assert.ok(
                r.connH >= r.interNodeDist - 10 && r.connH >= 8,
                `${density}@${width}px #${hostId} item[${r.idx}] connector collapsed (${r.connW.toFixed(1)}x${r.connH.toFixed(1)}px for ${r.interNodeDist.toFixed(1)}px inter-node gap)`,
              );
              assert.ok(
                r.topGap >= 1 && r.topGap <= 8,
                `${density}@${width}px #${hostId} item[${r.idx}] topGap=${r.topGap.toFixed(1)}px`,
              );
              assert.ok(
                r.bottomGap >= 1 && r.bottomGap <= 8,
                `${density}@${width}px #${hostId} item[${r.idx}] bottomGap=${r.bottomGap.toFixed(1)}px`,
              );
              assert.ok(
                r.centerDeltaX <= 1.5,
                `${density}@${width}px #${hostId} item[${r.idx}] connector centerDeltaX=${r.centerDeltaX.toFixed(1)}px`,
              );
            }
          }
        } finally {
          await ctx.close();
        }
      }
    }
  });

  it('AVATAR-01: dense AvatarGroup MN+UI initials never clip under the neighboring avatar or its ring while preserving editorial glyph scale', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.locator('#avatar-group-host [data-slot="avatar"]').first().waitFor({ state: 'visible' });

        const report = await page.evaluate(() => {
          const checkGroup = (sel: string) => {
            const group = document.querySelector<HTMLElement>(sel)!;
            const wrappers = [...group.children] as HTMLElement[];
            const out: Array<{ label: string; textRight: number; nextLeft: number; nextRingPx: number; fontSize: number }> = [];
            for (let i = 0; i < wrappers.length - 1; i++) {
              const cur = wrappers[i]!;
              const next = wrappers[i + 1]!;
              const walker = document.createTreeWalker(cur, NodeFilter.SHOW_TEXT);
              const textNode = walker.nextNode();
              if (!textNode) continue;
              const range = document.createRange();
              range.selectNodeContents(textNode);
              const textRect = range.getBoundingClientRect();
              const nextRect = next.getBoundingClientRect();
              const nextBoxShadow = getComputedStyle(next).boxShadow;
              const ringMatches = [...nextBoxShadow.matchAll(/0px 0px 0px ([0-9.]+)px/g)].map((m) => parseFloat(m[1]!));
              const nextRingPx = ringMatches.length > 0 ? Math.max(...ringMatches) : 2;
              const fontSize = parseFloat(getComputedStyle(textNode.parentElement!).fontSize);
              out.push({
                label: (textNode.textContent ?? '').trim(),
                textRight: textRect.right,
                nextLeft: nextRect.left,
                nextRingPx,
                fontSize,
              });
            }
            return out;
          };
          return {
            fallbacks: checkGroup('#avatar-group-host [data-slot="avatar-group"]'),
            names: checkGroup('#avatar-group-names-host [data-slot="avatar-group"]'),
          };
        });

        for (const pair of [...report.fallbacks, ...report.names]) {
          const occludedEdge = pair.nextLeft - pair.nextRingPx;
          assert.ok(
            pair.textRight <= occludedEdge + 0.5,
            `${density} AvatarGroup "${pair.label}" text right=${pair.textRight.toFixed(1)}px clipped beneath next avatar ring at ${occludedEdge.toFixed(1)}px (nextLeft=${pair.nextLeft.toFixed(1)}, ring=${pair.nextRingPx}px)`,
          );
          if (density === 'editorial') {
            assert.ok(pair.fontSize >= 13.5, `editorial AvatarGroup must preserve >=14px glyph scale, got ${pair.fontSize}`);
          } else {
            assert.ok(pair.fontSize >= 11.5, `dense AvatarGroup must satisfy >=12u floor, got ${pair.fontSize}`);
          }
        }
      } finally {
        await ctx.close();
      }
    }
  });
});
