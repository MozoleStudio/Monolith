import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, cornerClearance, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AppShell,
  Avatar,
  MonolithProvider,
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarItem,
  SidebarSection,
  SidebarToggle,
} from './src/index.ts';

const HomeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
    <rect x="2" y="2" width="12" height="12" />
  </svg>
);

function Stage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  const dir = (params.get('dir') === 'rtl' ? 'rtl' : 'ltr') as 'ltr' | 'rtl';
  const mode = params.get('mode') ?? 'rail';
  const [collapsed, setCollapsed] = useState(params.get('collapsed') === 'true');

  if (mode === 'responsive') {
    return (
      <MonolithProvider theme="dark" density={density}>
        <div id="resp-shell" dir={dir} style={{ width: '100%' }}>
          <AppShell
            sidebar={
              <Sidebar
                id="resp-sidebar"
                side="left"
                drawerBelow={720}
                drawerLabel="Open navigation"
                header={
                  <SidebarHeader heading="Workspace">
                    <SidebarToggle aria-label="Toggle navigation" />
                  </SidebarHeader>
                }
                footer={
                  <SidebarFooter>
                    <SidebarItem icon={<HomeIcon />} label="Settings" />
                  </SidebarFooter>
                }
              >
                <SidebarSection title="Core">
                  <SidebarItem icon={<HomeIcon />} label="Overview" active />
                  <SidebarItem icon={<HomeIcon />} label="Systemkonfiguration und Sicherheitseinstellungen" />
                </SidebarSection>
              </Sidebar>
            }
          >
            <main style={{ padding: 24 }}>Workspace content</main>
          </AppShell>
        </div>
      </MonolithProvider>
    );
  }

  if (mode === 'concentric') {
    return (
      <MonolithProvider theme="dark" density={density}>
        <div dir={dir} style={{ display: 'flex', padding: 24, height: 420 }}>
          <div id="rail-concentric" style={{ height: 372, display: 'flex' }}>
            <Sidebar
              drawerBelow={null}
              side="left"
              collapsed={collapsed}
              onCollapsedChange={setCollapsed}
              header={
                <SidebarHeader heading="Workspace">
                  <SidebarToggle aria-label="Toggle concentric rail" />
                </SidebarHeader>
              }
              footer={
                <SidebarFooter id="concentric-footer">
                  <SidebarItem id="item-settings" icon={<HomeIcon />} label="Settings" active />
                </SidebarFooter>
              }
            >
              <SidebarSection title="Core">
                <SidebarItem id="item-overview" icon={<HomeIcon />} label="Overview" />
                <SidebarItem id="item-tokens" icon={<HomeIcon />} label="Tokens" badge="85" />
              </SidebarSection>
            </Sidebar>
          </div>
        </div>
      </MonolithProvider>
    );
  }

  return (
    <MonolithProvider theme="dark" density={density}>
      <div dir={dir} style={{ display: 'flex', gap: 24, padding: 24, height: 480, alignItems: 'stretch' }}>
        <div id="rail-std" style={{ height: 420, display: 'flex' }}>
          <Sidebar
            drawerBelow={null}
            side="left"
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
            header={
              <SidebarHeader heading="Workspace">
                <SidebarToggle aria-label="Toggle rail" />
              </SidebarHeader>
            }
            footer={
              <SidebarFooter id="std-footer">
                <Avatar name="Ada Lovelace" size="sm" />
              </SidebarFooter>
            }
          >
            <SidebarSection title="Navigation">
              <SidebarItem id="item-str" icon={<HomeIcon />} label="Overview" active />
              <SidebarItem
                id="item-jsx"
                icon={<HomeIcon />}
                label={<span>Workspace <strong>Analytics</strong></span>}
              />
              <SidebarItem
                id="item-de-str"
                icon={<HomeIcon />}
                label="Systemkonfiguration und Sicherheitseinstellungen"
              />
              <SidebarItem
                id="item-de-jsx"
                icon={<HomeIcon />}
                label={<span>Benutzerberechtigungen und Zugriffsverwaltung</span>}
              />
            </SidebarSection>
          </Sidebar>
        </div>

        <div id="rail-custom-hdr" style={{ height: 420, display: 'flex' }}>
          <Sidebar
            drawerBelow={null}
            collapsed={true}
            header={
              <div style={{ display: 'flex', width: '100%', alignItems: 'center', justifyContent: 'space-between' }}>
                <SidebarToggle aria-label="Custom toggle" />
              </div>
            }
            footer={
              <SidebarFooter id="text-footer">
                <span data-testid="footer-copy">Account Status Overview</span>
              </SidebarFooter>
            }
          >
            <SidebarItem id="item-direct" icon={<HomeIcon />} label="Direct item" />
          </Sidebar>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

describe('Sidebar rail centering, drawer transitions, JSX labels, RTL mirroring & I18N tooltips', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'sidebar-layout-and-rtl-harness.tsx' }),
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
        `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('SIDE-01: hides SidebarToggle when rendered inside mobile Drawer mode', async () => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/?mode=responsive`, { waitUntil: 'load' });
      await page.locator('[data-slot="sidebar-trigger"]').click();
      await page.waitForSelector('[data-slot="drawer-content"]');
      const info = await page.evaluate(() => {
        const drawer = document.querySelector('[data-slot="drawer-content"]')!;
        const toggles = drawer.querySelectorAll('[data-slot="sidebar-toggle"]');
        const heading = drawer.querySelector<HTMLElement>('[data-slot="sidebar-heading"]');
        return {
          toggleCount: toggles.length,
          headingText: heading?.textContent?.trim() ?? '',
          headingOpacity: heading ? getComputedStyle(heading).opacity : '0',
        };
      });
      assert.equal(info.toggleCount, 0, 'SIDE-01: SidebarToggle must be omitted inside mobile drawer mode');
      assert.equal(info.headingText, 'Workspace');
      assert.equal(info.headingOpacity, '1');
    } finally {
      await ctx.close();
    }
  });

  it('SIDE-02: resizing 360px (drawer open) -> 1440px (rail) -> 360px does not auto-reopen drawer', async () => {
    const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/?mode=responsive`, { waitUntil: 'load' });
      await page.locator('[data-slot="sidebar-trigger"]').click();
      await page.waitForSelector('[data-slot="drawer-content"]');

      // Widen to 1440px -> rail mounts, drawer unmounts
      await page.setViewportSize({ width: 1440, height: 800 });
      await page.waitForSelector('[data-slot="sidebar"]');
      await page.waitForTimeout(150);

      // Narrow back to 360px -> drawer trigger returns, drawer stays closed
      await page.setViewportSize({ width: 360, height: 800 });
      await page.waitForSelector('[data-slot="sidebar-trigger"]');
      await page.waitForTimeout(200);
      const drawerCount = await page.locator('[data-slot="drawer-content"]').count();
      assert.equal(drawerCount, 0, 'SIDE-02: returning from desktop rail to 360px must not auto-reopen Sidebar drawer');
    } finally {
      await ctx.close();
    }
  });

  it('SIDE-03 & I18N-01: exposes extracted text aria-label when collapsed and full title on both collapsed and expanded JSX/string SidebarItems', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      // Collapsed 64px rail
      await page.goto(`${baseUrl}/?collapsed=true`, { waitUntil: 'load' });
      await page.waitForSelector('#rail-std [data-slot="sidebar"]');
      const collapsedInfo = await page.evaluate(() => {
        const jsxItem = document.getElementById('item-jsx')!;
        const strItem = document.getElementById('item-str')!;
        return {
          jsxAria: jsxItem.getAttribute('aria-label'),
          jsxTitle: jsxItem.getAttribute('title'),
          strAria: strItem.getAttribute('aria-label'),
          strTitle: strItem.getAttribute('title'),
        };
      });
      assert.equal(collapsedInfo.jsxAria, 'Workspace Analytics', 'SIDE-03: collapsed JSX label must expose aria-label');
      assert.equal(collapsedInfo.jsxTitle, 'Workspace Analytics', 'SIDE-03: collapsed JSX label must expose title');
      assert.equal(collapsedInfo.strAria, 'Overview');
      assert.equal(collapsedInfo.strTitle, 'Overview');

      // Expanded 256px rail
      await page.goto(`${baseUrl}/?collapsed=false`, { waitUntil: 'load' });
      await page.waitForSelector('#rail-std [data-slot="sidebar"]');
      const expandedInfo = await page.evaluate(() => {
        const deStr = document.getElementById('item-de-str')!;
        const deJsx = document.getElementById('item-de-jsx')!;
        return {
          deStrTitle: deStr.getAttribute('title'),
          deStrHeight: deStr.getBoundingClientRect().height,
          deJsxTitle: deJsx.getAttribute('title'),
          deJsxHeight: deJsx.getBoundingClientRect().height,
        };
      });
      assert.equal(
        expandedInfo.deStrTitle,
        'Systemkonfiguration und Sicherheitseinstellungen',
        'I18N-01: expanded string SidebarItem must expose full title for truncated labels',
      );
      assert.equal(
        expandedInfo.deJsxTitle,
        'Benutzerberechtigungen und Zugriffsverwaltung',
        'I18N-01: expanded JSX SidebarItem must expose full title for truncated labels',
      );
      assert.equal(expandedInfo.deStrHeight, CONTROL_HEIGHTS.editorial.sm, 'I18N-01: row height must stay locked to single-row token');
      assert.equal(expandedInfo.deJsxHeight, CONTROL_HEIGHTS.editorial.sm);
    } finally {
      await ctx.close();
    }
  });

  it('SIDE-04: centers collapsed 64px rail elements within <=0.5px and prevents SidebarFooter clipping', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?collapsed=true&density=${density}`, { waitUntil: 'load' });
        await page.waitForSelector('#rail-std [data-slot="sidebar"]');
        await page.waitForTimeout(100);

        const m = await page.evaluate(() => {
          const centerX = (r: DOMRect) => r.left + r.width / 2;
          const stdAside = document.querySelector('#rail-std [data-slot="sidebar"]')!.getBoundingClientRect();
          const stdToggle = document.querySelector('#rail-std [data-slot="sidebar-toggle"]')!.getBoundingClientRect();
          const stdHdr = document.querySelector('#rail-std [data-slot="sidebar-header"]')!.getBoundingClientRect();
          const stdIcon = document.querySelector('#rail-std #item-str svg')!.getBoundingClientRect();
          const stdFooter = document.getElementById('std-footer')!;
          const stdFooterRect = stdFooter.getBoundingClientRect();
          const stdAvatar = stdFooter.querySelector('[data-slot="avatar"]')!.getBoundingClientRect();

          const customAside = document.querySelector('#rail-custom-hdr [data-slot="sidebar"]')!.getBoundingClientRect();
          const customToggle = document.querySelector('#rail-custom-hdr [data-slot="sidebar-toggle"]')!.getBoundingClientRect();
          const directIcon = document.querySelector('#rail-custom-hdr #item-direct svg')!.getBoundingClientRect();
          const textFooter = document.getElementById('text-footer')!;
          const textFooterRect = textFooter.getBoundingClientRect();
          const copySpan = textFooter.querySelector('[data-testid="footer-copy"]')!;
          const copyRect = copySpan.getBoundingClientRect();

          return {
            stdRailCenter: centerX(stdAside),
            stdToggleCenter: centerX(stdToggle),
            stdHdrCenter: centerX(stdHdr),
            stdIconCenter: centerX(stdIcon),
            stdAvatarCenter: centerX(stdAvatar),
            stdAvatarClipped: stdAvatar.left < stdAside.left || stdAvatar.right > stdAside.right,
            stdFooterScrollOverflow: stdFooter.scrollWidth - stdFooter.clientWidth,
            customRailCenter: centerX(customAside),
            customToggleCenter: centerX(customToggle),
            directIconCenter: centerX(directIcon),
            textFooterClipped:
              copyRect.right > customAside.right - 0.5 ||
              copyRect.left < customAside.left + 0.5 ||
              copyRect.bottom > textFooterRect.bottom + 0.5,
            textFooterScrollOverflow: textFooter.scrollWidth - textFooter.clientWidth,
            stdFooterRect: { left: stdFooterRect.left, right: stdFooterRect.right },
          };
        });

        assert.ok(
          Math.abs(m.stdToggleCenter - m.stdRailCenter) <= 0.5,
          `${density} standard SidebarToggle off rail center by ${(m.stdToggleCenter - m.stdRailCenter).toFixed(2)}px`,
        );
        assert.ok(
          Math.abs(m.customToggleCenter - m.customRailCenter) <= 0.5,
          `${density} custom header SidebarToggle off rail center by ${(m.customToggleCenter - m.customRailCenter).toFixed(2)}px`,
        );
        assert.ok(
          Math.abs(m.stdHdrCenter - m.stdRailCenter) <= 0.5,
          `${density} SidebarHeader off rail center`,
        );
        assert.ok(
          Math.abs(m.stdIconCenter - m.stdRailCenter) <= 0.5,
          `${density} SidebarItem icon in section off rail center by ${(m.stdIconCenter - m.stdRailCenter).toFixed(2)}px`,
        );
        assert.ok(
          Math.abs(m.directIconCenter - m.customRailCenter) <= 0.5,
          `${density} direct SidebarItem icon off rail center by ${(m.directIconCenter - m.customRailCenter).toFixed(2)}px`,
        );
        assert.ok(
          Math.abs(m.stdAvatarCenter - m.stdRailCenter) <= 0.5,
          `${density} SidebarFooter Avatar off rail center by ${(m.stdAvatarCenter - m.stdRailCenter).toFixed(2)}px`,
        );
        assert.equal(m.stdAvatarClipped, false, `${density} SidebarFooter Avatar clipped by collapsed rail`);
        assert.equal(m.textFooterClipped, false, `${density} SidebarFooter text clipped horizontally or vertically`);
        assert.ok(m.textFooterScrollOverflow <= 1, `${density} SidebarFooter scrollWidth overflowed (${m.textFooterScrollOverflow}px)`);
      } finally {
        await ctx.close();
      }
    }
  });

  it('RTL-01: mirrors SidebarToggle glyph in dir="rtl" when side="left" logically flips to right edge', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/?dir=ltr`, { waitUntil: 'load' });
      await page.waitForSelector('#rail-std [data-slot="sidebar-toggle"] svg');
      const ltrSign = await page.evaluate(() => {
        const svg = document.querySelector<SVGSVGElement>('#rail-std [data-slot="sidebar-toggle"] svg')!;
        return Math.sign(svg.getScreenCTM()?.a ?? 1);
      });

      await page.goto(`${baseUrl}/?dir=rtl`, { waitUntil: 'load' });
      await page.waitForSelector('#rail-std [data-slot="sidebar-toggle"] svg');
      const rtlSign = await page.evaluate(() => {
        const svg = document.querySelector<SVGSVGElement>('#rail-std [data-slot="sidebar-toggle"] svg')!;
        return Math.sign(svg.getScreenCTM()?.a ?? 1);
      });

      assert.equal(ltrSign, 1, 'LTR SidebarToggle icon should have positive horizontal scale');
      assert.equal(rtlSign, -1, 'RTL-01: RTL SidebarToggle icon must mirror horizontally (CTM a = -1)');
    } finally {
      await ctx.close();
    }
  });

  it('SIDE-05: aligns SidebarHeader, SidebarToggle, and SidebarFooter Settings item concentrically with aside corners', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      const itemHeight = density === 'editorial' ? CONTROL_HEIGHTS.editorial.sm : CONTROL_HEIGHTS.dense.lg;
      const toggleSize = density === 'editorial' ? CONTROL_HEIGHTS.editorial.chip : CONTROL_HEIGHTS.dense.md;
      const itemOwnRadius = cornerRadius(itemHeight, 0, density);
      const toggleOwnRadius = cornerRadius(toggleSize, 0, density);

      for (const collapsed of [false, true]) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        const page = await ctx.newPage();
        try {
          await page.goto(`${baseUrl}/?mode=concentric&density=${density}&collapsed=${collapsed}`, { waitUntil: 'load' });
          await page.waitForSelector('#rail-concentric [data-slot="sidebar"]');
          await page.waitForTimeout(100);

          const m = await page.evaluate(() => {
            const aside = document.querySelector<HTMLElement>('#rail-concentric [data-slot="sidebar"]')!;
            const ar = aside.getBoundingClientRect();
            const heading = aside.querySelector<HTMLElement>('[data-slot="sidebar-heading"] > span')!;
            const toggle = aside.querySelector<HTMLElement>('[data-slot="sidebar-toggle"]')!;
            const overview = document.getElementById('item-overview')!;
            const overviewIcon = overview.querySelector<SVGElement>('svg')!;
            const settings = document.getElementById('item-settings')!;
            const settingsIcon = settings.querySelector<SVGElement>('svg')!;

            const insetOf = (el: Element) => {
              const r = el.getBoundingClientRect();
              return {
                inL: r.left - ar.left - 1,
                inR: ar.right - 1 - r.right,
                inT: r.top - ar.top - 1,
                inB: ar.bottom - 1 - r.bottom,
                r: parseFloat((el as HTMLElement).style.getPropertyValue('--r')) || 0,
              };
            };

            return {
              asideShortSide: Math.min(ar.width, ar.height),
              asideRadius: parseFloat(aside.style.getPropertyValue('--r')) || 0,
              heading: insetOf(heading),
              toggle: insetOf(toggle),
              settings: insetOf(settings),
              overviewIconX: overviewIcon.getBoundingClientRect().left,
              settingsIconX: settingsIcon.getBoundingClientRect().left,
            };
          });

          const expectedSettingsNested = innerCornerRadius(m.asideShortSide, m.settings.inB, density, 1);
          const expectedSettingsR =
            expectedSettingsNested > 0 ? Math.min(itemOwnRadius, expectedSettingsNested) : itemOwnRadius;

          assert.ok(
            Math.abs(m.settings.inL - m.settings.inB) <= 1,
            `${density} collapsed=${collapsed} Settings left (${m.settings.inL.toFixed(1)}) vs bottom (${m.settings.inB.toFixed(1)}) inset mismatch`,
          );
          assert.ok(
            Math.abs(m.settings.inR - m.settings.inB) <= 1,
            `${density} collapsed=${collapsed} Settings right (${m.settings.inR.toFixed(1)}) vs bottom (${m.settings.inB.toFixed(1)}) inset mismatch`,
          );
          assert.ok(
            Math.abs(m.settings.r - expectedSettingsR) <= 0.5,
            `${density} collapsed=${collapsed} Settings --r=${m.settings.r.toFixed(2)} expected=${expectedSettingsR.toFixed(2)}`,
          );
          assert.ok(
            Math.abs(m.overviewIconX - m.settingsIconX) <= 0.5,
            `${density} collapsed=${collapsed} footer Settings icon x=${m.settingsIconX.toFixed(1)} drifted from section Overview icon x=${m.overviewIconX.toFixed(1)}`,
          );

          if (!collapsed) {
            const expectedToggleNested = innerCornerRadius(m.asideShortSide, m.toggle.inR, density, 1);
            const expectedToggleR =
              expectedToggleNested > 0 ? Math.min(toggleOwnRadius, expectedToggleNested) : toggleOwnRadius;
            assert.ok(
              Math.abs(m.toggle.inR - m.toggle.inT) <= 1,
              `${density} expanded SidebarToggle right (${m.toggle.inR.toFixed(1)}) vs top (${m.toggle.inT.toFixed(1)}) inset mismatch`,
            );
            assert.ok(
              Math.abs(m.toggle.r - expectedToggleR) <= 0.5,
              `${density} expanded SidebarToggle --r=${m.toggle.r.toFixed(2)} expected=${expectedToggleR.toFixed(2)}`,
            );
            const minHeadingClear =
              density === 'editorial'
                ? 2 * cornerClearance(m.asideRadius)
                : cornerClearance(m.asideRadius);
            assert.ok(
              m.heading.inL >= minHeadingClear,
              `${density} Workspace heading inL=${m.heading.inL.toFixed(1)} below corner clearance threshold ${minHeadingClear.toFixed(1)}`,
            );
          }
        } finally {
          await ctx.close();
        }
      }
    }
  });
});
