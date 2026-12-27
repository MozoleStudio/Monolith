import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * DataTable sticky header translate, measured in Chromium.
 *
 * With horizontal overflow and no maxHeight the table scrolls inside a ScrollArea whose overflow
 * clips CSS `position: sticky`, so the header is pinned by a JS translateY instead. These tests pin
 * the observable geometry of that translate: the header stays at the viewport top while the page
 * scrolls, the translate grows with the scroll distance, it never slides the header past the
 * table's bottom edge, and scrolling back to the top releases it.
 */

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { DataTable, MonolithProvider, type DataTableColumn } from './src/index.ts';

interface Row {
  id: string;
  name: string;
  region: string;
  latency: string;
  owner: string;
  status: string;
}

const WIDE_COLUMNS: DataTableColumn<Row>[] = [
  { id: 'name', header: 'Service Name', accessor: (r) => r.name, sortable: true, width: '140px' },
  { id: 'region', header: 'Region', accessor: (r) => r.region, width: '140px' },
  { id: 'latency', header: 'Latency', accessor: (r) => r.latency, width: '140px' },
  { id: 'owner', header: 'Owner', accessor: (r) => r.owner, width: '140px' },
  { id: 'status', header: 'Status', accessor: (r) => r.status, width: '140px' },
];

const ROWS: Row[] = Array.from({ length: 40 }, (_, i) => ({
  id: 'r' + (i + 1),
  name: 'Service ' + String(i + 1).padStart(2, '0'),
  region: 'eu-central-1',
  latency: (10 + i) + ' ms',
  owner: 'Platform Team',
  status: i % 2 === 0 ? 'Healthy' : 'Degraded',
}));

createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div id="sticky-host" style={{ paddingTop: 120, paddingBottom: 900 }}>
      <DataTable columns={WIDE_COLUMNS} data={ROWS} getRowId={(r) => r.id} stickyHeader />
    </div>
  </MonolithProvider>,
);
`;

interface HeaderGeometry {
  headTop: number;
  headBottom: number;
  tableBottom: number;
  translateY: number;
}

describe('DataTable sticky header translate', () => {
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
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
    await page.goto(harness.baseUrl, { waitUntil: 'load' });
    await page.waitForSelector('#sticky-host thead');
    await settleFrames(page);
    return page;
  }

  /** Waits for n animation frames so scheduled scroll syncs and their writes have landed. */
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

  async function scrollPageTo(page: Page, y: number): Promise<void> {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await settleFrames(page);
  }

  async function readGeometry(page: Page): Promise<HeaderGeometry> {
    return page.evaluate(() => {
      const thead = document.querySelector<HTMLElement>('#sticky-host thead')!;
      const table = document.querySelector<HTMLElement>('#sticky-host table')!;
      const headRect = thead.getBoundingClientRect();
      const tableRect = table.getBoundingClientRect();
      const transform = getComputedStyle(thead).transform;
      const translateY = !transform || transform === 'none' ? 0 : new DOMMatrix(transform).m42;
      return {
        headTop: headRect.top,
        headBottom: headRect.bottom,
        tableBottom: tableRect.bottom,
        translateY,
      };
    });
  }

  /** Document-space top of the table, used to scroll a known distance into it. */
  async function tableDocumentTop(page: Page): Promise<number> {
    return page.evaluate(() => {
      const table = document.querySelector<HTMLElement>('#sticky-host table')!;
      return table.getBoundingClientRect().top + window.scrollY;
    });
  }

  it('pins the header at the viewport top with a translate that grows with the scroll', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      const tableTop = await tableDocumentTop(page);

      await scrollPageTo(page, tableTop + 300);
      const shallow = await readGeometry(page);
      assert.ok(
        shallow.headTop >= -1 && shallow.headTop <= 2,
        `header must stay pinned at the viewport top, got headTop=${shallow.headTop}`,
      );
      assert.ok(
        shallow.translateY > 100,
        `a 300px scroll into the table must produce a positive translate, got ${shallow.translateY}`,
      );

      await scrollPageTo(page, tableTop + 700);
      const deep = await readGeometry(page);
      assert.ok(
        deep.headTop >= -1 && deep.headTop <= 2,
        `header must remain pinned deeper into the table, got headTop=${deep.headTop}`,
      );
      assert.ok(
        deep.translateY > shallow.translateY + 300,
        `the translate must grow with the scroll distance (${shallow.translateY} -> ${deep.translateY})`,
      );
    } finally {
      await page.close();
    }
  });

  it('never slides the header past the bottom edge of the table', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await settleFrames(page);

      const geometry = await readGeometry(page);
      assert.ok(
        geometry.tableBottom < 0,
        'the table bottom must be scrolled past the viewport top for this check',
      );
      assert.ok(
        geometry.headBottom <= geometry.tableBottom + 1,
        `header bottom ${geometry.headBottom} must not pass the table bottom ${geometry.tableBottom}`,
      );
      assert.ok(
        geometry.headBottom >= geometry.tableBottom - 12,
        `header must rest against the table bottom (gap ${geometry.tableBottom - geometry.headBottom}px)`,
      );
    } finally {
      await page.close();
    }
  });

  it('releases the translate when the page scrolls back to the top', async (t) => {
    if (skipReason) return t.skip(skipReason);
    const page = await open();
    try {
      const tableTop = await tableDocumentTop(page);
      await scrollPageTo(page, tableTop + 700);
      const pinned = await readGeometry(page);
      assert.ok(pinned.translateY > 100, 'the header must be translated while scrolled into the table');

      await scrollPageTo(page, 0);
      const released = await readGeometry(page);
      assert.ok(
        Math.abs(released.translateY) <= 0.5,
        `the translate must be released at the top, got ${released.translateY}`,
      );
      assert.ok(
        released.headTop > 100,
        `the header must return to its natural position, got headTop=${released.headTop}`,
      );
    } finally {
      await page.close();
    }
  });
});
