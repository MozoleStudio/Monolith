import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { resolveAccentTokens } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import {
  formatDateDisplay,
  formatMonthYear,
  getMonthGrid,
  getWeekdayLabels,
  resolveWeekStart,
} from '../src/components/wave3-advanced-forms/helpers.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromRepo = createRequire(join(repoRoot, 'package.json'));
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Calendar,
  Carousel,
  CommandPalette,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  DataTable,
  DatePicker,
  DateRangePicker,
  DensityScope,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  FileDropzone,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  InputGroup,
  InputOTP,
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
  MonolithProvider,
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SplitButton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToastProvider,
  Toggle,
  ToggleGroup,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  TreeView,
  useToast,
} from './src/index.ts';

function ToastLauncher() {
  const toast = useToast();
  return (
    <Button
      id="toast-trigger"
      onClick={() =>
        toast.add({
          id: 'portal-toast',
          title: 'Scoped Toast',
          description: 'Inherits nested portal scope',
          type: 'info',
        })
      }
    >
      Launch Toast
    </Button>
  );
}

function PortalScopeStage() {
  const params = new URLSearchParams(window.location.search);
  const target = params.get('portal') || 'select';
  const scopeMode = params.get('scope') || 'provider';

  const renderTarget = () => {
    switch (target) {
      case 'select':
        return (
          <Select open defaultValue="a">
            <SelectTrigger aria-label="Portal Select"><SelectValue /></SelectTrigger>
            <SelectContent data-probe-portal="select">
              <SelectItem value="a">Alpha</SelectItem>
            </SelectContent>
          </Select>
        );
      case 'date-picker':
        return <DatePicker open aria-label="Portal DatePicker" />;
      case 'date-range-picker':
        return <DateRangePicker open aria-label="Portal DateRangePicker" />;
      case 'menubar':
        return (
          <Menubar>
            <MenubarMenu open>
              <MenubarTrigger id="menubar-trig">File</MenubarTrigger>
              <MenubarContent data-probe-portal="menubar">
                <MenubarItem>New</MenubarItem>
              </MenubarContent>
            </MenubarMenu>
          </Menubar>
        );
      case 'navigation-menu':
        return (
          <NavigationMenu>
            <NavigationMenuList>
              <NavigationMenuItem value="docs">
                <NavigationMenuTrigger id="nav-trig">Docs</NavigationMenuTrigger>
                <NavigationMenuContent data-probe-portal="navigation-menu">
                  <NavigationMenuLink href="#a" title="Foundations" description="Math" />
                </NavigationMenuContent>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        );
      case 'split-button':
        return (
          <SplitButton
            items={[{ id: 'pdf', label: 'Export PDF', onSelect: () => {} }]}
          >
            Publish
          </SplitButton>
        );
      case 'dialog':
        return (
          <Dialog open>
            <DialogContent data-probe-portal="dialog">
              <DialogHeader>
                <DialogTitle>Scoped Dialog</DialogTitle>
                <DialogDescription>Nested provider portal</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        );
      case 'alert-dialog':
        return (
          <AlertDialog open>
            <AlertDialogContent data-probe-portal="alert-dialog">
              <AlertDialogHeader>
                <AlertDialogTitle>Confirm</AlertDialogTitle>
                <AlertDialogDescription>Scoped AlertDialog</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel render={<Button variant="secondary" />}>Cancel</AlertDialogCancel>
                <AlertDialogAction render={<Button variant="destructive" />}>Delete</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        );
      case 'drawer':
        return (
          <Drawer open>
            <DrawerContent data-probe-portal="drawer">
              <DrawerHeader>
                <DrawerTitle>Scoped Drawer</DrawerTitle>
                <DrawerDescription>Nested provider drawer</DrawerDescription>
              </DrawerHeader>
            </DrawerContent>
          </Drawer>
        );
      case 'command-palette':
        return (
          <CommandPalette
            open
            items={[{ id: 'run', label: 'Run Check', group: 'Actions' }]}
          />
        );
      case 'popover':
        return (
          <Popover open>
            <PopoverTrigger render={<Button variant="secondary" />}>Open</PopoverTrigger>
            <PopoverContent data-probe-portal="popover">Scoped Popover</PopoverContent>
          </Popover>
        );
      case 'hover-card':
        return (
          <HoverCard open>
            <HoverCardTrigger render={<Button variant="secondary" />}>Hover</HoverCardTrigger>
            <HoverCardContent data-probe-portal="hover-card">Scoped HoverCard</HoverCardContent>
          </HoverCard>
        );
      case 'dropdown-menu':
        return (
          <DropdownMenu open>
            <DropdownMenuTrigger render={<Button variant="secondary" />}>Menu</DropdownMenuTrigger>
            <DropdownMenuContent data-probe-portal="dropdown-menu">
              <DropdownMenuItem>Inspect</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      case 'context-menu':
        return (
          <ContextMenu open>
            <ContextMenuTrigger>
              <div id="ctx-trigger" style={{ padding: '24px' }}>Right click area</div>
            </ContextMenuTrigger>
            <ContextMenuContent data-probe-portal="context-menu">
              <ContextMenuItem>Copy</ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      case 'tooltip':
        return (
          <TooltipProvider>
            <Tooltip open>
              <TooltipTrigger render={<Button variant="secondary" />}>Info</TooltipTrigger>
              <TooltipContent data-probe-portal="tooltip">Scoped Tooltip</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        );
      case 'toast':
        return (
          <ToastProvider>
            <ToastLauncher />
          </ToastProvider>
        );
      default:
        return null;
    }
  };

  return (
    <MonolithProvider theme="dark" density="editorial" accent="#9046cf">
      <div id="nested-host" style={{ padding: '40px' }}>
        {scopeMode === 'density' ? (
          <DensityScope density="dense">{renderTarget()}</DensityScope>
        ) : (
          <MonolithProvider
            theme="light"
            density="dense"
            accent="#0066ff"
            fonts={{ sans: '"NestedSans", sans-serif' }}
          >
            {renderTarget()}
          </MonolithProvider>
        )}
      </div>
    </MonolithProvider>
  );
}

function RtlGeometryStage() {
  const [checked, setChecked] = useState(false);
  const [tab, setTab] = useState('one');
  const [toggle, setToggle] = useState(['a']);
  const [picked, setPicked] = useState<Date | null>(new Date(2026, 4, 15));
  const [range, setRange] = useState({ start: new Date(2026, 4, 10), end: new Date(2026, 4, 18) });
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div dir="rtl" id="rtl-root" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', alignItems: 'flex-start', width: '900px' }}>
        <div id="rtl-input-group" style={{ width: '320px' }}>
          <InputGroup leadingAddon="USD" trailingAddon=".00">
            <Input aria-label="Amount" defaultValue="42" />
          </InputGroup>
        </div>

        <div id="rtl-split-button">
          <SplitButton items={[{ id: 'copy', label: 'Save Copy', onSelect: () => {} }]}>Save</SplitButton>
        </div>

        <div id="rtl-datatable" style={{ width: '560px' }}>
          <DataTable
            columns={[
              { id: 'name', header: 'Name', accessor: (r: { id: string; name: string; val: string }) => r.name },
              { id: 'val', header: 'Value', accessor: (r: { id: string; name: string; val: string }) => r.val },
            ]}
            data={[{ id: '1', name: 'Row One', val: '100' }]}
            getRowId={(r) => r.id}
          />
        </div>

        <div id="rtl-tabs-pill">
          <Tabs value={tab} onValueChange={(v) => setTab(String(v))} variant="pill">
            <TabsList>
              <TabsTrigger id="tab-one" value="one">الأول</TabsTrigger>
              <TabsTrigger id="tab-two" value="two">الثاني</TabsTrigger>
              <TabsTrigger id="tab-three" value="three">الثالث</TabsTrigger>
            </TabsList>
            <TabsContent value="one">Panel 1</TabsContent>
            <TabsContent value="two">Panel 2</TabsContent>
            <TabsContent value="three">Panel 3</TabsContent>
          </Tabs>
        </div>

        <div id="rtl-toggle-group">
          <ToggleGroup value={toggle} onValueChange={(v) => setToggle(v as string[])}>
            <Toggle id="tg-a" value="a">يمين</Toggle>
            <Toggle id="tg-b" value="b">وسط</Toggle>
            <Toggle id="tg-c" value="c">يسار</Toggle>
          </ToggleGroup>
        </div>

        <div id="rtl-switch">
          <Switch
            id="switch-rtl"
            checked={checked}
            onCheckedChange={setChecked}
            aria-label="RTL Switch"
          />
        </div>

        <div id="rtl-datepicker">
          <DatePicker value={picked} onChange={setPicked} clearable locale="en" aria-label="RTL Date" />
        </div>

        <div id="rtl-daterangepicker">
          <DateRangePicker value={range} onChange={setRange} clearable locale="en" aria-label="RTL Range" />
        </div>

        <div id="rtl-otp">
          <InputOTP length={4} defaultValue="1234" />
        </div>

        <div id="rtl-dropdown">
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger render={<Button id="rtl-dd-trigger" variant="secondary" />}>
              Menu
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuCheckboxItem id="rtl-dd-check" checked>
                خيار مفعل
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div id="rtl-dialog">
          <Button id="rtl-dialog-trigger" onClick={() => setDialogOpen(true)}>Open Dialog</Button>
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogContent id="rtl-dialog-content">
              <DialogHeader>
                <DialogTitle>عنوان</DialogTitle>
                <DialogDescription>وصف الحوار</DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </MonolithProvider>
  );
}

function RtlInteractionStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div dir="rtl" id="rtl-inter-root" style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '32px', width: '800px' }}>
        <div id="rtl-cal">
          <Calendar
            defaultMonth={new Date(2026, 4, 1)}
            selected={new Date(2026, 4, 15)}
            locale="en"
          />
        </div>

        <div id="rtl-tree" style={{ width: '320px' }}>
          <TreeView
            items={[
              {
                id: 'folder-a',
                label: 'المجلد',
                children: [{ id: 'file-a1', label: 'ملف' }],
              },
            ]}
          />
        </div>

        <div id="rtl-resizable" style={{ width: '500px', height: '140px' }}>
          <ResizableGroup orientation="horizontal" defaultSizes={[50, 50]}>
            <ResizablePanel minSize={20}>Start Panel</ResizablePanel>
            <ResizableHandle id="rtl-res-handle" aria-label="Resize panels" />
            <ResizablePanel minSize={20}>End Panel</ResizablePanel>
          </ResizableGroup>
        </div>

        <div id="rtl-carousel" style={{ width: '480px' }}>
          <Carousel
            slides={[
              { id: 's1', content: <div style={{ height: '120px' }}>Slide 1</div> },
              { id: 's2', content: <div style={{ height: '120px' }}>Slide 2</div> },
              { id: 's3', content: <div style={{ height: '120px' }}>Slide 3</div> },
            ]}
          />
        </div>
      </div>
    </MonolithProvider>
  );
}

function I18nStage() {
  const deProps = {
    locale: 'de-DE',
    defaultMonth: new Date(2026, 4, 1),
    weekStartsOn: 6,
    labels: {
      previousMonth: 'Vorheriger Monat',
      nextMonth: 'Nächster Monat',
    },
  } as Record<string, unknown>;

  const dpCustomProps = {
    locale: 'de-DE',
    clearable: true,
    defaultValue: new Date(2026, 4, 10),
    labels: {
      placeholder: 'Datum wählen',
      clearDate: 'Datum löschen',
    },
  } as Record<string, unknown>;

  const drpCustomProps = {
    locale: 'de-DE',
    clearable: true,
    defaultValue: { start: new Date(2026, 4, 10), end: new Date(2026, 4, 14) },
    labels: {
      placeholder: 'Zeitraum wählen',
      clearRange: 'Zeitraum löschen',
    },
  } as Record<string, unknown>;

  const dropzoneCustomProps = {
    accept: '.png',
    maxFiles: 3,
    maxSizeBytes: 2048,
    labels: {
      accepted: (a: string) => 'Erlaubt: ' + a,
      maxSize: (s: string) => 'Maximal ' + s,
      maxFiles: (n: number) => 'Bis zu ' + n + ' Dateien',
      selectedFiles: 'Ausgewählte Dateien',
      removeFile: (name: string) => name + ' entfernen',
    },
  } as Record<string, unknown>;

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', alignItems: 'flex-start' }}>
        <div id="default-dp"><DatePicker aria-label="Default DatePicker" /></div>
        <div id="default-drp"><DateRangePicker aria-label="Default DateRangePicker" /></div>
        <div id="default-cal"><Calendar defaultMonth={new Date(2026, 4, 1)} /></div>

        <div id="de-cal"><Calendar {...deProps} /></div>
        <div id="de-dp"><DatePicker {...dpCustomProps} aria-label="DE DatePicker" /></div>
        <div id="de-drp"><DateRangePicker {...drpCustomProps} aria-label="DE DateRangePicker" /></div>
        <div id="de-dropzone" style={{ width: '420px' }}><FileDropzone {...dropzoneCustomProps} /></div>
      </div>
    </MonolithProvider>
  );
}

const stage = new URLSearchParams(window.location.search).get('stage') || 'portals';
const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(
  stage === 'rtl-geo'
    ? <RtlGeometryStage />
    : stage === 'rtl-inter'
      ? <RtlInteractionStage />
      : stage === 'i18n'
        ? <I18nStage />
        : <PortalScopeStage />,
);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'portals-rtl-and-i18n-harness.tsx',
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

describe('Portal Context Propagation, Full 6-Wave RTL, and Universal BCP 47 i18n', { concurrency: 3 }, () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
    const { readFileSync } = requireFromRepo('node:fs') as typeof import('node:fs');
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

  it('propagates nested MonolithProvider theme/density/accent/fonts and nested DensityScope into all 16 portals', async () => {
    const expectedAccent = resolveAccentTokens('#0066ff').baseHex.toLowerCase();
    const portals: Array<{ key: string; selector: string; openClick?: string }> = [
      { key: 'select', selector: '[data-slot="select-content"]' },
      { key: 'date-picker', selector: '[data-slot="calendar"]' },
      { key: 'date-range-picker', selector: '[data-slot="calendar"]' },
      { key: 'menubar', selector: '[data-slot="menubar-content"]' },
      { key: 'navigation-menu', selector: '[data-slot="navigation-menu-viewport"]', openClick: '#nav-trig' },
      { key: 'split-button', selector: '[data-slot="split-button-content"]', openClick: '[data-slot="split-button"] button:last-of-type' },
      { key: 'dialog', selector: '[data-slot="dialog-content"]' },
      { key: 'alert-dialog', selector: '[data-slot="alert-dialog-content"]' },
      { key: 'drawer', selector: '[data-slot="drawer-content"]' },
      { key: 'command-palette', selector: '[data-slot="command-palette"]' },
      { key: 'popover', selector: '[data-slot="popover-content"]' },
      { key: 'hover-card', selector: '[data-slot="hover-card-content"]' },
      { key: 'dropdown-menu', selector: '[data-slot="dropdown-menu-content"]' },
      { key: 'context-menu', selector: '[data-slot="context-menu-content"]' },
      { key: 'tooltip', selector: '[data-slot="tooltip-content"]' },
      { key: 'toast', selector: '[data-slot="toast"]', openClick: '#toast-trigger' },
    ];

    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      const violations: string[] = [];
      for (const { key, selector, openClick } of portals) {
        await page.goto(`${baseUrl}/?stage=portals&scope=provider&portal=${key}`, { waitUntil: 'load' });
        if (openClick) {
          await page.waitForSelector(openClick, { state: 'visible', timeout: 4000 });
          await page.click(openClick);
        }
        await page.waitForSelector(selector, { state: 'attached', timeout: 4000 });
        await page.waitForTimeout(40);

        const info = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel);
          if (!el) return null;
          const nestedHost = document.getElementById('nested-host');
          const insideHost = nestedHost ? nestedHost.contains(el) : false;
          const themeHost = el.closest<HTMLElement>('[data-theme]');
          const densityHost = el.closest<HTMLElement>('[data-density]');
          const cs = getComputedStyle(el);
          return {
            insideHost,
            theme: themeHost?.getAttribute('data-theme') ?? null,
            density: densityHost?.getAttribute('data-density') ?? null,
            accent: cs.getPropertyValue('--accent').trim().toLowerCase(),
            fontSans: cs.getPropertyValue('--font-sans').trim(),
          };
        }, selector);

        if (!info) {
          violations.push(`${key}: portal element ${selector} did not mount`);
          continue;
        }
        if (info.insideHost) {
          violations.push(`${key}: expected real portal outside #nested-host`);
        }
        if (info.theme !== 'light') {
          violations.push(`${key}: expected nested theme="light", got "${info.theme}"`);
        }
        if (info.density !== 'dense') {
          violations.push(`${key}: expected nested density="dense", got "${info.density}"`);
        }
        if (info.accent !== expectedAccent) {
          violations.push(`${key}: expected nested --accent="${expectedAccent}", got "${info.accent}"`);
        }
        if (!info.fontSans.includes('NestedSans')) {
          violations.push(`${key}: expected nested --font-sans to include NestedSans, got "${info.fontSans}"`);
        }
      }

      // Also verify nested DensityScope (dense inside editorial dark root) propagates into portals
      for (const { key, selector } of [
        { key: 'popover', selector: '[data-slot="popover-content"]' },
        { key: 'select', selector: '[data-slot="select-content"]' },
      ]) {
        await page.goto(`${baseUrl}/?stage=portals&scope=density&portal=${key}`, { waitUntil: 'load' });
        await page.waitForSelector(selector, { state: 'attached', timeout: 4000 });
        const info = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel);
          return {
            theme: el?.closest('[data-theme]')?.getAttribute('data-theme') ?? null,
            density: el?.closest('[data-density]')?.getAttribute('data-density') ?? null,
          };
        }, selector);
        if (info.density !== 'dense' || info.theme !== 'dark') {
          violations.push(`DensityScope/${key}: expected dark+dense, got theme="${info.theme}" density="${info.density}"`);
        }
      }

      assert.deepEqual(violations, [], `Portal context propagation failures:\n${violations.join('\n')}`);
    } finally {
      await context.close();
    }
  });

  it('mirrors logical shapes, sliding indicators, Switch thumb, menu checkmarks, close/clear controls, and locks InputOTP LTR in RTL', async () => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=rtl-geo`, { waitUntil: 'load' });
      await page.waitForSelector('#rtl-root');
      await page.waitForTimeout(80);

      // 1. Logical corner mirroring on .monolith-shape-l / .monolith-shape-r
      const shapeCheck = await page.evaluate(() => {
        const readCorners = (el: HTMLElement | null) => {
          if (!el) return null;
          const cs = getComputedStyle(el);
          return {
            tl: parseFloat(cs.borderTopLeftRadius),
            tr: parseFloat(cs.borderTopRightRadius),
            br: parseFloat(cs.borderBottomRightRadius),
            bl: parseFloat(cs.borderBottomLeftRadius),
          };
        };
        return {
          igL: readCorners(document.querySelector('#rtl-input-group .monolith-shape-l')),
          igR: readCorners(document.querySelector('#rtl-input-group .monolith-shape-r')),
          sbL: readCorners(document.querySelector('#rtl-split-button .monolith-shape-l')),
          sbR: readCorners(document.querySelector('#rtl-split-button .monolith-shape-r')),
          dtL: readCorners(document.querySelector('#rtl-datatable tbody .monolith-shape-l')),
          dtR: readCorners(document.querySelector('#rtl-datatable tbody .monolith-shape-r')),
        };
      });

      for (const [label, l, r] of [
        ['InputGroup', shapeCheck.igL, shapeCheck.igR],
        ['SplitButton', shapeCheck.sbL, shapeCheck.sbR],
        ['DataTable', shapeCheck.dtL, shapeCheck.dtR],
      ] as const) {
        assert.ok(l && r, `${label}: expected .monolith-shape-l and .monolith-shape-r elements`);
        assert.ok(l.tr > 0 && l.br > 0 && l.tl === 0 && l.bl === 0, `${label} .monolith-shape-l must round right corners in RTL, got ${JSON.stringify(l)}`);
        assert.ok(r.tl > 0 && r.bl > 0 && r.tr === 0 && r.br === 0, `${label} .monolith-shape-r must round left corners in RTL, got ${JSON.stringify(r)}`);
      }

      // 2. Tabs & ToggleGroup indicators stay inside host & align with active element before and after click
      const readIndicatorAlignment = async (listSel: string, indSel: string, activeSel: string) =>
        page.evaluate(
          ({ l, i, a }) => {
            const list = document.querySelector<HTMLElement>(l)!.getBoundingClientRect();
            const ind = document.querySelector<HTMLElement>(i)!.getBoundingClientRect();
            const act = document.querySelector<HTMLElement>(a)!.getBoundingClientRect();
            return { list, ind, act };
          },
          { l: listSel, i: indSel, a: activeSel },
        );

      const waitIndicatorSettled = async (indSel: string) => {
        await page.evaluate(
          () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        );
        await page.waitForFunction(
          (sel) => {
            const el = document.querySelector<HTMLElement>(sel);
            if (!el) return false;
            return el.getAnimations().every((a) => a.playState !== 'running');
          },
          indSel,
          { timeout: 1500 },
        );
      };

      const tabsInit = await readIndicatorAlignment('#rtl-tabs-pill [data-slot="tabs-list"]', '#rtl-tabs-pill [data-slot="tabs-indicator"]', '#tab-one');
      assert.ok(
        tabsInit.ind.left >= tabsInit.list.left - 1 &&
          tabsInit.ind.right <= tabsInit.list.right + 1 &&
          Math.abs(tabsInit.ind.left - tabsInit.act.left) <= 2 &&
          Math.abs(tabsInit.ind.right - tabsInit.act.right) <= 2,
        `RTL Tabs indicator misaligned initially: ind=${JSON.stringify(tabsInit.ind)} act=${JSON.stringify(tabsInit.act)}`,
      );
      await page.click('#tab-two');
      await waitIndicatorSettled('#rtl-tabs-pill [data-slot="tabs-indicator"]');
      const tabsAfter = await readIndicatorAlignment('#rtl-tabs-pill [data-slot="tabs-list"]', '#rtl-tabs-pill [data-slot="tabs-indicator"]', '#tab-two');
      assert.ok(
        Math.abs(tabsAfter.ind.left - tabsAfter.act.left) <= 2 &&
          Math.abs(tabsAfter.ind.right - tabsAfter.act.right) <= 2,
        `RTL Tabs indicator misaligned after click: ind=${JSON.stringify(tabsAfter.ind)} act=${JSON.stringify(tabsAfter.act)}`,
      );

      const tgInit = await readIndicatorAlignment('#rtl-toggle-group [data-slot="toggle-group"]', '#rtl-toggle-group [data-slot="toggle-group-indicator"]', '#tg-a');
      assert.ok(
        tgInit.ind.left >= tgInit.list.left - 1 &&
          tgInit.ind.right <= tgInit.list.right + 1 &&
          Math.abs(tgInit.ind.left - tgInit.act.left) <= 2,
        `RTL ToggleGroup indicator misaligned initially: ind=${JSON.stringify(tgInit.ind)} act=${JSON.stringify(tgInit.act)}`,
      );
      await page.click('#tg-b');
      await waitIndicatorSettled('#rtl-toggle-group [data-slot="toggle-group-indicator"]');
      const tgAfter = await readIndicatorAlignment('#rtl-toggle-group [data-slot="toggle-group"]', '#rtl-toggle-group [data-slot="toggle-group-indicator"]', '#tg-b');
      assert.ok(
        Math.abs(tgAfter.ind.left - tgAfter.act.left) <= 2,
        `RTL ToggleGroup indicator misaligned after click: ind=${JSON.stringify(tgAfter.ind)} act=${JSON.stringify(tgAfter.act)}`,
      );

      // 3. Switch thumb moves LEFT when checked in RTL and never overflows track
      const switchBefore = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#switch-rtl')!;
        const thumb = track.firstElementChild as HTMLElement;
        const tr = track.getBoundingClientRect();
        const th = thumb.getBoundingClientRect();
        return { track: tr, thumb: th, centerX: (th.left + th.right) / 2 };
      });
      await page.click('#switch-rtl');
      await page.waitForTimeout(260);
      const switchAfter = await page.evaluate(() => {
        const track = document.querySelector<HTMLElement>('#switch-rtl')!;
        const thumb = track.firstElementChild as HTMLElement;
        const tr = track.getBoundingClientRect();
        const th = thumb.getBoundingClientRect();
        return { track: tr, thumb: th, centerX: (th.left + th.right) / 2 };
      });
      assert.ok(
        switchAfter.centerX < switchBefore.centerX - 4,
        `RTL Switch thumb must move LEFT when checked: before=${switchBefore.centerX}, after=${switchAfter.centerX}`,
      );
      assert.ok(
        switchAfter.thumb.left >= switchAfter.track.left - 0.5 &&
          switchAfter.thumb.right <= switchAfter.track.right + 0.5,
        `RTL Switch thumb overflowed track: track=${JSON.stringify(switchAfter.track)} thumb=${JSON.stringify(switchAfter.thumb)}`,
      );

      // 4. DatePicker & DateRangePicker clear button on inline-end (LEFT) side in RTL
      for (const sel of ['#rtl-datepicker', '#rtl-daterangepicker']) {
        const clearPos = await page.evaluate((s) => {
          const wrap = document.querySelector<HTMLElement>(`${s} [data-slot]`)!.getBoundingClientRect();
          const btn = document.querySelector<HTMLElement>(`${s} button[aria-label*="Clear" i], ${s} button[aria-label*="temizle" i]`)!.getBoundingClientRect();
          return {
            distLeft: btn.left - wrap.left,
            distRight: wrap.right - btn.right,
          };
        }, sel);
        assert.ok(
          clearPos.distLeft < clearPos.distRight,
          `${sel} clear button must sit on inline-end (LEFT) in RTL: ${JSON.stringify(clearPos)}`,
        );
      }

      // 5. InputOTP stays physically LTR inside RTL container
      const otpCheck = await page.evaluate(() => {
        const root = document.querySelector<HTMLElement>('#rtl-otp [data-slot="input-otp"]')!;
        const inputs = [...root.querySelectorAll<HTMLInputElement>('input')];
        return {
          direction: getComputedStyle(root).direction,
          firstLeft: inputs[0]!.getBoundingClientRect().left,
          secondLeft: inputs[1]!.getBoundingClientRect().left,
        };
      });
      assert.equal(otpCheck.direction, 'ltr', 'InputOTP must enforce direction: ltr inside RTL');
      assert.ok(otpCheck.firstLeft < otpCheck.secondLeft, `InputOTP slot 0 must stay left of slot 1: ${JSON.stringify(otpCheck)}`);

      // 6. DropdownMenuCheckboxItem checkmark non-overlap in RTL
      await page.click('#rtl-dd-trigger');
      await page.waitForSelector('#rtl-dd-check');
      const menuCheck = await page.evaluate(() => {
        const item = document.querySelector<HTMLElement>('#rtl-dd-check')!;
        const cs = getComputedStyle(item);
        return {
          padRight: parseFloat(cs.paddingRight),
          padLeft: parseFloat(cs.paddingLeft),
        };
      });
      assert.ok(
        menuCheck.padRight >= 28,
        `RTL DropdownMenuCheckboxItem must reserve inline-start (right) padding for checkmark, got ${JSON.stringify(menuCheck)}`,
      );
      await page.keyboard.press('Escape');

      // 7. Dialog close button sits on inline-end (LEFT) in RTL
      await page.click('#rtl-dialog-trigger');
      await page.waitForSelector('#rtl-dialog-content');
      const dlgClose = await page.evaluate(() => {
        const dlg = document.querySelector<HTMLElement>('#rtl-dialog-content')!.getBoundingClientRect();
        const close = document.querySelector<HTMLElement>('#rtl-dialog-content button[aria-label="Close"]')!.getBoundingClientRect();
        return {
          distLeft: close.left - dlg.left,
          distRight: dlg.right - close.right,
        };
      });
      assert.ok(
        dlgClose.distLeft < dlgClose.distRight,
        `RTL Dialog close button must sit on inline-end (LEFT) side: ${JSON.stringify(dlgClose)}`,
      );
    } finally {
      await context.close();
    }
  });

  it('mirrors horizontal keyboard and pointer polarity for Calendar, TreeView, ResizablePanel, and Carousel in RTL', async () => {
    const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=rtl-inter`, { waitUntil: 'load' });
      await page.waitForSelector('#rtl-inter-root');

      // 1. Calendar: ArrowLeft advances (+1 day), ArrowRight retreats (-1 day) in RTL
      const day15 = page.locator('#rtl-cal td[aria-selected="true"] button');
      await day15.focus();
      await page.keyboard.press('ArrowLeft');
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const afterLeft = await page.evaluate(() => document.activeElement?.textContent?.trim());
      assert.equal(afterLeft, '16', `RTL Calendar ArrowLeft must move forward to 16, got ${afterLeft}`);
      await page.keyboard.press('ArrowRight');
      await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      const afterRight = await page.evaluate(() => document.activeElement?.textContent?.trim());
      assert.equal(afterRight, '15', `RTL Calendar ArrowRight must move backward to 15, got ${afterRight}`);

      // 2. TreeView: ArrowLeft expands folder, ArrowRight collapses folder in RTL
      const folder = page.locator('#rtl-tree [role="treeitem"]').first();
      await folder.focus();
      assert.equal(await folder.getAttribute('aria-expanded'), 'false');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await folder.getAttribute('aria-expanded'), 'true', 'RTL TreeView ArrowLeft must expand collapsed folder');
      await page.keyboard.press('ArrowRight');
      assert.equal(await folder.getAttribute('aria-expanded'), 'false', 'RTL TreeView ArrowRight must collapse expanded folder');

      // 3. ResizablePanel: ArrowLeft & dragging LEFT grow inline-start (first/right) panel in RTL
      const handle = page.locator('#rtl-res-handle');
      await handle.focus();
      const startVal = Number(await handle.getAttribute('aria-valuenow'));
      await page.keyboard.press('ArrowLeft');
      const afterKeyLeft = Number(await handle.getAttribute('aria-valuenow'));
      assert.ok(afterKeyLeft > startVal, `RTL ResizableHandle ArrowLeft must grow first panel: ${startVal} -> ${afterKeyLeft}`);
      await page.keyboard.press('ArrowRight');
      const box = await handle.boundingBox();
      assert.ok(box);
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx - 60, cy, { steps: 6 });
      await page.mouse.up();
      const afterDragLeft = Number(await handle.getAttribute('aria-valuenow'));
      assert.ok(afterDragLeft > startVal + 4, `RTL ResizableHandle drag LEFT must grow first panel: ${startVal} -> ${afterDragLeft}`);

      // 4. Carousel: ArrowLeft moves to next slide (1 -> 2), ArrowRight returns (2 -> 1) in RTL
      const carousel = page.locator('#rtl-carousel [data-slot="carousel"]');
      await carousel.focus();
      await page.keyboard.press('ArrowLeft');
      const slideAfterLeft = await page.evaluate(() => {
        const dot = document.querySelector('#rtl-carousel [role="group"][aria-label="Slide pagination"] button[aria-current="true"]');
        return dot?.getAttribute('aria-label') ?? '';
      });
      assert.match(slideAfterLeft, /2/, `RTL Carousel ArrowLeft must advance to slide 2, got "${slideAfterLeft}"`);
      await page.keyboard.press('ArrowRight');
      const slideAfterRight = await page.evaluate(() => {
        const dot = document.querySelector('#rtl-carousel [role="group"][aria-label="Slide pagination"] button[aria-current="true"]');
        return dot?.getAttribute('aria-label') ?? '';
      });
      assert.match(slideAfterRight, /1/, `RTL Carousel ArrowRight must return to slide 1, got "${slideAfterRight}"`);
    } finally {
      await context.close();
    }
  });

  it('supports arbitrary BCP 47 locales, weekStartsOn 0|1|6, defaults to en, and exposes localizable labels', async () => {
    // 1. Pure Intl helpers preserve INTL-02 and open full BCP 47 + Saturday week start
    const sampleDate = new Date(2026, 4, 10);
    assert.equal(formatDateDisplay(sampleDate, 'tr'), '10 May 2026');
    assert.equal(formatDateDisplay(sampleDate, 'en'), 'May 10, 2026');

    assert.match(formatMonthYear(2026, 4, 'de-DE'), /Mai/i);
    assert.match(formatMonthYear(2026, 4, 'ja-JP'), /5月/);
    assert.match(formatDateDisplay(sampleDate, 'de-DE'), /10.*Mai.*2026/i);
    assert.equal(resolveWeekStart('de-DE'), 1);
    assert.equal(resolveWeekStart('en-US'), 0);

    const satGrid = getMonthGrid(2026, 4, 6 as 0 | 1);
    assert.equal(satGrid[0]!.getDay(), 6, 'getMonthGrid with weekStartsOn=6 must start on Saturday');
    assert.equal(getWeekdayLabels('en', 6 as 0 | 1)[0], 'Sat');

    // 2. Live rendered components default to 'en' (not 'tr') and honor custom BCP 47 + labels
    const context = await browser.newContext({ viewport: { width: 1100, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=i18n`, { waitUntil: 'load' });
      await page.waitForSelector('#default-dp');

      const report = await page.evaluate(() => {
        const dpText = document.querySelector('#default-dp')?.textContent?.trim() ?? '';
        const drpText = document.querySelector('#default-drp')?.textContent?.trim() ?? '';
        const calText = document.querySelector('#default-cal')?.textContent?.trim() ?? '';
        const calHeaders = [...document.querySelectorAll('#default-cal th')].map((el) => el.textContent?.trim() ?? '');

        const deCalHeading = document.querySelector('#de-cal')?.textContent ?? '';
        const deCalHeaders = [...document.querySelectorAll('#de-cal th')].map((el) => el.textContent?.trim() ?? '');
        const dePrevLabel = document.querySelector('#de-cal button[aria-label="Vorheriger Monat"]') !== null;
        const deNextLabel = document.querySelector('#de-cal button[aria-label="Nächster Monat"]') !== null;

        const deDpClear = document.querySelector('#de-dp button[aria-label="Datum löschen"]') !== null;
        const deDrpClear = document.querySelector('#de-drp button[aria-label="Zeitraum löschen"]') !== null;
        const deDropzoneText = document.querySelector('#de-dropzone')?.textContent ?? '';

        return {
          dpText,
          drpText,
          calText,
          calHeaders,
          deCalHeading,
          deCalHeaders,
          dePrevLabel,
          deNextLabel,
          deDpClear,
          deDrpClear,
          deDropzoneText,
        };
      });

      assert.doesNotMatch(report.dpText, /Tarih/i, `Default DatePicker must not default to Turkish, got "${report.dpText}"`);
      assert.match(report.dpText, /Select date/i);
      assert.doesNotMatch(report.drpText, /Tarih/i, `Default DateRangePicker must not default to Turkish, got "${report.drpText}"`);
      assert.match(report.drpText, /Select date range/i);
      assert.match(report.calText, /May 2026/i, `Default Calendar must render English month, got "${report.calText}"`);
      assert.equal(report.calHeaders[0], 'Sun', `Default Calendar (en) must start on Sun, got "${report.calHeaders[0]}"`);

      assert.match(report.deCalHeading, /Mai 2026/i);
      assert.match(report.deCalHeaders[0] ?? '', /^Sa/i, `weekStartsOn=6 in de-DE must start on Sa, got "${report.deCalHeaders[0]}"`);
      assert.ok(report.dePrevLabel && report.deNextLabel, 'Calendar must apply custom labels.previousMonth / nextMonth');
      assert.ok(report.deDpClear, 'DatePicker must apply custom labels.clearDate');
      assert.ok(report.deDrpClear, 'DateRangePicker must apply custom labels.clearRange');
      assert.match(report.deDropzoneText, /Bis zu 3 Dateien/);
      assert.doesNotMatch(report.deDropzoneText, /file\(s\)/i, `FileDropzone must not leak hardcoded file(s): "${report.deDropzoneText}"`);
    } finally {
      await context.close();
    }
  });
});
