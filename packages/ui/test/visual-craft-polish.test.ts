import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as UI from './src/index.ts';

const {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogTrigger,
  Badge,
  Button,
  Combobox,
  CommandPalette,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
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
  Surface,
  TimePicker,
  Toggle,
  ToggleGroup,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} = UI;

const REGIONS = Array.from({ length: 12 }, (_, i) => ({
  value: 'region-' + i,
  label: i === 0 ? 'Virginia (us-east-1)' : 'Region ' + i + ' (staging-gpy)',
}));

const COMMAND_ITEMS = Array.from({ length: 14 }, (_, i) => ({
  id: 'cmd-' + i,
  label: 'Command Action ' + i,
  group: i < 7 ? 'Workspace' : 'Navigation',
}));

function CraftStage() {
  const [region, setRegion] = useState<string | null>('region-0');
  const [comboVals, setComboVals] = useState<string[]>(['region-0']);
  const [msVals, setMsVals] = useState<string[]>(['region-0']);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toggleVal, setToggleVal] = useState('md');

  return (
    <MonolithProvider theme="dark" density="editorial">
      <TooltipProvider delay={0}>
        <div style={{ padding: '40px', minHeight: '2200px', display: 'flex', flexDirection: 'column', gap: '28px', maxWidth: '520px' }}>
          <Badge id="craft-badge">Staging gpy</Badge>

          <div id="select-host">
            <Select value={region} onValueChange={setRegion}>
              <SelectTrigger id="craft-select-trigger" aria-label="Cluster region">
                <SelectValue placeholder="Choose region" />
              </SelectTrigger>
              <SelectContent>
                {REGIONS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div id="combo-host">
            <Combobox
              id="craft-combo"
              multiple
              values={comboVals}
              onValuesChange={setComboVals}
              options={REGIONS}
              ariaLabel="Async packages"
            />
          </div>

          <div id="ms-host">
            <MultiSelect
              id="craft-ms"
              searchable
              options={REGIONS}
              value={msVals}
              onValueChange={setMsVals}
              ariaLabel="Multi regions"
            />
          </div>

          <div id="tp-host">
            <TimePicker id="craft-tp" defaultValue="09:30" aria-label="Maintenance window" />
          </div>

          <div id="cmd-host">
            <Button id="open-cmd" onClick={() => setCmdOpen(true)}>Open Command</Button>
            <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} items={COMMAND_ITEMS} />
          </div>

          <div id="dialog-host">
            <Dialog>
              <DialogTrigger render={<Button id="open-dialog" />}>Open Dialog</DialogTrigger>
              <DialogContent>
                <DialogTitle>Smooth Dialog</DialogTitle>
              </DialogContent>
            </Dialog>
            <AlertDialog>
              <AlertDialogTrigger render={<Button id="open-alert-dialog" />}>Open Alert</AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogTitle>Confirm</AlertDialogTitle>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          <div id="arrow-host" style={{ display: 'flex', gap: '24px' }}>
            <Tooltip>
              <TooltipTrigger render={<Button id="tt-right" size="xs" variant="secondary" />}>right</TooltipTrigger>
              <TooltipContent side="right" showArrow>Tooltip right arrow</TooltipContent>
            </Tooltip>
            <Popover>
              <PopoverTrigger render={<Button id="pop-btn" size="sm" variant="secondary" />}>Popover</PopoverTrigger>
              <PopoverContent side="bottom" showArrow>Popover body</PopoverContent>
            </Popover>
          </div>

          <Surface tier={3} padding="md" bordered>
            <ToggleGroup
              id="surface3-tg"
              size="xs"
              value={[toggleVal]}
              onValueChange={(next) => {
                if (next[0]) setToggleVal(next[0]);
              }}
            >
              <Toggle value="sm">SM</Toggle>
              <Toggle value="md">MD</Toggle>
              <Toggle value="lg">LG</Toggle>
            </ToggleGroup>
          </Surface>
        </div>
      </TooltipProvider>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<CraftStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'visual-craft-harness.tsx',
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

describe('Visual Craft & Polish — 7 Systemic Library Fixes', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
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

  it('prevents descender clipping on truncated controls and prevents Select open/close page layout shift', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#craft-select-trigger');

      // 1. Descender-safe clearance on truncated controls (line-height >= 1.2x, or Badge lineHeight = 1.0
      //    with explicit vertical padding inside the truncated span so descenders never clip).
      const lineRatios = await page.evaluate(() => {
        const measure = (el: HTMLElement) => {
          const cs = getComputedStyle(el);
          const fs = parseFloat(cs.fontSize);
          const lh = parseFloat(cs.lineHeight);
          return {
            ratio: Number.isFinite(lh) && Number.isFinite(fs) && fs > 0 ? lh / fs : Number.NaN,
            lineHeight: cs.lineHeight,
            fontSize: cs.fontSize,
          };
        };
        const selTrigger = document.getElementById('craft-select-trigger')!;
        const selValSpan = selTrigger.querySelector<HTMLElement>('.truncate') ?? selTrigger;
        const badge = document.getElementById('craft-badge')!;
        const badgeSpan = badge.querySelector<HTMLElement>('.truncate') ?? badge;
        const badgeSpanCs = getComputedStyle(badgeSpan);
        const msChip = document.querySelector<HTMLElement>('#ms-host [data-slot="multi-select-chip"]')!;
        const tpTrigger = document.querySelector<HTMLElement>('#tp-host button[aria-haspopup]')!;
        return {
          controls: {
            selectTrigger: measure(selValSpan),
            multiSelectChip: measure(msChip),
            timePicker: measure(tpTrigger),
          },
          badge: {
            ...measure(badge),
            spanPadY: parseFloat(badgeSpanCs.paddingTop) + parseFloat(badgeSpanCs.paddingBottom),
            clipped: badgeSpan.scrollHeight > badgeSpan.clientHeight + 1,
          },
        };
      });

      for (const [name, m] of Object.entries(lineRatios.controls)) {
        assert.ok(
          Number.isFinite(m.ratio),
          `${name} must declare an explicit numeric line-height (got lineHeight="${m.lineHeight}", fontSize="${m.fontSize}")`,
        );
        assert.ok(
          m.ratio >= 1.2,
          `${name} lineHeight/fontSize=${m.ratio.toFixed(2)} (${m.lineHeight}/${m.fontSize}) < 1.2 risks clipping descenders (g, y, p, Ş)`,
        );
      }

      assert.ok(
        Math.abs(lineRatios.badge.ratio - 1) <= 0.05,
        `badge must resolve single-line lineHeight = 1.0 (got ${lineRatios.badge.ratio.toFixed(2)})`,
      );
      assert.ok(
        lineRatios.badge.spanPadY >= 2 && !lineRatios.badge.clipped,
        `badge truncated span must protect descenders with vertical padding without clipping (padY=${lineRatios.badge.spanPadY}, clipped=${lineRatios.badge.clipped})`,
      );

      // 2. Select opening must not hide document scrollbar or shift trigger position
      const beforeOpen = await page.evaluate(() => {
        const trigger = document.getElementById('craft-select-trigger')!;
        const r = trigger.getBoundingClientRect();
        return {
          clientWidth: document.documentElement.clientWidth,
          bodyOverflow: getComputedStyle(document.body).overflow,
          top: r.top,
          left: r.left,
        };
      });

      await page.click('#craft-select-trigger');
      await page.waitForSelector('[data-slot="select-content"]');
      await page.waitForTimeout(80);

      const whileOpen = await page.evaluate(() => {
        const trigger = document.getElementById('craft-select-trigger')!;
        const r = trigger.getBoundingClientRect();
        const item = document.querySelector<HTMLElement>('[data-slot="select-item"]')!;
        const itemCs = getComputedStyle(item);
        return {
          clientWidth: document.documentElement.clientWidth,
          bodyOverflow: getComputedStyle(document.body).overflow,
          top: r.top,
          left: r.left,
          itemLineRatio: parseFloat(itemCs.lineHeight) / parseFloat(itemCs.fontSize),
          hasScrollArea: document.querySelector('[data-slot="select-content"] [data-slot="scroll-area"]') !== null,
        };
      });

      assert.equal(whileOpen.clientWidth, beforeOpen.clientWidth, 'Opening Select must not hide the page scrollbar');
      assert.notEqual(whileOpen.bodyOverflow, 'hidden', 'Non-modal Select must not lock document body overflow');
      assert.ok(Math.abs(whileOpen.top - beforeOpen.top) <= 0.5, `Select trigger shifted vertically by ${whileOpen.top - beforeOpen.top}px`);
      assert.ok(Math.abs(whileOpen.left - beforeOpen.left) <= 0.5, `Select trigger shifted horizontally by ${whileOpen.left - beforeOpen.left}px`);
      assert.ok(whileOpen.itemLineRatio >= 1.2, `SelectItem lineHeight/fontSize=${whileOpen.itemLineRatio.toFixed(2)} < 1.2 clips descenders`);
      assert.equal(whileOpen.hasScrollArea, true, 'SelectContent must use Monolith ScrollArea instead of raw browser scrollbar');
    } finally {
      await context.close();
    }
  });

  it('uses Monolith ScrollArea in TimePicker, CommandPalette, Combobox, and MultiSelect, morphs Combobox height smoothly, and fixes CommandPalette kbd alignment', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#craft-combo');

      // 1. Combobox uses ScrollArea and transitions height smoothly during filtering
      await page.click('#craft-combo');
      await page.waitForSelector('[data-slot="combobox-content"]');
      const comboInfo = await page.evaluate(() => {
        const popup = document.querySelector<HTMLElement>('[data-slot="combobox-content"]')!;
        const morphEl = popup.querySelector<HTMLElement>('[data-slot="combobox-size-frame"]') ?? popup;
        const cs = getComputedStyle(morphEl);
        return {
          hasScrollArea: popup.querySelector('[data-slot="scroll-area"]') !== null,
          transitionProp: cs.transitionProperty,
          transitionDur: parseFloat(cs.transitionDuration),
        };
      });
      assert.equal(comboInfo.hasScrollArea, true, 'ComboboxContent must use Monolith ScrollArea');
      assert.match(comboInfo.transitionProp, /height/i, `Combobox popup must smoothly transition height when filtering, got "${comboInfo.transitionProp}"`);
      assert.ok(comboInfo.transitionDur > 0, 'Combobox height transition duration must be > 0');
      await page.keyboard.press('Escape');

      // 2. MultiSelect uses ScrollArea and transitions height smoothly
      await page.locator('#ms-host button[aria-haspopup]').first().click();
      await page.waitForSelector('[data-slot="multi-select-content"]');
      const msInfo = await page.evaluate(() => {
        const popup = document.querySelector<HTMLElement>('[data-slot="multi-select-content"]')!;
        const morphEl = popup.querySelector<HTMLElement>('[data-slot="multi-select-size-frame"]') ?? popup;
        return {
          hasScrollArea: popup.querySelector('[data-slot="scroll-area"]') !== null,
          transitionProp: getComputedStyle(morphEl).transitionProperty,
        };
      });
      assert.equal(msInfo.hasScrollArea, true, 'MultiSelectContent must use Monolith ScrollArea');
      assert.match(msInfo.transitionProp, /height/i, 'MultiSelect popup must smoothly transition height when searching');
      await page.keyboard.press('Escape');

      // 3. TimePicker uses ScrollArea for both Hours and Minutes columns
      await page.locator('#tp-host button[aria-haspopup]').first().click();
      await page.waitForSelector('[data-slot="time-picker-content"]');
      const tpScrollAreas = await page.locator('[data-slot="time-picker-content"] [data-slot="scroll-area"]').count();
      assert.ok(tpScrollAreas >= 2, `TimePicker must wrap hour & minute lists in Monolith ScrollArea, got ${tpScrollAreas}`);
      await page.keyboard.press('Escape');

      // 4. CommandPalette uses ScrollArea and centers ESC kbd cleanly
      await page.click('#open-cmd');
      await page.waitForSelector('[data-slot="command-palette"]');
      const cmdInfo = await page.evaluate(() => {
        const pal = document.querySelector<HTMLElement>('[data-slot="command-palette"]')!;
        const kbd = pal.querySelector<HTMLElement>('kbd')!;
        const kbdCs = getComputedStyle(kbd);
        return {
          hasScrollArea: pal.querySelector('[data-slot="scroll-area"]') !== null,
          kbdDisplay: kbdCs.display,
          kbdAlign: kbdCs.alignItems,
        };
      });
      assert.equal(cmdInfo.hasScrollArea, true, 'CommandPalette listbox must use Monolith ScrollArea');
      assert.match(cmdInfo.kbdDisplay, /flex/, `CommandPalette ESC kbd must use flex alignment, got ${cmdInfo.kbdDisplay}`);
      assert.equal(cmdInfo.kbdAlign, 'center');
      await page.keyboard.press('Escape');
    } finally {
      await context.close();
    }
  });

  it('gives Dialog/AlertDialog/CommandPalette symmetric open+close transitions, integrates SVG Tooltip/Popover arrows, and sharpens ToggleGroup subtle pill contrast', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });

      // 1. Dialog, AlertDialog, CommandPalette use unified pure-translate .monolith-modal-motion (no scale-[0.96])
      const monolithCss = readFileSync(join(repoRoot, 'packages/core/tokens/monolith.css'), 'utf8');
      assert.match(monolithCss, /\.monolith-modal-motion\[data-starting-style\]/, 'monolith.css must define .monolith-modal-motion[data-starting-style]');
      assert.match(monolithCss, /\.monolith-modal-motion\[data-ending-style\]/, 'monolith.css must define symmetric .monolith-modal-motion[data-ending-style]');
      assert.equal(
        /\.monolith-modal-motion[^{]*\{[^}]*\bscale\s*:\s*0\./.test(monolithCss),
        false,
        '.monolith-modal-motion must use pure translate motion without scale shrinking',
      );
      for (const file of ['Dialog.tsx', 'AlertDialog.tsx', 'CommandPalette.tsx']) {
        const src = readFileSync(join(uiRoot, 'src/components/wave5-overlays', file), 'utf8');
        assert.match(src, /\bmonolith-modal-motion\b/, `${file} must apply .monolith-modal-motion`);
        assert.equal(/scale-\[0\.9/.test(src), false, `${file} must not apply scale-[0.9*] shrink motion`);
      }

      // 2. Tooltip & Popover arrows render integrated SVG pointers (no rotate-45 square patch)
      await page.hover('#tt-right');
      await page.waitForSelector('[data-slot="tooltip-arrow"]');
      const ttArrow = await page.evaluate(() => {
        const arrow = document.querySelector<HTMLElement>('[data-slot="tooltip-arrow"]')!;
        return {
          hasSvg: arrow.querySelector('svg') !== null,
          hasRotate45: arrow.classList.contains('rotate-45'),
        };
      });
      assert.equal(ttArrow.hasSvg, true, 'TooltipArrow must render an integrated SVG pointer');
      assert.equal(ttArrow.hasRotate45, false, 'TooltipArrow must not use a rotate-45 CSS patch square');

      await page.click('#pop-btn');
      await page.waitForSelector('[data-slot="popover-arrow"]');
      const popArrow = await page.evaluate(() => {
        const arrow = document.querySelector<HTMLElement>('[data-slot="popover-arrow"]')!;
        return {
          hasSvg: arrow.querySelector('svg') !== null,
          hasRotate45: arrow.classList.contains('rotate-45'),
        };
      });
      assert.equal(popArrow.hasSvg, true, 'PopoverArrow must render an integrated SVG pointer');
      assert.equal(popArrow.hasRotate45, false, 'PopoverArrow must not use a rotate-45 CSS patch square');

      // 3. ToggleGroup subtle indicator draws a crisp visible border even when placed on Surface 3
      const tgIndicator = await page.evaluate(() => {
        const ind = document.querySelector<HTMLElement>('#surface3-tg [data-slot="toggle-group-indicator"]')!;
        const cs = getComputedStyle(ind);
        return {
          borderWidth: parseFloat(cs.borderTopWidth),
          borderStyle: cs.borderTopStyle,
        };
      });
      assert.ok(tgIndicator.borderWidth >= 1 && tgIndicator.borderStyle !== 'none', 'ToggleGroup subtle active indicator must carry a crisp contour border');
    } finally {
      await context.close();
    }
  });
});
