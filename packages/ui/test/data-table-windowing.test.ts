import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * DataTable row windowing, measured in Chromium.
 *
 * `virtualize` mounts only the rows around the viewport instead of the whole dataset. These tests
 * pin the observable contract of that window: which `data-row-index` values exist in the DOM at
 * rest, after a scroll, after a burst of scrolls, and where keyboard focus lands when End/Home
 * jump to rows that are not mounted yet. The stride is the component's own estimate (44 px editorial
 * row + 4 px row gap = 48 px) and the default overscan is 6 rows, so a scrollTop of 2400 puts the
 * first visible row at 50 and the window start at 44.
 */

const ROW_COUNT = 200;
const STRIDE_PX = 48;
const OVERSCAN = 6;

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable, MonolithProvider, type DataTableColumn } from './src/index.ts';

interface Row {
  id: string;
  name: string;
  count: number;
}

const COLUMNS: DataTableColumn<Row>[] = [
  { id: 'name', header: 'Name', accessor: (r) => r.name, sortable: true },
  { id: 'count', header: 'Count', accessor: (r) => r.count },
];

const ROWS: Row[] = Array.from({ length: ${ROW_COUNT} }, (_, i) => ({
  id: 'r' + (i + 1),
  name: 'Row ' + (i + 1),
  count: (i + 1) * 100,
}));

createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div style={{ width: 640, padding: 24, boxSizing: 'border-box' }}>
      <DataTable columns={COLUMNS} data={ROWS} getRowId={(r) => r.id} virtualize maxHeight={360} />
    </div>
  </MonolithProvider>,
);
`;

const VIEWPORT = '[data-slot="scroll-area-viewport"]';

describe('DataTable row windowing', () => {
  let browser: Browser | undefined;
  let harness: MountedHarness | undefined;
  let skipReason: string | undefined;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    try {
      browser = await acquireBrowser();
    } catch (error) {
      // A missing Chromium is an environment gap, not a conformance result.
      skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
    }
  });

  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function open(): Promise<Page> {
    assert.ok(browser && harness, 'Harness is not available');
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 } });
    await page.goto(harness.baseUrl, { waitUntil: 'load' });
    await page.waitForSelector('[data-slot="data-table"] tbody tr[data-row-index]');
    await settleFrames(page);
    return page;
  }

  /** Waits for n animation frames so scheduled scroll syncs and their renders have landed. */
  async function settleFrames(page: Page, frames = 3): Promise<void> {
    await page.evaluate(
      (n) =>
        new Promise((resolve) => {
          let seen = 0;
          const tick = () => {
            seen += 1;
            if (seen >= n) resolve(null);
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
      frames,
    );
  }

  /** The data-row-index values currently mounted in the table body, in document order. */
  async function renderedIndices(page: Page): Promise<number[]> {
    return page.evaluate(() =>
      Array.from(document.querySelectorAll('tbody tr[data-row-index]')).map((tr) =>
        Number(tr.getAttribute('data-row-index')),
      ),
    );
  }

  function assertContiguous(indices: number[]): void {
    for (let i = 1; i < indices.length; i += 1) {
      assert.equal(indices[i], indices[i - 1]! + 1, 'the window must be a contiguous index range');
    }
  }

  it('mounts only the visible window plus overscan, not the whole dataset', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      const indices = await renderedIndices(page);
      assert.ok(indices.length > 0, 'some rows must be mounted');
      assert.ok(
        indices.length < ROW_COUNT / 2,
        `windowing must mount a fraction of ${ROW_COUNT} rows, got ${indices.length}`,
      );
      assert.equal(indices[0], 0, 'at rest the window starts at the first row');
      assert.ok(indices[indices.length - 1]! < ROW_COUNT - 1, 'the tail rows stay unmounted');
      assertContiguous(indices);
    } finally {
      await page.close();
    }
  });

  it('scrolling moves the window to the scrolled range', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      const scrollTop = 50 * STRIDE_PX;
      await page.evaluate(
        ({ selector, top }) => {
          const viewport = document.querySelector<HTMLElement>(selector)!;
          viewport.scrollTop = top;
        },
        { selector: VIEWPORT, top: scrollTop },
      );
      await settleFrames(page);

      const indices = await renderedIndices(page);
      const expectedStart = 50 - OVERSCAN;
      assert.ok(
        Math.abs(indices[0]! - expectedStart) <= 1,
        `window must start near row ${expectedStart} after scrolling to ${scrollTop}px, got ${indices[0]}`,
      );
      assert.ok(indices.includes(50), 'the first visible row must be inside the window');
      assert.ok(indices[indices.length - 1]! < ROW_COUNT - 1, 'the tail still stays unmounted');
      assertContiguous(indices);
    } finally {
      await page.close();
    }
  });

  it('a burst of scrolls lands the window on the latest position', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      await page.evaluate((selector) => {
        const viewport = document.querySelector<HTMLElement>(selector)!;
        viewport.scrollTop = 10 * 48;
        viewport.scrollTop = 50 * 48;
        viewport.scrollTop = 100 * 48;
      }, VIEWPORT);
      await settleFrames(page);

      const indices = await renderedIndices(page);
      const expectedStart = 100 - OVERSCAN;
      assert.ok(
        Math.abs(indices[0]! - expectedStart) <= 1,
        `the window must follow the latest scrollTop (start ${expectedStart}), got ${indices[0]}`,
      );
      assert.ok(indices.includes(100), 'the latest first visible row must be mounted');
      assertContiguous(indices);
    } finally {
      await page.close();
    }
  });

  it('End and Home focus the boundary rows and scroll the window to them', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      await page.evaluate(() => {
        const row = document.querySelector<HTMLElement>('tbody tr[tabindex="0"]');
        if (!row) throw new Error('The table body exposes no tab stop');
        row.focus();
      });

      await page.keyboard.press('End');
      await settleFrames(page);
      const afterEnd = await page.evaluate(() => ({
        focusedIndex: (document.activeElement as HTMLElement | null)?.getAttribute('data-row-index'),
        maxMounted: Math.max(
          ...Array.from(document.querySelectorAll('tbody tr[data-row-index]')).map((tr) =>
            Number(tr.getAttribute('data-row-index')),
          ),
        ),
      }));
      assert.equal(
        afterEnd.focusedIndex,
        String(ROW_COUNT - 1),
        'End must focus the last row even though it was not mounted before the jump',
      );
      assert.equal(afterEnd.maxMounted, ROW_COUNT - 1, 'the window must scroll to the last row');

      await page.keyboard.press('Home');
      await settleFrames(page);
      const afterHome = await page.evaluate(() => ({
        focusedIndex: (document.activeElement as HTMLElement | null)?.getAttribute('data-row-index'),
        minMounted: Math.min(
          ...Array.from(document.querySelectorAll('tbody tr[data-row-index]')).map((tr) =>
            Number(tr.getAttribute('data-row-index')),
          ),
        ),
      }));
      assert.equal(afterHome.focusedIndex, '0', 'Home must focus the first row');
      assert.equal(afterHome.minMounted, 0, 'the window must scroll back to the first row');
    } finally {
      await page.close();
    }
  });
});
