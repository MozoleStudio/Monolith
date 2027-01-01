import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  Avatar,
  AvatarGroup,
  BarChart,
  Button,
  ColorPicker,
  DataTable,
  MonolithProvider,
  PropertyInspector,
  Surface,
  ToastProvider,
  ToastViewport,
  useToast,
} from './src/index.ts';

const TABLE_COLS = [
  { id: 'name', header: 'Name', accessor: (r: { id: string; name: string }) => r.name },
];
const TABLE_ROWS = [
  { id: 'r1', name: 'Alpha' },
  { id: 'r2', name: 'Beta' },
];

function ToastStage() {
  const toast = useToast();
  const [count, setCount] = useState(0);
  return (
    <div style={{ padding: 24, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
      <Button
        id="fire-toast-single"
        onClick={() => {
          setCount((c) => c + 1);
          toast.add({ title: 'Saved #' + (count + 1), description: 'Single toast check', timeout: 30000 });
        }}
      >
        Fire Single
      </Button>
      <Button
        id="fire-toast-action"
        onClick={() => {
          toast.add({
            title: 'Archived item',
            description: 'Press undo to restore.',
            actionProps: { children: 'Undo' },
            timeout: 30000,
          });
        }}
      >
        Fire Action
      </Button>
      <Button
        id="fire-toast-pair"
        onClick={() => {
          toast.add({ title: 'First toast', description: 'Top stack item', timeout: 30000 });
          toast.add({ title: 'Second toast', description: 'Lower stack item', timeout: 30000 });
        }}
      >
        Fire Pair
      </Button>
    </div>
  );
}

function ToastWrapper({ withExternal }: { withExternal: boolean }) {
  const [showExternal, setShowExternal] = useState(withExternal);
  return (
    <ToastProvider placement="bottom-right">
      <div style={{ padding: 12 }}>
        <Button id="toggle-ext-vp" onClick={() => setShowExternal((v) => !v)}>
          Toggle External Viewport
        </Button>
      </div>
      <ToastStage />
      {showExternal && <ToastViewport placement="top-right" className="custom-ext-vp" />}
    </ToastProvider>
  );
}

function AccordionStage() {
  const [clicked, setClicked] = useState(0);
  return (
    <div style={{ padding: 24, maxWidth: 420 }}>
      <Accordion>
        <AccordionItem value="one">
          <AccordionTrigger
            id="acc-trig-custom"
            data-testid="acc-trig-forwarded"
            aria-describedby="acc-help"
            style={{ letterSpacing: '0.04em' }}
            onClick={() => setClicked((c) => c + 1)}
          >
            Forwarded Trigger
          </AccordionTrigger>
          <AccordionPanel>Accordion body</AccordionPanel>
        </AccordionItem>
      </Accordion>
      <p id="acc-help">Helper description</p>
      <output id="acc-clicks">{clicked}</output>
    </div>
  );
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') ?? 'toast-ext';
  const dir = params.get('dir') === 'rtl' ? 'rtl' : 'ltr';
  const density = params.get('density') === 'dense' ? 'dense' : 'editorial';

  return (
    <MonolithProvider theme="dark" density={density} dir={dir}>
      {stage === 'toast-ext' && <ToastWrapper withExternal />}
      {stage === 'toast-default' && <ToastWrapper withExternal={false} />}
      {stage === 'avatar' && (
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Surface tier={2} id="surface-tier-2" style={{ padding: 20 }}>
            <AvatarGroup
              id="ag-xl"
              size="xl"
              max={2}
              aria-label="Designers"
              data-testid="custom-avatar-group"
            >
              <Avatar name="Ada Lovelace" status="online" />
              <Avatar name="Grace Hopper" size="sm" />
              <Avatar name="Margaret Hamilton" />
            </AvatarGroup>
            <Avatar id="solo-avatar" name="Katherine Johnson" size="md" status="busy" />
          </Surface>
        </div>
      )}
      {stage === 'accordion' && <AccordionStage />}
      {stage === 'barchart' && (
        <div style={{ padding: 12, width: '100%', boxSizing: 'border-box' }}>
          <BarChart
            title="Clamped Tick"
            height={220}
            data={[
              { label: 'VeryLongInitialCategory', value: 12 },
              { label: 'Second', value: 18 },
              { label: 'Third', value: 24 },
            ]}
          />
        </div>
      )}
      {stage === 'colorpicker' && (
        <div style={{ padding: 8, width: 260, boxSizing: 'border-box' }}>
          <ColorPicker defaultValue="#9046cf" />
        </div>
      )}
      {stage === 'inspector' && (
        <div dir={dir} style={{ padding: 24, width: 320 }}>
          <PropertyInspector
            title="Dimensions"
            sections={[
              {
                id: 'layout',
                title: 'Layout',
                items: [
                  { id: 'w', label: 'Width', value: '1440', unit: 'px' },
                  { id: 'p', label: 'Padding', value: '24' },
                ],
              },
            ]}
          />
        </div>
      )}
      {stage === 'datatable' && (
        <div style={{ padding: 24, width: 420 }}>
          <DataTable
            columns={TABLE_COLS}
            data={TABLE_ROWS}
            getRowId={(r) => r.id}
            selectedRowIds={new Set(['r1'])}
            aria-label="Ring table"
          />
        </div>
      )}
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

describe('Recent commit regression guards (3edfd40, 39598b6, 72d585b)', () => {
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

  it('TOAST-DUP-01: ToastProvider guards against duplicate ToastViewport when consumer mounts an explicit ToastViewport', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=toast-ext`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="toast-viewport"]', { state: 'attached' });

      const extState = await page.evaluate(() => {
        const vps = [...document.querySelectorAll<HTMLElement>('[data-slot="toast-viewport"]')];
        return { count: vps.length, hasCustom: vps.some((el) => el.classList.contains('custom-ext-vp')) };
      });
      assert.equal(extState.count, 1, `Expected exactly 1 ToastViewport with external mount, got ${extState.count}`);
      assert.equal(extState.hasCustom, true, 'External ToastViewport must win over default auto-mount');

      await page.locator('#fire-toast-single').click();
      await page.waitForSelector('[data-slot="toast"]');
      const toastCountWithExt = await page.locator('[data-slot="toast"]').count();
      assert.equal(toastCountWithExt, 1, `Expected 1 rendered toast, got ${toastCountWithExt}`);

      // Unmounting the external viewport restores the single default auto-mounted viewport.
      await page.locator('#toggle-ext-vp').click();
      await page.waitForFunction(() => {
        const vps = document.querySelectorAll('[data-slot="toast-viewport"]');
        return vps.length === 1 && !vps[0]?.classList.contains('custom-ext-vp');
      });
      const restored = await page.evaluate(() => ({
        count: document.querySelectorAll('[data-slot="toast-viewport"]').length,
        hasCustom: Boolean(document.querySelector('.custom-ext-vp')),
      }));
      assert.equal(restored.count, 1, 'Default ToastViewport must remount when external unmounts');
      assert.equal(restored.hasCustom, false, 'Removed external ToastViewport must be gone');
    } finally {
      await ctx.close();
    }
  });

  it('TOAST-STACK-01: non-overlapping standalone toasts keep uniform frosted glass and coarse Toast.Action hits >=44px', async () => {
    const ctx = await browser.newContext({ viewport: { width: 420, height: 800 }, hasTouch: true });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=toast-default`, { waitUntil: 'load' });
      await page.locator('#fire-toast-pair').click();
      await page.waitForFunction(() => document.querySelectorAll('[data-slot="toast"]').length === 2);

      const stackClasses = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('[data-slot="toast"]')].map((el) => ({
          text: el.textContent ?? '',
          frosted: el.classList.contains('glass-meniscus-frosted'),
          stepped: el.classList.contains('monolith-surface-stepped'),
        })),
      );
      assert.equal(stackClasses.length, 2);
      assert.equal(stackClasses[0]!.frosted, true, 'Top standalone toast must keep frosted glass');
      assert.equal(stackClasses[1]!.frosted, true, 'Non-overlapping sibling standalone toast must keep uniform frosted glass');
      assert.equal(stackClasses[1]!.stepped, false, 'Non-overlapping sibling toast must not step down without an active modal');

      await page.locator('#fire-toast-action').click();
      const undoBtn = page.locator('[data-slot="toast"] button', { hasText: 'Undo' }).first();
      await undoBtn.waitFor({ state: 'visible' });
      const actionHeight = await undoBtn.evaluate((el) => el.getBoundingClientRect().height);
      assert.ok(actionHeight >= 43.5, `Coarse-pointer Toast.Action height must be >=44px, got ${actionHeight.toFixed(2)}px`);
    } finally {
      await ctx.close();
    }
  });

  it('AVATAR-GROUP-01: AvatarGroup propagates size to children, preserves child override, sets overflow dir="ltr"+aria-label, and resolves --surface-ring', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=avatar&density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#ag-xl');

      const info = await page.evaluate(() => {
        const group = document.getElementById('ag-xl')!;
        const avatars = [...group.querySelectorAll<HTMLElement>('[data-slot="avatar"]')];
        const overflow = group.querySelector<HTMLElement>('span[dir="ltr"]')!;
        const surfaceRing = getComputedStyle(document.getElementById('surface-tier-2')!).getPropertyValue('--surface-ring').trim();
        const surface2 = getComputedStyle(document.documentElement).getPropertyValue('--surface-2').trim();
        const probe = document.createElement('span');
        probe.style.color = 'var(--surface-ring)';
        document.getElementById('surface-tier-2')!.appendChild(probe);
        const resolvedRing = getComputedStyle(probe).color;
        probe.style.color = 'var(--surface-2)';
        const resolvedSurface2 = getComputedStyle(probe).color;
        probe.remove();

        return {
          groupAriaLabel: group.getAttribute('aria-label'),
          groupTestId: group.getAttribute('data-testid'),
          avatarWidths: avatars.map((el) => Math.round(el.getBoundingClientRect().width)),
          overflowText: overflow?.textContent?.trim() ?? '',
          overflowAriaLabel: overflow?.getAttribute('aria-label') ?? null,
          overflowDir: overflow?.getAttribute('dir') ?? null,
          overflowWidth: Math.round(overflow?.getBoundingClientRect().width ?? 0),
          surfaceRing,
          surface2,
          resolvedRing,
          resolvedSurface2,
        };
      });

      assert.equal(info.groupAriaLabel, 'Designers', 'AvatarGroup must accept custom aria-label');
      assert.equal(info.groupTestId, 'custom-avatar-group', 'AvatarGroup must forward HTMLAttributes');
      assert.equal(info.avatarWidths[0], 64, `Child Avatar without size must inherit group xl (64px), got ${info.avatarWidths[0]}px`);
      assert.equal(info.avatarWidths[1], 32, `Explicit child size="sm" (32px) must override group size, got ${info.avatarWidths[1]}px`);
      assert.equal(info.overflowWidth, 64, 'Overflow chip must match group xl size (64px)');
      assert.equal(info.overflowText, '+1');
      assert.equal(info.overflowDir, 'ltr', 'Overflow count badge must isolate direction with dir="ltr"');
      assert.equal(info.overflowAriaLabel, '1 more', 'Overflow badge must expose accessible count label');
      assert.equal(info.resolvedRing, info.resolvedSurface2, 'Surface tier 2 must bind --surface-ring to --surface-2');
    } finally {
      await ctx.close();
    }
  });

  it('ACCORDION-FWD-01: AccordionTrigger forwards id, data-*, aria-*, merged style, and onClick to inner trigger button', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=accordion`, { waitUntil: 'load' });
      const trig = page.locator('#acc-trig-custom');
      await trig.waitFor({ state: 'visible' });

      const attrs = await trig.evaluate((el) => ({
        tag: el.tagName,
        testId: el.getAttribute('data-testid'),
        describedBy: el.getAttribute('aria-describedby'),
        letterSpacing: el.style.letterSpacing,
        hasRadiusVar: Boolean(el.style.getPropertyValue('--r')),
        hasInlinePad: Boolean(el.style.paddingLeft || el.style.paddingInlineStart),
      }));

      assert.equal(attrs.tag, 'BUTTON', 'Forwarded id must land on the interactive trigger button');
      assert.equal(attrs.testId, 'acc-trig-forwarded');
      assert.equal(attrs.describedBy, 'acc-help');
      assert.equal(attrs.letterSpacing, '0.04em', 'Custom style must merge onto trigger button');
      assert.equal(attrs.hasRadiusVar, true, 'Merged style must preserve --r radius token');
      assert.equal(attrs.hasInlinePad, true, 'Merged style must preserve interior padding');

      await trig.click();
      assert.equal(await page.locator('#acc-clicks').textContent(), '1', 'Forwarded onClick must fire on click');
      assert.equal(await trig.getAttribute('aria-expanded'), 'true', 'Base UI toggle must still expand accordion');
    } finally {
      await ctx.close();
    }
  });

  it('BARCHART-CLAMP-01: clamped first BarChart x-axis tick anchors directly at xStart without bleeding left of plot origin', async () => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 700 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=barchart`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="bar-chart"] svg');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const metrics = await page.evaluate(() => {
        const svg = document.querySelector<SVGSVGElement>('[data-slot="bar-chart"] svg')!;
        const baseline = svg.querySelector<SVGLineElement>('[data-slot="chart-baseline"]')!;
        const xStart = Number.parseFloat(baseline.getAttribute('x1') ?? '0');
        const plotBottom = Number.parseFloat(baseline.getAttribute('y1') ?? '0');
        const xTicks = [...svg.querySelectorAll<SVGTextElement>('text')].filter((el) => {
          const y = Number.parseFloat(el.getAttribute('y') ?? '0');
          return y > plotBottom + 8 && el.getAttribute('data-slot') !== 'chart-legend-label';
        });
        const first = xTicks[0];
        return {
          xStart,
          tickCount: xTicks.length,
          firstText: first?.textContent ?? '',
          firstX: first ? Number.parseFloat(first.getAttribute('x') ?? 'NaN') : Number.NaN,
          firstAnchor: first?.getAttribute('text-anchor') ?? '',
          anyLeftOfOrigin: xTicks.some((t) => {
            const box = t.getBBox();
            return box.x < xStart - 0.5;
          }),
        };
      });

      assert.ok(metrics.tickCount >= 1, 'BarChart must keep visible x-axis ticks');
      assert.equal(
        metrics.anyLeftOfOrigin,
        false,
        `No BarChart x-axis tick may extend left of xStart=${metrics.xStart}: ${JSON.stringify(metrics)}`,
      );
      if (metrics.firstAnchor === 'start') {
        assert.ok(
          Math.abs(metrics.firstX - metrics.xStart) <= 0.5,
          `Clamped start-anchored first tick must sit at xStart (${metrics.xStart}), got ${metrics.firstX}`,
        );
      }
    } finally {
      await ctx.close();
    }
  });

  it('COLORPICKER-WRAP-01: ContrastReadout wraps cleanly inside 260px narrow container without horizontal overflow', async () => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=colorpicker`, { waitUntil: 'load' });
      const readouts = page.locator('[data-contrast-mode]');
      await readouts.first().waitFor({ state: 'visible' });

      const report = await page.evaluate(() => {
        const items = [...document.querySelectorAll<HTMLElement>('[data-contrast-mode]')];
        return items.map((el) => ({
          mode: el.getAttribute('data-contrast-mode'),
          flexWrap: getComputedStyle(el).flexWrap,
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
        }));
      });

      assert.ok(report.length >= 1, 'ColorPicker must render at least one ContrastReadout');
      for (const r of report) {
        assert.equal(r.flexWrap, 'wrap', `ContrastReadout (${r.mode}) must use flex-wrap`);
        assert.ok(
          r.scrollW <= r.clientW + 1,
          `ContrastReadout (${r.mode}) overflows at 260px (${r.scrollW} > ${r.clientW})`,
        );
      }
    } finally {
      await ctx.close();
    }
  });

  it('PROPINSPECTOR-BIDI-01: RTL PropertyInspector isolates value+unit inside dir="ltr" wrapper and uses logical text-end', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=inspector&dir=rtl`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="property-inspector"] dd');

      const report = await page.evaluate(() => {
        const dds = [...document.querySelectorAll<HTMLElement>('[data-slot="property-inspector"] dd')];
        const withUnit = dds[0]!;
        const ltrSpan = withUnit.querySelector<HTMLElement>(':scope > span[dir="ltr"]');
        const children = ltrSpan ? [...ltrSpan.children] : [];
        const valRect = children[0]?.getBoundingClientRect();
        const unitRect = children[1]?.getBoundingClientRect();
        return {
          textAlign: getComputedStyle(withUnit).textAlign,
          hasLtrWrapper: Boolean(ltrSpan),
          valLeft: valRect?.left ?? 0,
          unitLeft: unitRect?.left ?? 0,
        };
      });

      assert.equal(report.textAlign, 'end', `PropertyInspector <dd> must use logical text-end, got ${report.textAlign}`);
      assert.equal(report.hasLtrWrapper, true, 'PropertyInspector value+unit must share a dir="ltr" wrapper');
      assert.ok(
        report.valLeft < report.unitLeft,
        `In RTL, numeric value must remain visually left of unit (valLeft=${report.valLeft}, unitLeft=${report.unitLeft})`,
      );
    } finally {
      await ctx.close();
    }
  });

  it('DATATABLE-RING-01: DataTable scopes --surface-ring to --surface-2 on shell and accent tint on selected row', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=datatable`, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="data-table"]');

      const info = await page.evaluate(() => {
        const table = document.querySelector<HTMLElement>('[data-slot="data-table"]')!;
        const rows = [...table.querySelectorAll<HTMLElement>('tbody tr')];
        const selectedRow = rows[0]!;
        const probe = document.createElement('span');
        probe.style.color = 'var(--surface-ring)';
        table.appendChild(probe);
        const tableRing = getComputedStyle(probe).color;
        probe.style.color = 'var(--surface-2)';
        const surface2 = getComputedStyle(probe).color;
        probe.remove();

        const rowProbe = document.createElement('span');
        rowProbe.style.color = 'var(--surface-ring)';
        selectedRow.appendChild(rowProbe);
        const rowRing = getComputedStyle(rowProbe).color;
        rowProbe.remove();

        const selectedCellBg = getComputedStyle(selectedRow.querySelector('td')!).backgroundColor;
        return { tableRing, surface2, rowRing, selectedCellBg };
      });

      assert.equal(info.tableRing, info.surface2, 'DataTable shell must bind --surface-ring to --surface-2');
      assert.equal(info.rowRing, info.selectedCellBg, 'Selected DataTable row must bind --surface-ring to its tinted cell background');
    } finally {
      await ctx.close();
    }
  });
});
