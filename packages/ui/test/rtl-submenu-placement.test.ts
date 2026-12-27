import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { DirectionProvider } from '@base-ui/react/direction-provider';
import {
  Button,
  ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSub, ContextMenuSubTrigger, ContextMenuTrigger,
  Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuTrigger,
  HoverCard, HoverCardContent, HoverCardTrigger,
  Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarSub, MenubarSubContent, MenubarSubTrigger, MenubarTrigger,
  MonolithProvider, Popover, PopoverContent, PopoverTrigger,
  Tooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from './src/index.ts';

// Fixed-pixel anchors: submenu fit/flip expectations must not depend on
// font/text metrics, which vary across environments. Short labels keep
// panel widths at the token minimums regardless of the active font.
function DdMenu({ triggerStyle }: { triggerStyle?: React.CSSProperties }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger id="dd-trig" style={triggerStyle}>Menu</DropdownMenuTrigger>
      <DropdownMenuContent id="dd-content">
        <DropdownMenuItem>One</DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger id="dd-sub-trig">More</DropdownMenuSubTrigger>
          <DropdownMenuContent id="dd-sub-content">
            <DropdownMenuItem>Sub 1</DropdownMenuItem>
            <DropdownMenuItem>Sub 2</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MenuStage() {
  const box = (left: number, top: number): React.CSSProperties => ({
    position: 'absolute',
    left,
    top,
    width: 200,
  });
  return (
    <div style={{ position: 'relative', width: '100%', height: 640 }}>
      <div style={box(520, 60)}><DdMenu /></div>
      <div style={box(760, 60)}>
        <DropdownMenu>
          <DropdownMenuTrigger id="ovr-trig">Override</DropdownMenuTrigger>
          <DropdownMenuContent id="ovr-content">
            <DropdownMenuSub>
              <DropdownMenuSubTrigger id="ovr-sub-trig">More</DropdownMenuSubTrigger>
              <DropdownMenuContent id="ovr-sub-content" side="right">
                <DropdownMenuItem>Sub 1</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div style={box(280, 60)}>
        <DropdownMenu>
          <DropdownMenuTrigger id="auto-trig">Auto</DropdownMenuTrigger>
          <DropdownMenuContent id="auto-content" dir="auto">
            <DropdownMenuSub>
              <DropdownMenuSubTrigger id="auto-sub-trig">More</DropdownMenuSubTrigger>
              <DropdownMenuContent id="auto-sub-content" dir="auto">
                <DropdownMenuItem>Sub 1</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div style={box(520, 210)}>
        <ContextMenu>
          <ContextMenuTrigger id="ctx-trig" className="border border-[var(--border-subtle)] px-4 py-2">
            Context
          </ContextMenuTrigger>
          <ContextMenuContent id="ctx-content">
            <ContextMenuItem>One</ContextMenuItem>
            <ContextMenuSub>
              <ContextMenuSubTrigger id="ctx-sub-trig">More</ContextMenuSubTrigger>
              <ContextMenuContent id="ctx-sub-content">
                <ContextMenuItem>Sub 1</ContextMenuItem>
              </ContextMenuContent>
            </ContextMenuSub>
          </ContextMenuContent>
        </ContextMenu>
      </div>
      <div style={box(760, 210)}>
        <Menubar>
          <MenubarMenu>
            <MenubarTrigger id="mb-trig">File</MenubarTrigger>
            <MenubarContent id="mb-content">
              <MenubarItem>New</MenubarItem>
              <MenubarSub>
                <MenubarSubTrigger id="mb-sub-trig">Share</MenubarSubTrigger>
                <MenubarSubContent id="mb-sub-content">
                  <MenubarItem>Copy</MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </div>
      <div style={box(280, 370)}>
        <TooltipProvider delay={0}>
          <Tooltip>
            <TooltipTrigger id="tt-trig" render={<Button variant="secondary" />}>
              Tooltip
            </TooltipTrigger>
            <TooltipContent id="tt-content" side="bottom" dir="auto">
              Tip
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <div style={box(520, 370)}>
        <HoverCard>
          <HoverCardTrigger id="hc-trig" render={<Button variant="secondary" />}>
            HoverCard
          </HoverCardTrigger>
          <HoverCardContent id="hc-content" dir="ltr">Summary</HoverCardContent>
        </HoverCard>
      </div>
      <div style={box(760, 370)}>
        <Popover>
          <PopoverTrigger id="pop-trig">Popover</PopoverTrigger>
          <PopoverContent id="pop-content" dir="auto">Panel</PopoverContent>
        </Popover>
      </div>
      <div style={box(520, 510)}>
        <Drawer>
          <DrawerTrigger id="drw-trig">Drawer</DrawerTrigger>
          <DrawerContent side="right">
            <DrawerHeader><DrawerTitle>Panel</DrawerTitle></DrawerHeader>
            <p>Body</p>
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode') ?? 'plain';
  if (mode === 'collision') {
    // Pinned to the viewport's left edge: the desired (left) submenu
    // placement must overflow and flip, independent of text metrics.
    return (
      <MonolithProvider theme="dark" density="editorial">
        <div dir="rtl">
          <div style={{ position: 'fixed', left: 8, top: 8, width: 200 }}>
            {/* Full-width block trigger: in RTL an inline-block button hugs
                the container's right edge at a font-dependent x. */}
            <DdMenu triggerStyle={{ width: 200, display: 'block' }} />
          </div>
        </div>
      </MonolithProvider>
    );
  }
  const inner = <MenuStage />;
  const subtree =
    mode === 'local'
      ? <div dir="rtl">{inner}</div>
      : mode === 'html-local-ltr'
        ? <div id="local-host" dir="ltr">{inner}</div>
        : inner;
  const app = <MonolithProvider theme="dark" density="editorial">{subtree}</MonolithProvider>;
  return mode === 'provider' ? <DirectionProvider direction="rtl">{app}</DirectionProvider> : app;
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

type Placement = 'left-of-trigger' | 'right-of-trigger' | 'overlap';

interface SubmenuProbe {
  side: string | null;
  placement: Placement;
  gap: number;
  // Style reads sampled in rAF/MutationObserver callbacks (pre-paint reads,
  // not painted frames): tx while data-starting-style is present, and the
  // first post-starting trajectory sample with |tx| > 1.
  firstStartingTx: number | null;
  trajectoryTx: number | null;
}

function installSampler(sel: string) {
  const w = window as unknown as { __s?: unknown[]; __stop?: boolean };
  w.__s = [];
  w.__stop = false;
  const parse = (v: string) => {
    if (!v || v === 'none') return [0, 0];
    const p = v.trim().split(/\s+/);
    return [Number.parseFloat(p[0] ?? '0') || 0, Number.parseFloat(p[1] ?? '0') || 0];
  };
  const rec = () => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return;
    const cs = getComputedStyle(el);
    const [tx] = parse(cs.translate);
    let visible = false;
    try {
      visible = el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    } catch {
      visible = false;
    }
    (w.__s as Array<Record<string, unknown>>).push({
      hs: el.hasAttribute('data-starting-style'),
      side: el.getAttribute('data-side'),
      tx,
      visible,
    });
  };
  const loop = () => {
    rec();
    if (!w.__stop) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

async function readGeom(page: Page, subSel: string, subTrigSel: string) {
  return page.evaluate(
    ({ sub, trig }) => {
      const c = document.querySelector<HTMLElement>(sub);
      const t = document.querySelector<HTMLElement>(trig);
      if (!c || !t) return null;
      const cr = c.getBoundingClientRect();
      const tr = t.getBoundingClientRect();
      return {
        side: c.getAttribute('data-side'),
        panelLeft: cr.left,
        panelRight: cr.right,
        trigLeft: tr.left,
        trigRight: tr.right,
      };
    },
    { sub: subSel, trig: subTrigSel },
  );
}

function placementOf(geom: NonNullable<Awaited<ReturnType<typeof readGeom>>>): Placement {
  return geom.panelLeft >= geom.trigRight - 2
    ? 'right-of-trigger'
    : geom.panelRight <= geom.trigLeft + 2
      ? 'left-of-trigger'
      : 'overlap';
}

/** Ready-state wait: element present, starting-style consumed, settled translate. */
async function waitSettled(page: Page, sel: string): Promise<void> {
  await page.waitForFunction(
    (s) => {
      const el = document.querySelector<HTMLElement>(s);
      if (!el || el.hasAttribute('data-starting-style')) return false;
      const t = getComputedStyle(el).translate;
      return t === 'none' || t === '0px 0px' || t === '0px';
    },
    sel,
    { timeout: 10000 },
  );
}

/** Ready-state wait: settled submenu rect sits on the expected trigger side. */
async function waitPlacement(
  page: Page,
  subSel: string,
  subTrigSel: string,
  expected: Placement,
): Promise<void> {
  await page.waitForFunction(
    ({ sub, trig, want }) => {
      const c = document.querySelector<HTMLElement>(sub);
      const t = document.querySelector<HTMLElement>(trig);
      if (!c || !t || c.hasAttribute('data-starting-style')) return false;
      const cs = getComputedStyle(c);
      if (!(cs.translate === 'none' || cs.translate === '0px 0px' || cs.translate === '0px')) return false;
      const cr = c.getBoundingClientRect();
      const tr = t.getBoundingClientRect();
      const got =
        cr.left >= tr.right - 2 ? 'right-of-trigger' : cr.right <= tr.left + 2 ? 'left-of-trigger' : 'overlap';
      return got === want;
    },
    { sub: subSel, trig: subTrigSel, want: expected },
    { timeout: 10000 },
  );
}

async function probeSubmenu(
  page: Page,
  subSel: string,
  subTrigSel: string,
  expectedPlacement: Placement,
): Promise<SubmenuProbe> {
  await page.evaluate(installSampler, subSel);
  await page.locator(subTrigSel).hover();
  await waitPlacement(page, subSel, subTrigSel, expectedPlacement);
  const samples = await page.evaluate(() => {
    const w = window as unknown as { __s?: Array<Record<string, unknown>>; __stop?: boolean };
    w.__stop = true;
    return w.__s ?? [];
  });
  const hsSample = samples.find((s) => s.hs && s.visible);
  const trajStart = samples.find((s) => !s.hs && s.visible && Math.abs(Number(s.tx)) > 1);
  const geom = await readGeom(page, subSel, subTrigSel);
  assert.ok(geom, `submenu ${subSel} must be mounted`);
  const placement = placementOf(geom);
  const gap =
    placement === 'right-of-trigger'
      ? geom.panelLeft - geom.trigRight
      : placement === 'left-of-trigger'
        ? geom.trigLeft - geom.panelRight
        : 0;
  return {
    side: geom.side,
    placement,
    gap: Math.round(gap * 100) / 100,
    firstStartingTx: hsSample ? Number(hsSample.tx) : null,
    trajectoryTx: trajStart ? Number(trajStart.tx) : null,
  };
}

async function openDropdownSubmenu(page: Page, trig: string, content: string): Promise<void> {
  await page.locator(trig).click();
  await waitSettled(page, content);
}

describe('RTL submenu placement follows a single direction source', { concurrency: 4 }, () => {
  let browser: Browser;
  let harness: MountedHarness;

  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close().catch(() => {});
    await harness?.close().catch(() => {});
  });

  async function newPage(browser: Browser, url: string): Promise<Page> {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForSelector('#dd-trig');
    return page;
  }

  it('html dir=rtl alone places the submenu on the left entering from +4px', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await openDropdownSubmenu(page, '#dd-trig', '#dd-content');
      const probe = await probeSubmenu(page, '#dd-sub-content', '#dd-sub-trig', 'left-of-trigger');
      assert.equal(probe.placement, 'left-of-trigger', `RTL submenu must open left, got ${JSON.stringify(probe)}`);
      assert.equal(probe.side, 'inline-end', `RTL submenu data-side must stay logical inline-end, got ${probe.side}`);
      assert.equal(probe.firstStartingTx, 4, `RTL submenu starting tx must be +4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === 1, `RTL submenu trajectory must head from +, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('local dir=rtl subtree places the submenu on the left entering from +4px', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=local`);
    try {
      await openDropdownSubmenu(page, '#dd-trig', '#dd-content');
      const probe = await probeSubmenu(page, '#dd-sub-content', '#dd-sub-trig', 'left-of-trigger');
      assert.equal(probe.placement, 'left-of-trigger', `local RTL submenu must open left, got ${JSON.stringify(probe)}`);
      assert.equal(probe.side, 'inline-end');
      assert.equal(probe.firstStartingTx, 4, `local RTL submenu starting tx must be +4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === 1, `local RTL trajectory must head from +, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('explicit Base UI DirectionProvider rtl (DOM ltr) places the submenu on the left', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=provider`);
    try {
      await openDropdownSubmenu(page, '#dd-trig', '#dd-content');
      // Fixture guard: fixed-pixel anchor puts the subtrigger mid-viewport,
      // so the desired left placement fits and must not flip.
      const trigCenterX = await page.evaluate(() => {
        const t = document.querySelector<HTMLElement>('#dd-sub-trig');
        if (!t) return null;
        const r = t.getBoundingClientRect();
        return r.left + r.width / 2;
      });
      assert.ok(
        trigCenterX !== null && trigCenterX > 400 && trigCenterX < 800,
        `provider fixture subtrigger must sit mid-viewport, centerX=${trigCenterX}`,
      );
      const probe = await probeSubmenu(page, '#dd-sub-content', '#dd-sub-trig', 'left-of-trigger');
      assert.equal(probe.placement, 'left-of-trigger', `provider RTL submenu must open left, got ${JSON.stringify(probe)}`);
      assert.equal(probe.firstStartingTx, 4, `provider RTL submenu starting tx must be +4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === 1, `provider RTL trajectory must head from +, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('LTR regression: submenu opens right entering from -4px', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      await openDropdownSubmenu(page, '#dd-trig', '#dd-content');
      const probe = await probeSubmenu(page, '#dd-sub-content', '#dd-sub-trig', 'right-of-trigger');
      assert.equal(probe.placement, 'right-of-trigger', `LTR submenu must open right, got ${JSON.stringify(probe)}`);
      assert.equal(probe.side, 'inline-end');
      assert.equal(probe.firstStartingTx, -4, `LTR submenu starting tx must be -4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === -1, `LTR trajectory must head from -, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('collision flip in RTL: edge submenu flips right with logical inline-start motion', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=collision`);
    try {
      await openDropdownSubmenu(page, '#dd-trig', '#dd-content');
      // Fixture guard: subtrigger pinned near the left edge forces the flip.
      const trigLeft = await page.evaluate(() =>
        document.querySelector<HTMLElement>('#dd-sub-trig')?.getBoundingClientRect().left ?? null,
      );
      assert.ok(
        trigLeft !== null && trigLeft < 60,
        `collision fixture subtrigger must sit at the left edge, left=${trigLeft}`,
      );
      const probe = await probeSubmenu(page, '#dd-sub-content', '#dd-sub-trig', 'right-of-trigger');
      assert.equal(probe.placement, 'right-of-trigger', `flipped RTL submenu must open right, got ${JSON.stringify(probe)}`);
      assert.equal(probe.side, 'inline-start', `flipped RTL submenu must be logical inline-start, got ${probe.side}`);
      assert.equal(probe.firstStartingTx, -4, `flipped RTL submenu starting tx must be -4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === -1, `flipped RTL trajectory must head from -, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('consumer side override (physical right) is preserved in RTL', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=local`);
    try {
      await openDropdownSubmenu(page, '#ovr-trig', '#ovr-content');
      const probe = await probeSubmenu(page, '#ovr-sub-content', '#ovr-sub-trig', 'right-of-trigger');
      assert.equal(probe.placement, 'right-of-trigger', `explicit side=right must win in RTL, got ${JSON.stringify(probe)}`);
      assert.equal(probe.side, 'right', `explicit side=right must preserve data-side="right" in RTL, got ${probe.side}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('ContextMenu submenu follows RTL direction', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=local`);
    try {
      await page.locator('#ctx-trig').click({ button: 'right' });
      await waitSettled(page, '#ctx-content');
      const probe = await probeSubmenu(page, '#ctx-sub-content', '#ctx-sub-trig', 'left-of-trigger');
      assert.equal(probe.placement, 'left-of-trigger', `RTL ContextMenu submenu must open left, got ${JSON.stringify(probe)}`);
      assert.equal(probe.firstStartingTx, 4, `RTL ContextMenu submenu starting tx must be +4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === 1, `RTL ContextMenu trajectory must head from +, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('Menubar submenu follows RTL direction', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=local`);
    try {
      await openDropdownSubmenu(page, '#mb-trig', '#mb-content');
      const probe = await probeSubmenu(page, '#mb-sub-content', '#mb-sub-trig', 'left-of-trigger');
      assert.equal(probe.placement, 'left-of-trigger', `RTL Menubar submenu must open left, got ${JSON.stringify(probe)}`);
      assert.equal(probe.firstStartingTx, 4, `RTL Menubar submenu starting tx must be +4, got ${probe.firstStartingTx}`);
      assert.ok(probe.trajectoryTx !== null && Math.sign(probe.trajectoryTx) === 1, `RTL Menubar trajectory must head from +, got ${probe.trajectoryTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('dir="auto" falls through to the root direction (html rtl -> left/+4)', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await openDropdownSubmenu(page, '#auto-trig', '#auto-content');
      const probe = await probeSubmenu(page, '#auto-sub-content', '#auto-sub-trig', 'left-of-trigger');
      assert.equal(probe.placement, 'left-of-trigger', `dir=auto under html rtl must open left, got ${JSON.stringify(probe)}`);
      assert.equal(probe.firstStartingTx, 4, `dir=auto starting tx must be +4, got ${probe.firstStartingTx}`);
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('html rtl + local dir=ltr: local wins, live subtree flip mirrors placement both ways', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=html-local-ltr`);
    try {
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await openDropdownSubmenu(page, '#dd-trig', '#dd-content');
      const before = await probeSubmenu(page, '#dd-sub-content', '#dd-sub-trig', 'right-of-trigger');
      assert.equal(before.placement, 'right-of-trigger', `local ltr must win over html rtl, got ${JSON.stringify(before)}`);
      assert.equal(before.firstStartingTx, -4, `local ltr starting tx must be -4, got ${before.firstStartingTx}`);

      await page.evaluate(() => document.getElementById('local-host')?.setAttribute('dir', 'rtl'));
      await waitPlacement(page, '#dd-sub-content', '#dd-sub-trig', 'left-of-trigger');
      const flippedGeom = await readGeom(page, '#dd-sub-content', '#dd-sub-trig');
      assert.ok(flippedGeom);
      assert.equal(placementOf(flippedGeom), 'left-of-trigger', 'live local rtl flip must mirror submenu left');
      assert.equal(flippedGeom.side, 'inline-end', `live flipped submenu must be logical inline-end, got ${flippedGeom.side}`);

      await page.evaluate(() => document.getElementById('local-host')?.setAttribute('dir', 'ltr'));
      await waitPlacement(page, '#dd-sub-content', '#dd-sub-trig', 'right-of-trigger');
      const restoredGeom = await readGeom(page, '#dd-sub-content', '#dd-sub-trig');
      assert.ok(restoredGeom);
      assert.equal(placementOf(restoredGeom), 'right-of-trigger', 'live flip back to ltr must mirror submenu right');
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  async function assertPopupDirScope(page: Page, contentSel: string, trigSel: string, expectedDirection: string) {
    await waitSettled(page, contentSel);
    const info = await page.evaluate(
      ({ content, trig }) => {
        const el = document.querySelector<HTMLElement>(content);
        const t = document.querySelector<HTMLElement>(trig);
        if (!el || !t) return null;
        const cr = el.getBoundingClientRect();
        const tr = t.getBoundingClientRect();
        return {
          dirAttr: el.getAttribute('dir'),
          computedDirection: getComputedStyle(el).direction,
          belowTrigger: cr.top >= tr.bottom - 2,
        };
      },
      { content: contentSel, trig: trigSel },
    );
    assert.ok(info, `${contentSel} must be mounted`);
    assert.equal(info.dirAttr, null, `${contentSel} must not carry a leaked dir attribute, got ${info.dirAttr}`);
    assert.equal(
      info.computedDirection,
      expectedDirection,
      `${contentSel} computed direction must come from the portal scope (${expectedDirection}), got ${info.computedDirection}`,
    );
    assert.ok(info.belowTrigger, `${contentSel} must stay below its trigger`);
  }

  it('TooltipContent dir=auto does not leak onto the popup (scope resolves html rtl)', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await page.locator('#tt-trig').focus();
      await assertPopupDirScope(page, '#tt-content', '#tt-trig', 'rtl');
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('HoverCardContent dir=ltr does not leak onto the popup (explicit dir wins via scope)', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await page.locator('#hc-trig').hover();
      await assertPopupDirScope(page, '#hc-content', '#hc-trig', 'ltr');
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('live html.dir flip mirrors a mounted Drawer side="right" portal', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      const waitDrawerSide = async (side: 'left' | 'right') => {
        await page.waitForFunction(
          (want) => {
            const el = document.querySelector<HTMLElement>('[data-slot="drawer-content"]');
            if (!el || el.getAnimations().length > 0) return false;
            const r = el.getBoundingClientRect();
            return want === 'right' ? r.left > window.innerWidth / 2 : r.right < window.innerWidth / 2;
          },
          side,
          { timeout: 10000 },
        );
      };
      await page.locator('#drw-trig').click();
      await waitDrawerSide('right');
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await waitDrawerSide('left');
      const rtlRect = await page.evaluate(() => {
        const el = document.querySelector<HTMLElement>('[data-slot="drawer-content"]');
        return el ? el.getBoundingClientRect().right : null;
      });
      assert.ok(rtlRect !== null && rtlRect < 600, `live rtl flip must mirror Drawer to the left half, right edge=${rtlRect}`);
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'ltr'));
      await waitDrawerSide('right');
    } finally {
      await page.context().close().catch(() => {});
    }
  });

  it('PopoverContent dir=auto does not leak onto the popup (scope resolves html rtl)', async () => {
    const page = await newPage(browser, `${harness.baseUrl}/?mode=plain`);
    try {
      await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
      await page.locator('#pop-trig').click();
      await assertPopupDirScope(page, '#pop-content', '#pop-trig', 'rtl');
    } finally {
      await page.context().close().catch(() => {});
    }
  });
});
