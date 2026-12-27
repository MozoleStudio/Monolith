import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AppShell,
  BarChart,
  BentoGrid,
  BentoItem,
  Button,
  Combobox,
  CommandPalette,
  DataTable,
  DatePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FieldLabel,
  Input,
  LineChart,
  MonolithProvider,
  Pagination,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sidebar,
  SidebarHeader,
  SidebarItem,
  SidebarSection,
  SidebarToggle,
  Surface,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toolbar,
  ToolbarButton,
  ToolbarSeparator,
  type DataTableColumn,
} from './src/index.ts';

interface ServiceRow {
  id: string;
  name: string;
  region: string;
  latency: string;
  owner: string;
  status: string;
}

const COLS: DataTableColumn<ServiceRow>[] = [
  { id: 'name', header: 'Service', accessor: (r) => r.name, sortable: true, width: '140px' },
  { id: 'region', header: 'Region', accessor: (r) => r.region, sortable: true, width: '120px' },
  { id: 'latency', header: 'Latency', accessor: (r) => r.latency, sortable: true, width: '110px' },
  { id: 'owner', header: 'Owner', accessor: (r) => r.owner, width: '140px' },
  { id: 'status', header: 'Status', accessor: (r) => r.status, width: '110px' },
];

const ROWS: ServiceRow[] = Array.from({ length: 12 }, (_, i) => ({
  id: 'svc-' + (i + 1),
  name: 'Gateway ' + (i + 1),
  region: i % 2 === 0 ? 'eu-central-1' : 'us-east-1',
  latency: 10 + i * 2 + ' ms',
  owner: 'Platform Core',
  status: i % 3 === 0 ? 'Degraded' : 'Healthy',
}));

const MODULES = [
  { value: 'core', label: 'Core Tokens', description: 'OKLCH surfaces and hyperbolic radii' },
  { value: 'forms', label: 'Forms & Inputs', description: 'Fields, pickers, and validation' },
  { value: 'nav', label: 'Navigation', description: 'AppShell, Sidebar, Tabs, and Pagination' },
  { value: 'charts', label: 'Charts', description: 'Accessible SVG visualizations' },
];

const BAR_DATA = [
  { label: 'Mon', value: 120 },
  { label: 'Tue', value: 165 },
  { label: 'Wed', value: 140 },
  { label: 'Thu', value: 210 },
  { label: 'Fri', value: 185 },
];

const LINE_SERIES = [
  { id: 'p50', label: 'Latency p50', data: BAR_DATA },
  { id: 'p99', label: 'Latency p99', data: BAR_DATA.map((d) => ({ ...d, value: d.value + 45 })) },
];

const CMD_ITEMS = [
  { id: 'deploy', label: 'Deploy Cluster', shortcut: ['G', 'D'] },
  { id: 'metrics', label: 'Open Metrics', shortcut: ['G', 'M'] },
  { id: 'tokens', label: 'Inspect Design Tokens' },
  { id: 'audit', label: 'Run Accessibility Audit' },
];

const NavIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <rect x="2" y="2" width="12" height="12" rx="2" />
  </svg>
);

function App() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const [pageNum, setPageNum] = useState(1);
  const [tab, setTab] = useState('overview');
  const [cmdOpen, setCmdOpen] = useState(false);

  return (
    <div id="dir-wrap" dir={dir}>
      <MonolithProvider theme="dark" density={density} dir={dir}>
        <AppShell
          id="resp-app-shell"
          sidebar={
            <Sidebar
              id="resp-sidebar"
              drawerBelow={900}
              side="left"
              header={
                <SidebarHeader heading="Console">
                  <SidebarToggle aria-label="Toggle navigation" />
                </SidebarHeader>
              }
            >
              <SidebarSection title="System">
                <SidebarItem icon={<NavIcon />} label="Overview" active />
                <SidebarItem icon={<NavIcon />} label="Telemetry" />
                <SidebarItem icon={<NavIcon />} label="Security" />
              </SidebarSection>
            </Sidebar>
          }
        >
          <div
            id="main-column"
            style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, width: '100%' }}
          >
            <Toolbar id="resp-toolbar" aria-label="Workspace actions">
              <ToolbarButton onClick={() => setCmdOpen(true)} id="open-cmd-btn">
                Command
              </ToolbarButton>
              <ToolbarSeparator />
              <Dialog>
                <DialogTrigger id="open-tall-dialog">Edit Config</DialogTrigger>
                <DialogContent id="tall-dialog">
                  <DialogHeader>
                    <DialogTitle>Cluster Configuration</DialogTitle>
                    <DialogDescription>Scrollable dialog containment check</DialogDescription>
                  </DialogHeader>
                  <div id="dialog-scroll-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <Field>
                      <FieldLabel>Cluster Name</FieldLabel>
                      <Input id="dlg-cluster-input" defaultValue="monolith-eu-01" />
                    </Field>
                    <Select defaultValue="core">
                      <SelectTrigger id="dlg-select-trig" aria-label="Module preset">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent id="dlg-select-content">
                        {MODULES.map((m) => (
                          <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <DatePicker id="dlg-date-picker" aria-label="Maintenance window" />
                    {Array.from({ length: 10 }, (_, idx) => (
                      <p key={idx} style={{ margin: 0 }}>
                        Policy segment {idx + 1}: verify adaptive spacing and viewport clamping.
                      </p>
                    ))}
                  </div>
                  <DialogFooter>
                    <Button id="dialog-save-btn">Save Changes</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <ToolbarSeparator />
              <Drawer>
                <DrawerTrigger id="open-bottom-drawer">Sheet</DrawerTrigger>
                <DrawerContent id="resp-bottom-drawer" side="bottom">
                  <DrawerHeader>
                    <DrawerTitle id="bottom-drawer-title">Live Telemetry Sheet</DrawerTitle>
                    <DrawerDescription>Bottom drawer containment check</DrawerDescription>
                  </DrawerHeader>
                  <p style={{ margin: 0 }}>Streaming active shard diagnostics.</p>
                </DrawerContent>
              </Drawer>
            </Toolbar>

            <Tabs id="resp-tabs" value={tab} onValueChange={setTab}>
              <TabsList id="resp-tabs-list">
                <TabsTrigger id="tab-overview" value="overview">Overview</TabsTrigger>
                <TabsTrigger id="tab-metrics" value="metrics">Metrics</TabsTrigger>
                <TabsTrigger id="tab-controls" value="controls">Controls</TabsTrigger>
              </TabsList>
              <TabsContent value="overview">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
                  <BentoGrid id="resp-bento" shell maxColumns={3}>
                    <BentoItem>
                      <Surface id="card-controls" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <Select defaultValue="core">
                          <SelectTrigger id="page-select-trig" aria-label="Active module">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent id="page-select-content">
                            {MODULES.map((m) => (
                              <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div id="page-combo-host">
                          <Combobox ariaLabel="Search modules" options={MODULES} />
                        </div>
                        <DatePicker id="page-date-picker" aria-label="Target release date" />
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          <Popover>
                            <PopoverTrigger id="page-pop-trig">Details</PopoverTrigger>
                            <PopoverContent id="page-pop-content">
                              <p style={{ margin: 0 }}>Cluster nominal across all zones.</p>
                            </PopoverContent>
                          </Popover>
                          <DropdownMenu>
                            <DropdownMenuTrigger id="page-dd-trig">Menu</DropdownMenuTrigger>
                            <DropdownMenuContent id="page-dd-content">
                              <DropdownMenuItem>Inspect Logs</DropdownMenuItem>
                              <DropdownMenuItem>Rotate Keys</DropdownMenuItem>
                              <DropdownMenuItem>Export Snapshot</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </Surface>
                    </BentoItem>
                    <BentoItem>
                      <div id="bar-chart-wrap" style={{ minWidth: 0 }}>
                        <BarChart title="Daily Requests" data={BAR_DATA} showValues />
                      </div>
                    </BentoItem>
                    <BentoItem>
                      <div id="line-chart-wrap" style={{ minWidth: 0 }}>
                        <LineChart title="Response Latency" series={LINE_SERIES} />
                      </div>
                    </BentoItem>
                  </BentoGrid>

                  <div id="table-wrap" style={{ minWidth: 0 }}>
                    <DataTable columns={COLS} data={ROWS} getRowId={(r) => r.id} />
                  </div>

                  <div id="pagination-wrap" style={{ minWidth: 0 }}>
                    <Pagination totalPages={12} page={pageNum} onPageChange={setPageNum} />
                  </div>
                </div>
              </TabsContent>
              <TabsContent value="metrics">Metrics panel content</TabsContent>
              <TabsContent value="controls">Controls panel content</TabsContent>
            </Tabs>
          </div>
          <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} items={CMD_ITEMS} />
        </AppShell>
      </MonolithProvider>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

interface ViewportReport {
  overflowPx: number;
  shellStacked: boolean;
  sidebarDrawerTriggerVisible: boolean;
  bentoOverlaps: number;
  bentoRightOverflowPx: number;
  widgetOverflows: string[];
  zeroWidthElements: string[];
}

interface BoxRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

describe('Responsiveness matrix — breakpoints, short landscape, live resize & 200% zoom', () => {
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

  async function settle(page: Page): Promise<void> {
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await page.waitForTimeout(180);
  }

  async function assertInsideViewport(page: Page, selector: string, label: string): Promise<BoxRect> {
    const res = await page.evaluate((sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        vw: window.innerWidth,
        vh: window.innerHeight,
        rect: {
          left: r.left,
          top: r.top,
          right: r.right,
          bottom: r.bottom,
          width: r.width,
          height: r.height,
        },
      };
    }, selector);
    assert.ok(res, `${label}: element "${selector}" not found`);
    assert.ok(res.rect.width > 0 && res.rect.height > 0, `${label}: zero box ${JSON.stringify(res.rect)}`);
    assert.ok(
      res.rect.left >= -1 &&
        res.rect.top >= -1 &&
        res.rect.right <= res.vw + 1 &&
        res.rect.bottom <= res.vh + 1,
      `${label}: clipped outside ${res.vw}x${res.vh} viewport (rect=${JSON.stringify(res.rect)})`,
    );
    return res.rect;
  }

  it('multi-breakpoint composition (320, 360, 667x375, 768, 1024, 1440) keeps zero overflow, valid grid layout, and clean AppShell adaptation', async () => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 360, height: 640 },
      { width: 667, height: 375 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ];

    for (const density of ['editorial', 'dense'] as const) {
      for (const vp of viewports) {
        const ctx = await browser.newContext({ viewport: vp });
        try {
          const page = await ctx.newPage();
          await page.goto(`${harness.baseUrl}/?density=${density}`, { waitUntil: 'load' });
          await page.waitForSelector('#resp-app-shell');
          await page.evaluate(() => document.fonts.ready);
          await settle(page);

          const report = await page.evaluate<ViewportReport>(() => {
            const overflowPx =
              document.documentElement.scrollWidth - document.documentElement.clientWidth;
            const body = document.querySelector<HTMLElement>(
              '#resp-app-shell [data-slot="app-shell-body"]',
            );
            const shellStacked = body ? getComputedStyle(body).flexDirection === 'column' : false;
            const drawerTrigger = document.querySelector<HTMLElement>(
              '[data-slot="sidebar-trigger"]',
            );
            const sidebarDrawerTriggerVisible = Boolean(
              drawerTrigger && drawerTrigger.getBoundingClientRect().height > 0,
            );

            const bento = document.getElementById('resp-bento');
            const bentoRect = bento?.getBoundingClientRect();
            const items = [...document.querySelectorAll<HTMLElement>('#resp-bento [data-slot="bento-item"]')].map(
              (el) => el.getBoundingClientRect(),
            );
            let bentoOverlaps = 0;
            for (let i = 0; i < items.length; i += 1) {
              for (let j = i + 1; j < items.length; j += 1) {
                const a = items[i]!;
                const b = items[j]!;
                const ix = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
                const iy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
                if (ix > 1 && iy > 1) bentoOverlaps += 1;
              }
            }
            const bentoRightOverflowPx = bentoRect
              ? Math.max(0, ...items.map((r) => r.right - bentoRect.right))
              : 0;

            const mainCol = document.getElementById('main-column')?.getBoundingClientRect();
            const checks = [
              ['toolbar', '#resp-toolbar'],
              ['tabs', '#resp-tabs'],
              ['bar-chart', '#bar-chart-wrap [data-slot="surface"]'],
              ['line-chart', '#line-chart-wrap [data-slot="surface"]'],
              ['data-table', '#table-wrap [data-slot="data-table"]'],
              ['pagination', '#pagination-wrap nav'],
            ] as const;
            const widgetOverflows: string[] = [];
            const zeroWidthElements: string[] = [];
            for (const [name, sel] of checks) {
              const el = document.querySelector<HTMLElement>(sel);
              if (!el) continue;
              const r = el.getBoundingClientRect();
              if (r.width <= 0 || r.height <= 0) zeroWidthElements.push(`${name}(${r.width}x${r.height})`);
              if (mainCol && r.right > mainCol.right + 2) {
                widgetOverflows.push(`${name}:+${(r.right - mainCol.right).toFixed(1)}px`);
              }
            }

            return {
              overflowPx,
              shellStacked,
              sidebarDrawerTriggerVisible,
              bentoOverlaps,
              bentoRightOverflowPx,
              widgetOverflows,
              zeroWidthElements,
            };
          });

          const tag = `${density} ${vp.width}x${vp.height}`;
          assert.ok(report.overflowPx <= 1, `${tag}: page horizontal overflow ${report.overflowPx}px`);
          if (vp.width < 900) {
            assert.equal(report.shellStacked, true, `${tag}: AppShell must stack below 900px`);
            assert.equal(
              report.sidebarDrawerTriggerVisible,
              true,
              `${tag}: Sidebar drawer trigger must be visible below 900px`,
            );
          } else {
            assert.equal(report.shellStacked, false, `${tag}: AppShell must use side-by-side layout >= 900px`);
          }
          assert.equal(report.bentoOverlaps, 0, `${tag}: BentoGrid items overlapped`);
          assert.ok(
            report.bentoRightOverflowPx <= 2,
            `${tag}: BentoItem overflowed BentoGrid by ${report.bentoRightOverflowPx.toFixed(1)}px`,
          );
          assert.deepEqual(report.zeroWidthElements, [], `${tag}: collapsed elements`);
          assert.deepEqual(report.widgetOverflows, [], `${tag}: widget overflowed container`);
        } finally {
          await ctx.close();
        }
      }
    }
  });

  it('short landscape viewports (667x375 & 568x320) keep Dialog, Drawer, CommandPalette, Pickers, Popover, and Menu inside viewport', async () => {
    const failures: string[] = [];
    const checkViewport = async (page: Page, selector: string, label: string) => {
      try {
        await assertInsideViewport(page, selector, label);
      } catch (err) {
        failures.push((err as Error).message);
      }
    };

    for (const vp of [
      { width: 667, height: 375 },
      { width: 568, height: 320 },
    ]) {
      const ctx = await browser.newContext({ viewport: vp });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#resp-app-shell');
        await page.evaluate(() => document.fonts.ready);
        await settle(page);

        const tag = `${vp.width}x${vp.height}`;

        // 1. Tall Dialog stays inside short viewport and footer Save button is reachable via scroll
        await page.click('#open-tall-dialog');
        await page.waitForSelector('#tall-dialog', { state: 'visible' });
        await settle(page);
        await checkViewport(page, '#tall-dialog', `${tag} Dialog`);
        await page.locator('#dialog-save-btn').scrollIntoViewIfNeeded();
        await checkViewport(page, '#dialog-save-btn', `${tag} Dialog Save button`);
        await page.keyboard.press('Escape');
        await page.waitForSelector('#tall-dialog', { state: 'detached' });

        // 2. Bottom Drawer fits inside short viewport with title visible
        await page.click('#open-bottom-drawer');
        await page.waitForSelector('#resp-bottom-drawer', { state: 'visible' });
        await settle(page);
        await checkViewport(page, '#resp-bottom-drawer', `${tag} Bottom Drawer`);
        await checkViewport(page, '#bottom-drawer-title', `${tag} Drawer Title`);
        await page.keyboard.press('Escape');
        await page.waitForSelector('#resp-bottom-drawer', { state: 'detached' });

        // 3. CommandPalette stays bounded inside short viewport
        await page.click('#open-cmd-btn');
        await page.waitForSelector('[data-slot="command-palette"]', { state: 'visible' });
        await settle(page);
        await checkViewport(page, '[data-slot="command-palette"]', `${tag} CommandPalette`);
        await page.keyboard.press('Escape');
        await page.waitForSelector('[data-slot="command-palette"]', { state: 'detached' });

        // 4. Select, Combobox, DatePicker, Popover, DropdownMenu fit inside short viewport
        const popups: Array<[string, () => Promise<void>, string]> = [
          ['Select', () => page.click('#page-select-trig'), '#page-select-content:not([data-closed])'],
          ['Combobox', () => page.click('#page-combo-host input[role="combobox"]'), '[data-slot="combobox-content"]'],
          ['DatePicker', () => page.click('#page-date-picker'), '[data-slot="date-picker-content"]'],
          ['Popover', () => page.click('#page-pop-trig'), '#page-pop-content'],
          ['DropdownMenu', () => page.click('#page-dd-trig'), '#page-dd-content'],
        ];
        for (const [name, open, sel] of popups) {
          await open();
          await page.waitForSelector(sel, { state: 'visible' });
          await settle(page);
          await checkViewport(page, sel, `${tag} ${name}`);
          await page.keyboard.press('Escape');
          await page.waitForSelector(sel, { state: 'hidden', timeout: 2500 }).catch(async () => {
            await page.mouse.click(2, 2);
            await page.waitForSelector(sel, { state: 'hidden', timeout: 2500 });
          });
        }
      } finally {
        await ctx.close();
      }
    }

    assert.deepEqual(failures, [], 'Short landscape viewport containment failures');
  });

  it('live viewport transitions (1440 -> 768 -> 360 -> 667x375 -> 1280) preserve Sidebar cleanup, Dialog clamping, and Tabs indicator alignment in LTR & RTL', async () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?density=editorial&dir=${dir}`, { waitUntil: 'load' });
        await page.waitForSelector('#resp-app-shell');
        await page.evaluate(() => document.fonts.ready);
        await settle(page);

        // Select second tab before resizing so indicator sits at a non-zero offset
        await page.click('#tab-metrics');
        await settle(page);

        // Resize desktop -> tablet -> mobile and inspect Tabs indicator + Sidebar drawer
        for (const vp of [
          { width: 768, height: 1024 },
          { width: 360, height: 640 },
          { width: 667, height: 375 },
          { width: 1280, height: 800 },
        ]) {
          await page.setViewportSize(vp);
          await settle(page);
          const tabAlign = await page.evaluate(() => {
            const tabEl = document.getElementById('tab-metrics')!;
            const ind = document.querySelector<HTMLElement>('#resp-tabs-list [data-slot="tabs-indicator"]');
            if (!ind) return null;
            const tr = tabEl.getBoundingClientRect();
            const ir = ind.getBoundingClientRect();
            return { dLeft: Math.abs(ir.left - tr.left), dWidth: Math.abs(ir.width - tr.width) };
          });
          assert.ok(tabAlign, `${dir} ${vp.width}x${vp.height}: missing tabs-indicator`);
          assert.ok(
            tabAlign.dLeft <= 2 && tabAlign.dWidth <= 2,
            `${dir} ${vp.width}x${vp.height}: Tabs indicator drifted (dLeft=${tabAlign.dLeft.toFixed(2)}, dWidth=${tabAlign.dWidth.toFixed(2)})`,
          );
        }

        // Open Sidebar drawer at 360px, then widen live to 1280px and verify scroll-lock/inert release
        await page.setViewportSize({ width: 360, height: 640 });
        await settle(page);
        await page.click('[data-slot="sidebar-trigger"]');
        await page.waitForSelector('[data-slot="drawer-content"]', { state: 'visible' });
        await settle(page);
        await page.setViewportSize({ width: 1280, height: 800 });
        await page.waitForSelector('[data-slot="drawer-content"]', { state: 'detached' });
        await settle(page);

        const cleanupState = await page.evaluate(() => ({
          bodyOverflow: document.body.style.overflow,
          inertCount: document.querySelectorAll('[inert]').length,
          scrollWidthOverflow:
            document.documentElement.scrollWidth - document.documentElement.clientWidth,
        }));
        assert.notEqual(cleanupState.bodyOverflow, 'hidden', `${dir}: body scroll stayed locked after Sidebar widen`);
        assert.equal(cleanupState.inertCount, 0, `${dir}: stray [inert] left after Sidebar widen`);
        assert.ok(cleanupState.scrollWidthOverflow <= 1, `${dir}: horizontal overflow after widen`);

        // Open Dialog on desktop, shrink live to 360x640 then 667x375 -> must remain clamped
        await page.click('#open-tall-dialog');
        await page.waitForSelector('#tall-dialog', { state: 'visible' });
        await settle(page);
        for (const smallVp of [
          { width: 360, height: 640 },
          { width: 667, height: 375 },
        ]) {
          await page.setViewportSize(smallVp);
          await settle(page);
          await assertInsideViewport(page, '#tall-dialog', `${dir} live shrink -> ${smallVp.width}x${smallVp.height} Dialog`);
        }
      } finally {
        await ctx.close();
      }
    }
  });

  it('200% text zoom (root font-size 32px) at 768x1024 and 360x640 stays free of page overflow and overlapping controls', async () => {
    for (const vp of [
      { width: 768, height: 1024 },
      { width: 360, height: 640 },
    ]) {
      const ctx = await browser.newContext({ viewport: vp });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?density=editorial`, { waitUntil: 'load' });
        await page.waitForSelector('#resp-app-shell');
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '32px';
        });
        await settle(page);

        const zoomAudit = await page.evaluate(() => {
          const overflowPx = document.documentElement.scrollWidth - document.documentElement.clientWidth;
          const cardControls = [...document.querySelectorAll<HTMLElement>('#card-controls > *')]
            .filter((el) => {
              if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return false;
              const cs = getComputedStyle(el);
              if (cs.position === 'fixed' || cs.position === 'absolute') return false;
              const r = el.getBoundingClientRect();
              return r.width > 4 && r.height > 4;
            })
            .map((el) => ({
              slot: el.getAttribute('data-slot') ?? (el.id || el.tagName),
              rect: el.getBoundingClientRect(),
            }));
          const verticalOverlaps: string[] = [];
          for (let i = 0; i < cardControls.length - 1; i += 1) {
            const cur = cardControls[i]!;
            const nxt = cardControls[i + 1]!;
            if (cur.rect.bottom > nxt.rect.top + 1) {
              verticalOverlaps.push(
                `${cur.slot}(bottom=${cur.rect.bottom.toFixed(1)}) vs ${nxt.slot}(top=${nxt.rect.top.toFixed(1)})`,
              );
            }
          }
          return { overflowPx, verticalOverlaps };
        });

        assert.ok(
          zoomAudit.overflowPx <= 1,
          `${vp.width}x${vp.height} @ 200% text zoom overflowed page by ${zoomAudit.overflowPx}px`,
        );
        assert.deepEqual(
          zoomAudit.verticalOverlaps,
          [],
          `${vp.width}x${vp.height} @ 200% text zoom caused vertically overlapping controls`,
        );

        await page.click('#open-tall-dialog');
        await page.waitForSelector('#tall-dialog', { state: 'visible' });
        await settle(page);
        await assertInsideViewport(page, '#tall-dialog', `${vp.width}x${vp.height} @ 200% zoom Dialog`);
      } finally {
        await ctx.close();
      }
    }
  });
});
