import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import {
  CONTROL_HEIGHTS,
  bentoShellPadding,
  cardPadding,
  cornerRadius,
  innerCornerRadius,
} from '@mozole/monolith-core';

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
  Button,
  CommandPalette,
  ConcentricProvider,
  DensityScope,
  EmptyState,
  FloatingNav,
  FloatingNavLink,
  MonolithProvider,
  ScrollArea,
  Sidebar,
  SidebarItem,
  Surface,
} from './src/index.ts';

function NavStage() {
  return (
    <MonolithProvider theme="dark" density="dense" accent="#007a5e">
      <main style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <FloatingNav
          id="nav-wide"
          layout="split"
          sticky={false}
          compact={false}
          brand={<span>Monolith</span>}
          links={
            <>
              <FloatingNavLink id="nav-wide-link" href="#docs" active>Docs</FloatingNavLink>
              <FloatingNavLink href="#kit">Kit</FloatingNavLink>
            </>
          }
          actions={<Button id="nav-wide-action" size="sm">Inspect</Button>}
        />

        <FloatingNav
          id="nav-compact"
          layout="split"
          sticky={false}
          compact={true}
          brand={<span>Compact</span>}
          links={
            <>
              <FloatingNavLink id="nav-compact-link" href="#docs" active>Docs</FloatingNavLink>
              <FloatingNavLink href="#lab">Lab</FloatingNavLink>
            </>
          }
          actions={<Button id="nav-compact-action" size="sm">Deploy</Button>}
        />

        <DensityScope density="editorial">
          <FloatingNav
            id="nav-scoped-editorial"
            layout="split"
            sticky={false}
            compact={false}
            brand={<span>Scoped</span>}
            links={
              <>
                <FloatingNavLink id="nav-scoped-link" href="#docs" active>Docs</FloatingNavLink>
                <FloatingNavLink href="#kit">Kit</FloatingNavLink>
              </>
            }
            actions={<Button id="nav-scoped-action" size="sm">Inspect</Button>}
          />
        </DensityScope>

        <div id="dense-body-controls">
          <Button id="page-dense-btn" size="sm">Dense page action</Button>
        </div>
      </main>
    </MonolithProvider>
  );
}

function SidebarStage() {
  const navRows = Array.from({ length: 42 }, (_, idx) => (
    <SidebarItem key={idx} active={idx === 0}>
      Chapter {idx + 1} — Mathematical law
    </SidebarItem>
  ));

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '48px' }}>
        <div id="narrow-sidebar-host" style={{ width: '400px', padding: '16px' }}>
          <Sidebar
            drawerBelow={600}
            drawerLabel="Locked navigation"
            {...({ disabled: true } as Record<string, unknown>)}
          >
            <SidebarItem active>Overview</SidebarItem>
            <SidebarItem>Foundations</SidebarItem>
          </Sidebar>
        </div>

        <div
          id="wide-sticky-layout"
          style={{ display: 'flex', alignItems: 'flex-start', width: '1000px', minHeight: '2400px' }}
        >
          <Sidebar
            id="sticky-sidebar"
            drawerBelow={600}
            header={<span>Documentation</span>}
            {...({ sticky: true, stickyTop: '64px' } as Record<string, unknown>)}
          >
            {navRows}
          </Sidebar>
          <div style={{ flex: 1, height: '2400px', padding: '24px' }}>
            <p>Long documentation flow for sticky rail verification.</p>
          </div>
        </div>
      </div>
    </MonolithProvider>
  );
}

function PaletteStage() {
  const [openRich, setOpenRich] = useState(false);
  const [openRender, setOpenRender] = useState(false);
  const items = [
    { id: 'home', label: 'Go to Overview', group: 'Routes' },
    { id: 'tokens', label: 'Inspect Color Tokens', group: 'Routes' },
  ];

  return (
    <MonolithProvider theme="dark" density="editorial">
      <main style={{ padding: '24px', display: 'flex', gap: '16px' }}>
        <Button id="open-rich-palette" onClick={() => setOpenRich(true)}>Open rich empty</Button>
        <Button id="open-render-palette" onClick={() => setOpenRender(true)}>Open render empty</Button>

        <CommandPalette
          items={items}
          open={openRich}
          onOpenChange={setOpenRich}
          enableShortcut={false}
          {...({
            emptyMessage: (
              <EmptyState
                heading="No matching command"
                description="Try searching by component or token name."
              />
            ),
          } as Record<string, unknown>)}
        />

        <CommandPalette
          items={items}
          open={openRender}
          onOpenChange={setOpenRender}
          enableShortcut={false}
          {...({
            renderEmpty: (query: string) => (
              <div data-testid="dynamic-empty">No entries matched &ldquo;{query}&rdquo;</div>
            ),
          } as Record<string, unknown>)}
        />
      </main>
    </MonolithProvider>
  );
}

function ScrollAndSurfaceStage() {
  const rows = Array.from({ length: 30 }, (_, idx) => (
    <p key={idx} style={{ margin: '0 0 12px 0' }}>
      Scrollable specification entry #{idx + 1}
    </p>
  ));

  return (
    <MonolithProvider theme="dark" density="editorial">
      <main style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        <section id="scroll-section" style={{ display: 'flex', gap: '24px', alignItems: 'flex-start' }}>
          <div id="bounded-scroll-num" style={{ width: '320px' }}>
            <ScrollArea
              orientation="vertical"
              {...({ maxHeight: 180 } as Record<string, unknown>)}
            >
              <div>{rows}</div>
            </ScrollArea>
          </div>
          <div id="bounded-scroll-css" style={{ width: '320px' }}>
            <ScrollArea
              orientation="vertical"
              {...({ maxHeight: '12rem' } as Record<string, unknown>)}
            >
              <div>{rows}</div>
            </ScrollArea>
          </div>
        </section>

        <section id="surface-section" style={{ display: 'flex', flexWrap: 'wrap', gap: '24px' }}>
          <Surface id="surf-default" tier={2} bordered style={{ width: '320px', height: '220px' }}>
            <div>Default surface</div>
          </Surface>

          <Surface
            id="surf-shell"
            tier={2}
            bordered
            style={{ width: '320px', height: '220px' }}
            {...({ padding: 'shell' } as Record<string, unknown>)}
          >
            <Surface id="surf-shell-child" tier={3} style={{ width: '100%', height: '160px' }}>
              <div>Tight concentric child</div>
            </Surface>
          </Surface>

          <Surface
            id="surf-md"
            tier={2}
            bordered
            style={{ width: '320px', height: '220px' }}
            {...({ padding: 'md' } as Record<string, unknown>)}
          >
            <div>Medium padded surface</div>
          </Surface>

          <Surface
            id="surf-lg"
            tier={2}
            bordered
            style={{ width: '320px', height: '220px' }}
            {...({ padding: 'lg' } as Record<string, unknown>)}
          >
            <div>Standalone large padded surface</div>
          </Surface>

          <ConcentricProvider outerShortSide={220} accumulatedPadding={8} borderWidth={1}>
            <Surface
              id="surf-lg-nested"
              tier={2}
              bordered
              style={{ width: '320px', height: '220px' }}
              {...({ padding: 'lg' } as Record<string, unknown>)}
            >
              <Surface id="surf-lg-child" tier={3} style={{ width: '100%', height: '120px' }}>
                <div>Spacious free-standing child</div>
              </Surface>
            </Surface>
          </ConcentricProvider>
        </section>
      </main>
    </MonolithProvider>
  );
}

function App() {
  const stage = new URLSearchParams(window.location.search).get('stage') ?? 'nav';
  if (stage === 'sidebar') return <SidebarStage />;
  if (stage === 'palette') return <PaletteStage />;
  if (stage === 'scroll-surface') return <ScrollAndSurfaceStage />;
  return <NavStage />;
}

createRoot(document.getElementById('root')!).render(<App />);
`;

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith Part A3 regressions</title>
  <link rel="stylesheet" href="/styles.css" />
  <style>html, body { margin: 0; padding: 0; background: var(--surface-1); color: var(--ink-primary); }</style>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

async function buildBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'layout-and-composition-apis-harness.tsx',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    jsx: 'automatic',
    alias: {
      '@mozole/monolith-core': coreSrcEntry,
      react: requireFromUi.resolve('react'),
      'react/jsx-runtime': requireFromUi.resolve('react/jsx-runtime'),
      'react/jsx-dev-runtime': requireFromUi.resolve('react/jsx-dev-runtime'),
      'react-dom': dirname(requireFromUi.resolve('react-dom/package.json')),
      'react-dom/client': requireFromUi.resolve('react-dom/client'),
    },
  });
  return built.outputFiles[0].text;
}

let browser: Browser | undefined;
let server: Server | undefined;
let baseUrl = '';
let skipReason: string | undefined;

describe('Layout & Composition APIs', { concurrency: true }, () => {
  before(async () => {
    assert.ok(existsSync(distCssPath), 'dist/styles.css missing — run pnpm run build:packages first');
    const css = readFileSync(distCssPath, 'utf8');
    const js = await buildBundle();

    server = createServer((req, res) => {
      const urlPath = (req.url ?? '/').split('?')[0];
      if (urlPath === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
      if (urlPath === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(js);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(HTML_DOC);
    });

    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}/`;

    try {
      browser = await acquireBrowser();
    } catch (err) {
      skipReason = `Chromium unavailable: ${(err as Error).message.split('\n')[0]}`;
    }
  });

  after(async () => {
    await browser?.close();
    if (server) {
      await new Promise<void>((r) => server!.close(() => r()));
    }
  });

  it('FloatingNav inherits Dense on bar, slotted controls, and fullscreen menu portal while respecting explicit DensityScope', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?stage=nav`, { waitUntil: 'load' });

    const barMetrics = await page.evaluate(() => {
      const navWide = document.querySelector<HTMLElement>('#nav-wide')!;
      const navAction = document.querySelector<HTMLElement>('#nav-wide-action')!;
      const navLink = document.querySelector<HTMLElement>('#nav-wide-link')!;
      const navScoped = document.querySelector<HTMLElement>('#nav-scoped-editorial')!;
      const navScopedAction = document.querySelector<HTMLElement>('#nav-scoped-action')!;
      const navScopedLink = document.querySelector<HTMLElement>('#nav-scoped-link')!;
      const denseBtn = document.querySelector<HTMLElement>('#page-dense-btn')!;
      return {
        docDensity: document.documentElement.getAttribute('data-density'),
        navWideDensity: navWide.getAttribute('data-density'),
        denseBtnHeight: Math.round(denseBtn.getBoundingClientRect().height),
        navActionHeight: Math.round(navAction.getBoundingClientRect().height),
        navLinkHeight: Math.round(navLink.getBoundingClientRect().height),
        navCtrlSmToken: getComputedStyle(navWide).getPropertyValue('--ctrl-sm').trim(),
        navAccentToken: getComputedStyle(navWide).getPropertyValue('--accent').trim().toLowerCase(),
        navScopedDensity: navScoped.getAttribute('data-density'),
        navScopedActionHeight: Math.round(navScopedAction.getBoundingClientRect().height),
        navScopedLinkHeight: Math.round(navScopedLink.getBoundingClientRect().height),
        navScopedCtrlSmToken: getComputedStyle(navScoped).getPropertyValue('--ctrl-sm').trim(),
        navScopedAccentToken: getComputedStyle(navScoped).getPropertyValue('--accent').trim().toLowerCase(),
        filterCount: document.querySelectorAll('#monolith-meniscus-refract').length,
        filterSvgCount: document.querySelectorAll('[data-slot="meniscus-glass-filter"]').length,
      };
    });

    assert.equal(barMetrics.docDensity, 'dense', 'Root provider must stay Dense');
    assert.equal(barMetrics.navWideDensity, 'dense', 'FloatingNav split bar must inherit Dense');
    assert.equal(barMetrics.denseBtnHeight, CONTROL_HEIGHTS.dense.sm, `Page button outside FloatingNav must remain Dense (${CONTROL_HEIGHTS.dense.sm}px)`);
    assert.equal(
      barMetrics.navActionHeight,
      CONTROL_HEIGHTS.dense.sm,
      `Slotted action button inside FloatingNav must inherit Dense (${CONTROL_HEIGHTS.dense.sm}px), got ${barMetrics.navActionHeight}px`,
    );
    assert.equal(
      barMetrics.navLinkHeight,
      CONTROL_HEIGHTS.dense.sm,
      `FloatingNavLink must inherit Dense (${CONTROL_HEIGHTS.dense.sm}px), got ${barMetrics.navLinkHeight}px`,
    );
    assert.equal(
      barMetrics.navCtrlSmToken,
      `${CONTROL_HEIGHTS.dense.sm}px`,
      `FloatingNav CSS --ctrl-sm must resolve to Dense ${CONTROL_HEIGHTS.dense.sm}px, got ${barMetrics.navCtrlSmToken}`,
    );
    assert.equal(barMetrics.navAccentToken, '#007a5e', 'FloatingNav must inherit root custom accent');
    assert.equal(barMetrics.navScopedDensity, 'editorial', 'Explicit DensityScope must override FloatingNav split density to Editorial');
    assert.equal(
      barMetrics.navScopedActionHeight,
      CONTROL_HEIGHTS.editorial.sm,
      `Scoped Editorial action button must lock to Editorial (${CONTROL_HEIGHTS.editorial.sm}px), got ${barMetrics.navScopedActionHeight}px`,
    );
    assert.equal(
      barMetrics.navScopedLinkHeight,
      CONTROL_HEIGHTS.editorial.sm,
      `Scoped Editorial FloatingNavLink must lock to Editorial (${CONTROL_HEIGHTS.editorial.sm}px), got ${barMetrics.navScopedLinkHeight}px`,
    );
    assert.equal(
      barMetrics.navScopedCtrlSmToken,
      `${CONTROL_HEIGHTS.editorial.sm}px`,
      `Scoped Editorial FloatingNav CSS --ctrl-sm must resolve to Editorial ${CONTROL_HEIGHTS.editorial.sm}px, got ${barMetrics.navScopedCtrlSmToken}`,
    );
    assert.equal(barMetrics.navScopedAccentToken, '#007a5e', 'Scoped FloatingNav must inherit root custom accent');
    assert.equal(barMetrics.filterCount, 1, 'Scoping FloatingNav to Editorial must not mount a second MeniscusGlassFilter');
    assert.equal(barMetrics.filterSvgCount, 1, 'Scoping FloatingNav to Editorial must keep a single meniscus-glass-filter SVG');

    // Open compact FloatingNav fullscreen overlay portal and verify Dense density + inherited theme/accent inside portal
    await page.locator('#nav-compact button[aria-expanded]').click();
    const overlay = page.locator('[role="dialog"][aria-modal="true"]');
    await overlay.waitFor({ state: 'visible' });

    const portalMetrics = await page.evaluate(() => {
      const dlg = document.querySelector<HTMLElement>('[role="dialog"][aria-modal="true"]')!;
      const portalWrapper = dlg.closest<HTMLElement>('[data-monolith-portal]')!;
      const portalAction = dlg.querySelector<HTMLElement>('#nav-compact-action')!;
      return {
        portalDensity: portalWrapper.getAttribute('data-density'),
        ctrlSmToken: getComputedStyle(dlg).getPropertyValue('--ctrl-sm').trim(),
        accentToken: getComputedStyle(dlg).getPropertyValue('--accent').trim().toLowerCase(),
        actionHeight: Math.round(portalAction.getBoundingClientRect().height),
        filterCount: document.querySelectorAll('#monolith-meniscus-refract').length,
        filterSvgCount: document.querySelectorAll('[data-slot="meniscus-glass-filter"]').length,
      };
    });

    assert.equal(portalMetrics.portalDensity, 'dense', 'Fullscreen FloatingNav portal wrapper must inherit Dense');
    assert.equal(
      portalMetrics.ctrlSmToken,
      `${CONTROL_HEIGHTS.dense.sm}px`,
      `Fullscreen FloatingNav portal CSS --ctrl-sm must resolve to Dense ${CONTROL_HEIGHTS.dense.sm}px, got ${portalMetrics.ctrlSmToken}`,
    );
    assert.equal(
      portalMetrics.actionHeight,
      CONTROL_HEIGHTS.dense.sm,
      `Action control inside FloatingNav portal must inherit Dense ${CONTROL_HEIGHTS.dense.sm}px, got ${portalMetrics.actionHeight}px`,
    );
    assert.equal(portalMetrics.accentToken, '#007a5e', 'Fullscreen FloatingNav portal must inherit root custom accent');
    assert.equal(portalMetrics.filterCount, 1, 'Opening FloatingNav portal must keep singleton MeniscusGlassFilter');
    assert.equal(portalMetrics.filterSvgCount, 1, 'Opening FloatingNav portal must keep a single meniscus-glass-filter SVG');

    await page.close();
  });

  it('Sidebar supports sticky viewport-bounded rail mode and disabled narrow drawer trigger', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?stage=sidebar`, { waitUntil: 'load' });
    await page.waitForTimeout(120);

    // Narrow host: disabled drawer trigger must stay disabled and never open drawer
    const narrowState = await page.evaluate(() => {
      const btn = document.querySelector<HTMLButtonElement>('#narrow-sidebar-host [data-slot="sidebar-trigger"]');
      return {
        found: Boolean(btn),
        disabled: Boolean(btn?.disabled || btn?.getAttribute('aria-disabled') === 'true'),
      };
    });
    assert.equal(narrowState.found, true, 'Narrow Sidebar must render its drawer trigger');
    assert.equal(narrowState.disabled, true, 'Disabled narrow Sidebar must disable its drawer trigger');

    await page.locator('#narrow-sidebar-host [data-slot="sidebar-trigger"]').click({ force: true });
    await page.waitForTimeout(120);
    assert.equal(
      await page.locator('[data-slot="drawer-content"]').count(),
      0,
      'Clicking disabled narrow Sidebar trigger must not open the drawer',
    );

    // Wide host: sticky Sidebar must pin at top=64px with bounded viewport height and internal vertical scroll
    const wideInitial = await page.evaluate(() => {
      const aside = document.querySelector<HTMLElement>('#sticky-sidebar')!;
      const cs = getComputedStyle(aside);
      const scroller = aside.querySelector<HTMLElement>('.overflow-y-auto') ?? aside;
      return {
        position: cs.position,
        top: cs.top,
        asideHeight: Math.round(aside.getBoundingClientRect().height),
        scrollerClientHeight: scroller.clientHeight,
        scrollerScrollHeight: scroller.scrollHeight,
      };
    });

    assert.equal(wideInitial.position, 'sticky', `Sticky Sidebar must use position: sticky, got ${wideInitial.position}`);
    assert.equal(wideInitial.top, '64px', `Sticky Sidebar must honor stickyTop="64px", got ${wideInitial.top}`);
    assert.ok(
      wideInitial.asideHeight <= 800 - 64 + 2,
      `Sticky Sidebar must bound its height to the viewport (${800 - 64}px), got ${wideInitial.asideHeight}px`,
    );
    assert.ok(
      wideInitial.scrollerScrollHeight > wideInitial.scrollerClientHeight + 100,
      `Sticky Sidebar inner list must overflow and scroll internally (scrollHeight=${wideInitial.scrollerScrollHeight}, clientHeight=${wideInitial.scrollerClientHeight})`,
    );

    await page.evaluate(() => window.scrollTo(0, 700));
    await page.waitForTimeout(80);
    const pinnedTop = await page.evaluate(() => Math.round(document.querySelector('#sticky-sidebar')!.getBoundingClientRect().top));
    assert.ok(
      Math.abs(pinnedTop - 64) <= 2,
      `After scrolling 700px, sticky Sidebar must remain pinned at 64px, got ${pinnedTop}px`,
    );

    await page.close();
  });

  it('CommandPalette supports rich ReactNode emptyMessage and dynamic renderEmpty(query)', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?stage=palette`, { waitUntil: 'load' });

    // Rich ReactNode emptyMessage (<EmptyState />)
    await page.locator('#open-rich-palette').click();
    const input = page.locator('[data-slot="command-palette"] input[role="combobox"]');
    await input.waitFor({ state: 'visible' });
    await input.fill('zzzzzz');

    const richEmpty = page.locator('[data-slot="command-palette"] [data-slot="empty-state"]');
    await richEmpty.waitFor({ state: 'visible' });
    assert.ok(
      (await richEmpty.textContent())?.includes('No matching command'),
      'CommandPalette must render ReactNode emptyMessage (<EmptyState />)',
    );

    await page.keyboard.press('Escape');
    await input.waitFor({ state: 'detached' });

    // Dynamic renderEmpty(query)
    await page.locator('#open-render-palette').click();
    const input2 = page.locator('[data-slot="command-palette"] input[role="combobox"]');
    await input2.waitFor({ state: 'visible' });
    await input2.fill('superellipse');
    await page.waitForTimeout(120);

    const dynEmpty = page.locator('[data-testid="dynamic-empty"]');
    assert.equal(await dynEmpty.count(), 1, 'CommandPalette must render dynamic renderEmpty(query) when provided');
    const dynText = (await dynEmpty.textContent()) ?? '';
    assert.ok(
      dynText.includes('superellipse'),
      `CommandPalette renderEmpty(query) must receive the live unmatched query, got "${dynText}"`,
    );

    await page.close();
  });

  it('ScrollArea constrains vertical viewport height when maxHeight is supplied', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?stage=scroll-surface`, { waitUntil: 'load' });

    const scrollStats = await page.evaluate(() => {
      const inspect = (id: string) => {
        const root = document.querySelector<HTMLElement>(`#${id} [data-slot="scroll-area"]`)!;
        // Base UI ScrollArea.Viewport is the first child element inside Root
        const viewport = root.firstElementChild as HTMLElement;
        viewport.scrollTop = 120;
        return {
          rootHeight: Math.round(root.getBoundingClientRect().height),
          clientHeight: viewport.clientHeight,
          scrollHeight: viewport.scrollHeight,
          scrollTopAfter: viewport.scrollTop,
        };
      };
      return {
        num: inspect('bounded-scroll-num'),
        css: inspect('bounded-scroll-css'),
      };
    });

    assert.ok(
      scrollStats.num.rootHeight <= 181,
      `Numeric maxHeight={180} must bound ScrollArea root to <=180px, got ${scrollStats.num.rootHeight}px`,
    );
    assert.ok(
      scrollStats.num.scrollHeight > scrollStats.num.clientHeight + 100,
      `Numeric maxHeight ScrollArea must overflow vertically (scrollHeight=${scrollStats.num.scrollHeight}, clientHeight=${scrollStats.num.clientHeight})`,
    );
    assert.ok(
      scrollStats.num.scrollTopAfter >= 100,
      `Numeric maxHeight ScrollArea viewport must scroll vertically, got scrollTop=${scrollStats.num.scrollTopAfter}`,
    );

    assert.ok(
      scrollStats.css.rootHeight <= 200,
      `String maxHeight="12rem" must bound ScrollArea root height, got ${scrollStats.css.rootHeight}px`,
    );
    assert.ok(
      scrollStats.css.scrollHeight > scrollStats.css.clientHeight + 100,
      `String maxHeight ScrollArea must overflow vertically (scrollHeight=${scrollStats.css.scrollHeight}, clientHeight=${scrollStats.css.clientHeight})`,
    );

    await page.close();
  });

  it('Surface applies mathematical padding presets and propagates concentric radius when padded', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`${baseUrl}?stage=scroll-surface`, { waitUntil: 'load' });
    await page.waitForTimeout(120);

    const metrics = await page.evaluate(() => {
      const read = (id: string) => {
        const el = document.querySelector<HTMLElement>(`#${id}`)!;
        const cs = getComputedStyle(el);
        return {
          padTop: parseFloat(cs.paddingTop),
          r: parseFloat(cs.getPropertyValue('--r')),
          rectH: Math.round(el.getBoundingClientRect().height),
        };
      };
      return {
        def: read('surf-default'),
        shell: read('surf-shell'),
        shellChild: read('surf-shell-child'),
        md: read('surf-md'),
        lg: read('surf-lg'),
        lgNested: read('surf-lg-nested'),
        lgChild: read('surf-lg-child'),
      };
    });

    const outerR = cornerRadius(220, 0, 'editorial');
    const expectedShell = Math.round(bentoShellPadding(outerR) * 100) / 100;
    const expectedMd = Math.ceil(cardPadding(outerR).md);
    const expectedLg = Math.round(cardPadding(outerR).lg * 100) / 100;
    const expectedNestedLgR = innerCornerRadius(220, 8, 'editorial', 1);
    const expectedNestedLgPad = Math.round(cardPadding(expectedNestedLgR).lg * 100) / 100;
    const expectedShellChildR = innerCornerRadius(220, expectedShell, 'editorial', 1);
    const expectedLgChildStandaloneR = cornerRadius(120, 0, 'editorial');

    assert.equal(metrics.def.padTop, 0, `Default Surface must keep 0px padding, got ${metrics.def.padTop}px`);
    assert.ok(
      Math.abs(metrics.shell.padTop - expectedShell) <= 1,
      `Surface padding="shell" must match bentoShellPadding (~${expectedShell}px), got ${metrics.shell.padTop}px`,
    );
    assert.ok(
      Math.abs(metrics.md.padTop - expectedMd) <= 1,
      `Surface padding="md" must match cardPadding.md (~${expectedMd}px), got ${metrics.md.padTop}px`,
    );
    assert.ok(
      Math.abs(metrics.lg.padTop - expectedLg) <= 1,
      `Surface padding="lg" must match cardPadding.lg (~${expectedLg}px), got ${metrics.lg.padTop}px`,
    );
    assert.ok(
      metrics.shell.padTop < metrics.md.padTop && metrics.md.padTop < metrics.lg.padTop,
      `Surface padding presets must be strictly ordered shell < md < lg (${metrics.shell.padTop}, ${metrics.md.padTop}, ${metrics.lg.padTop})`,
    );
    assert.ok(
      Math.abs(metrics.shellChild.r - expectedShellChildR) <= 1,
      `Child inside tight Surface padding="shell" must inherit concentric radius (~${expectedShellChildR.toFixed(2)}px), got ${metrics.shellChild.r}px`,
    );
    assert.ok(
      Math.abs(metrics.lgNested.padTop - expectedNestedLgPad) <= 1,
      `Nested Surface padding="lg" must derive padding from its concentric radius (~${expectedNestedLgPad}px), got ${metrics.lgNested.padTop}px`,
    );
    assert.ok(
      Math.abs(metrics.lgChild.r - expectedLgChildStandaloneR) <= 1,
      `Child inside spacious Surface padding="lg" must reset concentric context to its standalone radius (~${expectedLgChildStandaloneR.toFixed(2)}px), got ${metrics.lgChild.r}px`,
    );

    await page.close();
  });
});
