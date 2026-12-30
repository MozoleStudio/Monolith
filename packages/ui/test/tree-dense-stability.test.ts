import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/** Dense TreeView with a single folder open must settle: no bobbing of height, radius or padding. */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, TreeView } from './src/index.ts';
const items = [
  { id: 'root', label: '@mozole/monolith', children: [
    { id: 'w1', label: 'wave1-surfaces-actions', children: [{ id: 'a', label: 'Card.tsx' }, { id: 'b', label: 'TileStrip.tsx' }, { id: 'c', label: 'ScrollStage.tsx' }] },
    { id: 'w6', label: 'wave6-data-feedback', children: [{ id: 'd', label: 'DataTable.tsx' }, { id: 'e', label: 'Marquee.tsx' }] },
    { id: 'w7', label: 'wave7-data-visualization', children: [{ id: 'f', label: 'LineChart.tsx' }] },
  ] },
];
const mode = new URLSearchParams(location.search).get('open') ?? 'w6';
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="dense">
    <div style={{ padding: 24, width: 420 }}>
      <TreeView ariaLabel="tree" items={items} defaultExpandedIds={mode === 'w6' ? ['root', 'w6'] : ['root', 'w1', 'w6']} />
    </div>
  </MonolithProvider>,
);
`;

describe('Dense TreeView stability', () => {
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

  for (const open of ['w6', 'w1-w6']) {
    it(`settles with folders open: ${open}`, async () => {
      const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
      const page = await context.newPage();
      try {
        await page.goto(`${harness.baseUrl}/?open=${open}`, { waitUntil: 'load' });
        await page.waitForSelector('[data-slot="tree-view"]');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(() =>
          Boolean(document.querySelector('[data-slot="tree-view"]')?.getAttribute('style')?.includes('--r')),
        );
        const result = await page.evaluate(
          () =>
            new Promise<{ changes: number; heights: number[] }>((resolve) => {
              const tree = document.querySelector('[data-slot="tree-view"]') as HTMLElement;
              const samples: string[] = [];
              const heights: number[] = [];
              const start = performance.now();
              const tick = () => {
                const t = performance.now() - start;
                if (t > 400) {
                  samples.push(`${tree.style.getPropertyValue('--r')}|${tree.style.padding}|${Math.round(tree.getBoundingClientRect().height * 10) / 10}`);
                  heights.push(tree.getBoundingClientRect().height);
                }
                if (t < 2200) requestAnimationFrame(tick);
                else {
                  let changes = 0;
                  for (let i = 1; i < samples.length; i++) if (samples[i] !== samples[i - 1]) changes++;
                  resolve({ changes, heights });
                }
              };
              requestAnimationFrame(tick);
            }),
        );
        assert.equal(result.changes, 0, `tree geometry kept changing after load (${result.changes} changes, heights ${[...new Set(result.heights.map((h) => h.toFixed(1)))].join(', ')})`);
      } finally {
        await context.close();
      }
    });
  }

  it('settles when collapsing w1 leaves wave6 open interactively', async () => {
    const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await context.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?open=w1-w6`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="tree-view"]');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() =>
        Boolean(document.querySelector('[data-slot="tree-view"]')?.getAttribute('style')?.includes('--r')),
      );
      const w1Row = page.locator('[role="treeitem"]', { hasText: 'wave1-surfaces-actions' });
      await w1Row.click();
      await page.waitForFunction(
        () => {
          const tree = document.querySelector('[data-slot="tree-view"]');
          if (!tree) return false;
          const row = Array.from(tree.querySelectorAll('[role="treeitem"]')).find((el) =>
            el.textContent?.includes('wave1-surfaces-actions'),
          );
          if (!row || row.getAttribute('aria-expanded') !== 'false') return false;
          return tree.getAnimations({ subtree: true }).every((a) => a.playState !== 'running');
        },
        undefined,
        { timeout: 2000 },
      );
      await page.evaluate(
        () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      const result = await page.evaluate(
        () =>
          new Promise<{ changes: number; heights: number[] }>((resolve) => {
            const tree = document.querySelector('[data-slot="tree-view"]') as HTMLElement;
            const samples: string[] = [];
            const heights: number[] = [];
            const start = performance.now();
            const tick = () => {
              const t = performance.now() - start;
              samples.push(`${tree.style.getPropertyValue('--r')}|${tree.style.padding}|${Math.round(tree.getBoundingClientRect().height * 10) / 10}`);
              heights.push(tree.getBoundingClientRect().height);
              if (t < 1500) requestAnimationFrame(tick);
              else {
                let changes = 0;
                for (let i = 1; i < samples.length; i++) if (samples[i] !== samples[i - 1]) changes++;
                resolve({ changes, heights });
              }
            };
            requestAnimationFrame(tick);
          }),
      );
      assert.equal(result.changes, 0, `tree kept bobbing after interactive toggle (${result.changes} changes, heights ${[...new Set(result.heights.map((h) => h.toFixed(1)))].join(', ')})`);
    } finally {
      await context.close();
    }
  });
});
