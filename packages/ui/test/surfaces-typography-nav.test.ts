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
import React from 'react';
import { createRoot } from 'react-dom/client';
import * as UI from './src/index.ts';

const {
  BentoGrid,
  BentoItem,
  Button,
  Card,
  FloatingNav,
  FloatingNavLink,
  Heading,
  MonolithProvider,
  Surface,
  Text,
} = UI;

const TileStripComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).TileStrip;
const TileStripItemComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).TileStripItem;
const FloatingNavGroupComp = (UI as Record<string, React.ComponentType<Record<string, unknown>>>).FloatingNavGroup;

const PILLARS = ['Identity', 'Expression', 'Access', 'Equity', 'Autonomy', 'Human'];

function C2AStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div id="app-shell">
        <FloatingNav
          layout="split"
          brand={<span>Monolith</span>}
          collapsible
          links={
            <>
              <FloatingNavLink href="#home">Home</FloatingNavLink>
              {FloatingNavGroupComp ? (
                <FloatingNavGroupComp id="services" label="Services" href="#services">
                  <FloatingNavLink href="#mobile">Mobile</FloatingNavLink>
                  <FloatingNavLink href="#web">Web</FloatingNavLink>
                  <FloatingNavLink href="#identity">Identity</FloatingNavLink>
                  <FloatingNavLink href="#visual">Visual</FloatingNavLink>
                  <FloatingNavLink href="#ads">Advertising</FloatingNavLink>
                  <FloatingNavLink href="#care">Care</FloatingNavLink>
                </FloatingNavGroupComp>
              ) : null}
              {FloatingNavGroupComp ? (
                <FloatingNavGroupComp id="legal" label="Legal">
                  <FloatingNavLink href="#privacy">Privacy Notice</FloatingNavLink>
                  <FloatingNavLink href="#terms">Terms of Service</FloatingNavLink>
                  <FloatingNavLink href="#cookies">Cookie Policy</FloatingNavLink>
                </FloatingNavGroupComp>
              ) : null}
            </>
          }
          actions={<Button size="sm">Contact</Button>}
          {...({
            menuFooter: (
              <div id="custom-menu-footer">
                <span>+90 555 000 00 00</span>
                <Button size="sm" variant="accent">Write to us</Button>
              </div>
            ),
          } as Record<string, unknown>)}
        />

        <main style={{ paddingTop: '96px' }}>
          {/* 1. Directional Surface corners + overlap */}
          <div id="dark-preceding" style={{ height: '160px', background: 'var(--surface-1)' }} />
          <Surface
            id="surface-top-overlap"
            tier={2}
            padding="md"
            {...({ corners: 'top', overlap: true } as Record<string, unknown>)}
          >
            <div style={{ height: '180px' }}>Top curved overlapping sheet</div>
          </Surface>
          <Surface
            id="surface-bottom"
            tier={2}
            padding="md"
            {...({ corners: 'bottom' } as Record<string, unknown>)}
          >
            <div style={{ height: '140px' }}>Bottom curved sheet</div>
          </Surface>
          <Surface
            id="surface-none"
            tier={2}
            padding="md"
            {...({ corners: 'none' } as Record<string, unknown>)}
          >
            <div style={{ height: '120px' }}>Square section sheet</div>
          </Surface>

          {/* 2. Inline serif italic inheritScale + capTrim */}
          <div style={{ padding: '24px' }}>
            <Heading id="mixed-heading" as="h1" step={6}>
              We shape{' '}
              <Text
                id="inline-serif-em"
                as={'em' as 'span'}
                family="serif"
                {...({ italic: true, inheritScale: true } as Record<string, unknown>)}
              >
                identity
              </Text>{' '}
              that endures.
            </Heading>
            <Text
              id="cap-trim-label"
              variant="label"
              {...({ capTrim: true } as Record<string, unknown>)}
            >
              TR
            </Text>
          </div>

          {/* 3. TileStrip 6-col equal strip + BentoGrid 4-col guard */}
          <div id="strip-host" style={{ padding: '24px' }}>
            {TileStripComp && TileStripItemComp ? (
              <TileStripComp id="pillar-strip" columns={6}>
                {PILLARS.map((label) => (
                  <TileStripItemComp key={label}>{label}</TileStripItemComp>
                ))}
              </TileStripComp>
            ) : (
              <div id="missing-tile-strip">Missing TileStrip</div>
            )}
          </div>

          <div id="bento-guard-host" style={{ padding: '24px' }}>
            <BentoGrid maxColumns={4}>
              {PILLARS.map((label) => (
                <BentoItem key={label}>
                  <Card padding="md">{label}</Card>
                </BentoItem>
              ))}
            </BentoGrid>
          </div>
        </main>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<C2AStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'surfaces-typography-nav-harness.tsx',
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

describe('Directional Surface Sheets, Inline Text/CapTrim, TileStrip, and FloatingNav Menu Groups', () => {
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

  it('Surface supports directional corners (top/bottom/none) and radius-derived negative overlap', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#surface-top-overlap');
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const metrics = await page.evaluate(() => {
        const read = (id: string) => {
          const el = document.getElementById(id)!;
          const cs = getComputedStyle(el);
          return {
            tl: parseFloat(cs.borderTopLeftRadius),
            tr: parseFloat(cs.borderTopRightRadius),
            bl: parseFloat(cs.borderBottomLeftRadius),
            br: parseFloat(cs.borderBottomRightRadius),
            marginTop: parseFloat(cs.marginTop),
            position: cs.position,
            zIndex: cs.zIndex,
          };
        };
        return {
          topOverlap: read('surface-top-overlap'),
          bottom: read('surface-bottom'),
          none: read('surface-none'),
        };
      });

      assert.ok(metrics.topOverlap.tl > 10 && metrics.topOverlap.tr > 10, `corners="top" must round top corners, got ${JSON.stringify(metrics.topOverlap)}`);
      assert.equal(metrics.topOverlap.bl, 0, 'corners="top" must keep bottom-left square');
      assert.equal(metrics.topOverlap.br, 0, 'corners="top" must keep bottom-right square');
      assert.ok(metrics.topOverlap.marginTop < -10, `overlap=true must apply negative marginTop derived from corner radius, got ${metrics.topOverlap.marginTop}`);
      assert.equal(metrics.topOverlap.position, 'relative');
      assert.ok(
        Number(metrics.topOverlap.zIndex) >= 1,
        `overlap=true must elevate z-index above preceding surface, got ${metrics.topOverlap.zIndex}`,
      );

      assert.equal(metrics.bottom.tl, 0, 'corners="bottom" must keep top-left square');
      assert.equal(metrics.bottom.tr, 0, 'corners="bottom" must keep top-right square');
      assert.ok(metrics.bottom.bl > 10 && metrics.bottom.br > 10, 'corners="bottom" must round bottom corners');

      assert.equal(metrics.none.tl, 0);
      assert.equal(metrics.none.tr, 0);
      assert.equal(metrics.none.bl, 0);
      assert.equal(metrics.none.br, 0);
    } finally {
      await context.close();
    }
  });

  it('Text supports inheritScale + italic + as="em" inside Heading and capTrim class', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#mixed-heading');

      const typo = await page.evaluate(() => {
        const h1 = document.getElementById('mixed-heading')!;
        const em = document.getElementById('inline-serif-em')!;
        const cap = document.getElementById('cap-trim-label')!;
        const h1Cs = getComputedStyle(h1);
        const emCs = getComputedStyle(em);
        const capCs = getComputedStyle(cap);
        return {
          tagName: em.tagName,
          h1Size: parseFloat(h1Cs.fontSize),
          emSize: parseFloat(emCs.fontSize),
          emStyle: emCs.fontStyle,
          emFamily: emCs.fontFamily,
          hasCapTrimClass: cap.classList.contains('monolith-cap-trim') || cap.hasAttribute('data-cap-trim'),
          capTextBoxTrim: capCs.getPropertyValue('text-box-trim'),
        };
      });

      assert.equal(typo.tagName, 'EM');
      assert.equal(typo.emStyle, 'italic');
      assert.ok(
        Math.abs(typo.emSize - typo.h1Size) <= typo.h1Size * 0.15,
        `inheritScale Text inside Heading must preserve heading scale (h1=${typo.h1Size}px, em=${typo.emSize}px)`,
      );
      assert.match(typo.emFamily, /serif|Georgia|Cambria|Times/i);
      assert.equal(typo.hasCapTrimClass, true, 'Text capTrim must stamp monolith-cap-trim or data-cap-trim');
      assert.equal(typo.capTextBoxTrim, 'trim-both', 'Text capTrim must resolve text-box-trim: trim-both');
    } finally {
      await context.close();
    }
  });

  it('TileStrip renders 6 equal columns on 1440px desktop and collapses cleanly to 2 columns on 390px mobile without overflow', async () => {
    const desktopCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const desktopPage = await desktopCtx.newPage();
    try {
      await desktopPage.goto(baseUrl, { waitUntil: 'load' });
      await desktopPage.waitForSelector('#pillar-strip[data-slot="tile-strip"]', { timeout: 3000 });
      await desktopPage.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const desktopMetrics = await desktopPage.evaluate(() => {
        const items = [...document.querySelectorAll<HTMLElement>('#pillar-strip [data-slot="tile-strip-item"]')];
        const rects = items.map((el) => el.getBoundingClientRect());
        const distinctRows = new Set(rects.map((r) => Math.round(r.top / 4))).size;
        const widths = rects.map((r) => r.width);
        const radii = items.map((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
        const bentoCards = [...document.querySelectorAll<HTMLElement>('#bento-guard-host [data-slot="bento-item"]')];
        const bentoRow0Count = bentoCards.filter(
          (el) => Math.abs(el.getBoundingClientRect().top - bentoCards[0]!.getBoundingClientRect().top) < 4,
        ).length;
        return {
          count: items.length,
          distinctRows,
          minWidth: Math.min(...widths),
          maxWidth: Math.max(...widths),
          minRadius: Math.min(...radii),
          bentoRow0Count,
        };
      });

      assert.equal(desktopMetrics.count, 6);
      assert.equal(desktopMetrics.distinctRows, 1, 'TileStrip columns=6 must render 1×6 row on 1440px desktop');
      assert.ok(desktopMetrics.maxWidth - desktopMetrics.minWidth <= 2, 'TileStrip items must have equal widths');
      assert.ok(desktopMetrics.minRadius > 4, 'TileStrip items must use hyperbolic superellipse corners');
      assert.ok(desktopMetrics.bentoRow0Count <= 4, `BentoGrid must keep <= 4 columns, got ${desktopMetrics.bentoRow0Count}`);
    } finally {
      await desktopCtx.close();
    }

    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    try {
      await mobilePage.goto(baseUrl, { waitUntil: 'load' });
      await mobilePage.waitForSelector('#pillar-strip[data-slot="tile-strip"]', { timeout: 3000 });
      const mobileMetrics = await mobilePage.evaluate(() => {
        const items = [...document.querySelectorAll<HTMLElement>('#pillar-strip [data-slot="tile-strip-item"]')];
        const rects = items.map((el) => el.getBoundingClientRect());
        const firstRowCount = rects.filter((r) => Math.abs(r.top - rects[0]!.top) < 4).length;
        return {
          firstRowCount,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      assert.equal(mobileMetrics.firstRowCount, 2, 'TileStrip must collapse to 2 columns on 390px mobile');
      assert.equal(mobileMetrics.overflow, 0, 'TileStrip must cause zero horizontal overflow on 390px mobile');
    } finally {
      await mobileCtx.close();
    }
  });

  it('FloatingNav supports mutually exclusive FloatingNavGroup sub-grids, menuFooter, and Escape focus recovery', async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      const menuBtn = page.locator('[data-slot="floating-nav"] button[aria-expanded]').first();
      await menuBtn.click();
      await page.waitForSelector('[data-slot="floating-nav-menu"]');

      // Verify menuFooter renders inside menu dialog
      assert.equal(await page.locator('[data-slot="floating-nav-menu"] #custom-menu-footer').count(), 1);

      // Expand Services group -> aria-expanded=true and shows sub-links
      const servicesBtn = page.locator('[data-slot="floating-nav-menu"] button', { hasText: /Services/i }).first();
      const legalBtn = page.locator('[data-slot="floating-nav-menu"] button', { hasText: /Legal/i }).first();
      await servicesBtn.click();
      assert.equal(await servicesBtn.getAttribute('aria-expanded'), 'true');
      assert.equal(await page.locator('[data-slot="floating-nav-menu"] a', { hasText: 'Mobile' }).isVisible(), true);

      // Expand Legal group -> mutually exclusive: collapses Services and opens Legal
      await legalBtn.click();
      assert.equal(await legalBtn.getAttribute('aria-expanded'), 'true');
      assert.equal(await servicesBtn.getAttribute('aria-expanded'), 'false', 'FloatingNavGroup accordion must be mutually exclusive');
      assert.equal(await page.locator('[data-slot="floating-nav-menu"] a', { hasText: 'Privacy Notice' }).isVisible(), true);

      // Escape closes menu and returns focus to trigger button
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      assert.equal(await page.locator('[data-slot="floating-nav-menu"]').count(), 0);
      const focusedTrigger = await page.evaluate(
        () => document.activeElement?.closest('[data-slot="floating-nav"]')?.querySelector('button[aria-expanded]') === document.activeElement,
      );
      assert.equal(focusedTrigger, true, 'Escape must restore focus to FloatingNav toggle trigger');
    } finally {
      await context.close();
    }
  });
});
