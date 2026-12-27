import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

// REG-01: consumer `style` (object or `(state) => ...` function) padding on popup
// content must never be overwritten by the shell converge pass. Shells now apply
// their default padding through the `--monolith-popup-pad*` custom properties
// consumed by a components-layer class, so consumer inline padding (shorthand,
// longhand, calc(), var()) and padding utilities win by cascade untouched.
const HARNESS_TSX = `
import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  HoverCard,
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarTrigger,
  HoverCardContent,
  HoverCardTrigger,
  MonolithProvider,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './src/index.ts';

const twoItems = (
  <>
    <DropdownMenuItem>Alpha</DropdownMenuItem>
    <DropdownMenuItem>Beta</DropdownMenuItem>
  </>
);

function DynamicPadMenu() {
  const [pad, setPad] = useState(24);
  (window as any).__setPad = (next: number) => setPad(next);
  const children = useMemo(() => twoItems, []);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger id="trig-dddyn">DynMenu</DropdownMenuTrigger>
      <DropdownMenuContent id="pop-dddyn" style={() => ({ padding: pad })}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function StyleMenu({ id, label, style, className }: { id: string; label: string; style?: any; className?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger id={'trig-' + id}>{label}</DropdownMenuTrigger>
      <DropdownMenuContent id={'pop-' + id} style={style} className={className}>
        {twoItems}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Stage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <style>{':root{--test-pad:18px 12px}'}</style>
      <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 640 }}>
        <StyleMenu id="ddplain" label="PlainMenu" />
        <StyleMenu id="ddobj" label="ObjMenu" style={{ padding: 24 }} />
        <StyleMenu id="ddfn" label="FnMenu" style={() => ({ padding: 24 })} />
        <StyleMenu
          id="ddfnstate"
          label="FnStateMenu"
          style={(state: any) => {
            (window as any).__ddState = state;
            return { padding: 24 };
          }}
        />
        <StyleMenu id="ddobjpart" label="ObjPartialMenu" style={{ paddingTop: 30 }} />
        <StyleMenu id="ddfnpart" label="FnPartialMenu" style={() => ({ paddingTop: 30 })} />
        <StyleMenu id="ddfnnopad" label="FnNoPadMenu" style={() => ({ color: 'inherit' })} />
        <StyleMenu id="ddcalc" label="CalcMenu" style={() => ({ padding: 'calc(8px + 10px)' })} />
        <StyleMenu id="ddvar" label="VarMenu" style={() => ({ padding: 'var(--test-pad)' })} />
        <StyleMenu id="ddclszero" label="ClsZeroMenu" className="p-0" />
        <StyleMenu id="ddclspx" label="ClsPxMenu" className="px-4" />
        <DynamicPadMenu />

        <ContextMenu>
          <ContextMenuTrigger id="trig-ctxfn" className="border px-4 py-2">CtxFn</ContextMenuTrigger>
          <ContextMenuContent id="pop-ctxfn" style={() => ({ padding: 24 })}>
            <ContextMenuItem>Alpha</ContextMenuItem>
            <ContextMenuItem>Beta</ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>

        <HoverCard>
          <HoverCardTrigger id="trig-hcfn" render={<Button variant="secondary" />}>HoverFn</HoverCardTrigger>
          <HoverCardContent id="pop-hcfn" style={() => ({ padding: 24 })}>Hover card body copy here.</HoverCardContent>
        </HoverCard>

        <TooltipProvider delay={0}>
          <Tooltip>
            <TooltipTrigger id="trig-ttfn" render={<Button variant="secondary" />}>TipFn</TooltipTrigger>
            <TooltipContent id="pop-ttfn" style={() => ({ padding: 24 })}>Tooltip body copy here.</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <Menubar>
          <MenubarMenu>
            <MenubarTrigger id="trig-mbplain">MbPlain</MenubarTrigger>
            <MenubarContent id="pop-mbplain">
              <MenubarItem>Alpha</MenubarItem>
              <MenubarItem>Beta</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>

        <Menubar>
          <MenubarMenu>
            <MenubarTrigger id="trig-mbobj">MbObj</MenubarTrigger>
            <MenubarContent id="pop-mbobj" style={{ padding: 24 }}>
              <MenubarItem>Alpha</MenubarItem>
              <MenubarItem>Beta</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>

        <Menubar>
          <MenubarMenu>
            <MenubarTrigger id="trig-mbclszero">MbClsZero</MenubarTrigger>
            <MenubarContent id="pop-mbclszero" className="p-0">
              <MenubarItem>Alpha</MenubarItem>
              <MenubarItem>Beta</MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>

        <div style={{ width: 260 }}>
          <Select defaultValue="a">
            <SelectTrigger id="trig-selobj" aria-label="Sel Obj"><SelectValue /></SelectTrigger>
            <SelectContent id="pop-selobj" style={{ padding: 24 }}>
              <SelectItem value="a">Alpha</SelectItem>
              <SelectItem value="b">Beta</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div style={{ width: 260 }}>
          <Select defaultValue="a">
            <SelectTrigger id="trig-selfn" aria-label="Sel Fn"><SelectValue /></SelectTrigger>
            <SelectContent id="pop-selfn" style={() => ({ padding: 24 })}>
              <SelectItem value="a">Alpha</SelectItem>
              <SelectItem value="b">Beta</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(React.createElement(Stage));
`;

let harness: MountedHarness | undefined;
let browser: Browser | undefined;

type OpenMode = 'click' | 'right' | 'hover' | 'focus';

/** Resolves once the popup is mounted, its enter transition is done, and its layout is stable for 3 consecutive frames. */
async function waitSettled(page: Page, popup: string) {
  await page.waitForSelector(popup, { state: 'visible', timeout: 5000 });
  await page.evaluate((sel: string) => new Promise<void>((resolve, reject) => {
    let stable = 0;
    let last = '';
    const fallback = setTimeout(
      () => reject(new Error(`waitSettled: ${sel} did not stabilize within 3000ms (stableFrames=${stable}, last=${last || 'never-visible'})`)),
      3000,
    );
    const tick = () => {
      const el = document.querySelector<HTMLElement>(sel);
      if (el && !el.hasAttribute('data-starting-style')) {
        const cs = getComputedStyle(el);
        const key = [el.offsetWidth, el.offsetHeight, cs.paddingTop, cs.paddingLeft, cs.translate].join('|');
        stable = key === last ? stable + 1 : 0;
        last = key;
        if (stable >= 3) {
          clearTimeout(fallback);
          resolve();
          return;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), popup);
}

async function openSettled(page: Page, trigger: string, popup: string, mode: OpenMode = 'click') {
  if (mode === 'right') await page.click(trigger, { button: 'right' });
  else if (mode === 'hover') await page.locator(trigger).hover();
  else if (mode === 'focus') await page.locator(trigger).focus();
  else await page.click(trigger);
  await waitSettled(page, popup);
}

async function closeSettled(page: Page, popup: string, mode: OpenMode = 'click') {
  if (mode === 'hover') await page.mouse.move(8, 8);
  else await page.keyboard.press('Escape');
  // Closed popups either detach or stay mounted hidden (Base UI Select does the
  // latter); 'hidden' covers both and still throws on timeout.
  await page.waitForSelector(popup, { state: 'hidden', timeout: 5000 });
}

async function computedPadding(page: Page, popup: string) {
  return page.evaluate((sel: string) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) throw new Error(`${sel} not found`);
    const cs = getComputedStyle(el);
    return {
      top: parseFloat(cs.paddingTop),
      left: parseFloat(cs.paddingLeft),
      right: parseFloat(cs.paddingRight),
      bottom: parseFloat(cs.paddingBottom),
      oh: el.offsetHeight,
    };
  }, popup);
}

/** First-visible-frame vs settled layout probe (POP-MOTION-01 discipline). */
async function firstFrameProbe(page: Page, trigger: string, popup: string) {
  await page.evaluate((sel: string) => {
    const w = window as unknown as { __frames: unknown[]; __done: boolean };
    w.__frames = [];
    w.__done = false;
    const tick = () => {
      const el = document.querySelector<HTMLElement>(sel);
      if (el && el.offsetHeight > 0) {
        const cs = getComputedStyle(el);
        w.__frames.push({
          oh: el.offsetHeight,
          ow: el.offsetWidth,
          pt: parseFloat(cs.paddingTop) || 0,
          pl: parseFloat(cs.paddingLeft) || 0,
        });
      }
      if (!w.__done) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, popup);
  await page.click(trigger);
  await waitSettled(page, popup);
  const frames = await page.evaluate(() => {
    const w = window as unknown as { __frames: Array<{ oh: number; ow: number; pt: number; pl: number }>; __done: boolean };
    w.__done = true;
    return w.__frames;
  });
  assert.ok(frames.length > 5, `${popup}: expected sampled frames, got ${frames.length}`);
  const first = frames[0]!;
  for (const f of frames) {
    assert.equal(f.oh, first.oh, `${popup}: height stepped after first frame (${first.oh} -> ${f.oh})`);
    assert.equal(f.ow, first.ow, `${popup}: width stepped after first frame (${first.ow} -> ${f.ow})`);
    assert.equal(f.pt, first.pt, `${popup}: paddingTop stepped after first frame (${first.pt} -> ${f.pt})`);
    assert.equal(f.pl, first.pl, `${popup}: paddingLeft stepped after first frame (${first.pl} -> ${f.pl})`);
  }
  return first;
}

describe('Popup function-style parity', { concurrency: 3 }, () => {
  before(async () => {
    harness = await mountHarness(HARNESS_TSX);
    browser = await acquireBrowser();
  });

  after(async () => {
    try {
      await browser?.close();
    } finally {
      await harness?.close();
    }
  });

  async function withPage(run: (page: Page) => Promise<void>) {
    const ctx = await browser!.newContext({ viewport: { width: 900, height: 800 } });
    try {
      const page = await ctx.newPage();
      await page.goto(harness!.baseUrl);
      await page.waitForSelector('#trig-ddplain');
      await run(page);
    } finally {
      await ctx.close();
    }
  }

  it('object and function padding match from frame 0 (DropdownMenu)', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-ddobj', '#pop-ddobj');
      const obj = await computedPadding(page, '#pop-ddobj');
      assert.equal(obj.top, 24, `object paddingTop=${obj.top}`);
      await closeSettled(page, '#pop-ddobj');

      const first = await firstFrameProbe(page, '#trig-ddfn', '#pop-ddfn');
      assert.equal(first.pt, 24, `function paddingTop at first frame=${first.pt}, expected 24`);
      assert.equal(first.pl, 24, `function paddingLeft at first frame=${first.pl}, expected 24`);
      const fn = await computedPadding(page, '#pop-ddfn');
      assert.equal(fn.top, 24, `function paddingTop settled=${fn.top}, expected 24`);
      assert.equal(fn.oh, obj.oh, `function height=${fn.oh}, expected object ${obj.oh}`);
      await closeSettled(page, '#pop-ddfn');
    });
  });

  it('function style receives the real Base UI state argument', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-ddfnstate', '#pop-ddfnstate');
      const state = await page.evaluate(() => (window as unknown as { __ddState?: Record<string, unknown> }).__ddState);
      assert.ok(state && typeof state === 'object', 'style function state was not captured');
      assert.equal(state!.side, 'bottom', `state.side=${String(state!.side)}`);
      assert.ok('transitionStatus' in state!, 'state.transitionStatus missing');
      assert.equal((await computedPadding(page, '#pop-ddfnstate')).top, 24);
      await closeSettled(page, '#pop-ddfnstate');
    });
  });

  it('partial padding: function matches object on every side', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-ddobjpart', '#pop-ddobjpart');
      const obj = await computedPadding(page, '#pop-ddobjpart');
      assert.equal(obj.top, 30, `object partial paddingTop=${obj.top}, expected 30`);
      await closeSettled(page, '#pop-ddobjpart');

      await openSettled(page, '#trig-ddfnpart', '#pop-ddfnpart');
      const part = await computedPadding(page, '#pop-ddfnpart');
      assert.equal(part.top, 30, `partial paddingTop=${part.top}, expected 30`);
      assert.equal(part.left, obj.left, `partial paddingLeft=${part.left}, expected object-parity ${obj.left}`);
      assert.equal(part.right, obj.right, `partial paddingRight=${part.right}, expected ${obj.right}`);
      assert.equal(part.bottom, obj.bottom, `partial paddingBottom=${part.bottom}, expected ${obj.bottom}`);
      assert.equal(part.oh, obj.oh, `partial height=${part.oh}, expected object-parity ${obj.oh}`);
      await closeSettled(page, '#pop-ddfnpart');
    });
  });

  it('function style without padding still converges shell padding from frame 0', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-ddplain', '#pop-ddplain');
      const plain = await computedPadding(page, '#pop-ddplain');
      await closeSettled(page, '#pop-ddplain');

      const first = await firstFrameProbe(page, '#trig-ddfnnopad', '#pop-ddfnnopad');
      assert.equal(first.pt, plain.top, `no-pad function first paddingTop=${first.pt}, expected shell ${plain.top}`);
      assert.equal(first.oh, plain.oh, `no-pad function height=${first.oh}, expected shell ${plain.oh}`);
      await closeSettled(page, '#pop-ddfnnopad');
    });
  });

  it('re-render with a new function-style padding while open is honoured', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-dddyn', '#pop-dddyn');
      assert.equal((await computedPadding(page, '#pop-dddyn')).top, 24, 'dynamic initial paddingTop');
      await page.evaluate(() => (window as unknown as { __setPad: (n: number) => void }).__setPad(10));
      await page.waitForFunction(
        (sel: string) => {
          const el = document.querySelector<HTMLElement>(sel);
          return el !== null && parseFloat(getComputedStyle(el).paddingTop) === 10;
        },
        '#pop-dddyn',
        { timeout: 5000 },
      );
      await closeSettled(page, '#pop-dddyn');
    });
  });

  it('object and function padding match (Select)', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-selobj', '#pop-selobj');
      const obj = await computedPadding(page, '#pop-selobj');
      assert.equal(obj.top, 24, `select object paddingTop=${obj.top}`);
      await closeSettled(page, '#pop-selobj');

      await openSettled(page, '#trig-selfn', '#pop-selfn');
      const fn = await computedPadding(page, '#pop-selfn');
      assert.equal(fn.top, 24, `select function paddingTop=${fn.top}, expected 24`);
      assert.equal(fn.oh, obj.oh, `select function height=${fn.oh}, expected object ${obj.oh}`);
      await closeSettled(page, '#pop-selfn');
    });
  });

  it('function padding applies on ContextMenu, HoverCard and Tooltip', async () => {
    await withPage(async (page) => {
      const cases: Array<{ trigger: string; popup: string; mode: OpenMode }> = [
        { trigger: '#trig-ctxfn', popup: '#pop-ctxfn', mode: 'right' },
        { trigger: '#trig-hcfn', popup: '#pop-hcfn', mode: 'hover' },
        { trigger: '#trig-ttfn', popup: '#pop-ttfn', mode: 'focus' },
      ];
      for (const c of cases) {
        await openSettled(page, c.trigger, c.popup, c.mode);
        const pad = await computedPadding(page, c.popup);
        assert.equal(pad.top, 24, `${c.popup} function paddingTop=${pad.top}, expected 24`);
        await closeSettled(page, c.popup, c.mode);
      }
    });
  });

  it('Menubar shell padding: object style wins, className utility wins, plain keeps shell default', async () => {
    await withPage(async (page) => {
      await openSettled(page, '#trig-mbplain', '#pop-mbplain');
      const plain = await computedPadding(page, '#pop-mbplain');
      assert.ok(plain.top > 0, `menubar plain paddingTop=${plain.top}, expected shell default > 0`);
      const shellVar = await page.evaluate((sel: string) => document.querySelector<HTMLElement>(sel)?.style.getPropertyValue('--monolith-popup-pad'), '#pop-mbplain');
      assert.equal(plain.top, parseFloat(shellVar ?? ''), `menubar plain paddingTop=${plain.top} should follow --monolith-popup-pad=${shellVar}`);
      await closeSettled(page, '#pop-mbplain');

      await openSettled(page, '#trig-mbobj', '#pop-mbobj');
      assert.equal((await computedPadding(page, '#pop-mbobj')).top, 24, 'menubar object paddingTop');
      await closeSettled(page, '#pop-mbobj');

      await openSettled(page, '#trig-mbclszero', '#pop-mbclszero');
      assert.equal((await computedPadding(page, '#pop-mbclszero')).top, 0, 'menubar p-0 paddingTop');
      await closeSettled(page, '#pop-mbclszero');
    });
  });

  it('consumer calc()/var() padding and padding utilities win over the shell default', async () => {
    await withPage(async (page) => {
      const cases: Array<{
        trigger: string;
        popup: string;
        top: number;
        left?: number;
      }> = [
        { trigger: '#trig-ddcalc', popup: '#pop-ddcalc', top: 18 },
        { trigger: '#trig-ddvar', popup: '#pop-ddvar', top: 18, left: 12 },
        { trigger: '#trig-ddclszero', popup: '#pop-ddclszero', top: 0 },
      ];
      for (const c of cases) {
        await openSettled(page, c.trigger, c.popup);
        const pad = await computedPadding(page, c.popup);
        assert.equal(pad.top, c.top, `${c.popup} paddingTop=${pad.top}, expected ${c.top}`);
        if (c.left !== undefined) assert.equal(pad.left, c.left, `${c.popup} paddingLeft=${pad.left}, expected ${c.left}`);
        await closeSettled(page, c.popup);
      }

      // Inline-axis utility wins on its axis; the other axis keeps the shell default.
      await openSettled(page, '#trig-ddplain', '#pop-ddplain');
      const shellTop = (await computedPadding(page, '#pop-ddplain')).top;
      await closeSettled(page, '#pop-ddplain');
      await openSettled(page, '#trig-ddclspx', '#pop-ddclspx');
      const px = await computedPadding(page, '#pop-ddclspx');
      assert.equal(px.left, 16, `px-4 paddingLeft=${px.left}, expected 16`);
      assert.equal(px.top, shellTop, `px-4 paddingTop=${px.top}, expected shell ${shellTop}`);
      await closeSettled(page, '#pop-ddclspx');
    });
  });
});
