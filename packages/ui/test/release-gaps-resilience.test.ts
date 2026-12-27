import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';
import { readTestCss } from './helpers/shared-runtime.ts';

const thisDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(thisDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

async function mountDevStrictHarness(tsx: string): Promise<MountedHarness> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: { contents: tsx, resolveDir: uiRoot, loader: 'tsx', sourcefile: 'strict-dev-harness.tsx' },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    write: false,
    alias: { '@mozole/monolith-core': coreSrcEntry },
    define: { 'process.env.NODE_ENV': '"development"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
  });
  const bundle = result.outputFiles[0]?.text;
  assert.ok(bundle, 'esbuild returned empty dev StrictMode bundle');
  const css = readTestCss();
  const server: Server = createServer((req, res) => {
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
      '<!doctype html><html lang="en" data-theme="dark" data-density="editorial"><head><link rel="stylesheet" href="/styles.css"></head><body style="margin:0"><div id="root"></div><script src="/app.js"></script></body></html>',
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}

const HARNESS_TSX = `
import React, { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AreaChart,
  BarChart,
  Button,
  Checkbox,
  DataTable,
  DensityScope,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Input,
  LineChart,
  MonolithProvider,
  PropertyInspector,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sparkline,
  ToastProvider,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
} from './src/index.ts';

function StrictProbe() {
  React.useEffect(() => {
    const w = window as unknown as { __strictEffectMounts?: number; __strictEffectCleanups?: number };
    w.__strictEffectMounts = (w.__strictEffectMounts ?? 0) + 1;
    return () => {
      w.__strictEffectCleanups = (w.__strictEffectCleanups ?? 0) + 1;
    };
  }, []);
  return null;
}

function LifecycleStage() {
  const [dlgOpen, setDlgOpen] = useState(false);
  const [drwOpen, setDrwOpen] = useState(false);
  const [selVal, setSelVal] = useState('a');
  const toast = useToast();

  return (
    <div style={{ padding: 24, display: 'flex', flexWrap: 'wrap', gap: 12, minHeight: 1600 }}>
      <StrictProbe />
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogTrigger id="lc-dlg-trig">Open Dialog</DialogTrigger>
        <DialogContent id="lc-dlg-content">
          <DialogHeader>
            <DialogTitle>Lifecycle Dialog</DialogTitle>
            <DialogDescription>Testing repeated StrictMode mount hygiene.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose id="lc-dlg-close">Close</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Drawer open={drwOpen} onOpenChange={setDrwOpen}>
        <DrawerTrigger id="lc-drw-trig">Open Drawer</DrawerTrigger>
        <DrawerContent id="lc-drw-content">
          <DrawerHeader>
            <DrawerTitle>Lifecycle Drawer</DrawerTitle>
          </DrawerHeader>
          <DrawerClose id="lc-drw-close">Close Drawer</DrawerClose>
        </DrawerContent>
      </Drawer>

      <Select value={selVal} onValueChange={(v) => v && setSelVal(v)}>
        <SelectTrigger id="lc-sel-trig" aria-label="Region">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Alpha</SelectItem>
          <SelectItem value="b">Beta</SelectItem>
        </SelectContent>
      </Select>

      <Tooltip>
        <TooltipTrigger id="lc-tip-trig">Hover Tip</TooltipTrigger>
        <TooltipContent>Tip details</TooltipContent>
      </Tooltip>

      <Button
        id="lc-toast-trig"
        onClick={() => toast.add({ title: 'Strict Toast', description: 'Check cleanup', timeout: 30000 })}
      >
        Show Toast
      </Button>
    </div>
  );
}

function ForcedColorsStage() {
  const [checked, setChecked] = useState(true);
  const [dlgOpen, setDlgOpen] = useState(false);
  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 420 }}>
      <Button id="fc-primer">Primer</Button>
      <Button id="fc-btn" variant="primary">Primary Action</Button>
      <Input id="fc-input" aria-label="Search query" defaultValue="Monolith" />
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <Checkbox id="fc-cb-on" checked={checked} onCheckedChange={(v) => setChecked(Boolean(v))} aria-label="Enabled option" />
        <Checkbox id="fc-cb-off" checked={false} aria-label="Disabled option" />
      </div>
      <Select defaultValue="one">
        <SelectTrigger id="fc-select" aria-label="Choice"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="one">One</SelectItem>
          <SelectItem value="two">Two</SelectItem>
        </SelectContent>
      </Select>
      <Dialog open={dlgOpen} onOpenChange={setDlgOpen}>
        <DialogTrigger id="fc-dlg-trig">Open FC Dialog</DialogTrigger>
        <DialogContent id="fc-dlg">
          <DialogHeader>
            <DialogTitle>High Contrast Dialog</DialogTitle>
            <DialogDescription>Dialog boundary remains visible.</DialogDescription>
          </DialogHeader>
          <DialogFooter><DialogClose>Done</DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EdgeChartsStage() {
  const cases = [
    { id: 'empty', data: [] as Array<{ label: string; value: number }>, spark: [] as number[] },
    { id: 'single', data: [{ label: 'Only', value: 42 }], spark: [42] },
    { id: 'zeros', data: [{ label: 'A', value: 0 }, { label: 'B', value: 0 }], spark: [0, 0, 0] },
    { id: 'negative', data: [{ label: 'A', value: -30 }, { label: 'B', value: 15 }, { label: 'C', value: -5 }], spark: [-30, 15, -5] },
    { id: 'extreme', data: [{ label: 'Tiny', value: 1e-6 }, { label: 'Huge', value: 1e9 }], spark: [1e-6, 1e9] },
    {
      id: 'nonfinite',
      data: [
        { label: 'Ok1', value: 10 },
        { label: 'BadNaN', value: Number.NaN },
        { label: 'BadInf', value: Number.POSITIVE_INFINITY },
        { label: 'BadNeg', value: Number.NEGATIVE_INFINITY },
        { label: 'Ok2', value: 20 },
      ],
      spark: [10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 20],
    },
  ];

  return (
    <div style={{ padding: 16, display: 'grid', gap: 16, maxWidth: 640 }}>
      {cases.map((c) => (
        <section key={c.id} id={'chart-case-' + c.id} style={{ display: 'grid', gap: 8 }}>
          <BarChart title={'Bar ' + c.id} data={c.data} height={140} />
          <LineChart title={'Line ' + c.id} series={[{ id: 's', label: 'S', data: c.data }]} height={140} />
          <AreaChart title={'Area ' + c.id} series={[{ id: 's', label: 'S', data: c.data }]} height={140} />
          <Sparkline label={'Spark ' + c.id} data={c.spark} />
        </section>
      ))}
    </div>
  );
}

const URL_COLS = [
  { id: 'name', header: 'Name', accessor: (r: { id: string; name: string; url: string }) => r.name },
  { id: 'url', header: 'URL', accessor: (r: { id: string; name: string; url: string }) => r.url },
];
const URL_ROWS = [
  {
    id: 'u1',
    name: 'Long endpoint',
    url: 'https://monolith.example.org/v1/workspaces/production/endpoints/very-long-unbroken-segment-identifier-0123456789abcdefghijklmnopqrstuvwxyz',
  },
];

function EdgeTableStage() {
  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 20, width: '100%', boxSizing: 'border-box' }}>
      <div id="dt-empty" style={{ minWidth: 0 }}>
        <DataTable columns={URL_COLS} data={[]} getRowId={(r) => r.id} emptyMessage="No records available" aria-label="Empty table" />
      </div>
      <div id="dt-long-url" style={{ minWidth: 0 }}>
        <DataTable columns={URL_COLS} data={URL_ROWS} getRowId={(r) => r.id} aria-label="URL table" />
      </div>
    </div>
  );
}

function LiveDirStage() {
  const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
  const [drwOpen, setDrwOpen] = useState(true);
  return (
    <MonolithProvider theme="dark" density="editorial" dir={dir}>
      <div id="live-dir-host" dir={dir} style={{ padding: 24, display: 'grid', gap: 16, maxWidth: 360 }}>
        <PropertyInspector
          title="Metrics"
          sections={[
            { id: 'm', title: 'Size', items: [{ id: 'w', label: 'Width', value: '640', unit: 'px' }] },
          ]}
        />
        <Drawer open={drwOpen} onOpenChange={setDrwOpen} side="right">
          <DrawerTrigger id="dir-drw-trig">Drawer</DrawerTrigger>
          <DrawerContent id="dir-drw-content">
            <DrawerHeader><DrawerTitle>Directional Drawer</DrawerTitle></DrawerHeader>
            <Button id="flip-dir-btn" onClick={() => setDir((d) => (d === 'ltr' ? 'rtl' : 'ltr'))}>
              Flip ({dir})
            </Button>
            <DrawerClose>Close</DrawerClose>
          </DrawerContent>
        </Drawer>
      </div>
    </MonolithProvider>
  );
}

function NestedProviderStage() {
  return (
    <MonolithProvider theme="dark" density="editorial" accent="#9046cf">
      <div id="outer-scope" style={{ padding: 24, display: 'grid', gap: 16 }}>
        <Button id="outer-btn">Outer Button</Button>
        <MonolithProvider theme="light" density="dense" accent="#00964c">
          <div id="inner-scope" style={{ padding: 16, display: 'flex', gap: 12 }}>
            <Button id="inner-btn">Inner Button</Button>
            <Dialog>
              <DialogTrigger id="inner-dlg-trig">Inner Dialog</DialogTrigger>
              <DialogContent id="inner-dlg-content">
                <DialogHeader>
                  <DialogTitle>Nested Theme</DialogTitle>
                  <DialogDescription>Inherits inner light+dense scope.</DialogDescription>
                </DialogHeader>
                <DialogFooter><DialogClose>Close</DialogClose></DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </MonolithProvider>
      </div>
    </MonolithProvider>
  );
}

function StackedResizeStage() {
  const [outerOpen, setOuterOpen] = useState(false);
  const [innerOpen, setInnerOpen] = useState(false);
  return (
    <div style={{ padding: 24, minHeight: 2000 }}>
      <Dialog open={outerOpen} onOpenChange={setOuterOpen}>
        <DialogTrigger id="stk-outer-trig">Open Outer</DialogTrigger>
        <DialogContent id="stk-outer-dlg">
          <DialogHeader>
            <DialogTitle>Outer Modal</DialogTitle>
            <DialogDescription>Base stacked modal layer.</DialogDescription>
          </DialogHeader>
          <Drawer open={innerOpen} onOpenChange={setInnerOpen} side="right">
            <DrawerTrigger id="stk-inner-trig">Open Inner Drawer</DrawerTrigger>
            <DrawerContent id="stk-inner-drw">
              <DrawerHeader><DrawerTitle>Inner Drawer</DrawerTitle></DrawerHeader>
              <DrawerClose id="stk-inner-close">Close Inner</DrawerClose>
            </DrawerContent>
          </Drawer>
          <DialogFooter><DialogClose id="stk-outer-close">Close Outer</DialogClose></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LiveDensityStage() {
  const [density, setDensity] = useState<'editorial' | 'dense'>('editorial');
  return (
    <div style={{ padding: 24, display: 'grid', gap: 16 }}>
      <Button id="toggle-density-btn" onClick={() => setDensity((d) => (d === 'editorial' ? 'dense' : 'editorial'))}>
        Density: {density}
      </Button>
      <div id="live-density-host">
        <DensityScope density={density}>
          <Button id="live-density-target">Target Control</Button>
        </DensityScope>
      </div>
    </div>
  );
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') ?? 'strict';
  if (stage === 'live-dir') return <LiveDirStage />;
  if (stage === 'nested') return <NestedProviderStage />;
  return (
    <MonolithProvider theme="dark" density="editorial">
      <TooltipProvider delay={0}>
        <ToastProvider>
          {stage === 'strict' && <LifecycleStage />}
          {stage === 'forced' && <ForcedColorsStage />}
          {stage === 'charts' && <EdgeChartsStage />}
          {stage === 'table' && <EdgeTableStage />}
          {stage === 'stack' && <StackedResizeStage />}
          {stage === 'density' && <LiveDensityStage />}
        </ToastProvider>
      </TooltipProvider>
    </MonolithProvider>
  );
}

const useStrict = new URLSearchParams(window.location.search).get('stage') !== 'charts';
createRoot(document.getElementById('root')!).render(
  useStrict ? <StrictMode><App /></StrictMode> : <App />,
);
`;

describe('Release gaps: StrictMode lifecycle, forced-colors, edge data, live dir/density, stacked resize', () => {
  let browser: Browser;
  let harness: MountedHarness;
  let strictHarness: MountedHarness;

  before(async () => {
    [harness, strictHarness, browser] = await Promise.all([
      mountHarness(HARNESS_TSX),
      mountDevStrictHarness(HARNESS_TSX),
      acquireBrowser(),
    ]);
  });

  after(async () => {
    await browser?.close();
    await harness?.close();
    await strictHarness?.close();
  });

  it('STRICT-01: under React StrictMode, 3 open/close cycles on Dialog, Drawer, Select, Tooltip, and Toast leave zero stuck scroll-lock, inert roots, or orphan portals and restore focus', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${strictHarness.baseUrl}/?stage=strict`, { waitUntil: 'load' });
      await page.locator('#lc-dlg-trig').waitFor({ state: 'visible' });
      const strictCounts = await page.evaluate(() => {
        const w = window as unknown as { __strictEffectMounts?: number; __strictEffectCleanups?: number };
        return { mounts: w.__strictEffectMounts ?? 0, cleanups: w.__strictEffectCleanups ?? 0 };
      });
      assert.ok(
        strictCounts.mounts >= 2 && strictCounts.cleanups >= 1,
        `StrictMode dev double-mount did not run (mounts=${strictCounts.mounts}, cleanups=${strictCounts.cleanups})`,
      );

      // 3x Dialog cycles
      for (let i = 0; i < 3; i += 1) {
        await page.locator('#lc-dlg-trig').click();
        await page.locator('#lc-dlg-content').waitFor({ state: 'visible' });
        await page.keyboard.press('Escape');
        await page.locator('#lc-dlg-content').waitFor({ state: 'hidden' });
      }
      const afterDlg = await page.evaluate(() => ({
        overflow: document.body.style.overflow,
        rootInert: document.getElementById('root')?.hasAttribute('inert') ?? false,
        activeId: document.activeElement?.id ?? null,
        openDialogs: document.querySelectorAll('[role="dialog"]').length,
      }));
      assert.notEqual(afterDlg.overflow, 'hidden', 'Dialog StrictMode cycles leaked body scroll-lock');
      assert.equal(afterDlg.rootInert, false, 'Dialog StrictMode cycles leaked inert on #root');
      assert.equal(afterDlg.openDialogs, 0, 'Dialog StrictMode cycles left orphan dialog portal');
      assert.equal(afterDlg.activeId, 'lc-dlg-trig', `Dialog focus must return to #lc-dlg-trig, got ${afterDlg.activeId}`);

      // 3x Drawer cycles
      for (let i = 0; i < 3; i += 1) {
        await page.locator('#lc-drw-trig').click();
        await page.locator('#lc-drw-content').waitFor({ state: 'visible' });
        await page.keyboard.press('Escape');
        await page.locator('#lc-drw-content').waitFor({ state: 'hidden' });
      }
      const afterDrw = await page.evaluate(() => ({
        overflow: document.body.style.overflow,
        rootInert: document.getElementById('root')?.hasAttribute('inert') ?? false,
        activeId: document.activeElement?.id ?? null,
        openDialogs: document.querySelectorAll('[role="dialog"]').length,
      }));
      assert.notEqual(afterDrw.overflow, 'hidden', 'Drawer StrictMode cycles leaked body scroll-lock');
      assert.equal(afterDrw.rootInert, false, 'Drawer StrictMode cycles leaked inert on #root');
      assert.equal(afterDrw.openDialogs, 0, 'Drawer StrictMode cycles left orphan drawer portal');
      assert.equal(afterDrw.activeId, 'lc-drw-trig', `Drawer focus must return to #lc-drw-trig, got ${afterDrw.activeId}`);

      // 3x Select cycles
      for (let i = 0; i < 3; i += 1) {
        await page.locator('#lc-sel-trig').click();
        await page.locator('[role="listbox"]').waitFor({ state: 'visible' });
        await page.keyboard.press('Escape');
        await page.locator('[role="listbox"]').waitFor({ state: 'hidden' });
      }
      const afterSel = await page.evaluate(() => ({
        activeId: document.activeElement?.id ?? null,
        listboxes: document.querySelectorAll('[role="listbox"]').length,
      }));
      assert.equal(afterSel.listboxes, 0, 'Select StrictMode cycles left orphan listbox portal');
      assert.equal(afterSel.activeId, 'lc-sel-trig', `Select focus must return to #lc-sel-trig, got ${afterSel.activeId}`);

      // 3x Tooltip focus/blur cycles
      for (let i = 0; i < 3; i += 1) {
        await page.locator('#lc-tip-trig').focus();
        await page.locator('[role="tooltip"]').waitFor({ state: 'visible' });
        await page.locator('#lc-dlg-trig').focus();
        await page.locator('[role="tooltip"]').waitFor({ state: 'hidden' });
      }
      assert.equal(await page.locator('[role="tooltip"]').count(), 0, 'Tooltip left orphan portal after blur');

      // Toast mount + close cleanup under StrictMode
      await page.locator('#lc-toast-trig').click();
      await page.locator('[data-slot="toast"]').waitFor({ state: 'visible' });
      await page.locator('[data-slot="toast"] button[aria-label="Dismiss notification"]').click();
      await page.locator('[data-slot="toast"]').waitFor({ state: 'hidden' });
      const toastCount = await page.locator('[data-slot="toast"]').count();
      assert.equal(toastCount, 0, 'Toast left orphan toast node after dismiss');
    } finally {
      await ctx.close();
    }
  });

  it('FC-01: forced-colors: active preserves visible focus indicators, Checkbox distinction, and Dialog boundaries', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, forcedColors: 'active' });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=forced`, { waitUntil: 'load' });
      await page.locator('#fc-btn').waitFor({ state: 'visible' });

      // Focus Button via keyboard to trigger :focus-visible
      await page.locator('#fc-primer').focus();
      await page.keyboard.press('Tab');
      const btnFocus = await page.locator('#fc-btn').evaluate((el) => {
        const cs = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        return {
          focusVisible: el.matches(':focus-visible'),
          outlineW: Number.parseFloat(cs.outlineWidth) || 0,
          outlineStyle: cs.outlineStyle,
          afterBorderW: Number.parseFloat(after.borderTopWidth) || 0,
          afterContent: after.content,
        };
      });
      assert.equal(btnFocus.focusVisible, true);
      assert.ok(
        (btnFocus.outlineStyle !== 'none' && btnFocus.outlineW >= 1) ||
          (btnFocus.afterContent !== 'none' && btnFocus.afterBorderW >= 1),
        `forced-colors Button must retain visible focus indicator: ${JSON.stringify(btnFocus)}`,
      );

      // Focus Input via keyboard
      await page.keyboard.press('Tab');
      const inputFocus = await page.locator('#fc-input').evaluate((el) => {
        const cs = getComputedStyle(el);
        const after = getComputedStyle(el, '::after');
        return {
          focusVisible: el.matches(':focus-visible'),
          outlineW: Number.parseFloat(cs.outlineWidth) || 0,
          outlineStyle: cs.outlineStyle,
          afterBorderW: Number.parseFloat(after.borderTopWidth) || 0,
          afterContent: after.content,
        };
      });
      assert.equal(inputFocus.focusVisible, true);
      assert.ok(
        (inputFocus.outlineStyle !== 'none' && inputFocus.outlineW >= 1) ||
          (inputFocus.afterContent !== 'none' && inputFocus.afterBorderW >= 1),
        `forced-colors Input must retain visible focus indicator: ${JSON.stringify(inputFocus)}`,
      );

      // Checked vs unchecked Checkbox must differ visually in forced-colors.
      // Base UI places `id` on the hidden input; inspect the sibling/parent role="checkbox" control.
      const cbDiff = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll<HTMLElement>('[role="checkbox"]')];
        const on = boxes.find((el) => el.getAttribute('aria-checked') === 'true');
        const off = boxes.find((el) => el.getAttribute('aria-checked') === 'false');
        const onSvg = on?.querySelector('svg');
        const offSvg = off?.querySelector('svg');
        const onVis = onSvg ? getComputedStyle(onSvg.parentElement ?? onSvg).visibility : 'missing';
        const offVis = offSvg ? getComputedStyle(offSvg.parentElement ?? offSvg).visibility : 'missing';
        const onCs = on ? getComputedStyle(on) : null;
        const offCs = off ? getComputedStyle(off) : null;
        return {
          foundCount: boxes.length,
          onVis,
          offVis,
          colorDiff: Boolean(onCs && offCs && (onCs.backgroundColor !== offCs.backgroundColor || onCs.borderColor !== offCs.borderColor)),
        };
      });
      assert.equal(cbDiff.foundCount, 2, `Expected 2 role="checkbox" controls, got ${cbDiff.foundCount}`);
      assert.ok(
        (cbDiff.onVis === 'visible' && cbDiff.offVis !== 'visible') || cbDiff.colorDiff,
        `forced-colors Checkbox checked vs unchecked must differ: ${JSON.stringify(cbDiff)}`,
      );

      // Dialog must expose visible border under forced-colors
      await page.locator('#fc-dlg-trig').click();
      await page.locator('#fc-dlg').waitFor({ state: 'visible' });
      const dlgBorder = await page.locator('#fc-dlg').evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
          borderW: Number.parseFloat(cs.borderTopWidth) || 0,
          outlineW: Number.parseFloat(cs.outlineWidth) || 0,
        };
      });
      assert.ok(
        dlgBorder.borderW >= 1 || dlgBorder.outlineW >= 1,
        `forced-colors Dialog must retain visible boundary: ${JSON.stringify(dlgBorder)}`,
      );
    } finally {
      await ctx.close();
    }
  });

  it('EDGE-CHART-01: BarChart, LineChart, AreaChart, and Sparkline handle empty, single-point, zero, negative, extreme, and non-finite (NaN/Infinity) values without NaN SVG geometry', async () => {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 1000 } });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    try {
      await page.goto(`${harness.baseUrl}/?stage=charts`, { waitUntil: 'load' });
      await page.waitForSelector('#chart-case-nonfinite svg');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      assert.deepEqual(errors, [], `Charts must not throw on malformed/edge datasets: ${errors.join('; ')}`);

      const badAttrs = await page.evaluate(() => {
        const found: string[] = [];
        const geomAttrs = ['d', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'cx', 'cy', 'points'];
        for (const section of document.querySelectorAll('section[id^="chart-case-"]')) {
          for (const svg of section.querySelectorAll('svg')) {
            const chartSlot = svg.closest('[data-slot]')?.getAttribute('data-slot') ?? 'svg';
            for (const el of svg.querySelectorAll('*')) {
              for (const attr of geomAttrs) {
                const val = el.getAttribute(attr);
                if (val && /NaN|Infinity/.test(val)) {
                  found.push(`${section.id}/${chartSlot}/${el.tagName}[${attr}="${val}"]`);
                }
              }
            }
          }
        }
        return found;
      });
      assert.deepEqual(
        badAttrs,
        [],
        `Charts emitted non-finite SVG geometry attributes:\n${badAttrs.join('\n')}`,
      );
    } finally {
      await ctx.close();
    }
  });

  it('EDGE-TABLE-01: DataTable renders accessible empty state with 0 rows and contains unbroken URLs at 360px without page overflow', async () => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=table`, { waitUntil: 'load' });
      await page.waitForSelector('#dt-empty [data-slot="data-table"]');

      const report = await page.evaluate(() => {
        const emptyText = document.getElementById('dt-empty')!.textContent ?? '';
        const emptyStops = document.querySelectorAll('#dt-empty tbody[tabindex="0"], #dt-empty tbody [tabindex="0"]').length;
        const pageOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const urlTable = document.querySelector<HTMLElement>('#dt-long-url [data-slot="data-table"]')!;
        const urlRect = urlTable.getBoundingClientRect();
        return {
          emptyText,
          emptyStops,
          pageOverflow,
          tableFitsViewport: urlRect.right <= window.innerWidth + 1,
        };
      });

      assert.match(report.emptyText, /No records available/);
      assert.equal(report.emptyStops, 1, `Empty DataTable body must expose 1 tab stop, got ${report.emptyStops}`);
      assert.ok(report.pageOverflow <= 1, `360px page overflowed by ${report.pageOverflow}px with unbroken URL in DataTable`);
      assert.equal(report.tableFitsViewport, true, 'DataTable container must stay within 360px viewport width');
    } finally {
      await ctx.close();
    }
  });

  it('EDGE-DIR-01: live dir="ltr" <-> "rtl" flip updates mounted PropertyInspector alignment and Drawer physical edge without remount', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=live-dir`, { waitUntil: 'load' });
      await page.waitForSelector('#dir-drw-content');
      await page.waitForTimeout(200);

      const readEdge = () =>
        page.evaluate(() => {
          const drw = document.getElementById('dir-drw-content')!.getBoundingClientRect();
          const host = document.getElementById('live-dir-host')!;
          return {
            dir: host.getAttribute('dir'),
            left: Math.round(drw.left),
            right: Math.round(drw.right),
            vw: window.innerWidth,
            piDir: getComputedStyle(document.querySelector('[data-slot="property-inspector"] dd')!).direction,
          };
        });

      const ltr = await readEdge();
      assert.equal(ltr.dir, 'ltr');
      assert.equal(ltr.piDir, 'ltr');
      assert.ok(ltr.right >= ltr.vw - 40, `LTR side="right" Drawer must anchor near right edge: ${JSON.stringify(ltr)}`);

      await page.locator('#flip-dir-btn').click();
      await page.waitForTimeout(250);
      const rtl = await readEdge();
      assert.equal(rtl.dir, 'rtl');
      assert.equal(rtl.piDir, 'rtl', 'PropertyInspector must update computed direction live on RTL flip');
      assert.ok(rtl.left <= 40, `RTL side="right" Drawer must mirror to left edge: ${JSON.stringify(rtl)}`);

      await page.locator('#flip-dir-btn').click();
      await page.waitForTimeout(250);
      const back = await readEdge();
      assert.equal(back.dir, 'ltr');
      assert.equal(back.piDir, 'ltr');
      assert.ok(back.right >= back.vw - 40, `Flipped-back LTR Drawer must return to right edge: ${JSON.stringify(back)}`);
    } finally {
      await ctx.close();
    }
  });

  it('EDGE-NEST-01: nested MonolithProvider isolates theme, density, and accent into child subtree and portaled Dialog', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=nested`, { waitUntil: 'load' });
      await page.locator('#inner-dlg-trig').click();
      await page.locator('#inner-dlg-content').waitFor({ state: 'visible' });

      const scopes = await page.evaluate(() => {
        const outerBtn = document.getElementById('outer-btn')!;
        const innerBtn = document.getElementById('inner-btn')!;
        const portal = document.getElementById('inner-dlg-content')!.closest('[data-density][data-theme]') as HTMLElement | null;
        return {
          outerHeight: Math.round(outerBtn.getBoundingClientRect().height),
          innerHeight: Math.round(innerBtn.getBoundingClientRect().height),
          portalTheme: portal?.getAttribute('data-theme') ?? null,
          portalDensity: portal?.getAttribute('data-density') ?? null,
        };
      });

      assert.equal(scopes.outerHeight, 45, `Outer editorial Button must remain 45px, got ${scopes.outerHeight}`);
      assert.equal(scopes.innerHeight, 30, `Inner dense Button must resolve 30px, got ${scopes.innerHeight}`);
      assert.equal(scopes.portalTheme, 'light', 'Portaled Dialog inside nested light provider must inherit theme="light"');
      assert.equal(scopes.portalDensity, 'dense', 'Portaled Dialog inside nested dense provider must inherit density="dense"');
    } finally {
      await ctx.close();
    }
  });

  it('STACK-RESIZE-01: stacked Dialog + Drawer preserves scroll-lock and inert across dynamic viewport resize and unwinds focus layer by layer', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=stack`, { waitUntil: 'load' });
      await page.locator('#stk-outer-trig').click();
      await page.locator('#stk-outer-dlg').waitFor({ state: 'visible' });
      await page.locator('#stk-inner-trig').click();
      await page.locator('#stk-inner-drw').waitFor({ state: 'visible' });

      for (const size of [{ width: 360, height: 700 }, { width: 1280, height: 800 }]) {
        await page.setViewportSize(size);
        await page.waitForTimeout(100);
        const locked = await page.evaluate(() => ({
          overflow: document.body.style.overflow,
          rootInert: document.getElementById('root')?.hasAttribute('inert') ?? false,
        }));
        assert.equal(locked.overflow, 'hidden', `Scroll-lock dropped during resize to ${size.width}x${size.height}`);
        assert.equal(locked.rootInert, true, `#root inert dropped during resize to ${size.width}x${size.height}`);
      }

      // Close inner Drawer -> outer Dialog stays open, scroll-lock stays active, focus returns to #stk-inner-trig
      await page.keyboard.press('Escape');
      await page.locator('#stk-inner-drw').waitFor({ state: 'hidden' });
      await page.waitForTimeout(100);
      const mid = await page.evaluate(() => ({
        outerVisible: Boolean(document.getElementById('stk-outer-dlg')),
        overflow: document.body.style.overflow,
        rootInert: document.getElementById('root')?.hasAttribute('inert') ?? false,
        activeId: document.activeElement?.id ?? null,
      }));
      assert.equal(mid.outerVisible, true, 'Escape on top Drawer must not close outer Dialog');
      assert.equal(mid.overflow, 'hidden', 'Scroll-lock must remain active while outer Dialog is still open');
      assert.equal(mid.rootInert, true, '#root must remain inert while outer Dialog is still open');
      assert.equal(mid.activeId, 'stk-inner-trig', `Focus must return to #stk-inner-trig, got ${mid.activeId}`);

      // Close outer Dialog -> scroll-lock released, inert removed, focus returns to #stk-outer-trig
      await page.keyboard.press('Escape');
      await page.locator('#stk-outer-dlg').waitFor({ state: 'hidden' });
      await page.waitForTimeout(100);
      const end = await page.evaluate(() => ({
        overflow: document.body.style.overflow,
        rootInert: document.getElementById('root')?.hasAttribute('inert') ?? false,
        activeId: document.activeElement?.id ?? null,
      }));
      assert.notEqual(end.overflow, 'hidden', 'Scroll-lock must clear when final modal closes');
      assert.equal(end.rootInert, false, '#root inert must clear when final modal closes');
      assert.equal(end.activeId, 'stk-outer-trig', `Focus must return to #stk-outer-trig, got ${end.activeId}`);
    } finally {
      await ctx.close();
    }
  });

  it('DENSITY-LIVE-01: live DensityScope toggle updates computed Button height and data-density immediately without remount', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${harness.baseUrl}/?stage=density`, { waitUntil: 'load' });
      const read = () =>
        page.evaluate(() => ({
          attr: document.querySelector('#live-density-host [data-density]')?.getAttribute('data-density') ?? null,
          height: Math.round(document.getElementById('live-density-target')!.getBoundingClientRect().height),
        }));

      const ed = await read();
      assert.equal(ed.attr, 'editorial');
      assert.equal(ed.height, 45);

      await page.locator('#toggle-density-btn').click();
      await page.waitForTimeout(80);
      const dn = await read();
      assert.equal(dn.attr, 'dense');
      assert.equal(dn.height, 30);

      await page.locator('#toggle-density-btn').click();
      await page.waitForTimeout(80);
      const edBack = await read();
      assert.equal(edBack.attr, 'editorial');
      assert.equal(edBack.height, 45);
    } finally {
      await ctx.close();
    }
  });
});
