import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { TOUCH_MIN_PX } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React, { useRef, useState } from 'react';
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
  { id: 'region', header: 'Region', accessor: (r) => r.region, sortable: true, width: '140px' },
  { id: 'latency', header: 'Latency', accessor: (r) => r.latency, sortable: true, width: '140px' },
  { id: 'owner', header: 'Owner', accessor: (r) => r.owner, width: '140px' },
  { id: 'status', header: 'Status', accessor: (r) => r.status, width: '140px' },
];

const ROWS_40: Row[] = Array.from({ length: 40 }, (_, i) => ({
  id: 'r' + (i + 1),
  name: 'Service ' + String(i + 1).padStart(2, '0'),
  region: 'eu-central-1',
  latency: (10 + i) + ' ms',
  owner: 'Platform Team',
  status: i % 2 === 0 ? 'Healthy' : 'Degraded',
}));

const ROWS_4: Row[] = ROWS_40.slice(0, 4);

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const caseId = params.get('case') ?? 'touch';
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const changeCountRef = useRef(0);

  const handleSelectedChange = (next: Set<string>) => {
    changeCountRef.current += 1;
    (window as unknown as { __dtChangeCount?: number }).__dtChangeCount = changeCountRef.current;
    setSelected(next);
  };

  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: 16, boxSizing: 'border-box', width: '100%' }}>
        {caseId === 'touch' && (
          <div id="touch-host" style={{ width: '100%' }}>
            <DataTable
              columns={WIDE_COLUMNS.slice(0, 2)}
              data={ROWS_4}
              getRowId={(r) => r.id}
              selectable
              selectedRowIds={selected}
              onSelectedRowIdsChange={handleSelectedChange}
            />
          </div>
        )}

        {caseId === 'scroll-sticky' && (
          <div id="sticky-host" style={{ paddingTop: 120, paddingBottom: 900 }}>
            <DataTable
              columns={WIDE_COLUMNS}
              data={ROWS_40}
              getRowId={(r) => r.id}
              selectable
              stickyHeader
            />
          </div>
        )}

        {caseId === 'cell-click' && (
          <div id="cell-click-host" style={{ width: 820 }}>
            <DataTable
              columns={WIDE_COLUMNS.slice(0, 3)}
              data={ROWS_4}
              getRowId={(r) => r.id}
              selectable
              selectedRowIds={selected}
              onSelectedRowIdsChange={handleSelectedChange}
            />
          </div>
        )}

        {caseId === 'gutter' && (
          <div id="gutter-host" style={{ width: '100%' }}>
            <DataTable
              columns={WIDE_COLUMNS}
              data={ROWS_40}
              getRowId={(r) => r.id}
              maxHeight={240}
            />
          </div>
        )}
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

describe('DataTable & ScrollArea touch and scroll', () => {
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

  it('TOUCH-01: dense coarse DataTable keeps >=44px row pitch and touchscreen.tap ±21.5px never cross-triggers header or neighbor rows', async () => {
    const coarseCtx = await browser.newContext({
      hasTouch: true,
      viewport: { width: 360, height: 800 },
    });
    const fineCtx = await browser.newContext({
      hasTouch: false,
      viewport: { width: 900, height: 800 },
    });

    try {
      const page = await coarseCtx.newPage();
      await page.goto(`${harness.baseUrl}/?density=dense&case=touch`, { waitUntil: 'load' });
      await page.waitForSelector('#touch-host tbody tr');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const geometry = await page.evaluate(() => {
        const headerRow = document.querySelector<HTMLElement>('#touch-host thead tr')!;
        const row0 = document.querySelector<HTMLElement>('#touch-host tbody tr[data-row-index="0"]')!;
        const row1 = document.querySelector<HTMLElement>('#touch-host tbody tr[data-row-index="1"]')!;
        const headerInput = headerRow.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
        const row0Input = row0.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
        const row1Input = row1.querySelector<HTMLInputElement>('input[type="checkbox"]')!;

        const centerY = (el: Element) => {
          const r = el.getBoundingClientRect();
          return r.top + r.height / 2;
        };
        const r0Box = row0Input.getBoundingClientRect();
        const r1Box = row1Input.getBoundingClientRect();

        return {
          headerHeight: headerRow.getBoundingClientRect().height,
          row0Height: row0.getBoundingClientRect().height,
          row1Height: row1.getBoundingClientRect().height,
          headerToRow0Pitch: centerY(row0Input) - centerY(headerInput),
          row0ToRow1Pitch: centerY(row1Input) - centerY(row0Input),
          r0Center: { x: r0Box.left + r0Box.width / 2, y: r0Box.top + r0Box.height / 2 },
          r1Center: { x: r1Box.left + r1Box.width / 2, y: r1Box.top + r1Box.height / 2 },
        };
      });

      assert.ok(
        geometry.headerHeight >= TOUCH_MIN_PX - 0.5,
        `Dense coarse header row height must be >= ${TOUCH_MIN_PX}px, got ${geometry.headerHeight.toFixed(1)}px`,
      );
      assert.ok(
        geometry.row0Height >= TOUCH_MIN_PX - 0.5,
        `Dense coarse body row height must be >= ${TOUCH_MIN_PX}px, got ${geometry.row0Height.toFixed(1)}px`,
      );
      assert.ok(
        geometry.headerToRow0Pitch >= TOUCH_MIN_PX,
        `Header-to-row0 checkbox pitch must be >= ${TOUCH_MIN_PX}px, got ${geometry.headerToRow0Pitch.toFixed(1)}px`,
      );
      assert.ok(
        geometry.row0ToRow1Pitch >= TOUCH_MIN_PX,
        `Row0-to-row1 checkbox pitch must be >= ${TOUCH_MIN_PX}px, got ${geometry.row0ToRow1Pitch.toFixed(1)}px`,
      );

      const readChecked = () =>
        page.evaluate(() =>
          [...document.querySelectorAll<HTMLInputElement>('#touch-host input[type="checkbox"]')].map(
            (el) => el.checked,
          ),
        );

      // Tap +21.5px below row 0 checkbox center: must select ONLY row 0, never row 1
      await page.touchscreen.tap(geometry.r0Center.x, geometry.r0Center.y + 21.5);
      assert.deepEqual(
        await readChecked(),
        [false, true, false, false, false],
        'Tap +21.5px below row 0 checkbox must select only row 0',
      );

      // Tap -21.5px above row 0 checkbox center: must deselect ONLY row 0, never trigger select-all
      await page.touchscreen.tap(geometry.r0Center.x, geometry.r0Center.y - 21.5);
      assert.deepEqual(
        await readChecked(),
        [false, false, false, false, false],
        'Tap -21.5px above row 0 checkbox must toggle only row 0, not select-all',
      );

      // Horizontal ±21.5px taps on row 1 checkbox
      await page.touchscreen.tap(geometry.r1Center.x - 21.5, geometry.r1Center.y);
      assert.deepEqual(
        await readChecked(),
        [false, false, true, false, false],
        'Tap -21.5px left of row 1 checkbox must select row 1',
      );
      await page.touchscreen.tap(geometry.r1Center.x + 21.5, geometry.r1Center.y);
      assert.deepEqual(
        await readChecked(),
        [false, false, false, false, false],
        'Tap +21.5px right of row 1 checkbox must deselect row 1',
      );

      // Fine pointer control: Dense rows stay compact (< 36px)
      const finePage = await fineCtx.newPage();
      await finePage.goto(`${harness.baseUrl}/?density=dense&case=touch`, { waitUntil: 'load' });
      await finePage.waitForSelector('#touch-host tbody tr');
      const fineRowHeight = await finePage
        .locator('#touch-host tbody tr[data-row-index="0"]')
        .evaluate((el) => el.getBoundingClientRect().height);
      assert.ok(
        fineRowHeight < 36,
        `Fine-pointer Dense row height must remain compact (<36px), got ${fineRowHeight.toFixed(1)}px`,
      );
    } finally {
      await coarseCtx.close();
      await fineCtx.close();
    }
  });

  it('SCROLL-01: stickyHeader stays pinned at viewport top on 360px page scroll even when horizontal overflow mounts ScrollArea', async () => {
    const ctx = await browser.newContext({
      hasTouch: false,
      viewport: { width: 360, height: 640 },
    });

    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?density=editorial&case=scroll-sticky`, { waitUntil: 'load' });
      await page.waitForSelector('#sticky-host thead');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const initial = await page.evaluate(() => {
        const vp = document.querySelector<HTMLElement>('#sticky-host [data-slot="scroll-area-viewport"]');
        const table = document.querySelector<HTMLElement>('#sticky-host [data-slot="data-table"]')!;
        return {
          hasViewport: Boolean(vp),
          overflowX: vp ? vp.scrollWidth - vp.clientWidth : 0,
          tableTop: table.offsetTop,
        };
      });

      assert.equal(initial.hasViewport, true, 'Narrow 360px overflowing DataTable must use ScrollArea');
      assert.ok(initial.overflowX > 40, `Expected horizontal overflow > 40px, got ${initial.overflowX}px`);

      // Scroll page down by 700px into the middle of the 40-row table
      await page.evaluate((y) => window.scrollTo(0, y), initial.tableTop + 700);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const duringScroll = await page.evaluate(() => {
        const tableRect = document.querySelector<HTMLElement>('#sticky-host table')!.getBoundingClientRect();
        const theadRect = document.querySelector<HTMLElement>('#sticky-host thead')!.getBoundingClientRect();
        return {
          tableTop: tableRect.top,
          tableBottom: tableRect.bottom,
          headTop: theadRect.top,
          headBottom: theadRect.bottom,
        };
      });

      assert.ok(
        duringScroll.tableTop < -300,
        `Table must be scrolled well past viewport top, got tableTop=${duringScroll.tableTop}`,
      );
      assert.ok(
        duringScroll.headTop >= -1 && duringScroll.headTop <= 2,
        `Sticky thead must stay pinned at page top (y=0) under horizontal overflow, got headTop=${duringScroll.headTop}`,
      );

      // Clicking a sortable header button while sticky-scrolled still sorts
      await page.locator('#sticky-host thead th button').first().click();
      const sortState = await page
        .locator('#sticky-host thead th[aria-sort]')
        .first()
        .getAttribute('aria-sort');
      assert.equal(sortState, 'ascending', 'Sticky header sort button must remain interactive while pinned');

      // Horizontal scroll inside ScrollArea keeps header aligned with body cells
      const hSync = await page.evaluate(async () => {
        const vp = document.querySelector<HTMLElement>('#sticky-host [data-slot="scroll-area-viewport"]')!;
        vp.scrollLeft = 180;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const thLeft = document.querySelectorAll('#sticky-host thead th')[2]!.getBoundingClientRect().left;
        const tdLeft = document.querySelectorAll('#sticky-host tbody tr:first-child td')[2]!.getBoundingClientRect().left;
        return { thLeft, tdLeft, diff: Math.abs(thLeft - tdLeft) };
      });
      assert.ok(hSync.diff <= 1, `Header and body columns must stay aligned on scrollLeft, diff=${hSync.diff}`);
    } finally {
      await ctx.close();
    }
  });

  it('TABLE-01: fine-pointer checkbox cell has zero dead border strip and never double-toggles', async () => {
    const ctx = await browser.newContext({
      hasTouch: false,
      viewport: { width: 900, height: 800 },
    });

    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?density=editorial&case=cell-click`, { waitUntil: 'load' });
      await page.waitForSelector('#cell-click-host tbody tr');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const cell = await page.evaluate(() => {
        const row0 = document.querySelector<HTMLElement>('#cell-click-host tbody tr[data-row-index="0"]')!;
        const td = row0.querySelector<HTMLElement>('td')!;
        const input = td.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
        const tr = td.getBoundingClientRect();
        const ir = input.getBoundingClientRect();
        return {
          td: { left: tr.left, right: tr.right, top: tr.top, bottom: tr.bottom, width: tr.width, height: tr.height },
          center: { x: ir.left + ir.width / 2, y: ir.top + ir.height / 2 },
        };
      });

      const probes: Array<[string, number, number]> = [
        ['checkbox center', cell.center.x, cell.center.y],
        ['left border strip (-13px)', cell.center.x - 13, cell.center.y],
        ['right border strip (+13px)', cell.center.x + 13, cell.center.y],
        ['top border strip (-13px)', cell.center.x, cell.center.y - 13],
        ['bottom border strip (+13px)', cell.center.x, cell.center.y + 13],
        ['cell far-left edge', cell.td.left + 2, cell.center.y],
        ['cell far-right edge', cell.td.right - 2, cell.center.y],
        ['cell far-top edge', cell.center.x, cell.td.top + 2],
        ['cell far-bottom edge', cell.center.x, cell.td.bottom - 2],
      ];

      let expectedChecked = false;
      let expectedCount = 0;

      for (const [label, x, y] of probes) {
        await page.mouse.click(x, y);
        expectedChecked = !expectedChecked;
        expectedCount += 1;

        const state = await page.evaluate(() => {
          const input = document.querySelector<HTMLInputElement>(
            '#cell-click-host tbody tr[data-row-index="0"] input[type="checkbox"]',
          )!;
          return {
            checked: input.checked,
            changeCount: (window as unknown as { __dtChangeCount?: number }).__dtChangeCount ?? 0,
          };
        });

        assert.equal(
          state.checked,
          expectedChecked,
          `Click on ${label} (${x.toFixed(1)}, ${y.toFixed(1)}) must toggle row selection`,
        );
        assert.equal(
          state.changeCount,
          expectedCount,
          `Click on ${label} must fire onSelectedRowIdsChange exactly once (total=${state.changeCount}, expected=${expectedCount})`,
        );
      }
    } finally {
      await ctx.close();
    }
  });

  it('TABLE-02: 360px dense DataTable with maxHeight=240 reserves bottom viewport gutter so horizontal track never overlaps row text at any scrollTop', async () => {
    const ctx = await browser.newContext({
      hasTouch: false,
      viewport: { width: 360, height: 800 },
    });

    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?density=dense&case=gutter`, { waitUntil: 'load' });
      await page.waitForSelector('#gutter-host [data-orientation="horizontal"]');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const scrollPositions = ['top', 'mid', 'bottom'] as const;
      for (const pos of scrollPositions) {
        const check = await page.evaluate(async (targetPos) => {
          const shell = document.querySelector<HTMLElement>('#gutter-host [data-slot="data-table"]')!;
          const vp = shell.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]')!;
          const hTrack = shell.querySelector<HTMLElement>('[data-orientation="horizontal"]')!;
          const vTrack = shell.querySelector<HTMLElement>('[data-orientation="vertical"]');

          if (targetPos === 'top') vp.scrollTop = 0;
          else if (targetPos === 'mid') vp.scrollTop = 120;
          else vp.scrollTop = vp.scrollHeight;

          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

          const vpRect = vp.getBoundingClientRect();
          const hRect = hTrack.getBoundingClientRect();
          const shellRect = shell.getBoundingClientRect();

          const overlaps: string[] = [];
          const cells = [...shell.querySelectorAll<HTMLElement>('tbody td')];
          for (const td of cells) {
            const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              if (!node.textContent?.trim()) continue;
              const range = document.createRange();
              range.selectNodeContents(node);
              const rect = range.getBoundingClientRect();
              // Only inspect text physically visible inside the viewport clip box
              const clippedTop = Math.max(rect.top, vpRect.top);
              const clippedBottom = Math.min(rect.bottom, vpRect.bottom);
              if (clippedBottom <= clippedTop) continue;
              const intersectsY = clippedBottom > hRect.top && clippedTop < hRect.bottom;
              const intersectsX = rect.right > hRect.left && rect.left < hRect.right;
              if (intersectsY && intersectsX) {
                overlaps.push(`${node.textContent.trim()} (${clippedTop.toFixed(1)}..${clippedBottom.toFixed(1)})`);
              }
            }
          }

          return {
            hasVTrack: Boolean(vTrack),
            vpBottom: vpRect.bottom,
            hTrackTop: hRect.top,
            hTrackBottom: hRect.bottom,
            shellBottom: shellRect.bottom,
            scrollTop: vp.scrollTop,
            overlaps,
          };
        }, pos);

        assert.equal(check.hasVTrack, true, 'Bounded 40-row table must have vertical scrollbar');
        assert.ok(
          check.vpBottom <= check.hTrackTop + 0.5,
          `At scrollTop=${pos} (${check.scrollTop}), viewport bottom (${check.vpBottom.toFixed(1)}) must sit above horizontal track top (${check.hTrackTop.toFixed(1)})`,
        );
        assert.ok(
          check.shellBottom - check.hTrackBottom >= 4,
          `At scrollTop=${pos}, horizontal track must keep >=4px from shell bottom, got ${(check.shellBottom - check.hTrackBottom).toFixed(1)}px`,
        );
        assert.deepEqual(
          check.overlaps,
          [],
          `At scrollTop=${pos}, horizontal scrollbar must not overlap any visible row text: ${check.overlaps.join(', ')}`,
        );
      }
    } finally {
      await ctx.close();
    }
  });
});
