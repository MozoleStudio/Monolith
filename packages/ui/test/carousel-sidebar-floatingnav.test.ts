import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Carousel controls, Sidebar collapse and FloatingNav fold, measured on the UI kit.
 * Docs: data-media-and-content (Carousel), navigation-and-orientation (Sidebar, Floating Navigation).
 */
const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Badge, Carousel, FloatingNav, FloatingNavLink, MonolithProvider, Sidebar, SidebarHeader, SidebarItem, SidebarSection, SidebarToggle, Text, Toggle, ToggleGroup } from './src/index.ts';
const slides = ['one','two','three'].map((id) => ({ id, label: id, content: <div style={{ padding: 32 }}><Text>Slide {id} has body copy that runs all the way across the slide width and must stay readable.</Text></div> }));
const links = ['Surfaces','Forms','Pickers','Navigation','Overlays','Data','Charts'];
function App() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ width: 'min(100%, 560px)', padding: 24 }}>
        <div id="carousel"><Carousel slides={slides} ariaLabel="demo" /></div>
        <div id="carousel-overlay"><Carousel slides={slides} controlsPlacement="overlay" ariaLabel="overlay" /></div>
      </div>
      <div id="sidebar-host" style={{ display: 'flex', height: 360, width: 420 }}>
        <Sidebar drawerBelow={null} collapsed={collapsed} onCollapsedChange={setCollapsed}
          header={<SidebarHeader heading="Workspace"><SidebarToggle aria-label="Toggle" /></SidebarHeader>}>
          <SidebarSection title="Core">
            <SidebarItem icon={<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" /></svg>} label="Overview" active />
            <SidebarItem icon={<svg width="16" height="16" viewBox="0 0 16 16"><rect width="16" height="16" /></svg>} label="Tokens" badge="85" />
          </SidebarSection>
        </Sidebar>
      </div>
      <div id="nav-host" style={{ minHeight: 300 }}>
        <FloatingNav layout="split" sticky glass navAriaLabel="waves"
          brand={<><Text as="strong">Monolith</Text><Badge variant="accent">85 Components</Badge></>}
          switcher={<ToggleGroup bare size="sm" aria-label="Density" value={['editorial']}><Toggle value="editorial">Editorial</Toggle><Toggle value="dense">Dense</Toggle></ToggleGroup>}
          links={<>{links.map((l) => <FloatingNavLink key={l} href={'#' + l}>{l}</FloatingNavLink>)}</>}
          actions={<ToggleGroup bare size="sm" aria-label="Theme" value={['dark']}><Toggle value="dark">Dark</Toggle><Toggle value="light">Light</Toggle></ToggleGroup>}
        />
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

describe('Carousel controls, Sidebar collapse, FloatingNav fold', () => {
  let browser: Browser;
  let harness: MountedHarness;
  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function open(width = 1280): Promise<{ page: Page; close: () => Promise<void> }> {
    const context = await browser.newContext({ viewport: { width, height: 900 } });
    const page = await context.newPage();
    await page.goto(harness.baseUrl, { waitUntil: 'load' });
    await page.waitForSelector('#sidebar-host [data-slot="sidebar"]');
    await page.waitForTimeout(300);
    return { page, close: () => context.close() };
  }

  it('Carousel bar controls never overlap slide content; overlay stays opt-in', async () => {
    const { page, close } = await open();
    try {
      const r = await page.evaluate(() => {
        const box = (sel: string) => (document.querySelector(sel) as HTMLElement).getBoundingClientRect();
        const slide = box('#carousel [aria-roledescription="slide"]:not([aria-hidden="true"])');
        const prev = box('#carousel [aria-label="Previous slide"]');
        const next = box('#carousel [aria-label="Next slide"]');
        const overlayPrev = box('#carousel-overlay [aria-label="Previous slide"]');
        const overlaySlide = box('#carousel-overlay [aria-roledescription="slide"]:not([aria-hidden="true"])');
        const f = (b: DOMRect) => ({ left: b.left, right: b.right, top: b.top, bottom: b.bottom });
        return { slide: f(slide), prev: f(prev), next: f(next), overlayPrev: f(overlayPrev), overlaySlide: f(overlaySlide) };
      });
      const hit = (a: typeof r.slide, b: typeof r.slide) =>
        a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      assert.equal(hit(r.prev, r.slide), false, 'Previous must sit outside the slide viewport');
      assert.equal(hit(r.next, r.slide), false, 'Next must sit outside the slide viewport');
      assert.equal(hit(r.overlayPrev, r.overlaySlide), true, 'overlay placement floats over the slide');
    } finally {
      await close();
    }
  });

  it('Sidebar icons stay in one column while the rail collapses and expands', async () => {
    const { page, close } = await open();
    try {
      const iconX = () =>
        page.evaluate(() => {
          const icon = document.querySelector('#sidebar-host [data-slot="sidebar-item"] svg') as SVGElement;
          const aside = document.querySelector('#sidebar-host [data-slot="sidebar"]') as HTMLElement;
          const r = icon.getBoundingClientRect();
          return { centre: r.left + r.width / 2, left: r.left, railRight: aside.getBoundingClientRect().right, railLeft: aside.getBoundingClientRect().left };
        });
      const expanded = await iconX();
      await page.evaluate(() => {
        const w = window as unknown as { __x: number[]; __xStop: boolean };
        w.__x = [];
        w.__xStop = false;
        const tick = () => {
          const icon = document.querySelector('#sidebar-host [data-slot="sidebar-item"] svg') as SVGElement | null;
          if (icon) w.__x.push(icon.getBoundingClientRect().left);
          if (!w.__xStop) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.locator('#sidebar-host [data-slot="sidebar-toggle"]').click();
      await page.waitForTimeout(700);
      const collapsed = await iconX();
      const xs = await page.evaluate(() => {
        const w = window as unknown as { __x: number[]; __xStop: boolean };
        w.__xStop = true;
        return w.__x;
      });
      const spread = Math.max(...xs) - Math.min(...xs);
      assert.ok(spread <= 0.5, `icon column moved ${spread}px during the collapse`);
      assert.ok(Math.abs(collapsed.left - expanded.left) <= 0.5, 'icon keeps its x in both widths');
      const railCentre = (collapsed.railLeft + collapsed.railRight) / 2;
      assert.ok(Math.abs(collapsed.centre - railCentre) <= 2, `collapsed icon is ${Math.abs(collapsed.centre - railCentre)}px off the rail centre`);
    } finally {
      await page.evaluate(() => {
        (window as unknown as { __xStop?: boolean }).__xStop = true;
      }).catch(() => {});
      await close();
    }
  });

  it('Sidebar heading stays mounted and the toggle stays inside the rail', async () => {
    const { page, close } = await open();
    try {
      await page.locator('#sidebar-host [data-slot="sidebar-toggle"]').click();
      await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const aside = document.querySelector('#sidebar-host [data-slot="sidebar"]') as HTMLElement;
        const toggle = document.querySelector('#sidebar-host [data-slot="sidebar-toggle"]') as HTMLElement;
        const heading = document.querySelector('#sidebar-host [data-slot="sidebar-heading"]') as HTMLElement | null;
        const a = aside.getBoundingClientRect();
        const t = toggle.getBoundingClientRect();
        return { heading: heading !== null, opacity: heading ? getComputedStyle(heading).opacity : '1', inside: t.left >= a.left && t.right <= a.right };
      });
      assert.equal(r.heading, true);
      assert.equal(r.opacity, '0');
      assert.equal(r.inside, true, 'toggle must stay inside the collapsed rail');
    } finally {
      await close();
    }
  });

  it('FloatingNav folds its links instead of wrapping an island onto a full-width row', async () => {
    for (const width of [1024, 1280, 1366]) {
      const { page, close } = await open(width);
      try {
        const r = await page.evaluate(() => {
          const nav = document.querySelector('[data-slot="floating-nav"]') as HTMLElement;
          const islands = [...nav.children].map((c) => c.getBoundingClientRect());
          const n = nav.getBoundingClientRect();
          return { lefts: islands.map((i) => i.left), rights: islands.map((i) => i.right), navHeight: n.height, navWidth: n.width, tops: islands.map((i) => Math.round(i.top)), widths: islands.map((i) => i.width), heights: islands.map((i) => i.height) };
        });
        assert.ok(new Set(r.tops).size === 1, `islands wrapped onto separate rows at ${width}px: ${r.tops.join(',')}`);
        assert.ok(r.widths.reduce((a, b) => a + b, 0) < r.navWidth, `islands must leave open air between them at ${width}px`);
        assert.ok(r.navHeight <= Math.max(...r.heights) + 1, 'nav is a single row');
        assert.ok(Math.min(...r.lefts) > 0 && width - Math.max(...r.rights) > 0, `islands must not touch the viewport edges at ${width}px`);
      } finally {
        await close();
      }
    }
  });
});
