import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Browser, Page } from 'playwright';
import { GAMMA, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';
import * as UI from '../src/index.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiPkgDir = resolve(testDir, '..');

/** Browser-side helper source for parsing CSS color alpha and reading superellipse corner radii. */
const BROWSER_HELPERS = `
function parseAlpha(cssColor) {
  if (!cssColor || cssColor === 'transparent') return 0;
  const rgba = cssColor.match(/^rgba?\\(([^)]+)\\)$/);
  if (rgba) {
    const parts = rgba[1].split(/[,\\s/]+/).filter(Boolean);
    return parts.length >= 4 ? Number(parts[3]) : 1;
  }
  const slash = cssColor.match(/\\/\\s*([\\d.]+%?)\\s*\\)$/);
  if (slash) {
    const raw = slash[1];
    return raw.endsWith('%') ? Number(raw.slice(0, -1)) / 100 : Number(raw);
  }
  return 1;
}

function readCornerR(el, fallbackEdge = 'borderTopLeftRadius') {
  const cs = getComputedStyle(el);
  const cls = typeof el.className === 'string' ? el.className : (el.getAttribute('class') || '');
  if (/\\bmonolith-shape(?:-[lrtb])?\\b/.test(cls)) {
    const rawVar = cs.getPropertyValue('--r').trim();
    if (rawVar !== '') {
      const parsed = Number.parseFloat(rawVar);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return Number.parseFloat(cs[fallbackEdge]) || 0;
}
`;

function extractTag(html: string, pattern: RegExp): string | null {
  return html.match(pattern)?.[0] ?? null;
}

function extractAttr(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\b${name}="([^"]*)"`));
  return match ? match[1]! : null;
}

function extractJsDocBefore(source: string, declaration: RegExp): string | null {
  const declMatch = declaration.exec(source);
  if (!declMatch) return null;
  const before = source.slice(0, declMatch.index);
  const jsdocMatch = before.match(/\/\*\*[\s\S]*?\*\/\s*$/);
  return jsdocMatch ? jsdocMatch[0] : null;
}

async function waitFrames(page: Page, count = 3): Promise<void> {
  await page.evaluate(
    (n) =>
      new Promise<void>((res) => {
        let i = 0;
        function step() {
          i += 1;
          if (i >= n) res();
          else requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
    count,
  );
}

async function openHarnessPage(
  browser: Browser,
  url: string,
  viewport: { width: number; height: number } = { width: 1100, height: 800 },
  initScript?: string,
): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  if (initScript) {
    await page.addInitScript(initScript);
  }
  await page.goto(url, { waitUntil: 'load' });
  return { page, close: () => context.close() };
}

describe('1.2 MeasuredShape concentric propagation and reset', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import {
  ConcentricProvider,
  MeasuredShape,
  MonolithProvider,
  useConcentricRadius,
} from './src/index.ts';

function Probe({ id, height }: { id: string; height: number }) {
  const r = useConcentricRadius(height, 0);
  return <div id={id} data-radius={r.toFixed(4)} style={{ height }}>probe</div>;
}

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <MeasuredShape
          id="ms-shell"
          style={{ width: 240, height: 80, boxSizing: 'border-box', border: '1px solid #666', padding: 6 }}
          {...({ shell: true, borderWidth: 1, shellPadding: 6 } as Record<string, unknown>)}
        >
          <Probe id="probe-shell" height={45} />
        </MeasuredShape>

        <ConcentricProvider outerShortSide={60} accumulatedPadding={8} borderWidth={1}>
          <MeasuredShape
            id="ms-safe"
            style={{ width: 240, height: 120, boxSizing: 'border-box' }}
            {...({ safePadding: 'xy' } as Record<string, unknown>)}
          >
            <Probe id="probe-safe" height={45} />
          </MeasuredShape>
        </ConcentricProvider>

        <ConcentricProvider outerShortSide={60} accumulatedPadding={8} borderWidth={1}>
          <MeasuredShape
            id="ms-plain"
            style={{ width: 240, height: 120, boxSizing: 'border-box' }}
            {...({ shell: false, safePadding: false } as Record<string, unknown>)}
          >
            <Probe id="probe-plain" height={45} />
          </MeasuredShape>
        </ConcentricProvider>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('propagates border- and padding-reduced radius in shell mode, resets on safePadding, and leaves context intact when plain', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl);
    try {
      await waitFrames(page, 4);
      const result = await page.evaluate(() => {
        const readVar = (id: string) =>
          Number.parseFloat(getComputedStyle(document.getElementById(id)!).getPropertyValue('--r'));
        const readProbe = (id: string) =>
          Number(document.getElementById(id)!.getAttribute('data-radius'));
        return {
          shellOuterR: readVar('ms-shell'),
          shellChildR: readProbe('probe-shell'),
          safeOuterR: readVar('ms-safe'),
          safeChildR: readProbe('probe-safe'),
          plainOuterR: readVar('ms-plain'),
          plainChildR: readProbe('probe-plain'),
        };
      });

      const standaloneChild = cornerRadius(45, 0, 'editorial');
      const expectedShellChild = Math.min(
        standaloneChild,
        Math.max(0, result.shellOuterR - 1 - GAMMA * 6),
      );
      assert.ok(
        result.shellOuterR > 0 && expectedShellChild < standaloneChild - 0.5,
        `expected shell geometry (${result.shellOuterR}) to constrain child below standalone ${standaloneChild}`,
      );
      assert.ok(
        Math.abs(result.shellChildR - expectedShellChild) <= 0.25,
        `shell MeasuredShape child radius ${result.shellChildR} must match ${expectedShellChild}`,
      );
      assert.ok(
        result.shellChildR < standaloneChild - 0.5,
        `shell MeasuredShape must not leak standalone radius ${standaloneChild}`,
      );

      const enclosingConcentric = innerCornerRadius(60, 8, 'editorial', 1);
      assert.ok(
        enclosingConcentric < standaloneChild - 1,
        'outer ConcentricProvider must constrain below standalone radius',
      );
      assert.ok(
        Math.abs(result.safeChildR - standaloneChild) <= 0.25,
        `safePadding="xy" must reset concentric context to standalone ${standaloneChild}, got ${result.safeChildR}`,
      );

      assert.ok(result.plainOuterR > 0, 'plain MeasuredShape must still stamp its own --r');
      assert.ok(
        Math.abs(result.plainChildR - enclosingConcentric) <= 0.25,
        `plain MeasuredShape must preserve enclosing concentric radius ${enclosingConcentric}, got ${result.plainChildR}`,
      );
    } finally {
      await close();
    }
  });
});

describe('1.3 FloatingNav surface variants and opt-in adaptivePolarity', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { FloatingNav, FloatingNavLink, MonolithProvider } from './src/index.ts';

const params = new URLSearchParams(location.search);
const layout = params.get('layout') === 'split' ? 'split' : 'unified';
const surface = params.get('surface') === 'frosted' ? 'frosted' : 'clear';
const adaptive = params.get('adaptive') === '1';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ position: 'relative', minHeight: 2400 }}>
        <section id="band-dark" data-theme="dark" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1200, background: '#151412' }}>
          Dark band
        </section>
        <section id="band-light" data-theme="light" style={{ position: 'absolute', top: 1200, left: 0, right: 0, height: 1200, background: '#f5f3ef' }}>
          Light band
        </section>
        <FloatingNav
          sticky
          glass
          layout={layout}
          brand="Monolith"
          links={
            <>
              <FloatingNavLink href="#a">Overview</FloatingNavLink>
              <FloatingNavLink href="#b">Tokens</FloatingNavLink>
            </>
          }
          {...({ surface, adaptivePolarity: adaptive } as Record<string, unknown>)}
        />
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function sampleNav(page: Page) {
    return page.evaluate(
      (helpers) => {
        // eslint-disable-next-line no-new-func
        const { parseAlpha } = new Function(`${helpers}; return { parseAlpha };`)() as {
          parseAlpha: (c: string) => number;
        };
        const nav = document.querySelector('[data-slot="floating-nav"]') as HTMLElement;
        const innerGlass = [...nav.querySelectorAll<HTMLElement>('.glass-meniscus, .glass-meniscus-frosted')];
        const targets =
          nav.classList.contains('glass-meniscus') || nav.classList.contains('glass-meniscus-frosted')
            ? [nav]
            : innerGlass;
        return {
          navTheme: nav.getAttribute('data-theme'),
          navClasses: nav.className,
          targetCount: targets.length,
          targets: targets.map((el) => {
            const cs = getComputedStyle(el);
            return {
              hasClear: el.classList.contains('glass-meniscus'),
              hasFrosted: el.classList.contains('glass-meniscus-frosted'),
              theme: el.getAttribute('data-theme'),
              bgColor: cs.backgroundColor,
              bgAlpha: parseAlpha(cs.backgroundColor),
              inkPrimary: cs.getPropertyValue('--ink-primary').trim(),
            };
          }),
        };
      },
      BROWSER_HELPERS,
    );
  }

  it('uses untinted .glass-meniscus by default and .glass-meniscus-frosted when surface="frosted"', async () => {
    const clearCtx = await openHarnessPage(browser, `${harness.baseUrl}?layout=unified&surface=clear`);
    try {
      await waitFrames(clearCtx.page, 3);
      const s = await sampleNav(clearCtx.page);
      assert.ok(s.targetCount >= 1);
      assert.equal(s.targets[0]!.hasClear, true, 'default FloatingNav must keep .glass-meniscus');
      assert.equal(s.targets[0]!.hasFrosted, false);
      assert.equal(s.targets[0]!.bgAlpha, 0, `clear FloatingNav must have zero tint, got ${s.targets[0]!.bgColor}`);
    } finally {
      await clearCtx.close();
    }

    const frostedCtx = await openHarnessPage(browser, `${harness.baseUrl}?layout=unified&surface=frosted`);
    try {
      await waitFrames(frostedCtx.page, 3);
      const s = await sampleNav(frostedCtx.page);
      assert.ok(s.targetCount >= 1);
      assert.equal(s.targets[0]!.hasFrosted, true, 'surface="frosted" must apply .glass-meniscus-frosted');
    } finally {
      await frostedCtx.close();
    }
  });

  it('flips data-theme and --ink-primary without tinting when adaptivePolarity={true} in unified and split layouts', async () => {
    for (const layout of ['unified', 'split'] as const) {
      const { page, close } = await openHarnessPage(
        browser,
        `${harness.baseUrl}?layout=${layout}&surface=clear&adaptive=1`,
      );
      try {
        await waitFrames(page, 4);
        const overDark = await sampleNav(page);
        assert.ok(overDark.targetCount >= 1);
        const darkThemes = overDark.targets.map((t) => t.theme ?? overDark.navTheme);
        assert.ok(
          darkThemes.every((theme) => theme === 'dark'),
          `${layout} nav over dark band must stamp data-theme="dark", got ${JSON.stringify(darkThemes)}`,
        );
        for (const t of overDark.targets) {
          assert.equal(t.bgAlpha, 0, `${layout} clear glass over dark band must keep zero tint`);
        }

        await page.evaluate(() => window.scrollTo({ top: 1400, behavior: 'instant' }));
        await page.waitForTimeout(200);
        await waitFrames(page, 3);
        const overLight = await sampleNav(page);
        const lightThemes = overLight.targets.map((t) => t.theme ?? overLight.navTheme);
        assert.ok(
          lightThemes.every((theme) => theme === 'light'),
          `${layout} nav over light band must stamp data-theme="light", got ${JSON.stringify(lightThemes)}`,
        );
        assert.notEqual(
          overLight.targets[0]!.inkPrimary,
          overDark.targets[0]!.inkPrimary,
          `${layout} --ink-primary must flip polarity over light band`,
        );
        for (const t of overLight.targets) {
          assert.equal(t.bgAlpha, 0, `${layout} clear glass over light band must keep zero tint`);
        }
      } finally {
        await close();
      }
    }
  });

  it('does not override data-theme when adaptivePolarity is false (default)', async () => {
    const { page, close } = await openHarnessPage(
      browser,
      `${harness.baseUrl}?layout=unified&surface=clear`,
    );
    try {
      await page.evaluate(() => window.scrollTo({ top: 1400, behavior: 'instant' }));
      await page.waitForTimeout(200);
      await waitFrames(page, 3);
      const s = await sampleNav(page);
      assert.equal(s.navTheme, null, 'default FloatingNav must not stamp data-theme');
      for (const t of s.targets) {
        assert.equal(t.theme, null, 'default FloatingNav islands must not stamp data-theme');
      }
    } finally {
      await close();
    }
  });
});

describe('1.4 AppShell first-paint stacked layout and single ResizeObserver with Sidebar', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { AppShell, MonolithProvider, Sidebar } from './src/index.ts';

const mode = new URLSearchParams(location.search).get('mode') ?? 'shell';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      {mode === 'standalone' ? (
        <div id="solo-parent" style={{ width: 320 }}>
          <Sidebar><span>Nav</span></Sidebar>
        </div>
      ) : (
        <AppShell sidebar={<Sidebar><span>Nav</span></Sidebar>}>
          <div>Main content</div>
        </AppShell>
      )}
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('renders stacked layout on first paint at 360px before any ResizeObserver callback fires', async () => {
    const initScript = `
      window.__firstPaint = null;
      window.ResizeObserver = class FakeResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
      const mo = new MutationObserver(() => {
        if (!document.documentElement) return;
        const body = document.querySelector('[data-slot="app-shell-body"]');
        const shell = document.querySelector('[data-slot="app-shell"]');
        if (body && shell && !window.__firstPaint) {
          window.__firstPaint = {
            dataStacked: shell.getAttribute('data-stacked'),
            flexDirection: getComputedStyle(body).flexDirection,
          };
          mo.disconnect();
        }
      });
      mo.observe(document, { childList: true, subtree: true });
    `;
    const { page, close } = await openHarnessPage(
      browser,
      `${harness.baseUrl}?mode=shell`,
      { width: 360, height: 800 },
      initScript,
    );
    try {
      await page.waitForSelector('[data-slot="app-shell-body"]');
      const snap = await page.evaluate(() => ({
        firstPaint: (window as unknown as { __firstPaint: { dataStacked: string | null; flexDirection: string } | null }).__firstPaint,
        nowFlex: getComputedStyle(document.querySelector('[data-slot="app-shell-body"]')!).flexDirection,
        nowStacked: document.querySelector('[data-slot="app-shell"]')!.getAttribute('data-stacked'),
      }));
      assert.ok(snap.firstPaint, 'first-paint snapshot must be captured');
      assert.ok(
        snap.firstPaint.dataStacked === 'true' || snap.firstPaint.flexDirection === 'column',
        `first paint at 360px must be stacked before ResizeObserver fires, got ${JSON.stringify(snap.firstPaint)}`,
      );
      assert.equal(snap.nowFlex, 'column', 'narrow AppShell body must compute flex-direction: column');
    } finally {
      await close();
    }
  });

  it('does not attach a redundant ResizeObserver to Sidebar parent host inside AppShell', async () => {
    const initScript = `
      const NativeRO = window.ResizeObserver;
      const counts = new Map();
      const observerTargets = new WeakMap();
      window.__roCounts = counts;
      window.ResizeObserver = class SpyResizeObserver extends NativeRO {
        constructor(cb) {
          super(cb);
          observerTargets.set(this, new Set());
        }
        observe(target, options) {
          const set = observerTargets.get(this);
          if (!set.has(target)) {
            set.add(target);
            counts.set(target, (counts.get(target) || 0) + 1);
          }
          return super.observe(target, options);
        }
        unobserve(target) {
          const set = observerTargets.get(this);
          if (set && set.delete(target)) {
            const next = (counts.get(target) || 1) - 1;
            if (next <= 0) counts.delete(target);
            else counts.set(target, next);
          }
          return super.unobserve(target);
        }
        disconnect() {
          const set = observerTargets.get(this);
          if (set) {
            for (const target of set) {
              const next = (counts.get(target) || 1) - 1;
              if (next <= 0) counts.delete(target);
              else counts.set(target, next);
            }
            set.clear();
          }
          return super.disconnect();
        }
      };
    `;

    const shellCtx = await openHarnessPage(
      browser,
      `${harness.baseUrl}?mode=shell`,
      { width: 1200, height: 800 },
      initScript,
    );
    const soloCtx = await openHarnessPage(
      browser,
      `${harness.baseUrl}?mode=standalone`,
      { width: 1200, height: 800 },
      initScript,
    );
    try {
      await waitFrames(shellCtx.page, 4);
      await waitFrames(soloCtx.page, 4);

      const shellStats = await shellCtx.page.evaluate(() => {
        const counts = (window as unknown as { __roCounts: Map<Element, number> }).__roCounts;
        const appShell = document.querySelector('[data-slot="app-shell"]')!;
        const sidebarHost = document.querySelector('[data-slot="app-shell-sidebar"]')!;
        return {
          appShellObservers: counts.get(appShell) ?? 0,
          sidebarHostObservers: counts.get(sidebarHost) ?? 0,
        };
      });
      const soloStats = await soloCtx.page.evaluate(() => {
        const counts = (window as unknown as { __roCounts: Map<Element, number> }).__roCounts;
        const soloParent = document.getElementById('solo-parent')!;
        return {
          soloParentObservers: counts.get(soloParent) ?? 0,
        };
      });

      assert.equal(shellStats.appShellObservers, 1, 'AppShell root should be observed exactly once');
      assert.equal(
        shellStats.sidebarHostObservers,
        0,
        'Sidebar inside AppShell must not register a redundant ResizeObserver on its parent host',
      );
      assert.ok(
        soloStats.soloParentObservers >= 1,
        'Standalone Sidebar should observe its own parent host (baseline sanity check)',
      );
    } finally {
      await shellCtx.close();
      await soloCtx.close();
    }
  });
});

describe('1.5 Select JSDoc @example and rapid double-Escape inside Dialog', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  MonolithProvider,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './src/index.ts';

const ITEMS = [
  { value: 'editorial', label: 'Editorial' },
  { value: 'dense', label: 'Dense' },
];

function App() {
  const [val, setVal] = useState<string>('editorial');
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24 }}>
        <Dialog>
          <DialogTrigger render={<Button id="open-dialog">Open dialog</Button>} />
          <DialogContent>
            <DialogTitle>Settings</DialogTitle>
            <Select items={ITEMS} value={val} onValueChange={(v) => v && setVal(v)}>
              <SelectTrigger id="sel-trigger">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </DialogContent>
        </Dialog>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('documents items prop in Select JSDoc @example', () => {
    const src = readFileSync(
      resolve(uiPkgDir, 'src/components/wave2-core-forms/Select.tsx'),
      'utf8',
    );
    const jsdoc = extractJsDocBefore(src, /export function Select\b/);
    assert.ok(jsdoc && jsdoc.includes('@example'), 'Select must have a JSDoc @example block');
    assert.match(
      jsdoc,
      /<Select\b[^>]*\bitems\s*=/s,
      'Select @example must include the items prop on <Select>',
    );
  });

  it('closes Select on first Escape and closes Dialog restoring trigger focus on rapid or mid-transition second Escape', async () => {
    // Single Escape closes Select only
    const single = await openHarnessPage(browser, harness.baseUrl);
    try {
      await single.page.locator('#open-dialog').click();
      await single.page.waitForSelector('[data-slot="dialog-content"]');
      await single.page.locator('#sel-trigger').click();
      await single.page.waitForSelector('[data-slot="select-content"]');
      await single.page.keyboard.press('Escape');
      await single.page.waitForTimeout(350);
      assert.equal(await single.page.locator('[data-slot="select-content"]').count(), 0);
      assert.equal(
        await single.page.locator('[data-slot="dialog-content"]').count(),
        1,
        'first Escape must leave Dialog open after closing Select',
      );
    } finally {
      await single.close();
    }

    // Double Escape with <=20ms delay and 100ms delay (during Select close transition)
    for (const delayMs of [10, 100]) {
      const ctx = await openHarnessPage(browser, harness.baseUrl);
      try {
        await ctx.page.locator('#open-dialog').click();
        await ctx.page.waitForSelector('[data-slot="dialog-content"]');
        await ctx.page.locator('#sel-trigger').click();
        await ctx.page.waitForSelector('[data-slot="select-content"]');
        await ctx.page.keyboard.press('Escape');
        await ctx.page.waitForTimeout(delayMs);
        await ctx.page.keyboard.press('Escape');
        await ctx.page.waitForTimeout(450);

        assert.equal(
          await ctx.page.locator('[data-slot="select-content"]').count(),
          0,
          `Select must be closed after double Escape (${delayMs}ms)`,
        );
        assert.equal(
          await ctx.page.locator('[data-slot="dialog-content"]').count(),
          0,
          `Dialog must close on second Escape (${delayMs}ms)`,
        );
        const activeId = await ctx.page.evaluate(() => document.activeElement?.id ?? null);
        assert.equal(
          activeId,
          'open-dialog',
          `Dialog focus must return to DialogTrigger after double Escape (${delayMs}ms)`,
        );
      } finally {
        await ctx.close();
      }
    }
  });
});

describe('1.6 ScrollStage and ScrollTrack mutation discipline, will-change, and runwayScale', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, ScrollStage, ScrollTrack, ScrollTrackItem } from './src/index.ts';

function TrackItems() {
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <ScrollTrackItem key={i} style={{ width: 320, flexShrink: 0, height: 220 }}>
          Item {i + 1}
        </ScrollTrackItem>
      ))}
    </>
  );
}

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ height: 2400 }}>Spacer above</div>
      <div id="stage-wrap">
        <ScrollStage runwayVh={120}>
          <div style={{ padding: 24 }}>Offscreen Stage</div>
        </ScrollStage>
      </div>
      <div id="track-1-wrap">
        <ScrollTrack showProgress {...({ runwayScale: 1 } as Record<string, unknown>)}>
          <TrackItems />
        </ScrollTrack>
      </div>
      <div id="track-2-wrap">
        <ScrollTrack showProgress {...({ runwayScale: 2 } as Record<string, unknown>)}>
          <TrackItems />
        </ScrollTrack>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('produces zero attribute/style mutations when clamped offscreen, uses will-change: transform, and scales runway height', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl, { width: 1100, height: 800 });
    try {
      await waitFrames(page, 4);
      await page.waitForTimeout(150);

      // Mutation discipline while both elements remain clamped offscreen (progress = 0)
      const mutations = await page.evaluate(async () => {
        const stage = document.querySelector('#stage-wrap [data-slot="scroll-stage"]')!;
        const track = document.querySelector('#track-1-wrap [data-slot="scroll-track"]')!;
        let stageCount = 0;
        let trackCount = 0;
        const obsStage = new MutationObserver((records) => {
          stageCount += records.length;
        });
        const obsTrack = new MutationObserver((records) => {
          trackCount += records.length;
        });
        obsStage.observe(stage, { attributes: true, attributeFilter: ['data-scroll-progress', 'style'], subtree: true });
        obsTrack.observe(track, { attributes: true, attributeFilter: ['data-scroll-progress', 'style'], subtree: true });

        for (const y of [100, 250, 400, 500]) {
          window.scrollTo({ top: y, behavior: 'instant' });
          await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
        }
        obsStage.disconnect();
        obsTrack.disconnect();
        return { stageCount, trackCount };
      });
      assert.equal(mutations.stageCount, 0, 'offscreen ScrollStage must emit 0 progress/style mutations');
      assert.equal(mutations.trackCount, 0, 'offscreen ScrollTrack must emit 0 progress/style mutations');

      // will-change: transform on the horizontally translated rail inside ScrollTrack
      const railInfo = await page.evaluate(() => {
        const track = document.querySelector('#track-1-wrap [data-slot="scroll-track"]')!;
        const firstItem = track.querySelector('[data-slot="scroll-track-item"]')!;
        const rail =
          (track.querySelector('[data-slot="scroll-track-rail"]') as HTMLElement | null) ??
          firstItem.parentElement!;
        return {
          found: Boolean(rail),
          willChange: getComputedStyle(rail).willChange,
        };
      });
      assert.equal(railInfo.found, true);
      assert.ok(
        railInfo.willChange.split(',').map((s) => s.trim()).includes('transform'),
        `ScrollTrack rail must compute will-change: transform, got "${railInfo.willChange}"`,
      );

      // runwayScale={2} doubles height - viewportHeight relative to runwayScale={1}
      const heights = await page.evaluate(() => {
        const t1 = document.querySelector('#track-1-wrap [data-slot="scroll-track"]')!.getBoundingClientRect().height;
        const t2 = document.querySelector('#track-2-wrap [data-slot="scroll-track"]')!.getBoundingClientRect().height;
        return { h1: t1, h2: t2, vh: window.innerHeight };
      });
      const overflow1 = heights.h1 - heights.vh;
      const overflow2 = heights.h2 - heights.vh;
      assert.ok(overflow1 > 100, `expected substantial ScrollTrack horizontal overflow, got ${overflow1}`);
      assert.ok(
        Math.abs(overflow2 / overflow1 - 2) <= 0.1,
        `runwayScale={2} overflow (${overflow2}) must be ~2x runwayScale={1} overflow (${overflow1})`,
      );
    } finally {
      await close();
    }
  });
});

describe('1.7 Marquee controlled paused and onPausedChange (WCAG 2.2.2)', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Marquee, MonolithProvider } from './src/index.ts';

function App() {
  const [paused, setPaused] = useState(true);
  const [calls, setCalls] = useState<boolean[]>([]);
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div id="mq-default">
          <Marquee>
            <span>Alpha</span>
            <span>Beta</span>
            <span>Gamma</span>
          </Marquee>
        </div>
        <div id="mq-ctrl">
          <Marquee
            {...({
              paused,
              onPausedChange: (next: boolean) => setCalls((prev) => [...prev, next]),
            } as Record<string, unknown>)}
          >
            <span>Alpha</span>
            <span>Beta</span>
            <span>Gamma</span>
          </Marquee>
        </div>
        <button id="set-running" type="button" onClick={() => setPaused(false)}>Run</button>
        <output id="calls">{JSON.stringify(calls)}</output>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('exposes Pause/Resume controls and honors controlled paused + onPausedChange', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl);
    try {
      await waitFrames(page, 3);
      const defaultLabel = await page.evaluate(() => {
        const btn = document.querySelector('#mq-default button') as HTMLButtonElement | null;
        return btn ? (btn.getAttribute('aria-label') || btn.textContent || '').trim() : null;
      });
      assert.ok(defaultLabel && /pause|resume/i.test(defaultLabel), 'default Marquee must expose Pause/Resume button');

      const getTrackState = async () =>
        page.evaluate(() => {
          const root = document.querySelector('#mq-ctrl [data-slot="marquee"]') as HTMLElement;
          const btn = document.querySelector('#mq-ctrl button') as HTMLButtonElement;
          const animated = [...root.querySelectorAll<HTMLElement>('*')].filter(
            (el) => getComputedStyle(el).animationName !== 'none',
          );
          return {
            pausedAttr: root.getAttribute('data-paused'),
            label: (btn.getAttribute('aria-label') || btn.textContent || '').trim(),
            states: animated.map((el) => getComputedStyle(el).animationPlayState),
          };
        });

      const initiallyPaused = await getTrackState();
      assert.ok(initiallyPaused.states.length >= 1, 'Marquee must render animated track elements');
      assert.ok(
        initiallyPaused.states.every((s) => s === 'paused'),
        `paused={true} must pause animation, got ${JSON.stringify(initiallyPaused.states)}`,
      );
      assert.match(initiallyPaused.label, /resume|play/i, 'paused Marquee button must show resume label');

      await page.locator('#mq-ctrl button').click();
      await waitFrames(page, 2);
      assert.equal(await page.locator('#calls').textContent(), '[false]');
      const stillPaused = await getTrackState();
      assert.ok(
        stillPaused.states.every((s) => s === 'paused'),
        'controlled Marquee must stay paused while parent keeps paused={true}',
      );

      await page.locator('#set-running').click();
      await waitFrames(page, 2);
      const resumed = await getTrackState();
      assert.ok(
        resumed.states.every((s) => s === 'running'),
        `paused={false} must resume animation, got ${JSON.stringify(resumed.states)}`,
      );
      assert.match(resumed.label, /pause/i, 'running Marquee button must show pause label');
    } finally {
      await close();
    }
  });
});

describe('1.8 Sidebar collapse transition containment and radius stability', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider, Sidebar } from './src/index.ts';

function App() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ display: 'flex', gap: 16, padding: 16, minHeight: 600 }}>
        <Sidebar collapsed={collapsed} onCollapsedChange={setCollapsed}>
          <div style={{ padding: 12 }}>Navigation</div>
        </Sidebar>
        <button id="toggle-sb" type="button" onClick={() => setCollapsed((c) => !c)}>
          Toggle
        </button>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('keeps dur-md transitions for width and border-radius, applies contain: layout style, and avoids --r oscillation', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl, { width: 1200, height: 800 });
    try {
      await waitFrames(page, 4);
      const staticProps = await page.evaluate(() => {
        const rail = document.querySelector('[data-slot="sidebar"]') as HTMLElement;
        const cs = getComputedStyle(rail);
        const props = cs.transitionProperty.split(',').map((s) => s.trim());
        const durs = cs.transitionDuration.split(',').map((s) => {
          const v = s.trim();
          return v.endsWith('ms') ? Number.parseFloat(v) / 1000 : Number.parseFloat(v);
        });
        const durFor = (name: string) => {
          const idx = props.indexOf(name);
          if (idx >= 0) return durs[idx % durs.length] ?? 0;
          const allIdx = props.indexOf('all');
          return allIdx >= 0 ? (durs[allIdx % durs.length] ?? 0) : 0;
        };
        return {
          contain: cs.contain,
          widthDur: durFor('width'),
          radiusDur: Math.max(durFor('border-radius'), durFor('border-top-left-radius')),
        };
      });

      assert.ok(staticProps.contain.includes('layout'), `Sidebar contain must include layout, got "${staticProps.contain}"`);
      assert.ok(staticProps.contain.includes('style'), `Sidebar contain must include style, got "${staticProps.contain}"`);
      assert.ok(
        staticProps.widthDur >= 0.15 && staticProps.widthDur <= 0.4,
        `Sidebar width transition must use dur-md (~0.25s), got ${staticProps.widthDur}s`,
      );
      assert.ok(
        staticProps.radiusDur >= 0.15 && staticProps.radiusDur <= 0.4,
        `Sidebar border-radius transition must use dur-md (~0.25s), got ${staticProps.radiusDur}s`,
      );

      const distinctRadii = await page.evaluate(async () => {
        const rail = document.querySelector('[data-slot="sidebar"]') as HTMLElement;
        const samples = new Set<string>();
        const mo = new MutationObserver(() => {
          const r = rail.style.getPropertyValue('--r').trim();
          if (r) samples.add(r);
        });
        mo.observe(rail, { attributes: true, attributeFilter: ['style'] });
        (document.getElementById('toggle-sb') as HTMLButtonElement).click();

        const start = performance.now();
        while (performance.now() - start < 400) {
          const r = getComputedStyle(rail).getPropertyValue('--r').trim();
          if (r) samples.add(r);
          await new Promise<void>((res) => requestAnimationFrame(() => res()));
        }
        mo.disconnect();
        return [...samples];
      });
      assert.ok(
        distinctRadii.length <= 3,
        `Sidebar --r must not oscillate during collapse transition, got ${distinctRadii.length} values: ${JSON.stringify(distinctRadii)}`,
      );
    } finally {
      await close();
    }
  });
});

describe('1.9 & 1.12 TreeView toggle button, expandOnRowClick, onSelect(item, event), and rest props', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { useState, type Dispatch, type SetStateAction, type SyntheticEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider, TreeView } from './src/index.ts';

const ITEMS = [
  { id: 'docs', label: 'Documents', children: [{ id: 'spec', label: 'Specification' }] },
  { id: 'src', label: 'Source' },
];

type LogEntry = { id: string; hasEvent: boolean; eventType: string | null };

function App() {
  const [sel1, setSel1] = useState<string | undefined>(undefined);
  const [sel2, setSel2] = useState<string | undefined>(undefined);
  const [log1, setLog1] = useState<LogEntry[]>([]);
  const [log2, setLog2] = useState<LogEntry[]>([]);

  const record = (setter: Dispatch<SetStateAction<LogEntry[]>>, setSel: (id: string) => void) =>
    (item: { id: string }, ev?: Event | SyntheticEvent) => {
      setSel(item.id);
      setter((prev) => [
        ...prev,
        { id: item.id, hasEvent: typeof ev === 'object' && ev !== null && 'type' in ev, eventType: ev?.type ?? null },
      ]);
    };

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ display: 'flex', gap: 32, padding: 24 }}>
        <div id="wrap-default">
          <TreeView
            {...({
              id: 'my-tree',
              'data-testid': 'custom-tree',
              'data-has-more-below': 'true',
              items: ITEMS,
              selectedId: sel1,
              onSelect: record(setLog1, setSel1),
            } as Record<string, unknown>)}
          />
          <output id="log1">{JSON.stringify(log1)}</output>
          <output id="sel1">{sel1 ?? ''}</output>
        </div>
        <div id="wrap-no-expand">
          <TreeView
            {...({
              items: ITEMS,
              selectedId: sel2,
              expandOnRowClick: false,
              onSelect: record(setLog2, setSel2),
            } as Record<string, unknown>)}
          />
          <output id="log2">{JSON.stringify(log2)}</output>
          <output id="sel2">{sel2 ?? ''}</output>
        </div>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('forwards rest attributes, separates toggle clicks from selection, respects expandOnRowClick, passes event to onSelect, and keeps one tab stop', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl);
    try {
      await waitFrames(page, 3);

      // 1.12 rest attributes
      const rootAttrs = await page.evaluate(() => {
        const el = document.querySelector('#wrap-default [data-slot="tree-view"]');
        return el
          ? {
              id: el.getAttribute('id'),
              testId: el.getAttribute('data-testid'),
              hasMore: el.getAttribute('data-has-more-below'),
            }
          : null;
      });
      assert.deepEqual(rootAttrs, { id: 'my-tree', testId: 'custom-tree', hasMore: 'true' });

      // Dedicated non-interactive toggle affordance & single roving tab stop
      const roving = await page.evaluate(() => {
        const tree = document.getElementById('my-tree')!;
        const toggles = [...tree.querySelectorAll<HTMLElement>('[data-slot="tree-view-toggle"]')];
        const items = [...tree.querySelectorAll<HTMLElement>('[role="treeitem"]')];
        const tabZeroItems = items.filter((el) => el.getAttribute('tabindex') === '0').length;
        const tabZeroToggles = toggles.filter((el) => el.tabIndex >= 0).length;
        return {
          toggleCount: toggles.length,
          toggleTag: toggles[0]?.tagName.toLowerCase() ?? null,
          toggleAriaHidden: toggles[0]?.closest('[aria-hidden="true"]') !== null,
          tabZeroItems,
          tabZeroToggles,
        };
      });
      assert.equal(roving.toggleCount, 1, 'only parent node with children renders tree-view-toggle');
      assert.equal(roving.toggleTag, 'span', 'toggle inside role="treeitem" must not nest an interactive button');
      assert.equal(roving.toggleAriaHidden, true, 'decorative toggle affordance must stay aria-hidden');
      assert.equal(roving.tabZeroItems, 1, 'TreeView must expose exactly one roving tabindex="0" treeitem');
      assert.equal(roving.tabZeroToggles, 0, 'toggle must stay out of tab sequence');

      const docsItem = page.locator('#my-tree [role="treeitem"]').first();
      const docsToggle = docsItem.locator('[data-slot="tree-view-toggle"]');

      // Clicking toggle flips aria-expanded without calling onSelect
      const initialExpanded = await docsItem.getAttribute('aria-expanded');
      await docsToggle.click();
      assert.notEqual(await docsItem.getAttribute('aria-expanded'), initialExpanded);
      assert.equal(await page.locator('#log1').textContent(), '[]', 'toggle click must not call onSelect');
      assert.equal(await page.locator('#sel1').textContent(), '', 'toggle click must not change selectedId');

      // Reset to collapsed via toggle
      await docsToggle.click();
      assert.equal(await docsItem.getAttribute('aria-expanded'), initialExpanded);
      assert.equal(await page.locator('#log1').textContent(), '[]');

      // Default expandOnRowClick={true}: clicking row label toggles AND calls onSelect(item, event)
      await docsItem.getByText('Documents', { exact: true }).click();
      assert.notEqual(await docsItem.getAttribute('aria-expanded'), initialExpanded);
      const log1 = JSON.parse((await page.locator('#log1').textContent()) || '[]') as Array<{
        id: string;
        hasEvent: boolean;
        eventType: string | null;
      }>;
      assert.equal(log1.length, 1);
      assert.equal(log1[0]!.id, 'docs');
      assert.equal(log1[0]!.hasEvent, true, 'onSelect must receive triggering event as 2nd argument');
      assert.equal(log1[0]!.eventType, 'click');

      // expandOnRowClick={false}: clicking row label selects WITHOUT toggling
      const docsItem2 = page.locator('#wrap-no-expand [role="treeitem"]').first();
      const init2 = await docsItem2.getAttribute('aria-expanded');
      await docsItem2.getByText('Documents', { exact: true }).click();
      assert.equal(await docsItem2.getAttribute('aria-expanded'), init2, 'expandOnRowClick={false} must not toggle on row click');
      const log2 = JSON.parse((await page.locator('#log2').textContent()) || '[]') as Array<{
        id: string;
        hasEvent: boolean;
      }>;
      assert.equal(log2.length, 1);
      assert.equal(log2[0]!.id, 'docs');
      assert.equal(log2[0]!.hasEvent, true);
    } finally {
      await close();
    }
  });
});

describe('1.10 Sidebar maxHeight and stickyBottomOffset props', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, Sidebar } from './src/index.ts';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, height: 2000, alignItems: 'flex-start' }}>
        <div id="sb-offset" style={{ width: 900 }}>
          <Sidebar
            sticky
            stickyTop="48px"
            {...({ stickyBottomOffset: 24 } as Record<string, unknown>)}
          >
            <div>Offset sidebar</div>
          </Sidebar>
        </div>
        <div id="sb-max" style={{ width: 900 }}>
          <Sidebar
            sticky
            stickyTop="48px"
            {...({ maxHeight: 320 } as Record<string, unknown>)}
          >
            <div>Fixed maxHeight sidebar</div>
          </Sidebar>
        </div>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('resolves stickyBottomOffset and explicit maxHeight on sticky Sidebar', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl, { width: 1200, height: 800 });
    try {
      await waitFrames(page, 3);
      const res = await page.evaluate(() => {
        const offsetSb = document.querySelector('#sb-offset [data-slot="sidebar"]') as HTMLElement;
        const maxSb = document.querySelector('#sb-max [data-slot="sidebar"]') as HTMLElement;
        return {
          offsetMaxHeight: Number.parseFloat(getComputedStyle(offsetSb).maxHeight),
          explicitMaxHeight: Number.parseFloat(getComputedStyle(maxSb).maxHeight),
          vh: window.innerHeight,
        };
      });
      assert.ok(
        Math.abs(res.offsetMaxHeight - (res.vh - 72)) <= 1.5,
        `expected maxHeight ~${res.vh - 72}px with stickyTop="48px" + stickyBottomOffset={24}, got ${res.offsetMaxHeight}`,
      );
      assert.ok(
        Math.abs(res.explicitMaxHeight - 320) <= 1.5,
        `expected maxHeight ~320px, got ${res.explicitMaxHeight}`,
      );
    } finally {
      await close();
    }
  });
});

describe('1.11 ScrollArea axis- and overflow-aware overscroll-behavior', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, ScrollArea } from './src/index.ts';

function Box({ id, orientation, w, h }: { id: string; orientation: 'horizontal' | 'vertical' | 'both'; w: number; h: number }) {
  return (
    <div id={id} style={{ width: 200, height: 120 }}>
      <ScrollArea orientation={orientation} style={{ width: 200, height: 120 }}>
        <div style={{ width: w, height: h }}>content</div>
      </ScrollArea>
    </div>
  );
}

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: 16 }}>
        <Box id="sa-h-ovf" orientation="horizontal" w={500} h={60} />
        <Box id="sa-v-no" orientation="vertical" w={100} h={60} />
        <Box id="sa-v-ovf" orientation="vertical" w={100} h={400} />
        <Box id="sa-b-h" orientation="both" w={500} h={60} />
        <Box id="sa-b-v" orientation="both" w={100} h={400} />
        <Box id="sa-b-both" orientation="both" w={500} h={400} />
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('sets overscroll-behavior per axis based on orientation and real overflow', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl);
    try {
      await waitFrames(page, 4);
      await page.waitForTimeout(100);
      const cases = [
        { id: 'sa-h-ovf', ovfX: true, ovfY: false, expX: 'contain', expY: 'auto' },
        { id: 'sa-v-no', ovfX: false, ovfY: false, expX: 'auto', expY: 'auto' },
        { id: 'sa-v-ovf', ovfX: false, ovfY: true, expX: 'auto', expY: 'contain' },
        { id: 'sa-b-h', ovfX: true, ovfY: false, expX: 'contain', expY: 'auto' },
        { id: 'sa-b-v', ovfX: false, ovfY: true, expX: 'auto', expY: 'contain' },
        { id: 'sa-b-both', ovfX: true, ovfY: true, expX: 'contain', expY: 'contain' },
      ] as const;

      const actual = await page.evaluate((ids) => {
        return ids.map((id) => {
          const vp = document.querySelector(`#${id} [data-slot="scroll-area-viewport"]`) as HTMLElement;
          const cs = getComputedStyle(vp);
          return {
            id,
            ovfX: vp.scrollWidth > vp.clientWidth + 1,
            ovfY: vp.scrollHeight > vp.clientHeight + 1,
            x: cs.overscrollBehaviorX,
            y: cs.overscrollBehaviorY,
          };
        });
      }, cases.map((c) => c.id));

      for (const expected of cases) {
        const got = actual.find((a) => a.id === expected.id)!;
        assert.equal(got.ovfX, expected.ovfX, `${expected.id} horizontal overflow precondition`);
        assert.equal(got.ovfY, expected.ovfY, `${expected.id} vertical overflow precondition`);
        assert.equal(got.x, expected.expX, `${expected.id} overscrollBehaviorX`);
        assert.equal(got.y, expected.expY, `${expected.id} overscrollBehaviorY`);
      }
    } finally {
      await close();
    }
  });
});

describe('1.13 DataTable bottom outer row concentric corners', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { DataTable, MonolithProvider } from './src/index.ts';

const density = new URLSearchParams(location.search).get('density') === 'dense' ? 'dense' : 'editorial';

const rows = [
  { id: '1', name: 'Alpha', role: 'Owner', status: 'Active' },
  { id: '2', name: 'Beta', role: 'Editor', status: 'Active' },
  { id: '3', name: 'Gamma', role: 'Viewer', status: 'Idle' },
];

function App() {
  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: 24, maxWidth: 640 }}>
        <DataTable
          columns={[
            { id: 'name', header: 'Name', accessor: (r) => r.name },
            { id: 'role', header: 'Role', accessor: (r) => r.role },
            { id: 'status', header: 'Status', accessor: (r) => r.status },
          ]}
          data={rows}
          getRowId={(r) => r.id}
        />
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  for (const density of ['editorial', 'dense'] as const) {
    it(`keeps bottom row outer cell corners concentric in ${density} density`, async () => {
      const { page, close } = await openHarnessPage(browser, `${harness.baseUrl}?density=${density}`);
      try {
        await waitFrames(page, 4);
        const data = await page.evaluate((helpers) => {
          // eslint-disable-next-line no-new-func
          const { readCornerR } = new Function(`${helpers}; return { readCornerR };`)() as {
            readCornerR: (el: Element, edge?: string) => number;
          };
          const shell = document.querySelector('[data-slot="data-table"]') as HTMLElement;
          const lastRow = [...shell.querySelectorAll('tbody tr')].at(-1)!;
          const leftCell = lastRow.querySelector('td.monolith-shape-l') as HTMLElement | null;
          const rightCell = lastRow.querySelector('td.monolith-shape-r') as HTMLElement | null;
          const shellRect = shell.getBoundingClientRect();
          const borderBottomWidth = Number.parseFloat(getComputedStyle(shell).borderBottomWidth) || 0;
          const leftRect = leftCell?.getBoundingClientRect();
          const bottomPad = leftRect ? Math.max(0, shellRect.bottom - leftRect.bottom - borderBottomWidth) : 0;
          return {
            hasLeft: Boolean(leftCell),
            hasRight: Boolean(rightCell),
            shortSide: Math.min(shellRect.width, shellRect.height),
            bottomPad,
            borderBottomWidth,
            leftR: leftCell ? readCornerR(leftCell, 'borderBottomLeftRadius') : -1,
            rightR: rightCell ? readCornerR(rightCell, 'borderBottomRightRadius') : -1,
          };
        }, BROWSER_HELPERS);

        assert.equal(data.hasLeft, true, 'bottom row must expose td.monolith-shape-l');
        assert.equal(data.hasRight, true, 'bottom row must expose td.monolith-shape-r');
        const maxR = innerCornerRadius(data.shortSide, data.bottomPad, density, data.borderBottomWidth || 1);
        assert.ok(
          data.leftR <= maxR + 0.5,
          `${density} left bottom cell radius ${data.leftR} exceeds concentric limit ${maxR}`,
        );
        assert.ok(
          data.rightR <= maxR + 0.5,
          `${density} right bottom cell radius ${data.rightR} exceeds concentric limit ${maxR}`,
        );
      } finally {
        await close();
      }
    });
  }
});

describe('1.14 Chip and outer shell concentricity (MultiSelect, TagInput, Combobox)', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { Combobox, MonolithProvider, MultiSelect, TagInput } from './src/index.ts';

const density = new URLSearchParams(location.search).get('density') === 'dense' ? 'dense' : 'editorial';

function App() {
  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 420 }}>
        <div id="ms-host">
          <MultiSelect
            options={[
              { value: 'a', label: 'Alpha' },
              { value: 'b', label: 'Beta' },
            ]}
            defaultValue={['a', 'b']}
            ariaLabel="Multi"
          />
        </div>
        <div id="tag-host">
          <TagInput defaultValue={['Alpha', 'Beta']} />
        </div>
        <div id="cb-host">
          <Combobox
            options={[
              { value: 'a', label: 'Alpha' },
              { value: 'b', label: 'Beta' },
            ]}
            defaultValue="a"
            ariaLabel="Combo"
          />
        </div>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  for (const density of ['editorial', 'dense'] as const) {
    it(`enforces border-aware concentric radii inside MultiSelect, TagInput, and Combobox in ${density} density`, async () => {
      const { page, close } = await openHarnessPage(browser, `${harness.baseUrl}?density=${density}`);
      try {
        await waitFrames(page, 4);
        const measurements = await page.evaluate((helpers) => {
          // eslint-disable-next-line no-new-func
          const { readCornerR } = new Function(`${helpers}; return { readCornerR };`)() as {
            readCornerR: (el: Element, edge?: string) => number;
          };

          function measurePair(outer: Element, inner: Element, sideHint: 'start' | 'end') {
            const oRect = outer.getBoundingClientRect();
            const iRect = inner.getBoundingClientRect();
            const ocs = getComputedStyle(outer);
            const bTop = Number.parseFloat(ocs.borderTopWidth) || 0;
            const bBottom = Number.parseFloat(ocs.borderBottomWidth) || 0;
            const bLeft = Number.parseFloat(ocs.borderLeftWidth) || 0;
            const bRight = Number.parseFloat(ocs.borderRightWidth) || 0;
            const b = Math.max(bTop, bBottom, bLeft, bRight);
            const pTop = iRect.top - (oRect.top + bTop);
            const pBottom = (oRect.bottom - bBottom) - iRect.bottom;
            const pSide = sideHint === 'start'
              ? iRect.left - (oRect.left + bLeft)
              : (oRect.right - bRight) - iRect.right;
            return {
              outerR: readCornerR(outer),
              innerR: readCornerR(inner),
              innerHeight: iRect.height,
              b,
              pad: Math.max(0, Math.min(pTop, pBottom, pSide)),
            };
          }

          function findBorderedShell(start: Element, boundary: Element, fallback: HTMLElement): HTMLElement {
            let cur: Element | null = start.parentElement;
            while (cur && cur !== boundary) {
              if ((Number.parseFloat(getComputedStyle(cur).borderTopWidth) || 0) > 0) {
                return cur as HTMLElement;
              }
              cur = cur.parentElement;
            }
            return fallback;
          }

          function inspectChips(hostId: string, shellSelector: string) {
            const host = document.getElementById(hostId)!;
            const root = host.querySelector(shellSelector) as HTMLElement;
            const buttons = [...root.querySelectorAll<HTMLElement>('button')];
            const removeBtn =
              buttons.find((b) => /remove|delete/i.test(b.getAttribute('aria-label') || '')) ??
              buttons.find((b) => b.parentElement !== root && b.textContent?.trim() === '×') ??
              buttons.find((b) => b.parentElement !== root) ??
              buttons[0]!;
            const chip = removeBtn.parentElement as HTMLElement;
            const shell = findBorderedShell(chip, host, root);
            return {
              shellToChip: measurePair(shell, chip, 'start'),
              chipToRemove: measurePair(chip, removeBtn, 'end'),
            };
          }

          const cbShell = document.querySelector('#cb-host [data-slot="combobox"]') as HTMLElement;
          const cbContainer = cbShell.querySelector('input')?.parentElement ?? cbShell;
          const cbInnerButtons = [...cbContainer.querySelectorAll('button')].filter(
            (btn) => btn.getBoundingClientRect().width > 0 && btn.getBoundingClientRect().height > 0,
          );
          const cbShellEl = Number.parseFloat(getComputedStyle(cbContainer).borderTopWidth) > 0 ? cbContainer : cbShell;

          return {
            multiSelect: inspectChips('ms-host', '[data-slot="multi-select"]'),
            tagInput: inspectChips('tag-host', '[data-slot="tag-input"]'),
            comboboxButtons: cbInnerButtons.map((btn) => measurePair(cbShellEl, btn, 'end')),
          };
        }, BROWSER_HELPERS);

        const assertConcentric = (
          label: string,
          pair: { outerR: number; innerR: number; b: number; pad: number },
        ) => {
          const limit = Math.max(0, pair.outerR - pair.b - GAMMA * pair.pad);
          assert.ok(
            pair.innerR <= limit + 0.5,
            `${density} ${label}: innerR=${pair.innerR.toFixed(2)} exceeds outerR(${pair.outerR.toFixed(2)}) - b(${pair.b}) - GAMMA*P(${(GAMMA * pair.pad).toFixed(2)}) = ${limit.toFixed(2)}`,
          );
        };

        assertConcentric('MultiSelect shell->chip', measurements.multiSelect.shellToChip);
        assertConcentric('MultiSelect chip->remove', measurements.multiSelect.chipToRemove);
        assertConcentric('TagInput shell->chip', measurements.tagInput.shellToChip);
        assertConcentric('TagInput chip->remove', measurements.tagInput.chipToRemove);

        const tagPair = measurements.tagInput.shellToChip;
        const expectedTagChipR = Math.min(
          cornerRadius(tagPair.innerHeight, 0, density),
          Math.max(0, tagPair.outerR - tagPair.b - GAMMA * tagPair.pad),
        );
        assert.ok(
          Math.abs(tagPair.innerR - expectedTagChipR) <= 0.75,
          `${density} TagInput chip radius ${tagPair.innerR.toFixed(2)} should match shell-constrained formula ${expectedTagChipR.toFixed(2)}`,
        );

        assert.ok(measurements.comboboxButtons.length >= 1, 'Combobox must expose at least one inner control button');
        for (const [idx, pair] of measurements.comboboxButtons.entries()) {
          assertConcentric(`Combobox shell->button[${idx}]`, pair);
        }
      } finally {
        await close();
      }
    });
  }
});

describe('1.15 SplitButton 1px border subtraction on both halves', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, SplitButton } from './src/index.ts';

const density = new URLSearchParams(location.search).get('density') === 'dense' ? 'dense' : 'editorial';

function App() {
  return (
    <MonolithProvider theme="dark" density={density}>
      <div style={{ padding: 24 }}>
        <SplitButton items={[{ id: '1', label: 'Duplicate' }, { id: '2', label: 'Archive' }]}>
          Publish
        </SplitButton>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  for (const density of ['editorial', 'dense'] as const) {
    it(`subtracts the 1px group border on both left and right halves in ${density} density`, async () => {
      const { page, close } = await openHarnessPage(browser, `${harness.baseUrl}?density=${density}`);
      try {
        await waitFrames(page, 3);
        const data = await page.evaluate((helpers) => {
          // eslint-disable-next-line no-new-func
          const { readCornerR } = new Function(`${helpers}; return { readCornerR };`)() as {
            readCornerR: (el: Element, edge?: string) => number;
          };
          const group = document.querySelector('[data-slot="split-button"]') as HTMLElement;
          const left = group.querySelector('.monolith-shape-l') as HTMLElement | null;
          const right = group.querySelector('.monolith-shape-r') as HTMLElement | null;
          return {
            borderWidth: Number.parseFloat(getComputedStyle(group).borderTopWidth) || 0,
            groupR: readCornerR(group),
            leftR: left ? readCornerR(left, 'borderTopLeftRadius') : -1,
            rightR: right ? readCornerR(right, 'borderTopRightRadius') : -1,
          };
        }, BROWSER_HELPERS);

        assert.ok(Math.abs(data.borderWidth - 1) <= 0.1, `expected 1px border on SplitButton, got ${data.borderWidth}`);
        const expected = Math.max(0, data.groupR - 1);
        for (const [side, r] of [['left', data.leftR], ['right', data.rightR]] as const) {
          assert.ok(
            r <= expected + 0.25 && r >= expected - 0.5,
            `${density} SplitButton ${side} radius ${r} must equal groupRadius - 1 (${expected})`,
          );
        }
      } finally {
        await close();
      }
    });
  }
});

describe('1.16 PropertyInspector settled block size during section toggle', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, PropertyInspector } from './src/index.ts';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, width: 320 }}>
        <PropertyInspector
          sections={[
            {
              id: 'geom',
              title: 'Geometry',
              items: Array.from({ length: 7 }, (_, i) => ({
                id: 'p' + i,
                label: 'Prop ' + i,
                value: String((i + 1) * 12) + 'px',
              })),
            },
            {
              id: 'light',
              title: 'Lighting',
              items: [{ id: 'elev', label: 'Elevation', value: 'Level 2' }],
            },
          ]}
        />
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('keeps --r, body padding, and trigger radius settled while toggling a section closed and open', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl);
    try {
      await waitFrames(page, 4);

      async function sampleToggle() {
        return page.evaluate(async () => {
          const root = document.querySelector('[data-slot="property-inspector"]') as HTMLElement;
          const trigger = root.querySelector('button[aria-expanded]') as HTMLButtonElement;
          const panelId = trigger.getAttribute('aria-controls');
          const panel = (panelId ? document.getElementById(panelId) : null) ??
            ((trigger.nextElementSibling ?? trigger.parentElement?.nextElementSibling) as HTMLElement | null);
          const frames: Array<{ t: number; rootR: string; pad: string; trigR: string; h: number }> = [];

          trigger.click();
          const start = performance.now();
          while (performance.now() - start < 320) {
            frames.push({
              t: performance.now() - start,
              rootR: getComputedStyle(root).getPropertyValue('--r').trim(),
              pad: getComputedStyle(panel ?? root).padding,
              trigR: getComputedStyle(trigger).borderTopLeftRadius,
              h: root.getBoundingClientRect().height,
            });
            await new Promise<void>((r) => requestAnimationFrame(() => r()));
          }

          let changes = 0;
          let lastChangeFrame = -1;
          let lastChangeMs = -1;
          for (let i = 1; i < frames.length; i += 1) {
            const prev = frames[i - 1]!;
            const cur = frames[i]!;
            if (cur.rootR !== prev.rootR || cur.pad !== prev.pad || cur.trigR !== prev.trigR) {
              changes += 1;
              lastChangeFrame = i;
              lastChangeMs = cur.t;
            }
          }
          const minH = Math.min(...frames.map((f) => f.h));
          const maxH = Math.max(...frames.map((f) => f.h));
          return { frameCount: frames.length, changes, lastChangeFrame, lastChangeMs, deltaH: maxH - minH };
        });
      }

      const closeRun = await sampleToggle();
      assert.ok(closeRun.deltaH > 40, `section close must meaningfully change height, got ${closeRun.deltaH}px`);
      assert.ok(
        closeRun.changes <= 2 && closeRun.lastChangeMs <= 120,
        `closing section must hold settled geometry (changes=${closeRun.changes}, lastChangeFrame=${closeRun.lastChangeFrame}, lastChangeMs=${closeRun.lastChangeMs.toFixed(1)}ms)`,
      );

      await page.waitForTimeout(150);
      const openRun = await sampleToggle();
      assert.ok(openRun.deltaH > 40, `section re-open must meaningfully change height, got ${openRun.deltaH}px`);
      assert.ok(
        openRun.changes <= 2 && openRun.lastChangeMs <= 120,
        `re-opening section must hold settled geometry (changes=${openRun.changes}, lastChangeFrame=${openRun.lastChangeFrame}, lastChangeMs=${openRun.lastChangeMs.toFixed(1)}ms)`,
      );
    } finally {
      await close();
    }
  });
});

describe('1.17 ScrollStage and AppShell optional contained embedding', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { AppShell, MonolithProvider, ScrollStage } from './src/index.ts';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div id="stage-contained-wrap" style={{ height: 400 }}>
        <ScrollStage runwayVh={120} {...({ contained: true } as Record<string, unknown>)}>
          <div>Contained stage</div>
        </ScrollStage>
      </div>
      <div id="stage-default-wrap" style={{ height: 400 }}>
        <ScrollStage runwayVh={120}>
          <div>Default stage</div>
        </ScrollStage>
      </div>
      <div id="shell-contained-wrap" style={{ height: 400 }}>
        <AppShell {...({ contained: true } as Record<string, unknown>)}>
          <div>Contained shell</div>
        </AppShell>
      </div>
      <div id="shell-default-wrap" style={{ height: 400 }}>
        <AppShell>
          <div>Default shell</div>
        </AppShell>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('constrains contained ScrollStage and AppShell to their 400px wrapper while preserving 100dvh defaults', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl, { width: 1100, height: 800 });
    try {
      await waitFrames(page, 3);
      const metrics = await page.evaluate(() => {
        const scVp = document.querySelector('#stage-contained-wrap [data-slot="scroll-stage-viewport"]') as HTMLElement;
        const sdVp = document.querySelector('#stage-default-wrap [data-slot="scroll-stage-viewport"]') as HTMLElement;
        const shC = document.querySelector('#shell-contained-wrap [data-slot="app-shell"]') as HTMLElement;
        const shD = document.querySelector('#shell-default-wrap [data-slot="app-shell"]') as HTMLElement;
        const parseMinH = (el: HTMLElement) => {
          const v = Number.parseFloat(getComputedStyle(el).minHeight);
          return Number.isFinite(v) ? v : 0;
        };
        return {
          scVpH: scVp.getBoundingClientRect().height,
          sdVpH: sdVp.getBoundingClientRect().height,
          shCMinH: parseMinH(shC),
          shCH: shC.getBoundingClientRect().height,
          shDMinH: parseMinH(shD),
        };
      });

      assert.ok(metrics.scVpH > 0 && metrics.scVpH <= 401, `contained ScrollStage viewport must be <=401px, got ${metrics.scVpH}`);
      assert.ok(metrics.sdVpH >= 798, `default ScrollStage viewport must use 100dvh (800px), got ${metrics.sdVpH}`);
      assert.ok(metrics.shCMinH <= 401 && metrics.shCH <= 401, `contained AppShell must not force 100dvh (minH=${metrics.shCMinH}, h=${metrics.shCH})`);
      assert.ok(metrics.shDMinH >= 798, `default AppShell must keep min-h-dvh (800px), got ${metrics.shDMinH}`);
    } finally {
      await close();
    }
  });
});

describe('1.18 DatePicker and DateRangePicker unclipped calendar shadow', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import { DatePicker, DateRangePicker, MonolithProvider } from './src/index.ts';

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 48, display: 'flex', gap: 32 }}>
        <div id="dp-wrap"><DatePicker aria-label="Pick date" /></div>
        <div id="drp-wrap"><DateRangePicker aria-label="Pick range" /></div>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  for (const picker of [
    { name: 'DatePicker', wrap: 'dp-wrap', contentSlot: 'date-picker-content' },
    { name: 'DateRangePicker', wrap: 'drp-wrap', contentSlot: 'date-range-picker-content' },
  ] as const) {
    it(`does not clip the elevation shadow for ${picker.name}`, async () => {
      const { page, close } = await openHarnessPage(browser, harness.baseUrl);
      try {
        await page.locator(`#${picker.wrap} button[aria-haspopup]`).click();
        await page.waitForSelector(`[data-slot="${picker.contentSlot}"]`);
        await page.waitForTimeout(300);

        const info = await page.evaluate((slot) => {
          function shadowExtent(boxShadow: string) {
            const extent = { top: 0, right: 0, bottom: 0, left: 0 };
            if (!boxShadow || boxShadow === 'none') return extent;
            const layers: string[] = [];
            let depth = 0;
            let start = 0;
            for (let i = 0; i < boxShadow.length; i += 1) {
              const ch = boxShadow[i]!;
              if (ch === '(') depth += 1;
              else if (ch === ')') depth -= 1;
              else if (ch === ',' && depth === 0) {
                layers.push(boxShadow.slice(start, i));
                start = i + 1;
              }
            }
            layers.push(boxShadow.slice(start));
            for (const layer of layers) {
              if (/\binset\b/.test(layer)) continue;
              const nums = [...layer.replace(/\([^)]*\)/g, '').matchAll(/-?[\d.]+px/g)].map((m) =>
                Number.parseFloat(m[0]),
              );
              const ox = nums[0] ?? 0;
              const oy = nums[1] ?? 0;
              const blur = nums[2] ?? 0;
              const spread = nums[3] ?? 0;
              extent.right = Math.max(extent.right, ox + blur + spread);
              extent.left = Math.max(extent.left, -ox + blur + spread);
              extent.bottom = Math.max(extent.bottom, oy + blur + spread);
              extent.top = Math.max(extent.top, -oy + blur + spread);
            }
            return extent;
          }

          const popup = document.querySelector(`[data-slot="${slot}"]`) as HTMLElement;
          const calendar = popup.querySelector('[data-slot="calendar"]') as HTMLElement | null;
          const pcs = getComputedStyle(popup);
          const ccs = calendar ? getComputedStyle(calendar) : null;
          const parentCs = popup.parentElement ? getComputedStyle(popup.parentElement) : null;
          const pRect = popup.getBoundingClientRect();
          const cRect = calendar?.getBoundingClientRect();

          return {
            popupShadow: pcs.boxShadow,
            calShadow: ccs?.boxShadow ?? 'none',
            popupOverflowX: pcs.overflowX,
            popupOverflowY: pcs.overflowY,
            parentOverflowX: parentCs?.overflowX ?? 'visible',
            parentOverflowY: parentCs?.overflowY ?? 'visible',
            calExtent: shadowExtent(ccs?.boxShadow ?? 'none'),
            calClearance: cRect
              ? {
                  top: cRect.top - pRect.top,
                  right: pRect.right - cRect.right,
                  bottom: pRect.bottom - cRect.bottom,
                  left: cRect.left - pRect.left,
                }
              : null,
          };
        }, picker.contentSlot);

        assert.ok(
          info.popupShadow !== 'none' || info.calShadow !== 'none',
          `${picker.name} must render an elevation shadow on the popup or calendar`,
        );

        if (info.calShadow !== 'none' && info.popupShadow === 'none') {
          const isVisible = info.popupOverflowX === 'visible' && info.popupOverflowY === 'visible';
          const fitsPad =
            info.calClearance !== null &&
            info.calClearance.top >= info.calExtent.top - 0.5 &&
            info.calClearance.right >= info.calExtent.right - 0.5 &&
            info.calClearance.bottom >= info.calExtent.bottom - 0.5 &&
            info.calClearance.left >= info.calExtent.left - 0.5;
          assert.ok(
            isVisible || fitsPad,
            `${picker.name} outer popup clips inner calendar shadow: ${JSON.stringify(info)}`,
          );
        } else {
          assert.equal(info.parentOverflowX, 'visible', `${picker.name} parent must not clip popup shadow horizontally`);
          assert.equal(info.parentOverflowY, 'visible', `${picker.name} parent must not clip popup shadow vertically`);
        }
      } finally {
        await close();
      }
    });
  }
});

describe('Packaging, README, and JSDoc contracts', () => {
  it('documents Tailwind scope, raw .monolith-shape warning, lucide-react isolation, and prop conventions in README', () => {
    const readme = readFileSync(resolve(uiPkgDir, 'README.md'), 'utf8');

    // Tailwind scope limitation
    assert.match(readme, /styles\.css/, 'README must discuss styles.css');
    assert.match(readme, /only\b[\s\S]{0,120}@mozole\/monolith/i, 'README must note styles.css only ships classes used by @mozole/monolith');
    assert.match(readme, /separate stylesheet|own stylesheet/i, 'README must guide non-Tailwind apps to style custom layouts in a separate stylesheet using tokens');
    assert.match(readme, /token/i);

    // Raw .monolith-shape warning
    assert.match(readme, /\.monolith-shape/);
    assert.match(readme, /--r/);
    assert.match(readme, /16px/);
    for (const recommended of ['Surface', 'Card', 'MeasuredShape']) {
      assert.ok(readme.includes(recommended), `README must recommend ${recommended} instead of raw .monolith-shape`);
    }

    // lucide-react dependency and pnpm isolation
    assert.match(readme, /lucide-react/);
    assert.ok(readme.includes('^0.511.0'), 'README must document lucide-react ^0.511.0 range');
    assert.match(readme, /pnpm/i, 'README must note pnpm strict isolation for lucide-react');

    // Prop conventions
    for (const [component, prop] of [
      ['IconButton', 'children'],
      ['InputGroup', 'leading'],
      ['InputGroup', 'trailing'],
      ['Banner', 'children'],
      ['EmptyState', 'heading'],
      ['MediaFrame', '16/9'],
      ['Scrim', 'direction'],
    ] as const) {
      assert.ok(readme.includes(component), `README prop conventions must cover ${component}`);
      assert.ok(readme.includes(prop), `README prop conventions must cover ${component} (${prop})`);
    }
  });

  it('exposes all 7 wave subpath exports in package.json pointing to valid dist/components/wave*/index.* files', (t) => {
    const pkg = JSON.parse(readFileSync(resolve(uiPkgDir, 'package.json'), 'utf8')) as {
      exports: Record<string, string | { types?: string; import?: string; default?: string }>;
    };
    const hasDist = existsSync(resolve(uiPkgDir, 'dist'));
    const subpaths = [
      './surfaces-actions',
      './core-forms',
      './advanced-forms',
      './navigation',
      './overlays',
      './data-feedback',
      './data-visualization',
    ] as const;

    for (const key of subpaths) {
      const entry = pkg.exports[key];
      assert.ok(entry && typeof entry === 'object', `package.json exports must expose ${key}`);
      assert.match(entry.types ?? '', /^\.\/dist\/components\/wave\d+-[a-z-]+\/index\.d\.ts$/, `${key}.types format`);
      assert.match(entry.import ?? '', /^\.\/dist\/components\/wave\d+-[a-z-]+\/index\.js$/, `${key}.import format`);
      assert.match(entry.default ?? '', /^\.\/dist\/components\/wave\d+-[a-z-]+\/index\.js$/, `${key}.default format`);
      if (hasDist) {
        assert.ok(existsSync(resolve(uiPkgDir, entry.types!)), `missing built file ${entry.types}`);
        assert.ok(existsSync(resolve(uiPkgDir, entry.import!)), `missing built file ${entry.import}`);
        assert.ok(existsSync(resolve(uiPkgDir, entry.default!)), `missing built file ${entry.default}`);
      }
    }
    if (!hasDist) {
      t.skip('packages/ui/dist not built; skipping built subpath file existence checks');
    }
  });

  it('3.3 & 3.4 documents Stat self-card surface and AppShell <main> landmark in JSDoc', () => {
    const statSrc = readFileSync(
      resolve(uiPkgDir, 'src/components/wave6-data-feedback/Stat.tsx'),
      'utf8',
    );
    const statDoc = extractJsDocBefore(statSrc, /export function Stat\b/);
    assert.ok(statDoc, 'Stat must have JSDoc');
    assert.match(statDoc, /card|surface|frame|border/i, 'Stat JSDoc must note its own framed/bordered card surface');
    assert.match(statDoc, /do not wrap|don't wrap|avoid wrapping|never wrap/i, 'Stat JSDoc must warn not to wrap inside <Card>');
    assert.match(statDoc, /<Card\b/i, 'Stat JSDoc must mention <Card>');

    const shellSrc = readFileSync(
      resolve(uiPkgDir, 'src/components/wave4-navigation/AppShell.tsx'),
      'utf8',
    );
    const shellDoc = extractJsDocBefore(shellSrc, /export function AppShell\b/);
    assert.ok(shellDoc, 'AppShell must have JSDoc');
    assert.match(shellDoc, /<main>|main\b.*landmark/is, 'AppShell JSDoc must note it renders its own <main> landmark');
    assert.match(shellDoc, /do not nest|don't nest|avoid nesting|never nest/i, 'AppShell JSDoc must warn not to nest another <main>');
  });
});

describe('T-1 TimePicker 12h outer scrollbar placement', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider, TimePicker } from './src/index.ts';

function App() {
  const [v, setV] = useState<string | null>('09:30');
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24 }}>
        <TimePicker format="12h" minuteStep={5} value={v} onChange={setV} aria-label="Time 12h" />
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('places Hours and Minutes scrollbars outside the band, hidden at rest, and omits Period scrollbar', async () => {
    const { page, close } = await openHarnessPage(browser, harness.baseUrl, { width: 1100, height: 800 });
    try {
      await page.locator('button[aria-haspopup]').click();
      await page.waitForSelector('[data-slot="time-picker-content"] [data-slot="time-wheel"]');
      await page.waitForTimeout(400);

      const r = await page.evaluate(() => {
        const popup = document.querySelector('[data-slot="time-picker-content"]') as HTMLElement;
        const band = (document.querySelector('[data-slot="time-wheel-band"]') as HTMLElement).getBoundingClientRect();
        const p = popup.getBoundingClientRect();
        const info = (label: string) => {
          const wheel = document.querySelector(`[data-slot="time-wheel"][aria-label="${label}"]`) as HTMLElement;
          const track = wheel.querySelector('[data-orientation="vertical"]') as HTMLElement | null;
          const t = track?.getBoundingClientRect();
          return {
            hasVisible: track !== null && getComputedStyle(track).display !== 'none',
            left: t?.left ?? 0,
            right: t?.right ?? 0,
            opacity: track ? Number(getComputedStyle(track).opacity) : 1,
          };
        };
        return {
          hours: info('Hours'),
          minutes: info('Minutes'),
          period: info('Period'),
          popupLeft: p.left,
          popupRight: p.right,
          bandLeft: band.left,
          bandRight: band.right,
        };
      });

      assert.equal(r.hours.hasVisible, true);
      assert.equal(r.minutes.hasVisible, true);
      assert.ok(r.hours.right <= r.bandLeft, 'Hours track must lie outside band on start side');
      assert.ok(r.hours.left - r.popupLeft >= 3, `Hours track must keep >=3px from popup edge, got ${r.hours.left - r.popupLeft}`);
      assert.equal(r.hours.opacity, 0, 'Hours track must be hidden at rest');

      assert.ok(r.minutes.left >= r.bandRight, 'Minutes track must lie outside band on end side');
      assert.ok(r.popupRight - r.minutes.right >= 3, `Minutes track must keep >=3px from popup edge, got ${r.popupRight - r.minutes.right}`);
      assert.equal(r.minutes.opacity, 0, 'Minutes track must be hidden at rest');

      assert.equal(r.period.hasVisible, false, 'Period wheel must have no visible scrollbar track');
    } finally {
      await close();
    }
  });
});

describe('T-2 Field SSR aria-describedby wiring', () => {
  it('links both FieldDescription and FieldError IDs into input aria-describedby during SSR', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        UI.MonolithProvider,
        null,
        React.createElement(
          UI.Field,
          { invalid: true },
          React.createElement(UI.FieldLabel, null, 'Email'),
          React.createElement(UI.Input, null),
          React.createElement(UI.FieldDescription, null, 'Use your work email'),
          React.createElement(UI.FieldError, { match: true }, 'Invalid email format'),
        ),
      ),
    );

    const descTag = extractTag(html, /<[^>]*\bdata-slot="field-description"[^>]*>/);
    const errTag = extractTag(html, /<[^>]*\bdata-slot="field-error"[^>]*>/);
    const inputTag = extractTag(html, /<input\b[^>]*>/);

    assert.ok(descTag, 'FieldDescription must render');
    assert.ok(errTag, 'FieldError must render when invalid');
    assert.ok(inputTag, 'Input must render');

    const descId = extractAttr(descTag, 'id');
    const errId = extractAttr(errTag, 'id');
    const describedBy = extractAttr(inputTag, 'aria-describedby');

    assert.ok(descId && descId.length > 0, 'FieldDescription must carry a non-empty id');
    assert.ok(errId && errId.length > 0, 'FieldError must carry a non-empty id');
    assert.ok(describedBy, 'Input must render aria-describedby during SSR');

    const ids = describedBy.trim().split(/\s+/);
    assert.ok(ids.includes(descId), `aria-describedby (${describedBy}) must include FieldDescription id (${descId})`);
    assert.ok(ids.includes(errId), `aria-describedby (${describedBy}) must include FieldError id (${errId})`);
  });
});

describe('T-3 Combobox frosted and stepped-down glass', () => {
  let browser: Browser;
  let harness: MountedHarness;

  const HARNESS = `
import { createRoot } from 'react-dom/client';
import {
  Button,
  Combobox,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  MonolithProvider,
} from './src/index.ts';

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
];

function App() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 360 }}>
        <div id="cb-standalone">
          <Combobox options={OPTIONS} ariaLabel="Standalone" />
        </div>
        <Dialog>
          <DialogTrigger render={<Button id="open-dlg">Open dialog</Button>} />
          <DialogContent>
            <DialogTitle>Nested combobox</DialogTitle>
            <div id="cb-nested">
              <Combobox options={OPTIONS} ariaLabel="Nested" />
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  it('uses .glass-meniscus-frosted standalone and steps down to opaque .monolith-surface-stepped inside Dialog', async () => {
    const standalone = await openHarnessPage(browser, harness.baseUrl);
    try {
      await standalone.page.locator('#cb-standalone input').click();
      await standalone.page.waitForSelector('[data-slot="combobox-content"]');
      await standalone.page.waitForTimeout(250);
      const s = await standalone.page.evaluate(() => {
        const el = document.querySelector('[data-slot="combobox-content"]') as HTMLElement;
        return {
          hasFrosted: el.classList.contains('glass-meniscus-frosted'),
          backdropFilter: getComputedStyle(el).backdropFilter,
        };
      });
      assert.equal(s.hasFrosted, true, 'standalone combobox-content must have .glass-meniscus-frosted');
      assert.notEqual(s.backdropFilter, 'none', 'standalone combobox-content must apply live backdropFilter');
    } finally {
      await standalone.close();
    }

    const nested = await openHarnessPage(browser, harness.baseUrl);
    try {
      await nested.page.locator('#open-dlg').click();
      await nested.page.waitForSelector('[data-slot="dialog-content"]');
      await nested.page.locator('#cb-nested input').click();
      await nested.page.waitForSelector('[data-slot="combobox-content"]');
      await nested.page.waitForTimeout(250);
      const n = await nested.page.evaluate((helpers) => {
        // eslint-disable-next-line no-new-func
        const { parseAlpha } = new Function(`${helpers}; return { parseAlpha };`)() as {
          parseAlpha: (c: string) => number;
        };
        const el = document.querySelector('[data-slot="combobox-content"]') as HTMLElement;
        const cs = getComputedStyle(el);
        return {
          hasStepped: el.classList.contains('monolith-surface-stepped'),
          backdropFilter: cs.backdropFilter,
          bgColor: cs.backgroundColor,
          bgAlpha: parseAlpha(cs.backgroundColor),
        };
      }, BROWSER_HELPERS);
      assert.equal(n.hasStepped, true, 'nested combobox-content inside Dialog must have .monolith-surface-stepped');
      assert.equal(n.backdropFilter, 'none', 'nested combobox-content must disable backdropFilter');
      assert.equal(n.bgAlpha, 1, `nested combobox-content must have opaque Surface 3 background, got ${n.bgColor}`);
    } finally {
      await nested.close();
    }
  });
});
