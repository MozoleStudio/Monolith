import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  AreaChart,
  BarChart,
  Button,
  Combobox,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
  DatePicker,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  LineChart,
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
  MonolithProvider,
  MultiSelect,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './src/index.ts';

const MODULES = [
  { value: 'core', label: 'Core Tokens', description: 'OKLCH color, geometry, and motion math' },
  { value: 'forms', label: 'Core Forms', description: 'Inputs, selectors, and field validation' },
  { value: 'dates', label: 'Date Pickers', description: 'Calendars, ranges, and wheel time pickers' },
  { value: 'nav', label: 'Navigation', description: 'Sidebars, floating navs, tabs, and menus' },
  { value: 'charts', label: 'Data Charts', description: 'Bar, line, area, and sparkline telemetry' },
];

const CHART_DATA = [
  { label: 'Oca', value: 120 },
  { label: 'Şub', value: 185 },
  { label: 'Mar', value: 145 },
  { label: 'Nis', value: 220 },
];

const CHART_SERIES = [
  { id: 'plan', label: 'Plan', data: CHART_DATA },
  { id: 'ist', label: 'Ist', data: CHART_DATA.map((d) => ({ ...d, value: d.value - 25 })) },
];

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const group = params.get('group') ?? 'forms';

  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 820 }}>
        {group === 'forms' && (
          <>
            <div id="combo-host" style={{ width: 320 }}>
              <Combobox ariaLabel="Search Monolith modules" options={MODULES} />
            </div>
            <div id="multi-host" style={{ width: 320 }}>
              <MultiSelect ariaLabel="Select Monolith modules" options={MODULES} defaultValue={['core']} />
            </div>
            <div id="select-host" style={{ width: 260 }}>
              <Select defaultValue="core">
                <SelectTrigger id="select-trig" aria-label="Module select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MODULES.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div id="dialog-select-host">
              <Dialog>
                <DialogTrigger id="dialog-trig">Open Select Dialog</DialogTrigger>
                <DialogContent>
                  <DialogHeader><DialogTitle>Dialog Select</DialogTitle></DialogHeader>
                  <Select defaultValue="core">
                    <SelectTrigger id="dialog-select-trig" aria-label="Dialog select"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {MODULES.map((m) => (
                        <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </DialogContent>
              </Dialog>
            </div>
            <div id="date-host" style={{ width: 280 }}>
              <DatePicker aria-label="Launch Date" />
            </div>
            <div id="time-host" style={{ width: 240 }}>
              <TimePicker defaultValue="09:30" aria-label="Deploy Time" />
            </div>
          </>
        )}

        {group === 'overlays' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center' }}>
            <DropdownMenu>
              <DropdownMenuTrigger id="dd-1-trig">Menu 1</DropdownMenuTrigger>
              <DropdownMenuContent id="dd-1-content">
                <DropdownMenuItem>Only Action</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger id="dd-2-trig">Menu 2</DropdownMenuTrigger>
              <DropdownMenuContent id="dd-2-content">
                <DropdownMenuItem>First Action</DropdownMenuItem>
                <DropdownMenuItem>Second Action</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger id="dd-5-trig">Menu 5</DropdownMenuTrigger>
              <DropdownMenuContent id="dd-5-content">
                <DropdownMenuItem>Action 1</DropdownMenuItem>
                <DropdownMenuItem>Action 2</DropdownMenuItem>
                <DropdownMenuItem>Action 3</DropdownMenuItem>
                <DropdownMenuItem>Action 4</DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger id="dd-sub-trig">More Options</DropdownMenuSubTrigger>
                  <DropdownMenuContent id="dd-sub-content">
                    <DropdownMenuItem>Sub A</DropdownMenuItem>
                    <DropdownMenuItem>Sub B</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger id="dd-8-trig">Menu 8</DropdownMenuTrigger>
              <DropdownMenuContent id="dd-8-content">
                {Array.from({ length: 8 }, (_, i) => (
                  <DropdownMenuItem key={i}>Row {i + 1}</DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <ContextMenu>
              <ContextMenuTrigger id="ctx-trig" className="border border-[var(--border-subtle)] px-4 py-2">
                Right Click Area
              </ContextMenuTrigger>
              <ContextMenuContent id="ctx-content">
                <ContextMenuItem>Inspect</ContextMenuItem>
                <ContextMenuSub>
                  <ContextMenuSubTrigger id="ctx-sub-trig">Share</ContextMenuSubTrigger>
                  <ContextMenuContent id="ctx-sub-content">
                    <ContextMenuItem>Copy Link</ContextMenuItem>
                  </ContextMenuContent>
                </ContextMenuSub>
              </ContextMenuContent>
            </ContextMenu>

            <Menubar>
              <MenubarMenu>
                <MenubarTrigger id="mb-trig">File</MenubarTrigger>
                <MenubarContent id="mb-content">
                  <MenubarItem>New</MenubarItem>
                  <MenubarSub>
                    <MenubarSubTrigger id="mb-sub-trig">Export</MenubarSubTrigger>
                    <MenubarSubContent id="mb-sub-content">
                      <MenubarItem>JSON</MenubarItem>
                    </MenubarSubContent>
                  </MenubarSub>
                </MenubarContent>
              </MenubarMenu>
            </Menubar>

            <Popover>
              <PopoverTrigger id="pop-trig">Open Popover</PopoverTrigger>
              <PopoverContent id="pop-content">Short popover notice</PopoverContent>
            </Popover>

            <HoverCard>
              <HoverCardTrigger id="hc-trig" render={<Button variant="secondary" />}>Hover Card</HoverCardTrigger>
              <HoverCardContent id="hc-content">Hover card summary content</HoverCardContent>
            </HoverCard>

            <TooltipProvider delay={0}>
              <Tooltip>
                <TooltipTrigger id="tt-1-trig" render={<Button variant="secondary" />}>Tip 1L</TooltipTrigger>
                <TooltipContent id="tt-1-content">Single line tip</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger id="tt-2-trig" render={<Button variant="secondary" />}>Tip Multi</TooltipTrigger>
                <TooltipContent id="tt-2-content">
                  Multi-line tooltip copy that wraps cleanly across two or three lines inside the max measure.
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        )}

        {group === 'charts' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: 480 }}>
            <div id="bar-chart-host">
              <BarChart title="Bar Readout" series={CHART_SERIES} height={180} />
            </div>
            <div id="line-chart-host">
              <LineChart title="Line Readout" series={CHART_SERIES} height={180} />
            </div>
            <div id="area-chart-host">
              <AreaChart title="Area Readout" series={CHART_SERIES} height={180} />
            </div>
          </div>
        )}
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

interface SampledFrame {
  ow: number;
  oh: number;
  left: number;
  top: number;
  width: number;
  height: number;
  pt: number;
  pr: number;
  pb: number;
  pl: number;
  r: string;
  options: Array<{ left: number; width: number }>;
}

interface ProbeResult {
  frames: number;
  maxLayoutWDelta: number;
  maxLayoutHDelta: number;
  maxPadDelta: number;
  maxOptionLeftDelta: number;
  maxOptionWidthDelta: number;
  maxRectDelta: number;
  maxRDelta: number;
  unexpectedShiftSum: number;
}

async function probePopupStability(
  page: Page,
  targetSelector: string,
  triggerOpen: () => Promise<void>,
  options?: { disableTransitions?: boolean; optionSelector?: string },
): Promise<ProbeResult> {
  const styleHandle = options?.disableTransitions
    ? await page.addStyleTag({
        content:
          '*, *::before, *::after { transition: none !important; animation: none !important; } [data-starting-style] { transform: none !important; translate: none !important; scale: none !important; }',
      })
    : null;

  try {
    await page.evaluate(
    ({ sel, optSel }) => {
      const frames: SampledFrame[] = [];
      const shifts: Array<{ value: number; hadRecentInput: boolean }> = [];
      (window as unknown as { __popFrames: SampledFrame[]; __popDone: boolean; __popShifts: typeof shifts }).__popFrames = frames;
      (window as unknown as { __popDone: boolean }).__popDone = false;
      (window as unknown as { __popShifts: typeof shifts }).__popShifts = shifts;

      let obs: PerformanceObserver | null = null;
      if (typeof PerformanceObserver !== 'undefined') {
        try {
          obs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as Array<PerformanceEntry & { value?: number; hadRecentInput?: boolean }>) {
              shifts.push({ value: entry.value ?? 0, hadRecentInput: Boolean(entry.hadRecentInput) });
            }
          });
          obs.observe({ type: 'layout-shift', buffered: false });
        } catch {
          obs = null;
        }
      }
      (window as unknown as { __popObs?: PerformanceObserver | null }).__popObs = obs;

      const sampleNow = () => {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el) return;
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        const opts = optSel
          ? [...el.querySelectorAll<HTMLElement>(optSel)].map((o) => ({
              left: o.offsetLeft,
              width: o.offsetWidth,
            }))
          : [];
        frames.push({
          ow: el.offsetWidth,
          oh: el.offsetHeight,
          left: rect.left,
          top: rect.top,
          width: rect.width,
          height: rect.height,
          pt: parseFloat(cs.paddingTop) || 0,
          pr: parseFloat(cs.paddingRight) || 0,
          pb: parseFloat(cs.paddingBottom) || 0,
          pl: parseFloat(cs.paddingLeft) || 0,
          r: el.style.getPropertyValue('--r'),
          options: opts,
        });
      };

      const tick = () => {
        sampleNow();
        if (!(window as unknown as { __popDone: boolean }).__popDone) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    },
    { sel: targetSelector, optSel: options?.optionSelector ?? null },
  );

  await triggerOpen();
  await page.waitForSelector(targetSelector, { state: 'visible' });
  await page.waitForTimeout(420);
  try {
    await page.waitForFunction(
      () => ((window as unknown as { __popFrames?: unknown[] }).__popFrames?.length ?? 0) >= 5,
      undefined,
      { timeout: 2000 },
    );
  } catch {
    // Fall through to the frame-count assertion below if a widget genuinely never renders frames.
  }

  return page.evaluate(() => {
    (window as unknown as { __popDone: boolean }).__popDone = true;
    (window as unknown as { __popObs?: PerformanceObserver | null }).__popObs?.disconnect();
    const frames = (window as unknown as { __popFrames: SampledFrame[] }).__popFrames;
    const shifts = (window as unknown as { __popShifts: Array<{ value: number; hadRecentInput: boolean }> }).__popShifts;
    if (frames.length === 0) {
      return {
        frames: 0,
        maxLayoutWDelta: 999,
        maxLayoutHDelta: 999,
        maxPadDelta: 999,
        maxOptionLeftDelta: 999,
        maxOptionWidthDelta: 999,
        maxRectDelta: 999,
        maxRDelta: 999,
        unexpectedShiftSum: 0,
      };
    }
    const base = frames[0]!;
    let maxLayoutWDelta = 0;
    let maxLayoutHDelta = 0;
    let maxPadDelta = 0;
    let maxOptionLeftDelta = 0;
    let maxOptionWidthDelta = 0;
    let maxRectDelta = 0;
    let maxRDelta = 0;
    const baseRStr = base.r.trim();
    const baseRNum = baseRStr === '' ? NaN : parseFloat(baseRStr);

    for (const f of frames) {
      maxLayoutWDelta = Math.max(maxLayoutWDelta, Math.abs(f.ow - base.ow));
      maxLayoutHDelta = Math.max(maxLayoutHDelta, Math.abs(f.oh - base.oh));
      maxPadDelta = Math.max(
        maxPadDelta,
        Math.abs(f.pt - base.pt),
        Math.abs(f.pr - base.pr),
        Math.abs(f.pb - base.pb),
        Math.abs(f.pl - base.pl),
      );
      maxRectDelta = Math.max(
        maxRectDelta,
        Math.abs(f.left - base.left),
        Math.abs(f.top - base.top),
        Math.abs(f.width - base.width),
        Math.abs(f.height - base.height),
      );
      const rStr = f.r.trim();
      if (rStr !== baseRStr) {
        const rNum = rStr === '' ? NaN : parseFloat(rStr);
        maxRDelta = Number.isFinite(baseRNum) && Number.isFinite(rNum)
          ? Math.max(maxRDelta, Math.abs(rNum - baseRNum))
          : 999;
      }
      const count = Math.min(f.options.length, base.options.length);
      for (let i = 0; i < count; i += 1) {
        maxOptionLeftDelta = Math.max(maxOptionLeftDelta, Math.abs(f.options[i]!.left - base.options[i]!.left));
        maxOptionWidthDelta = Math.max(maxOptionWidthDelta, Math.abs(f.options[i]!.width - base.options[i]!.width));
      }
    }

    const unexpectedShiftSum = shifts
      .filter((s) => !s.hadRecentInput)
      .reduce((acc, s) => acc + s.value, 0);

    return {
      frames: frames.length,
      maxLayoutWDelta,
      maxLayoutHDelta,
      maxPadDelta,
      maxOptionLeftDelta,
      maxOptionWidthDelta,
      maxRectDelta,
      maxRDelta,
      unexpectedShiftSum,
    };
  });
  } finally {
    if (styleHandle) {
      await styleHandle.evaluate((el) => (el as Element).remove());
    }
  }
}

describe('Popup first-paint geometry invariance', { concurrency: 2 }, () => {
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

  it('POP-MOTION-01: BarChart, LineChart, and AreaChart readouts render at settled padding and dimensions from frame 0', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 900, height: 800 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?group=charts&density=${density}`, { waitUntil: 'load' });
        await page.waitForSelector('#bar-chart-host [data-slot="chart-plot"]');
        await page.evaluate(() => document.fonts.ready);

        for (const [label, hostId] of [
          ['BarChart', '#bar-chart-host'],
          ['LineChart', '#line-chart-host'],
          ['AreaChart', '#area-chart-host'],
        ] as const) {
          // A: transitions disabled to isolate frame-0 geometry from CSS motion
          const probe = await probePopupStability(
            page,
            `${hostId} [data-slot="chart-readout"]`,
            async () => {
              await page.locator(`${hostId} [data-slot="chart-plot"]`).focus();
              await page.keyboard.press('ArrowRight');
            },
            { disableTransitions: true },
          );
          assert.ok(probe.frames >= 5, `${density} ${label} must capture readout frames`);
          assert.ok(
            probe.maxPadDelta <= 0.5,
            `${density} ${label} ChartReadout padding shifted by ${probe.maxPadDelta.toFixed(2)}px post-paint`,
          );
          assert.ok(
            probe.maxLayoutWDelta <= 0.5 && probe.maxLayoutHDelta <= 0.5,
            `${density} ${label} ChartReadout size shifted by ${probe.maxLayoutWDelta}x${probe.maxLayoutHDelta}px post-paint`,
          );
          assert.ok(
            probe.maxRectDelta <= 0.5,
            `${density} ${label} ChartReadout rect shifted by ${probe.maxRectDelta.toFixed(2)}px post-paint`,
          );
          assert.ok(
            probe.maxRDelta <= 0.5,
            `${density} ${label} ChartReadout --r shifted by ${probe.maxRDelta.toFixed(2)}px post-paint`,
          );
          assert.equal(
            probe.unexpectedShiftSum,
            0,
            `${density} ${label} ChartReadout triggered unexpected layout-shift (${probe.unexpectedShiftSum})`,
          );

          // Scrub across right half (placeBeforeCrosshair translateX(-100%))
          await page.keyboard.press('End');
          await page.waitForTimeout(40);
          const rightEnd = await page.evaluate((sel) => {
            const readout = document.querySelector<HTMLElement>(`${sel} [data-slot="chart-readout"]`)!;
            const card = document.querySelector<HTMLElement>(sel)!;
            const r = readout.getBoundingClientRect();
            const c = card.getBoundingClientRect();
            return { withinCard: r.left >= c.left - 1 && r.right <= c.right + 1 };
          }, hostId);
          assert.equal(rightEnd.withinCard, true, `${density} ${label} readout at End stays within card`);
        }
      } finally {
        await ctx.close();
      }
    }
  });

  it('POP-MOTION-01: Combobox, MultiSelect, Select, DatePicker, and TimePicker popups render without post-mount option right-shift or shell jump', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 900 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=forms&density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#combo-host');
      await page.evaluate(() => document.fonts.ready);

      // 1. Combobox (5 options with descriptions) — normal motion layout check
      const comboLayout = await probePopupStability(
        page,
        '[data-slot="combobox-content"]',
        async () => {
          await page.locator('#combo-host input[aria-label="Search Monolith modules"]').click();
        },
        { optionSelector: 'li[role="option"]' },
      );
      assert.ok(comboLayout.maxPadDelta <= 0.5, `Combobox padding jumped ${comboLayout.maxPadDelta}px`);
      assert.ok(comboLayout.maxOptionLeftDelta <= 0.5, `Combobox option left jumped ${comboLayout.maxOptionLeftDelta}px`);
      assert.ok(comboLayout.maxOptionWidthDelta <= 0.5, `Combobox option width jumped ${comboLayout.maxOptionWidthDelta}px`);
      assert.ok(comboLayout.maxRDelta <= 0.5, `Combobox --r jumped ${comboLayout.maxRDelta}px`);
      assert.equal(comboLayout.unexpectedShiftSum, 0, `Combobox triggered unexpected layout-shift (${comboLayout.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'detached' });
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

      // A/B/A transition-disabled rect check on Combobox
      const comboStatic = await probePopupStability(
        page,
        '[data-slot="combobox-content"]',
        async () => {
          await page.locator('#combo-host input[aria-label="Search Monolith modules"]').click();
        },
        { disableTransitions: true, optionSelector: 'li[role="option"]' },
      );
      assert.ok(comboStatic.maxRectDelta <= 0.5, `Combobox A/B/A rect jumped ${comboStatic.maxRectDelta}px`);
      assert.ok(comboStatic.maxRDelta <= 0.5, `Combobox A/B/A --r jumped ${comboStatic.maxRDelta}px`);
      assert.equal(comboStatic.unexpectedShiftSum, 0, `Combobox A/B/A triggered unexpected layout-shift (${comboStatic.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="combobox-content"]', { state: 'detached' });

      // 2. MultiSelect
      const msProbe = await probePopupStability(
        page,
        '[data-slot="multi-select-content"]',
        async () => {
          await page.locator('#multi-host button[aria-haspopup="listbox"]').click();
        },
        { disableTransitions: true, optionSelector: 'li[role="option"]' },
      );
      assert.ok(msProbe.maxPadDelta <= 0.5, `MultiSelect padding jumped ${msProbe.maxPadDelta}px`);
      assert.ok(msProbe.maxOptionLeftDelta <= 0.5, `MultiSelect option left jumped ${msProbe.maxOptionLeftDelta}px`);
      assert.ok(msProbe.maxOptionWidthDelta <= 0.5, `MultiSelect option width jumped ${msProbe.maxOptionWidthDelta}px`);
      assert.ok(msProbe.maxRectDelta <= 0.5, `MultiSelect rect jumped ${msProbe.maxRectDelta}px`);
      assert.ok(msProbe.maxRDelta <= 0.5, `MultiSelect --r jumped ${msProbe.maxRDelta}px`);
      assert.equal(msProbe.unexpectedShiftSum, 0, `MultiSelect triggered unexpected layout-shift (${msProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="multi-select-content"]', { state: 'detached' });

      // 3. Standalone Select
      const selProbe = await probePopupStability(
        page,
        '[data-slot="select-content"]:not([data-closed])',
        async () => {
          await page.locator('#select-trig').click();
        },
        { disableTransitions: true, optionSelector: '[role="option"]' },
      );
      assert.ok(selProbe.maxPadDelta <= 0.5, `Select padding jumped ${selProbe.maxPadDelta}px`);
      assert.ok(selProbe.maxRectDelta <= 0.5, `Select rect jumped ${selProbe.maxRectDelta}px`);
      assert.ok(selProbe.maxOptionLeftDelta <= 0.5, `Select option left jumped ${selProbe.maxOptionLeftDelta}px`);
      assert.ok(selProbe.maxOptionWidthDelta <= 0.5, `Select option width jumped ${selProbe.maxOptionWidthDelta}px`);
      assert.ok(selProbe.maxRDelta <= 0.5, `Select --r jumped ${selProbe.maxRDelta}px`);
      assert.equal(selProbe.unexpectedShiftSum, 0, `Select triggered unexpected layout-shift (${selProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="select-content"]:not([data-closed])', { state: 'detached' });

      // 4. Select inside Dialog
      await page.locator('#dialog-trig').click();
      await page.waitForSelector('#dialog-select-trig', { state: 'visible' });
      await page.waitForTimeout(200);
      const dlgSelProbe = await probePopupStability(
        page,
        '[data-slot="select-content"]:not([data-closed])',
        async () => {
          await page.locator('#dialog-select-trig').click();
        },
        { disableTransitions: true, optionSelector: '[role="option"]' },
      );
      assert.ok(dlgSelProbe.maxPadDelta <= 0.5, `Dialog Select padding jumped ${dlgSelProbe.maxPadDelta}px`);
      assert.ok(dlgSelProbe.maxRectDelta <= 0.5, `Dialog Select rect jumped ${dlgSelProbe.maxRectDelta}px`);
      assert.ok(dlgSelProbe.maxRDelta <= 0.5, `Dialog Select --r jumped ${dlgSelProbe.maxRDelta}px`);
      assert.equal(dlgSelProbe.unexpectedShiftSum, 0, `Dialog Select triggered unexpected layout-shift (${dlgSelProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="select-content"]:not([data-closed])', { state: 'detached' });
      await page.keyboard.press('Escape');
      await page.waitForSelector('#dialog-select-trig', { state: 'hidden' });

      // 5. DatePicker
      const dpProbe = await probePopupStability(
        page,
        '[data-slot="date-picker-content"]',
        async () => {
          await page.locator('#date-host button').first().click();
        },
        { disableTransitions: true },
      );
      assert.ok(dpProbe.maxPadDelta <= 0.5, `DatePicker padding jumped ${dpProbe.maxPadDelta}px`);
      assert.ok(dpProbe.maxRectDelta <= 0.5, `DatePicker rect jumped ${dpProbe.maxRectDelta}px`);
      assert.ok(dpProbe.maxRDelta <= 0.5, `DatePicker --r jumped ${dpProbe.maxRDelta}px`);
      assert.equal(dpProbe.unexpectedShiftSum, 0, `DatePicker triggered unexpected layout-shift (${dpProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-slot="date-picker-content"]', { state: 'detached' });

      // 6. TimePicker (plus visible "09" check)
      const tpProbe = await probePopupStability(
        page,
        '[data-slot="time-picker-content"]',
        async () => {
          await page.locator('#time-host button').first().click();
        },
        { disableTransitions: true },
      );
      assert.ok(tpProbe.maxPadDelta <= 0.5, `TimePicker padding jumped ${tpProbe.maxPadDelta}px`);
      assert.ok(tpProbe.maxRectDelta <= 0.5, `TimePicker rect jumped ${tpProbe.maxRectDelta}px`);
      assert.ok(tpProbe.maxRDelta <= 0.5, `TimePicker --r jumped ${tpProbe.maxRDelta}px`);
      assert.equal(tpProbe.unexpectedShiftSum, 0, `TimePicker triggered unexpected layout-shift (${tpProbe.unexpectedShiftSum})`);
      const hourVisible = await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('[data-slot="time-picker-content"] button')].find(
          (b) => b.textContent?.trim() === '09',
        );
        const r = btn?.getBoundingClientRect();
        return Boolean(r && r.width > 0 && r.height > 0);
      });
      assert.equal(hourVisible, true, 'TimePicker hour "09" button must remain visible');
    } finally {
      await ctx.close();
    }
  });

  it('POP-MOTION-01: DropdownMenu (1..8 rows + inline-end submenu), ContextMenu, Menubar, Popover, HoverCard, and Tooltip stay geometrically invariant from frame 0', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 900 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=overlays&density=editorial`, { waitUntil: 'load' });
      await page.waitForSelector('#dd-1-trig');
      await page.evaluate(() => document.fonts.ready);

      // DropdownMenu 1, 2, 5, 8 rows
      for (const [trig, content] of [
        ['#dd-1-trig', '#dd-1-content'],
        ['#dd-2-trig', '#dd-2-content'],
        ['#dd-5-trig', '#dd-5-content'],
        ['#dd-8-trig', '#dd-8-content'],
      ] as const) {
        const p = await probePopupStability(
          page,
          content,
          async () => {
            await page.locator(trig).click();
          },
          { disableTransitions: true },
        );
        assert.ok(p.maxPadDelta <= 0.5, `${content} padding jumped ${p.maxPadDelta}px`);
        assert.ok(p.maxRectDelta <= 0.5, `${content} rect jumped ${p.maxRectDelta}px`);
        assert.ok(p.maxRDelta <= 0.5, `${content} --r jumped ${p.maxRDelta}px`);
        assert.equal(p.unexpectedShiftSum, 0, `${content} triggered unexpected layout-shift (${p.unexpectedShiftSum})`);
        if (content === '#dd-5-content') {
          const subProbe = await probePopupStability(
            page,
            '#dd-sub-content',
            async () => {
              await page.locator('#dd-sub-trig').hover();
            },
            { disableTransitions: true },
          );
          assert.ok(subProbe.maxPadDelta <= 0.5, `DropdownMenuSub padding jumped ${subProbe.maxPadDelta}px`);
          assert.ok(subProbe.maxRectDelta <= 0.5, `DropdownMenuSub rect jumped ${subProbe.maxRectDelta}px`);
          assert.ok(subProbe.maxRDelta <= 0.5, `DropdownMenuSub --r jumped ${subProbe.maxRDelta}px`);
          assert.equal(subProbe.unexpectedShiftSum, 0, `DropdownMenuSub triggered unexpected layout-shift (${subProbe.unexpectedShiftSum})`);
          const sideCheck = await page.evaluate(() => {
            const parent = document.querySelector<HTMLElement>('#dd-5-content')!.getBoundingClientRect();
            const sub = document.querySelector<HTMLElement>('#dd-sub-content')!.getBoundingClientRect();
            return sub.left >= parent.right - 16 && sub.top < parent.bottom;
          });
          assert.equal(sideCheck, true, 'DropdownMenuSub must open to inline-end rather than underneath');
          await page.keyboard.press('Escape');
          await page.waitForSelector('#dd-sub-content', { state: 'detached', timeout: 4000 });
        }
        await page.keyboard.press('Escape');
        await page.waitForSelector(content, { state: 'detached', timeout: 4000 });
      }

      // ContextMenu + submenu
      const ctxProbe = await probePopupStability(
        page,
        '#ctx-content',
        async () => {
          await page.locator('#ctx-trig').click({ button: 'right' });
        },
        { disableTransitions: true },
      );
      assert.ok(ctxProbe.maxPadDelta <= 0.5, `ContextMenu padding jumped ${ctxProbe.maxPadDelta}px`);
      assert.ok(ctxProbe.maxRectDelta <= 0.5, `ContextMenu rect jumped ${ctxProbe.maxRectDelta}px`);
      assert.ok(ctxProbe.maxRDelta <= 0.5, `ContextMenu --r jumped ${ctxProbe.maxRDelta}px`);
      assert.equal(ctxProbe.unexpectedShiftSum, 0, `ContextMenu triggered unexpected layout-shift (${ctxProbe.unexpectedShiftSum})`);
      const ctxSubProbe = await probePopupStability(
        page,
        '#ctx-sub-content',
        async () => {
          await page.locator('#ctx-sub-trig').hover();
        },
        { disableTransitions: true },
      );
      assert.ok(ctxSubProbe.maxPadDelta <= 0.5, `ContextMenuSub padding jumped ${ctxSubProbe.maxPadDelta}px`);
      assert.ok(ctxSubProbe.maxRDelta <= 0.5, `ContextMenuSub --r jumped ${ctxSubProbe.maxRDelta}px`);
      assert.equal(ctxSubProbe.unexpectedShiftSum, 0, `ContextMenuSub triggered unexpected layout-shift (${ctxSubProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ctx-sub-content', { state: 'detached', timeout: 4000 });
      await page.keyboard.press('Escape');
      await page.waitForSelector('#ctx-content', { state: 'detached', timeout: 4000 });

      // Menubar + submenu
      const mbProbe = await probePopupStability(
        page,
        '#mb-content',
        async () => {
          await page.locator('#mb-trig').click();
        },
        { disableTransitions: true },
      );
      assert.ok(mbProbe.maxPadDelta <= 0.5, `Menubar padding jumped ${mbProbe.maxPadDelta}px`);
      assert.ok(mbProbe.maxRectDelta <= 0.5, `Menubar rect jumped ${mbProbe.maxRectDelta}px`);
      assert.ok(mbProbe.maxRDelta <= 0.5, `Menubar --r jumped ${mbProbe.maxRDelta}px`);
      assert.equal(mbProbe.unexpectedShiftSum, 0, `Menubar triggered unexpected layout-shift (${mbProbe.unexpectedShiftSum})`);
      const mbSubProbe = await probePopupStability(
        page,
        '#mb-sub-content',
        async () => {
          await page.locator('#mb-sub-trig').hover();
        },
        { disableTransitions: true },
      );
      assert.ok(mbSubProbe.maxPadDelta <= 0.5, `MenubarSub padding jumped ${mbSubProbe.maxPadDelta}px`);
      assert.ok(mbSubProbe.maxRDelta <= 0.5, `MenubarSub --r jumped ${mbSubProbe.maxRDelta}px`);
      assert.equal(mbSubProbe.unexpectedShiftSum, 0, `MenubarSub triggered unexpected layout-shift (${mbSubProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('#mb-sub-content', { state: 'detached', timeout: 4000 });
      await page.keyboard.press('Escape');
      await page.waitForSelector('#mb-content', { state: 'detached', timeout: 4000 });

      // Popover
      const popProbe = await probePopupStability(
        page,
        '#pop-content',
        async () => {
          await page.locator('#pop-trig').click();
        },
        { disableTransitions: true },
      );
      assert.ok(popProbe.maxPadDelta <= 0.5, `Popover padding jumped ${popProbe.maxPadDelta}px`);
      assert.ok(popProbe.maxRectDelta <= 0.5, `Popover rect jumped ${popProbe.maxRectDelta}px`);
      assert.ok(popProbe.maxRDelta <= 0.5, `Popover --r jumped ${popProbe.maxRDelta}px`);
      assert.equal(popProbe.unexpectedShiftSum, 0, `Popover triggered unexpected layout-shift (${popProbe.unexpectedShiftSum})`);
      await page.keyboard.press('Escape');
      await page.waitForSelector('#pop-content', { state: 'detached' });

      // HoverCard
      const hcProbe = await probePopupStability(
        page,
        '#hc-content',
        async () => {
          await page.locator('#hc-trig').hover();
        },
        { disableTransitions: true },
      );
      assert.ok(hcProbe.maxPadDelta <= 0.5, `HoverCard padding jumped ${hcProbe.maxPadDelta}px`);
      assert.ok(hcProbe.maxRectDelta <= 0.5, `HoverCard rect jumped ${hcProbe.maxRectDelta}px`);
      assert.ok(hcProbe.maxRDelta <= 0.5, `HoverCard --r jumped ${hcProbe.maxRDelta}px`);
      assert.equal(hcProbe.unexpectedShiftSum, 0, `HoverCard triggered unexpected layout-shift (${hcProbe.unexpectedShiftSum})`);
      await page.mouse.move(10, 10);
      await page.waitForSelector('#hc-content', { state: 'detached' });

      // Tooltip 1-line & multi-line
      for (const [trig, content] of [
        ['#tt-1-trig', '#tt-1-content'],
        ['#tt-2-trig', '#tt-2-content'],
      ] as const) {
        const ttProbe = await probePopupStability(
          page,
          content,
          async () => {
            await page.locator(trig).focus();
          },
          { disableTransitions: true },
        );
        assert.ok(ttProbe.maxPadDelta <= 0.5, `${content} padding jumped ${ttProbe.maxPadDelta}px`);
        assert.ok(ttProbe.maxRectDelta <= 0.5, `${content} rect jumped ${ttProbe.maxRectDelta}px`);
        assert.ok(ttProbe.maxRDelta <= 0.5, `${content} --r jumped ${ttProbe.maxRDelta}px`);
        assert.equal(ttProbe.unexpectedShiftSum, 0, `${content} triggered unexpected layout-shift (${ttProbe.unexpectedShiftSum})`);
        await page.keyboard.press('Escape');
        await page.waitForSelector(content, { state: 'detached' });
      }
    } finally {
      await ctx.close();
    }
  });
});
