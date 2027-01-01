import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  AppShell,
  Button,
  FloatingNav,
  FloatingNavLink,
  MonolithProvider,
} from './src/index.ts';

function ShellStage() {
  return (
    <AppShell
      header={
        <FloatingNav
          id="shell-nav"
          layout="split"
          sticky
          brand={<span>Monolith</span>}
          links={
            <>
              <FloatingNavLink href="#docs">Docs</FloatingNavLink>
              <FloatingNavLink href="#lab">Lab</FloatingNavLink>
              <FloatingNavLink href="#tokens">Tokens</FloatingNavLink>
            </>
          }
          actions={<Button size="sm">Start</Button>}
        />
      }
    >
      <div style={{ height: 2200, padding: 24 }}>
        <p>Tall content to test 700px scroll stickiness inside AppShell.</p>
      </div>
    </AppShell>
  );
}

function CollapseStage() {
  return (
    <div style={{ minHeight: 2000, paddingTop: 16 }}>
      <FloatingNav
        id="collapse-nav"
        layout="split"
        sticky
        collapseOnScroll
        scrollThreshold={48}
        brand={<span>Monolith</span>}
        links={
          <>
            <FloatingNavLink id="nav-link-docs" href="#docs">Documentation</FloatingNavLink>
            <FloatingNavLink id="nav-link-lab" href="#lab">Components</FloatingNavLink>
            <FloatingNavLink id="nav-link-tokens" href="#tokens">Tokens</FloatingNavLink>
          </>
        }
        actions={<Button size="sm">Start</Button>}
      />
      <div style={{ height: 1800 }} />
    </div>
  );
}

function NarrowGermanStage() {
  return (
    <div style={{ minHeight: 1000, paddingTop: 12 }}>
      <FloatingNav
        id="german-nav"
        layout="split"
        sticky={false}
        brand={<span>Monolith Designsystem</span>}
        links={
          <>
            <FloatingNavLink href="#arch">Komponentenarchitektur und Gestaltungssystem</FloatingNavLink>
            <FloatingNavLink href="#a11y">Barrierefreiheitsrichtlinien</FloatingNavLink>
            <FloatingNavLink href="#lab">Lab</FloatingNavLink>
          </>
        }
        actions={<Button id="cta-starten" size="sm">Jetzt starten</Button>}
      />
    </div>
  );
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') ?? 'shell';
  return (
    <MonolithProvider theme="dark" density="editorial">
      {stage === 'collapse' ? (
        <CollapseStage />
      ) : stage === 'german' ? (
        <NarrowGermanStage />
      ) : (
        <ShellStage />
      )}
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

describe('AppShell & FloatingNav layout and focus', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'app-shell-and-floating-nav-harness.tsx' }),
      Promise.resolve(readTestCss()),
    ]);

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
        `<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('SHELL-01: sticky FloatingNav inside AppShell header stays pinned and visible across 700px scroll', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=shell`, { waitUntil: 'load' });
      await page.locator('#shell-nav').waitFor({ state: 'visible' });

      await page.evaluate(() => window.scrollTo(0, 700));
      await page.waitForTimeout(150);

      const pos = await page.evaluate(() => {
        const nav = document.getElementById('shell-nav')!;
        const rect = nav.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, height: rect.height };
      });
      assert.ok(
        pos.top >= 0 && pos.top <= 32 && pos.bottom > 0,
        `Sticky FloatingNav inside AppShell header must remain visible at top after 700px scroll, got ${JSON.stringify(pos)}`,
      );
    } finally {
      await context.close();
    }
  });

  it('NAV-C1 & NAV-C2: scroll collapse animates visibly without instant visibility:hidden, and re-expansion has immediate overflow:visible without clipping focus ring', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=collapse`, { waitUntil: 'load' });
      await page.locator('#nav-link-docs').waitFor({ state: 'visible' });
      await page.waitForFunction(() => {
        const link = document.getElementById('nav-link-docs');
        const slot = link?.closest('nav')?.parentElement?.parentElement;
        return Boolean(slot && getComputedStyle(slot).transitionProperty.includes('width'));
      }, undefined, { timeout: 2000 });

      // 1. NAV-C1: Scroll past threshold (48u) and sample visibility as collapse begins
      await page.evaluate(() => window.scrollTo(0, 120));
      const midCollapse = await page.waitForFunction(() => {
        const link = document.getElementById('nav-link-docs');
        const slot = link?.closest('nav')?.parentElement?.parentElement;
        if (!slot || slot.getAttribute('aria-hidden') !== 'true') return null;
        const slotCs = getComputedStyle(slot);
        return {
          visibility: slotCs.visibility,
          width: slot.getBoundingClientRect().width,
        };
      }, undefined, { timeout: 2000 }).then((h) => h.jsonValue());
      assert.ok(midCollapse, 'NAV-C1: midCollapse sample must resolve');
      assert.equal(
        midCollapse.visibility,
        'visible',
        `NAV-C1: CollapsibleSlot must stay visible mid-collapse instead of hiding instantly, got ${JSON.stringify(midCollapse)}`,
      );

      // Wait for collapse transition to settle cleanly (bounded timeout catches stuck transitions)
      await page.waitForFunction(() => {
        const link = document.getElementById('nav-link-docs');
        const slot = link?.closest('nav')?.parentElement?.parentElement;
        if (!slot) return false;
        return Math.round(slot.getBoundingClientRect().width) === 0 && getComputedStyle(slot).visibility === 'hidden';
      }, undefined, { timeout: 2000 });
      const settledCollapse = await page.evaluate(() => {
        const link = document.getElementById('nav-link-docs')!;
        const slot = link.closest('nav')!.parentElement!.parentElement!;
        return {
          visibility: getComputedStyle(slot).visibility,
          width: Math.round(slot.getBoundingClientRect().width),
        };
      });
      assert.equal(settledCollapse.width, 0, 'Collapsed slot width should settle at 0px');
      assert.equal(settledCollapse.visibility, 'hidden', 'Collapsed slot should hide after collapse finishes');

      // 2. NAV-C2: Re-expand and check overflow: visible immediately (no 240ms hidden overflow clip)
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => {
        const link = document.getElementById('nav-link-docs');
        const slot = link?.closest('nav')?.parentElement?.parentElement;
        return Boolean(slot && slot.getAttribute('aria-hidden') !== 'true');
      }, undefined, { timeout: 2000 });

      const onExpand = await page.evaluate(() => {
        const link = document.getElementById('nav-link-docs')!;
        const slot = link.closest('nav')!.parentElement!.parentElement!;
        return {
          overflow: getComputedStyle(slot).overflow,
        };
      });
      assert.equal(
        onExpand.overflow,
        'visible',
        `NAV-C2: Re-expanded CollapsibleSlot must expose overflow: visible immediately so left focus ring is never clipped, got ${onExpand.overflow}`,
      );

      // 3. Verify reduced-motion settles collapse immediately with overflow: visible on expand
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.evaluate(() => window.scrollTo(0, 120));
      await page.waitForFunction(() => {
        const link = document.getElementById('nav-link-docs');
        const slot = link?.closest('nav')?.parentElement?.parentElement;
        return Boolean(slot && slot.getAttribute('aria-hidden') === 'true');
      }, undefined, { timeout: 2000 });
      const reducedCollapsed = await page.evaluate(() => {
        const link = document.getElementById('nav-link-docs')!;
        const slot = link.closest('nav')!.parentElement!.parentElement!;
        return {
          visibility: getComputedStyle(slot).visibility,
          width: Math.round(slot.getBoundingClientRect().width),
        };
      });
      assert.equal(reducedCollapsed.width, 0);
      assert.equal(reducedCollapsed.visibility, 'hidden');

      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForFunction(() => {
        const link = document.getElementById('nav-link-docs');
        const slot = link?.closest('nav')?.parentElement?.parentElement;
        return Boolean(slot && slot.getAttribute('aria-hidden') !== 'true');
      }, undefined, { timeout: 2000 });
      const reducedExpandedOverflow = await page.evaluate(() => {
        const link = document.getElementById('nav-link-docs')!;
        const slot = link.closest('nav')!.parentElement!.parentElement!;
        return getComputedStyle(slot).overflow;
      });
      assert.equal(reducedExpandedOverflow, 'visible');
    } finally {
      await context.close();
    }
  });

  it('NAV-03 & NAV-06: widening viewport from mobile menu moves focus to matching desktop link (not BODY), and scrim click restores focus to toggle button', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 700 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=shell`, { waitUntil: 'load' });
      const trigger = page.locator('button[aria-label="Toggle navigation menu"]');
      await trigger.waitFor({ state: 'visible' });

      // 1. NAV-06: Open menu, click scrim outside dialog -> focus returns to trigger button
      await trigger.click();
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(120);

      // Click exposed scrim corner at (4, 4) inside inset-4 margin
      await page.mouse.click(4, 4);
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'hidden' });
      await page.waitForTimeout(60);

      const afterScrim = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        ariaLabel: document.activeElement?.getAttribute('aria-label') ?? null,
      }));
      assert.equal(
        afterScrim.ariaLabel,
        'Toggle navigation menu',
        `NAV-06: Scrim click must return focus to menu toggle button, got ${JSON.stringify(afterScrim)}`,
      );

      // 2. NAV-03: Open menu, focus #lab link, widen viewport to 1280 -> focus transfers to desktop #lab link
      await trigger.click();
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(120);
      await page.locator('[data-slot="floating-nav-menu"] a[href="#lab"]').focus();

      await page.setViewportSize({ width: 1280, height: 700 });
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'hidden' });
      await page.waitForTimeout(120);

      const afterWiden = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        href: document.activeElement?.getAttribute('href') ?? null,
        inBar: Boolean(document.activeElement?.closest('#shell-nav')),
      }));
      assert.notEqual(afterWiden.tag, 'BODY', 'NAV-03: Focus must not drop to BODY when menu closes on widen');
      assert.equal(afterWiden.href, '#lab', `NAV-03: Focus must transfer to matching desktop #lab link, got ${JSON.stringify(afterWiden)}`);
      assert.equal(afterWiden.inBar, true, 'Focused #lab link must be inside desktop FloatingNav bar');
    } finally {
      await context.close();
    }
  });

  it('NAV-04 & NAV-05: at 360px with long German brand & CTA, islands stay on 1 single row and mobile menu wraps long links without horizontal overflow', async () => {
    const context = await browser.newContext({ viewport: { width: 360, height: 700 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=german`, { waitUntil: 'load' });
      await page.locator('#german-nav').waitFor({ state: 'visible' });
      await page.waitForTimeout(120);

      // 1. NAV-04: Single row islands & zero horizontal page overflow
      const barMetrics = await page.evaluate(() => {
        const nav = document.getElementById('german-nav')!;
        const islands = [...nav.children].map((c) => c.getBoundingClientRect());
        return {
          navHeight: Math.round(nav.getBoundingClientRect().height * 10) / 10,
          islandTops: islands.map((r) => Math.round(r.top)),
          docScrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
        };
      });
      assert.equal(
        new Set(barMetrics.islandTops).size,
        1,
        `NAV-04: Leading and trailing islands must stay on 1 row at 360px, got tops=${JSON.stringify(barMetrics.islandTops)}`,
      );
      assert.ok(
        barMetrics.navHeight < 70,
        `NAV-04: Split FloatingNav height at 360px must stay single-row (<70px), got ${barMetrics.navHeight}px`,
      );
      assert.ok(
        barMetrics.docScrollW <= barMetrics.clientW,
        `NAV-04: Page must not overflow 360px horizontally (${barMetrics.docScrollW} > ${barMetrics.clientW})`,
      );

      // 2. NAV-05: Open fullscreen mobile menu and check long German link wrapping + zero horizontal overflow + folded CTA accessible
      await page.locator('button[aria-label="Toggle navigation menu"]').click();
      await page.locator('[data-slot="floating-nav-menu"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(120);

      const menuMetrics = await page.evaluate(() => {
        const dialog = document.querySelector<HTMLElement>('[data-slot="floating-nav-menu"]')!;
        const firstLink = dialog.querySelector<HTMLElement>('a[data-slot="floating-nav-link"]')!;
        const cta = dialog.querySelector<HTMLElement>('#cta-starten');
        return {
          scrollW: dialog.scrollWidth,
          clientW: dialog.clientWidth,
          whiteSpace: getComputedStyle(firstLink).whiteSpace,
          ctaVisible: Boolean(cta && cta.getBoundingClientRect().width > 0),
        };
      });
      assert.ok(
        menuMetrics.scrollW <= menuMetrics.clientW,
        `NAV-05: Mobile menu dialog must not overflow horizontally (${menuMetrics.scrollW} > ${menuMetrics.clientW})`,
      );
      assert.notEqual(
        menuMetrics.whiteSpace,
        'nowrap',
        'NAV-05: Mobile menu links must allow wrapping instead of whitespace-nowrap',
      );
      assert.equal(menuMetrics.ctaVisible, true, 'NAV-04: Folded CTA must remain accessible inside mobile menu');
    } finally {
      await context.close();
    }
  });
});
