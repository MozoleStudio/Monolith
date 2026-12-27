import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React from 'react';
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
  AlertDialogTrigger,
  Button,
  Combobox,
  CommandPalette,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  DatePicker,
  DateRangePicker,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  FloatingNav,
  FloatingNavLink,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
  MonolithProvider,
  MultiSelect,
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SplitButton,
  TimePicker,
  Toast,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './src/index.ts';

const OPTIONS = [
  { value: 'alpha', label: 'Alpha Module', description: 'Core motion primitives' },
  { value: 'beta', label: 'Beta Module', description: 'Directional popup settling' },
  { value: 'gamma', label: 'Gamma Module', description: 'Compositor-safe layers' },
  { value: 'delta', label: 'Delta Module', description: 'Reduced motion suppression' },
];

const COMMANDS = [
  { id: 'tokens', label: 'Inspect Motion Tokens', group: 'System' },
  { id: 'surfaces', label: 'Verify Glass Surfaces', group: 'System' },
];

function ToastStage() {
  const toast = Toast.useToast();
  return (
    <div style={{ padding: 32 }}>
      <Button
        id="toast-trigger"
        onClick={() =>
          toast.add({
            title: 'Motion contract active',
            description: 'Settling along placement axis',
          })
        }
      >
        Trigger Toast
      </Button>
    </div>
  );
}

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const group = params.get('group') ?? 'popups';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const placement = (params.get('placement') === 'top-right' ? 'top-right' : 'bottom-right') as
    | 'top-right'
    | 'bottom-right';
  const [cmdOpen, setCmdOpen] = React.useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div dir={dir} style={{ minHeight: '100vh', padding: 32 }}>
        {group === 'popups' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center', maxWidth: 960 }}>
            <DropdownMenu>
              <DropdownMenuTrigger id="dd-trig">Menu</DropdownMenuTrigger>
              <DropdownMenuContent id="dd-content">
                <DropdownMenuItem>First Item</DropdownMenuItem>
                <DropdownMenuItem>Second Item</DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger id="dd-sub-trig">Submenu</DropdownMenuSubTrigger>
                  <DropdownMenuContent id="dd-sub-content">
                    <DropdownMenuItem>Nested A</DropdownMenuItem>
                    <DropdownMenuItem>Nested B</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>

            <ContextMenu>
              <ContextMenuTrigger id="ctx-trig" className="border border-[var(--border-subtle)] px-4 py-2">
                Context Area
              </ContextMenuTrigger>
              <ContextMenuContent id="ctx-content">
                <ContextMenuItem>Inspect</ContextMenuItem>
                <ContextMenuItem>Duplicate</ContextMenuItem>
              </ContextMenuContent>
            </ContextMenu>

            <Menubar>
              <MenubarMenu>
                <MenubarTrigger id="mb-trig">File</MenubarTrigger>
                <MenubarContent id="mb-content">
                  <MenubarItem>New File</MenubarItem>
                  <MenubarItem>Save</MenubarItem>
                </MenubarContent>
              </MenubarMenu>
            </Menubar>

            <NavigationMenu>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuTrigger id="nav-trig">Guides</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <NavigationMenuLink href="#motion" title="Motion" description="Cubic laws" />
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>

            <div id="split-host">
              <SplitButton
                label="Deploy"
                menuAriaLabel="Deploy options"
                items={[
                  { id: 'prod', label: 'Production' },
                  { id: 'stage', label: 'Staging' },
                ]}
              />
            </div>

            <Popover>
              <PopoverTrigger id="pop-trig">Popover</PopoverTrigger>
              <PopoverContent id="pop-content">Anchored popover panel</PopoverContent>
            </Popover>

            <HoverCard>
              <HoverCardTrigger id="hc-trig" render={<Button variant="secondary" />}>
                HoverCard
              </HoverCardTrigger>
              <HoverCardContent id="hc-content">Hover card summary</HoverCardContent>
            </HoverCard>

            <TooltipProvider delay={0}>
              <Tooltip>
                <TooltipTrigger id="tt-trig" render={<Button variant="secondary" />}>
                  Tooltip
                </TooltipTrigger>
                <TooltipContent id="tt-content" side="bottom">
                  Bottom tooltip
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <div id="sel-host" style={{ width: 220 }}>
              <Select defaultValue="alpha">
                <SelectTrigger id="sel-trig" aria-label="Select module">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div id="combo-host" style={{ width: 240 }}>
              <Combobox ariaLabel="Search modules" options={OPTIONS} />
            </div>

            <div id="multi-host" style={{ width: 240 }}>
              <MultiSelect ariaLabel="Choose modules" options={OPTIONS} defaultValue={['alpha']} />
            </div>

            <div id="dp-host" style={{ width: 220 }}>
              <DatePicker aria-label="Start date" />
            </div>

            <div id="drp-host" style={{ width: 240 }}>
              <DateRangePicker aria-label="Date range" />
            </div>

            <div id="tp-host" style={{ width: 200 }}>
              <TimePicker defaultValue="09:30" aria-label="Time" />
            </div>
          </div>
        )}

        {group === 'flip' && (
          <div style={{ position: 'fixed', bottom: 16, left: 32, right: 32, display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <DropdownMenu>
              <DropdownMenuTrigger id="flip-dd-trig">Flip Menu</DropdownMenuTrigger>
              <DropdownMenuContent id="flip-dd-content" side="bottom">
                <DropdownMenuItem>Row 1</DropdownMenuItem>
                <DropdownMenuItem>Row 2</DropdownMenuItem>
                <DropdownMenuItem>Row 3</DropdownMenuItem>
                <DropdownMenuItem>Row 4</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Popover>
              <PopoverTrigger id="flip-pop-trig">Flip Popover</PopoverTrigger>
              <PopoverContent id="flip-pop-content" side="bottom">
                <div style={{ height: 140 }}>Tall popover that flips upward</div>
              </PopoverContent>
            </Popover>

            <TooltipProvider delay={0}>
              <Tooltip>
                <TooltipTrigger id="flip-tt-trig" render={<Button variant="secondary" />}>
                  Flip Tip
                </TooltipTrigger>
                <TooltipContent id="flip-tt-content" side="top">
                  Top tooltip
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <div id="flip-sel-host" style={{ width: 220 }}>
              <Select defaultValue="alpha">
                <SelectTrigger id="flip-sel-trig" aria-label="Flip select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent side="bottom">
                  {OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div id="flip-combo-host" style={{ width: 240 }}>
              <Combobox ariaLabel="Flip combobox" options={OPTIONS} />
            </div>

            <div id="flip-multi-host" style={{ width: 240 }}>
              <MultiSelect ariaLabel="Flip multiselect" options={OPTIONS} />
            </div>
          </div>
        )}

        {group === 'rtl-submenu' && (
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 40 }}>
            <DropdownMenu>
              <DropdownMenuTrigger id="rtl-dd-trig">Menu</DropdownMenuTrigger>
              <DropdownMenuContent id="rtl-dd-content">
                <DropdownMenuItem>Action</DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger id="rtl-sub-trig">More</DropdownMenuSubTrigger>
                  <DropdownMenuContent id="rtl-sub-content">
                    <DropdownMenuItem>Subitem 1</DropdownMenuItem>
                    <DropdownMenuItem>Subitem 2</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenuSub>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {group === 'modals' && (
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <Dialog>
              <DialogTrigger id="dlg-trig">Open Dialog</DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Motion Dialog</DialogTitle>
                  <DialogDescription>Pure translate motion check</DialogDescription>
                </DialogHeader>
                <Button>Confirm</Button>
              </DialogContent>
            </Dialog>

            <AlertDialog>
              <AlertDialogTrigger id="adlg-trig">Open Alert</AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Confirm Action</AlertDialogTitle>
                  <AlertDialogDescription>Pure translate alert check</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction>Proceed</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>

            <Button id="cmd-trig" onClick={() => setCmdOpen(true)}>
              Open Command Palette
            </Button>
            <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} items={COMMANDS} />

            <Drawer>
              <DrawerTrigger id="drw-trig">Open Drawer</DrawerTrigger>
              <DrawerContent side="right">
                <DrawerHeader>
                  <DrawerTitle>Drawer Panel</DrawerTitle>
                </DrawerHeader>
                <p>Drawer body</p>
              </DrawerContent>
            </Drawer>
          </div>
        )}

        {group === 'nav' && (
          <FloatingNav
            id="fnav"
            layout="split"
            brand={<span>Monolith</span>}
            links={
              <>
                <FloatingNavLink href="#a">Tokens</FloatingNavLink>
                <FloatingNavLink href="#b">Motion</FloatingNavLink>
              </>
            }
            actions={<Button size="sm">Start</Button>}
          />
        )}

        {group === 'toast' && (
          <Toast.Provider placement={placement}>
            <ToastStage />
          </Toast.Provider>
        )}
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

interface MotionFrame0Snapshot {
  found: boolean;
  hasStartingStyle: boolean;
  side: string | null;
  placement: string | null;
  origin: string | null;
  translate: string;
  transform: string;
  scale: string;
  opacity: number;
  transitionDuration: string;
  transitionProperty: string;
  transitionDelay: string;
}

function parseCssLengthPx(raw: string): number {
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : 0;
}

function parseTranslateProp(raw: string): { x: number; y: number } {
  if (!raw || raw === 'none') return { x: 0, y: 0 };
  const parts = raw.trim().split(/\s+/);
  return {
    x: parseCssLengthPx(parts[0] ?? '0'),
    y: parseCssLengthPx(parts[1] ?? '0'),
  };
}

function parseTransformMatrix(raw: string): { x: number; y: number; scaleX: number; scaleY: number } {
  if (!raw || raw === 'none') return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
  const m3d = raw.match(/matrix3d\(([^)]+)\)/);
  if (m3d) {
    const vals = m3d[1]!.split(',').map((s) => Number(s.trim()));
    return {
      x: vals[12] ?? 0,
      y: vals[13] ?? 0,
      scaleX: Math.hypot(vals[0] ?? 1, vals[1] ?? 0),
      scaleY: Math.hypot(vals[4] ?? 0, vals[5] ?? 1),
    };
  }
  const m2d = raw.match(/matrix\(([^)]+)\)/);
  if (m2d) {
    const vals = m2d[1]!.split(',').map((s) => Number(s.trim()));
    return {
      x: vals[4] ?? 0,
      y: vals[5] ?? 0,
      scaleX: Math.hypot(vals[0] ?? 1, vals[1] ?? 0),
      scaleY: Math.hypot(vals[2] ?? 0, vals[3] ?? 1),
    };
  }
  return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
}

function resolveMotionMetrics(snap: MotionFrame0Snapshot) {
  const tr = parseTranslateProp(snap.translate);
  const mx = parseTransformMatrix(snap.transform);
  const scaleProp = !snap.scale || snap.scale === 'none' ? 1 : Number.parseFloat(snap.scale) || 1;
  const durations = snap.transitionDuration
    .split(',')
    .map((part) => {
      const s = part.trim();
      if (s.endsWith('ms')) return Number.parseFloat(s);
      if (s.endsWith('s')) return Number.parseFloat(s) * 1000;
      return 0;
    });
  const delays = snap.transitionDelay
    .split(',')
    .map((part) => {
      const s = part.trim();
      if (s.endsWith('ms')) return Number.parseFloat(s);
      if (s.endsWith('s')) return Number.parseFloat(s) * 1000;
      return 0;
    });
  return {
    x: tr.x + mx.x,
    y: tr.y + mx.y,
    scale: scaleProp * Math.max(mx.scaleX, mx.scaleY),
    maxDurationMs: Math.max(...durations, 0),
    maxDelayMs: Math.max(...delays, 0),
  };
}

async function captureFrame0(
  page: Page,
  selector: string,
  triggerOpen: () => Promise<void>,
  options?: { preferStartingStyle?: boolean },
): Promise<MotionFrame0Snapshot> {
  const preferStarting = options?.preferStartingStyle ?? false;
  await page.evaluate(
    ({ sel, preferStart }) => {
      const win = window as unknown as {
        __motionFrame0?: MotionFrame0Snapshot;
        __motionObs?: MutationObserver;
      };
      win.__motionFrame0 = undefined;
      win.__motionObs?.disconnect();

      const readSnapshot = (el: HTMLElement): MotionFrame0Snapshot => {
        const cs = getComputedStyle(el);
        return {
          found: true,
          hasStartingStyle: el.hasAttribute('data-starting-style'),
          side: el.getAttribute('data-side'),
          placement: el.getAttribute('data-placement'),
          origin: el.getAttribute('data-origin'),
          translate: cs.translate,
          transform: cs.transform,
          scale: cs.scale,
          opacity: Number.parseFloat(cs.opacity),
          transitionDuration: cs.transitionDuration,
          transitionProperty: cs.transitionProperty,
          transitionDelay: cs.transitionDelay,
        };
      };

      const tryRecord = () => {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el || !el.isConnected) return;
        const snap = readSnapshot(el);
        if (!win.__motionFrame0 || (preferStart && snap.hasStartingStyle)) {
          win.__motionFrame0 = snap;
        }
      };

      const obs = new MutationObserver(() => {
        tryRecord();
      });
      obs.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-starting-style', 'data-side', 'data-placement', 'data-origin', 'style', 'class'],
      });
      win.__motionObs = obs;
    },
    { sel: selector, preferStart: preferStarting },
  );

  await triggerOpen();
  await page.waitForSelector(selector, { state: 'attached', timeout: 4000 });
  // Give a single microtask/tick for MutationObserver if selector appeared via sync render
  await page.waitForTimeout(30);

  const snap = await page.evaluate((sel) => {
    const win = window as unknown as {
      __motionFrame0?: MotionFrame0Snapshot;
      __motionObs?: MutationObserver;
    };
    win.__motionObs?.disconnect();
    if (win.__motionFrame0) return win.__motionFrame0;
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) {
      return {
        found: false,
        hasStartingStyle: false,
        side: null,
        placement: null,
        origin: null,
        translate: 'none',
        transform: 'none',
        scale: 'none',
        opacity: 1,
        transitionDuration: '0s',
        transitionProperty: 'all',
        transitionDelay: '0s',
      };
    }
    const cs = getComputedStyle(el);
    return {
      found: true,
      hasStartingStyle: el.hasAttribute('data-starting-style'),
      side: el.getAttribute('data-side'),
      placement: el.getAttribute('data-placement'),
      origin: el.getAttribute('data-origin'),
      translate: cs.translate,
      transform: cs.transform,
      scale: cs.scale,
      opacity: Number.parseFloat(cs.opacity),
      transitionDuration: cs.transitionDuration,
      transitionProperty: cs.transitionProperty,
      transitionDelay: cs.transitionDelay,
    };
  }, selector);

  return snap;
}

async function dismissPopupAfterCapture(page: Page, selector: string): Promise<void> {
  // captureFrame0 returns right after attach; wait two rAF ticks so Base UI dismiss/focus effects mount.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await page.keyboard.press('Escape');
  try {
    await page.waitForSelector(selector, { state: 'detached', timeout: 1500 });
  } catch {
    await page.keyboard.press('Escape');
    await page.mouse.click(1, 1);
    await page.waitForSelector(selector, { state: 'detached', timeout: 4000 });
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

describe('Popup and overlay motion contracts', { concurrency: 2 }, () => {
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

  it('POP-MOTION-02: all anchored popups use 250ms (--dur-md) and move trigger-outward from frame 0', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=popups`, { waitUntil: 'load' });
      await page.waitForSelector('#dd-trig');

      const specs: Array<{
        name: string;
        selector: string;
        expectedSettleY: number;
        open: () => Promise<void>;
        close: () => Promise<void>;
      }> = [
        {
          name: 'DropdownMenu',
          selector: '#dd-content',
          expectedSettleY: -4,
          open: () => page.locator('#dd-trig').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'ContextMenu',
          selector: '#ctx-content',
          expectedSettleY: -4,
          open: () => page.locator('#ctx-trig').click({ button: 'right' }),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'Menubar',
          selector: '#mb-content',
          expectedSettleY: -4,
          open: () => page.locator('#mb-trig').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'NavigationMenu',
          selector: '[data-slot="navigation-menu-viewport"]',
          expectedSettleY: -4,
          open: () => page.locator('#nav-trig').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'SplitButton',
          selector: '[data-slot="split-button-content"]',
          expectedSettleY: -4,
          open: () => page.locator('#split-host button[aria-label="Deploy options"]').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'Popover',
          selector: '#pop-content',
          expectedSettleY: -4,
          open: () => page.locator('#pop-trig').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'HoverCard',
          selector: '#hc-content',
          expectedSettleY: -4,
          open: () => page.locator('#hc-trig').hover(),
          close: async () => {
            await page.mouse.move(5, 5);
          },
        },
        {
          name: 'Tooltip',
          selector: '#tt-content',
          expectedSettleY: -2,
          open: () => page.locator('#tt-trig').focus(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'Select',
          selector: '[data-slot="select-content"]:not([data-closed])',
          expectedSettleY: -4,
          open: () => page.locator('#sel-trig').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'Combobox',
          selector: '[data-slot="combobox-content"]',
          expectedSettleY: -4,
          open: () => page.locator('#combo-host input[role="combobox"]').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'MultiSelect',
          selector: '[data-slot="multi-select-content"]',
          expectedSettleY: -4,
          open: () => page.locator('#multi-host button[aria-haspopup="listbox"]').click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'DatePicker',
          selector: '[data-slot="date-picker-content"]',
          expectedSettleY: -4,
          open: () => page.locator('#dp-host button').first().click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'DateRangePicker',
          selector: '[data-slot="date-range-picker-content"]',
          expectedSettleY: -4,
          open: () => page.locator('#drp-host button').first().click(),
          close: () => page.keyboard.press('Escape'),
        },
        {
          name: 'TimePicker',
          selector: '[data-slot="time-picker-content"]',
          expectedSettleY: -4,
          open: () => page.locator('#tp-host button').first().click(),
          close: () => page.keyboard.press('Escape'),
        },
      ];

      for (const spec of specs) {
        const snap = await captureFrame0(page, spec.selector, spec.open, { preferStartingStyle: true });
        assert.equal(snap.found, true, `${spec.name} did not mount`);
        assert.equal(snap.hasStartingStyle, true, `${spec.name} must enter with data-starting-style on frame 0`);
        assert.equal(snap.opacity, 1, `${spec.name} frosted surface must enter at opacity 1`);

        const metrics = resolveMotionMetrics(snap);
        assert.ok(
          Math.abs(metrics.y - spec.expectedSettleY) <= 0.5,
          `${spec.name} frame-0 Y settle must be ${spec.expectedSettleY}px (trigger-outward), got ${metrics.y}px (translate=${snap.translate})`,
        );

        // Wait past Frame 0 (Base UI sets inline transition:none during data-starting-style)
        // and verify active 250ms (--dur-md) transition duration before settle completes.
        await page.waitForTimeout(45);
        const activeDuration = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel);
          return el ? getComputedStyle(el).transitionDuration : null;
        }, spec.selector);
        assert.ok(activeDuration !== null, `${spec.name} disappeared prematurely`);
        const activeDurationMs = Math.max(
          ...activeDuration!.split(',').map((part) => {
            const s = part.trim();
            if (s.endsWith('ms')) return Number.parseFloat(s);
            if (s.endsWith('s')) return Number.parseFloat(s) * 1000;
            return 0;
          }),
        );
        assert.ok(
          Math.abs(activeDurationMs - 250) <= 1,
          `${spec.name} transitionDuration must be 250ms (--dur-md), got ${activeDuration}`,
        );

        // Wait for settle to 0px
        await page.waitForFunction(
          (sel) => {
            const el = document.querySelector<HTMLElement>(sel);
            if (!el) return false;
            if (el.hasAttribute('data-starting-style')) return false;
            return el.getAnimations().every((a) => a.playState !== 'running');
          },
          spec.selector,
          { timeout: 1500 },
        );
        const settled = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel);
          return el ? getComputedStyle(el).translate : null;
        }, spec.selector);
        assert.ok(settled === 'none' || settled === '0px 0px' || settled === '0px', `${spec.name} must settle to 0px, got ${settled}`);

        await spec.close();
        await page.waitForSelector(spec.selector, { state: 'detached', timeout: 4000 });
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      }
    } finally {
      await ctx.close();
    }
  });

  it('POP-MOTION-03: upward flip enters from +Y, submenus follow inline-end in LTR & RTL, and Toast adapts to top vs bottom placement', async () => {
    // 1. Upward flip when space below is constrained
    const flipCtx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    try {
      const page = await flipCtx.newPage();
      await page.goto(`${harness.baseUrl}/?group=flip`, { waitUntil: 'load' });
      await page.waitForSelector('#flip-dd-trig');

      for (const [name, selector, expectedY, triggerOpen] of [
        ['DropdownMenu(top)', '#flip-dd-content', 4, () => page.locator('#flip-dd-trig').click()],
        ['Popover(top)', '#flip-pop-content', 4, () => page.locator('#flip-pop-trig').click()],
        ['Tooltip(top)', '#flip-tt-content', 2, () => page.locator('#flip-tt-trig').focus()],
        ['Select(top)', '[data-slot="select-content"]:not([data-closed])', 4, () => page.locator('#flip-sel-trig').click()],
        ['Combobox(top)', '[data-slot="combobox-content"]', 4, () => page.locator('#flip-combo-host input[role="combobox"]').click()],
        ['MultiSelect(top)', '[data-slot="multi-select-content"]', 4, () => page.locator('#flip-multi-host button[aria-haspopup="listbox"]').click()],
      ] as const) {
        const snap = await captureFrame0(page, selector, triggerOpen, { preferStartingStyle: true });
        assert.equal(snap.found, true, `${name} did not mount`);
        assert.equal(snap.hasStartingStyle, true, `${name} missing data-starting-style`);
        const metrics = resolveMotionMetrics(snap);
        assert.ok(
          Math.abs(metrics.y - expectedY) <= 0.5,
          `${name} upward flip must enter from +${expectedY}px Y -> 0, got ${metrics.y}px (side=${snap.side}, placement=${snap.placement})`,
        );
        await dismissPopupAfterCapture(page, selector);
      }
    } finally {
      await flipCtx.close();
    }

    // 2. Submenu horizontal inline-end in LTR (-4px -> 0) and RTL (+4px -> 0)
    for (const dir of ['ltr', 'rtl'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?group=rtl-submenu&dir=${dir}`, { waitUntil: 'load' });
        await page.locator('#rtl-dd-trig').click();
        await page.waitForSelector('#rtl-sub-trig', { state: 'visible' });
        await page.waitForTimeout(300);

        const subSnap = await captureFrame0(
          page,
          '#rtl-sub-content',
          () => page.locator('#rtl-sub-trig').hover(),
          { preferStartingStyle: true },
        );
        assert.equal(subSnap.found, true, `${dir} submenu did not mount`);
        assert.equal(subSnap.hasStartingStyle, true, `${dir} submenu missing data-starting-style`);
        const metrics = resolveMotionMetrics(subSnap);
        const expectedX = dir === 'ltr' ? -4 : 4;
        assert.ok(
          Math.abs(metrics.x - expectedX) <= 0.5,
          `${dir.toUpperCase()} submenu must enter from ${expectedX}px X -> 0, got ${metrics.x}px (side=${subSnap.side}, translate=${subSnap.translate})`,
        );
      } finally {
        await ctx.close();
      }
    }

    // 3. Toast top-right (-8px -> 0) vs bottom-right (+8px -> 0)
    for (const [placement, expectedY] of [
      ['top-right', -8],
      ['bottom-right', 8],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
      try {
        const page = await ctx.newPage();
        await page.goto(`${harness.baseUrl}/?group=toast&placement=${placement}`, { waitUntil: 'load' });
        const toastSnap = await captureFrame0(
          page,
          '[data-slot="toast"]',
          () => page.locator('#toast-trigger').click(),
          { preferStartingStyle: true },
        );
        assert.equal(toastSnap.found, true, `Toast (${placement}) did not mount`);
        assert.equal(toastSnap.placement, placement, `Toast must stamp data-placement=${placement}`);
        const metrics = resolveMotionMetrics(toastSnap);
        assert.ok(
          Math.abs(metrics.y - expectedY) <= 0.5,
          `Toast (${placement}) must enter from ${expectedY}px Y -> 0, got ${metrics.y}px (translate=${toastSnap.translate})`,
        );
      } finally {
        await ctx.close();
      }
    }
  });

  it('POP-MOTION-04: Dialog, AlertDialog, and CommandPalette enter at opacity 1 and scale 1 with 325ms pure translate and symmetric ending-style', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=modals`, { waitUntil: 'load' });
      await page.waitForSelector('#dlg-trig');

      for (const [name, selector, triggerSelector, expectedY] of [
        ['Dialog', '[data-slot="dialog-content"]', '#dlg-trig', 8],
        ['AlertDialog', '[data-slot="alert-dialog-content"]', '#adlg-trig', 8],
        ['CommandPalette', '[data-slot="command-palette"]', '#cmd-trig', -8],
      ] as const) {
        const snap = await captureFrame0(
          page,
          selector,
          () => page.locator(triggerSelector).click(),
          { preferStartingStyle: true },
        );
        assert.equal(snap.found, true, `${name} did not mount`);
        assert.equal(snap.hasStartingStyle, true, `${name} missing data-starting-style`);
        assert.equal(snap.opacity, 1, `${name} must enter at opacity 1 (no backdrop root pop-in)`);

        const metrics = resolveMotionMetrics(snap);
        assert.ok(
          Math.abs(metrics.scale - 1) <= 0.001,
          `${name} must enter at scale 1 (pure translate, no scale(0.96)), got ${metrics.scale}`,
        );
        assert.ok(
          Math.abs(metrics.maxDurationMs - 325) <= 1,
          `${name} duration must be 325ms (--dur-lg), got ${snap.transitionDuration}`,
        );
        assert.ok(
          Math.abs(metrics.y - expectedY) <= 0.5,
          `${name} frame-0 Y must be ${expectedY}px, got ${metrics.y}px`,
        );

        // Wait until settled, then verify symmetric data-ending-style during exit transition
        await page.waitForTimeout(360);
        await page.evaluate((sel) => {
          const win = window as unknown as { __endingSnaps?: MotionFrame0Snapshot[]; __endTimer?: number };
          win.__endingSnaps = [];
          const sample = () => {
            const el = document.querySelector<HTMLElement>(sel);
            if (el && el.hasAttribute('data-ending-style')) {
              const cs = getComputedStyle(el);
              win.__endingSnaps!.push({
                found: true,
                hasStartingStyle: el.hasAttribute('data-starting-style'),
                side: el.getAttribute('data-side'),
                placement: el.getAttribute('data-placement'),
                origin: el.getAttribute('data-origin'),
                translate: cs.translate,
                transform: cs.transform,
                scale: cs.scale,
                opacity: Number.parseFloat(cs.opacity),
                transitionDuration: cs.transitionDuration,
                transitionProperty: cs.transitionProperty,
                transitionDelay: cs.transitionDelay,
              });
            }
          };
          const id = window.setInterval(sample, 20);
          win.__endTimer = id;
        }, selector);

        await page.keyboard.press('Escape');
        await page.waitForSelector(selector, { state: 'detached', timeout: 4000 });
        const endSnaps = await page.evaluate(() => {
          const win = window as unknown as { __endingSnaps?: MotionFrame0Snapshot[]; __endTimer?: number };
          if (win.__endTimer !== undefined) window.clearInterval(win.__endTimer);
          return win.__endingSnaps ?? [];
        });
        assert.ok(endSnaps.length > 0, `${name} must stamp data-ending-style on exit`);
        const midSnap = endSnaps[endSnaps.length - 1]!;
        const endMetrics = resolveMotionMetrics(midSnap);
        assert.ok(
          Math.abs(endMetrics.scale - 1) <= 0.001,
          `${name} exit must stay scale 1, got ${endMetrics.scale}`,
        );
        assert.ok(
          expectedY > 0 ? endMetrics.y > 0.1 : endMetrics.y < -0.1,
          `${name} exit Y must symmetrically move toward ${expectedY}px, got ${endMetrics.y}px (translate=${midSnap.translate}, samples=${endSnaps.length})`,
        );
        assert.ok(
          midSnap.opacity < 1,
          `${name} exit opacity must fade toward 0, got ${midSnap.opacity}`,
        );
      }
    } finally {
      await ctx.close();
    }
  });

  it('POP-MOTION-05: under prefers-reduced-motion: reduce, frame-0 has 0px translate, scale(1), and 0ms delay across all surfaces including FloatingNav', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1000, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.emulateMedia({ reducedMotion: 'reduce' });

      // 1. Modals + Drawer
      await page.goto(`${harness.baseUrl}/?group=modals`, { waitUntil: 'load' });
      for (const [name, selector, trig] of [
        ['Dialog', '[data-slot="dialog-content"]', '#dlg-trig'],
        ['AlertDialog', '[data-slot="alert-dialog-content"]', '#adlg-trig'],
        ['CommandPalette', '[data-slot="command-palette"]', '#cmd-trig'],
        ['Drawer', '[data-slot="drawer-content"]', '#drw-trig'],
      ] as const) {
        const snap = await captureFrame0(page, selector, () => page.locator(trig).click());
        assert.equal(snap.found, true, `${name} did not mount under reduced motion`);
        const m = resolveMotionMetrics(snap);
        assert.equal(m.x, 0, `${name} frame-0 X must be 0px under reduced motion, got ${m.x}`);
        assert.equal(m.y, 0, `${name} frame-0 Y must be 0px under reduced motion, got ${m.y}`);
        assert.ok(Math.abs(m.scale - 1) <= 0.001, `${name} scale must be 1 under reduced motion, got ${m.scale}`);
        assert.equal(m.maxDelayMs, 0, `${name} transitionDelay must be 0ms under reduced motion`);
        assert.equal(snap.opacity, 1, `${name} frame-0 opacity must be 1 under reduced motion, got ${snap.opacity}`);
        await page.keyboard.press('Escape');
        await page.waitForSelector(selector, { state: 'detached', timeout: 4000 });
      }

      // 2. Popups
      await page.goto(`${harness.baseUrl}/?group=popups`, { waitUntil: 'load' });
      for (const [name, selector, open] of [
        ['DropdownMenu', '#dd-content', () => page.locator('#dd-trig').click()],
        ['Select', '[data-slot="select-content"]:not([data-closed])', () => page.locator('#sel-trig').click()],
        ['Combobox', '[data-slot="combobox-content"]', () => page.locator('#combo-host input[role="combobox"]').click()],
        ['MultiSelect', '[data-slot="multi-select-content"]', () => page.locator('#multi-host button[aria-haspopup="listbox"]').click()],
        ['Popover', '#pop-content', () => page.locator('#pop-trig').click()],
        ['Tooltip', '#tt-content', () => page.locator('#tt-trig').focus()],
      ] as const) {
        const snap = await captureFrame0(page, selector, open);
        assert.equal(snap.found, true, `${name} did not mount under reduced motion`);
        const m = resolveMotionMetrics(snap);
        assert.equal(m.x, 0, `${name} frame-0 X must be 0px under reduced motion, got ${m.x}`);
        assert.equal(m.y, 0, `${name} frame-0 Y must be 0px under reduced motion, got ${m.y}`);
        assert.ok(Math.abs(m.scale - 1) <= 0.001, `${name} scale must be 1 under reduced motion, got ${m.scale}`);
        assert.equal(m.maxDelayMs, 0, `${name} transitionDelay must be 0ms under reduced motion, got ${m.maxDelayMs}`);
        assert.equal(snap.opacity, 1, `${name} frame-0 opacity must be 1 under reduced motion, got ${snap.opacity}`);
        await dismissPopupAfterCapture(page, selector);
      }

      // 3. Toast (even staggered toasts must have 0ms transitionDelay and 0px frame-0 translate)
      await page.goto(`${harness.baseUrl}/?group=toast&placement=bottom-right`, { waitUntil: 'load' });
      const toastSnap = await captureFrame0(page, '[data-slot="toast"]', () => page.locator('#toast-trigger').click());
      assert.equal(toastSnap.found, true, 'Toast did not mount under reduced motion');
      const tm = resolveMotionMetrics(toastSnap);
      assert.equal(tm.y, 0, `Toast frame-0 Y must be 0px under reduced motion, got ${tm.y}`);
      assert.equal(tm.maxDelayMs, 0, `Toast delay must be 0ms under reduced motion, got ${tm.maxDelayMs}`);
      assert.equal(toastSnap.opacity, 1, `Toast frame-0 opacity must be 1 under reduced motion, got ${toastSnap.opacity}`);

      // 4. FloatingNav mobile overlay (< 600px) opens synchronously at 0px without double-rAF offscreen lag
      await page.setViewportSize({ width: 420, height: 700 });
      await page.goto(`${harness.baseUrl}/?group=nav`, { waitUntil: 'load' });
      await page.waitForSelector('#fnav button[aria-expanded]');
      const fnavSnap = await captureFrame0(
        page,
        '[data-slot="floating-nav-menu"]',
        () => page.locator('#fnav button[aria-expanded]').click(),
      );
      assert.equal(fnavSnap.found, true, 'FloatingNav mobile menu did not mount');
      const fm = resolveMotionMetrics(fnavSnap);
      assert.equal(
        fm.y,
        0,
        `FloatingNav mobile overlay frame-0 Y must be 0px immediately under reduced motion (no double-rAF offscreen start), got ${fm.y}px (transform=${fnavSnap.transform})`,
      );
      assert.equal(fm.maxDelayMs, 0, `FloatingNav delay must be 0ms under reduced motion, got ${fm.maxDelayMs}`);
      assert.equal(fnavSnap.opacity, 1, 'FloatingNav overlay must be immediately visible under reduced motion');
    } finally {
      await ctx.close();
    }
  });

  it('POP-MOTION-01 regression: Combobox, MultiSelect, Select, DropdownMenu, Popover, and Tooltip keep 0px secondary post-paint shift', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 850 } });
    try {
      const page = await ctx.newPage();
      await page.goto(`${harness.baseUrl}/?group=popups`, { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);

      await page.addStyleTag({
        content:
          '*, *::before, *::after { transition: none !important; animation: none !important; } [data-starting-style] { transform: none !important; translate: none !important; scale: none !important; }',
      });

      for (const [name, selector, open] of [
        ['Combobox', '[data-slot="combobox-content"]', () => page.locator('#combo-host input[role="combobox"]').click()],
        ['MultiSelect', '[data-slot="multi-select-content"]', () => page.locator('#multi-host button[aria-haspopup="listbox"]').click()],
        ['Select', '[data-slot="select-content"]:not([data-closed])', () => page.locator('#sel-trig').click()],
        ['DropdownMenu', '#dd-content', () => page.locator('#dd-trig').click()],
        ['Popover', '#pop-content', () => page.locator('#pop-trig').click()],
        ['Tooltip', '#tt-content', () => page.locator('#tt-trig').focus()],
      ] as const) {
        await page.evaluate((sel) => {
          const frames: Array<{ w: number; h: number; left: number; top: number; pt: number; pl: number }> = [];
          (window as unknown as { __abaFrames: typeof frames; __abaDone: boolean }).__abaFrames = frames;
          (window as unknown as { __abaDone: boolean }).__abaDone = false;
          const tick = () => {
            const el = document.querySelector<HTMLElement>(sel);
            if (el) {
              const rect = el.getBoundingClientRect();
              const cs = getComputedStyle(el);
              if (rect.width > 0 && rect.height > 0) {
                frames.push({
                  w: el.offsetWidth,
                  h: el.offsetHeight,
                  left: rect.left,
                  top: rect.top,
                  pt: Number.parseFloat(cs.paddingTop) || 0,
                  pl: Number.parseFloat(cs.paddingLeft) || 0,
                });
              }
            }
            if (!(window as unknown as { __abaDone: boolean }).__abaDone) {
              requestAnimationFrame(tick);
            }
          };
          requestAnimationFrame(tick);
        }, selector);

        await open();
        await page.waitForSelector(selector, { state: 'visible' });
        await page.waitForTimeout(280);

        const maxDelta = await page.evaluate(() => {
          (window as unknown as { __abaDone: boolean }).__abaDone = true;
          const frames = (window as unknown as {
            __abaFrames: Array<{ w: number; h: number; left: number; top: number; pt: number; pl: number }>;
          }).__abaFrames;
          if (frames.length === 0) return 999;
          const b = frames[0]!;
          let max = 0;
          for (const f of frames) {
            max = Math.max(
              max,
              Math.abs(f.w - b.w),
              Math.abs(f.h - b.h),
              Math.abs(f.left - b.left),
              Math.abs(f.top - b.top),
              Math.abs(f.pt - b.pt),
              Math.abs(f.pl - b.pl),
            );
          }
          return max;
        });

        assert.ok(maxDelta <= 0.5, `${name} post-paint geometry shifted by ${maxDelta}px`);
        await page.keyboard.press('Escape');
        await page.waitForSelector(selector, { state: 'detached', timeout: 4000 });
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      }
    } finally {
      await ctx.close();
    }
  });
});
