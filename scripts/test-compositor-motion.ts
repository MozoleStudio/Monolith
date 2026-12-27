import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startComponentHarness, type ComponentHarnessServer } from '../packages/ui/test/harness/server.ts';
import { acquireBrowser } from './shared-browser.ts';

const EXPLICIT_URL = process.env.MONOLITH_URL;
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

const requireFromRoot = createRequire(join(repoRoot, 'package.json'));
const requireFromUi = createRequire(join(repoRoot, 'packages/ui/package.json'));
const esbuild = requireFromRoot('esbuild') as {
  build: (opts: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
};

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BentoGrid,
  BentoItem,
  Button,
  Cluster,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  GlassSurface,
  Heading,
  Input,
  Text,
  Textarea,
  Field,
  FieldDescription,
  FieldLabel,
  MonolithProvider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Prose,
  Region,
  Section,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Stack,
  SplitLayout,
  ToastProvider,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  useToast,
} from './src/index.ts';

function ToastActions({ insideDialog }: { insideDialog: boolean }) {
  const toast = useToast();
  return (
    <Button
      size="sm"
      data-testid={insideDialog ? 'toast-inside-dialog' : 'toast-standalone'}
      onClick={() =>
        toast.add({
          title: insideDialog ? 'Nested Notification' : 'Standalone Notification',
          description: 'Single-active frosted pass verification.',
          type: 'info',
        })
      }
    >
      {insideDialog ? 'Fire Toast Inside Dialog' : 'Fire Standalone Toast'}
    </Button>
  );
}

function HarnessApp() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [siblingDialogOpen, setSiblingDialogOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <ToastProvider placement="bottom-right" timeout={2500}>
        <div style={{ padding: 24, display: 'grid', gap: 16, maxWidth: 420 }}>
          <Select defaultValue="editorial" items={{ editorial: 'Editorial', dense: 'Dense' }}>
            <SelectTrigger data-testid="standalone-select-trigger">
              <SelectValue placeholder="Standalone Select" />
            </SelectTrigger>
            <SelectContent data-testid="standalone-select-popup">
              <SelectItem value="editorial">Editorial</SelectItem>
              <SelectItem value="dense">Dense</SelectItem>
            </SelectContent>
          </Select>

          <ToastActions insideDialog={false} />

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger render={<Button variant="primary" data-testid="open-nested-dialog" />}>
              Open Nested Dialog
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nested Overlay Audit</DialogTitle>
                <DialogDescription>All sub-surfaces must step down to solid surface-3.</DialogDescription>
              </DialogHeader>

              <GlassSurface variant="frosted" data-testid="nested-glass-surface">
                Nested GlassSurface
              </GlassSurface>

              <div style={{ marginTop: 12, display: 'grid', gap: 10 }}>
                <Select defaultValue="one" items={{ one: 'Option One', two: 'Option Two' }}>
                  <SelectTrigger data-testid="nested-select-trigger">
                    <SelectValue placeholder="Nested Select" />
                  </SelectTrigger>
                  <SelectContent data-testid="nested-select-popup">
                    <SelectItem value="one">Option One</SelectItem>
                    <SelectItem value="two">Option Two</SelectItem>
                  </SelectContent>
                </Select>

                <Popover>
                  <PopoverTrigger render={<Button variant="secondary" data-testid="nested-popover-trigger" />}>
                    Open Nested Popover
                  </PopoverTrigger>
                  <PopoverContent data-testid="nested-popover-popup">
                    Nested Popover Content
                  </PopoverContent>
                </Popover>

                <TooltipProvider delay={0}>
                  <Tooltip>
                    <TooltipTrigger render={<Button variant="ghost" data-testid="nested-tooltip-trigger" />}>
                      Nested Tooltip Trigger
                    </TooltipTrigger>
                    <TooltipContent data-testid="nested-tooltip-popup">
                      Nested Tooltip Text
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <ToastActions insideDialog />

                {/* A dialog may open a second, independent one: neither is nested in the other's
                    React tree, so both would otherwise hold their own backdrop filter. */}
                <Button
                  variant="secondary"
                  data-testid="open-sibling-dialog"
                  onClick={() => setSiblingDialogOpen(true)}
                >
                  Open Sibling Dialog
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={siblingDialogOpen} onOpenChange={setSiblingDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Sibling Dialog</DialogTitle>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        </div>

        {(['editorial', 'dense'] as const).map(density => (
          <MonolithProvider key={density} density={density}>
            <div data-type-probe={density}>
              <Text>Body</Text>
              <Text variant="label">Caption</Text>
              <Heading step={3}>Heading</Heading>
              <Button size="lg">Submit</Button>
              <Field>
                <FieldLabel>Name</FieldLabel>
                <Input size="sm" />
                <FieldDescription>Full name</FieldDescription>
              </Field>
              <Textarea aria-label="Notes" />
            </div>
          </MonolithProvider>
        ))}

        <div data-testid="split-probe" style={{ font: '16px monospace' }}>
          <SplitLayout main="Main" side="Side" style={{ gap: 16 }} />
        </div>
        <MonolithProvider density="dense">
          <div style={{ width: 360, containerType: 'inline-size' }}>
            <div className="monolith-container" data-testid="compact-probe">
              <Stack step="block" />
              <Stack level={4} intensity="compact" />
              <Stack step="gutter" intensity="compact" />
            </div>
          </div>
        </MonolithProvider>

        {/* Layout Law, Container Query, Nested Density, Prose & BentoGrid Audit Harness */}
        <Region data-testid="layout-region" style={{ border: '1px solid transparent' }}>
          <Section data-testid="layout-section">
            <Stack data-testid="layout-stack" level={2}>
              <Cluster data-testid="layout-cluster" level={1}>
                <span data-testid="editorial-ch-probe" style={{ fontSize: 'var(--type-base)', width: '1ch', display: 'inline-block' }}>0</span>
              </Cluster>
              <Prose data-testid="layout-prose">
                <p>
                  Monolith measures prose width in typographic ch units so reading columns remain comfortable across desktop and mobile viewports.
                </p>
              </Prose>
            </Stack>
          </Section>

          <MonolithProvider density="dense">
            <div data-testid="nested-dense-scope">
              <Button size="sm">Nested Dense Button</Button>
            </div>
          </MonolithProvider>

          <div style={{ width: '300px' }}>
            <div className="monolith-container" data-testid="container-narrow">
              Narrow container
            </div>
          </div>

          <div style={{ width: '1100px' }}>
            <div className="monolith-container" data-testid="container-wide">
              Wide container
            </div>
          </div>

          <div style={{ width: '960px' }}>
            <BentoGrid maxColumns={4} data-testid="bento-wide">
              <BentoItem weight={2} data-testid="bento-wide-weighted">Weighted</BentoItem>
              <BentoItem>Peer 1</BentoItem>
              <BentoItem>Peer 2</BentoItem>
            </BentoGrid>
          </div>

          <div style={{ width: '320px' }}>
            <BentoGrid maxColumns={4} data-testid="bento-narrow">
              <BentoItem weight={2} data-testid="bento-narrow-weighted">Weighted</BentoItem>
              <BentoItem>Peer 1</BentoItem>
            </BentoGrid>
          </div>
        </Region>
      </ToastProvider>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<HarnessApp />);
`;

async function startNestedPortalHarness(): Promise<{
  url: string;
  close: () => Promise<void>;
}> {
  const stylesPath = join(repoRoot, 'packages/ui/dist/styles.css');
  if (!existsSync(stylesPath)) {
    throw new Error('packages/ui/dist/styles.css is missing; run pnpm build before compositor tests');
  }
  const cssText = readFileSync(stylesPath, 'utf8');

  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: join(repoRoot, 'packages/ui'),
      loader: 'tsx',
      sourcefile: 'nested-harness.tsx',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    jsx: 'automatic',
    alias: {
      react: requireFromUi.resolve('react'),
      'react/jsx-runtime': requireFromUi.resolve('react/jsx-runtime'),
      'react/jsx-dev-runtime': requireFromUi.resolve('react/jsx-dev-runtime'),
      'react-dom': dirname(requireFromUi.resolve('react-dom/package.json')),
      'react-dom/client': requireFromUi.resolve('react-dom/client'),
    },
  });
  const jsBundle = built.outputFiles[0].text;

  const htmlDoc = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith Compositor & Nested Portal Harness</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body class="bg-[var(--surface-1)] text-[var(--ink-primary)]">
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

  const server = createServer((req, res) => {
    if (req.url === '/styles.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(cssText);
      return;
    }
    if (req.url === '/app.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
      res.end(jsBundle);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(htmlDoc);
  });

  await new Promise<void>((resolveListen) => {
    server.listen(0, '127.0.0.1', () => resolveListen());
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string', 'Nested portal harness did not bind a TCP port');

  return {
    url: `http://127.0.0.1:${addr.port}/`,
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.close((err) => (err ? rejectClose(err) : resolveClose()));
      }),
  };
}

let componentHarness: ComponentHarnessServer | null = null;
const baseOrigin = EXPLICIT_URL
  ? new URL(EXPLICIT_URL).origin
  : (componentHarness = await startComponentHarness()).url;

if (EXPLICIT_URL) {
  await waitForServer(baseOrigin);
}

const harness = await startNestedPortalHarness();
const browser = await acquireBrowser();

const results: Array<{ name: string; pass: boolean; error?: string }> = [];
async function runCase(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ name, pass: true });
    console.log(`  ✔ ${name}`);
  } catch (err) {
    results.push({ name, pass: false, error: (err as Error).message });
    console.error(`  ✖ ${name}\n    ${(err as Error).message}`);
  }
}

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  console.log('\nMonolith Compositor, Motion & Frosted Pass Isolation Suite:');

  await runCase('Frame-0 compositor readiness: frosted popups enter at opacity 1 with specular rim & non-blurred C2 backdrop', async () => {
    const targets: Array<{ hash: string; trigger: string; popupSelector: string; backdropSelector?: string }> = [
      {
        hash: '#components/dialog',
        trigger: 'Open Dialog',
        popupSelector: '[data-slot="dialog-content"]',
        backdropSelector: '[data-slot="dialog-backdrop"]',
      },
      {
        hash: '#components/drawer',
        trigger: 'Open Drawer',
        popupSelector: '[data-slot="drawer-content"]',
        backdropSelector: '[data-slot="drawer-backdrop"]',
      },
      {
        hash: '#components/popover',
        trigger: 'Open Popover',
        popupSelector: '[data-slot="popover-content"]',
      },
      {
        hash: '#components/dropdown-menu',
        trigger: 'Actions',
        popupSelector: '[data-slot="dropdown-menu-content"]',
      },
      {
        hash: '#components/command-palette',
        trigger: 'Open Command Palette',
        popupSelector: '[data-slot="command-palette"]',
      },
    ];

    for (const target of targets) {
      await page.goto(`${baseOrigin}/${target.hash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(160);

      await page.evaluate((sel) => {
        (window as unknown as { __frame0?: unknown }).__frame0 = null;
        const obs = new MutationObserver(() => {
          const el = document.querySelector<HTMLElement>(sel);
          if (!el) return;
          const cs = getComputedStyle(el);
          (window as unknown as { __frame0?: unknown }).__frame0 = {
            opacity: Number(cs.opacity),
            backdropFilter: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
            boxShadow: cs.boxShadow,
            hasFrostedClass: el.classList.contains('glass-meniscus-frosted'),
          };
          obs.disconnect();
        });
        obs.observe(document.body, { childList: true, subtree: true });
      }, target.popupSelector);

      await page.locator('main button', { hasText: target.trigger }).first().click();
      await page.waitForTimeout(80);

      const frame0 = await page.evaluate(
        () => (window as unknown as { __frame0?: { opacity: number; backdropFilter: string; boxShadow: string; hasFrostedClass: boolean } }).__frame0,
      );
      assert.ok(frame0, `${target.hash} failed to mount ${target.popupSelector}`);
      assert.equal(frame0.opacity, 1, `${target.popupSelector} must mount at opacity: 1 at frame 0 (got ${frame0.opacity})`);
      assert.equal(frame0.hasFrostedClass, true, `${target.popupSelector} missing .glass-meniscus-frosted`);
      assert.notEqual(frame0.backdropFilter, 'none', `${target.popupSelector} dropped backdrop-filter on frame 0`);
      assert.notEqual(frame0.boxShadow, 'none', `${target.popupSelector} missing --glass-elevation specular shadow`);

      if (target.backdropSelector) {
        const backdrop = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel);
          if (!el) return null;
          const cs = getComputedStyle(el);
          return {
            backdropFilter: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
            backgroundImage: cs.backgroundImage,
          };
        }, target.backdropSelector);
        assert.ok(backdrop, `Missing backdrop ${target.backdropSelector}`);
        assert.equal(backdrop.backdropFilter, 'none', `C2 backdrop ${target.backdropSelector} must never apply backdrop-filter blur`);
        assert.ok(backdrop.backgroundImage.includes('gradient'), `${target.backdropSelector} missing --scrim-c2 gradient`);
      }

      await page.keyboard.press('Escape');
      await page.waitForTimeout(160);
    }
  });

  await runCase('FloatingNav scroll-morph locks body scroll with paddingRight compensation and returns focus on Escape', async () => {
    const scrollLockBrowser = await acquireBrowser({ visibleScrollbars: true });
    try {
      const scrollPage = await scrollLockBrowser.newPage({ viewport: { width: 1280, height: 800 } });
      scrollPage.on('pageerror', (err) => pageErrors.push(err.message));

      await scrollPage.goto(`${baseOrigin}/#scroll`, { waitUntil: 'networkidle' });
      await scrollPage.waitForTimeout(240);

      await scrollPage.evaluate(() => window.scrollTo(0, 420));
      await scrollPage.waitForTimeout(260);
      const headerNav = scrollPage.locator('[data-slot="floating-nav"]').first();
      assert.equal(await headerNav.getAttribute('data-compact'), '', 'Scrolling >48px should morph header FloatingNav into compact state');

      // Switch the page out of overlay/hidden monolith scrollbars so a real native scrollbar
      // is laid out and body paddingRight scroll-lock compensation is genuinely exercised.
      const metricsBefore = await scrollPage.evaluate(() => {
        document.documentElement.setAttribute('data-scrollbars', 'native');
        void document.documentElement.offsetHeight;
        return {
          scrollbarWidth: window.innerWidth - document.documentElement.clientWidth,
        };
      });
      assert.ok(
        metricsBefore.scrollbarWidth > 0,
        'Expected visible native scrollbar (> 0px) so body paddingRight scroll-lock compensation is exercised',
      );
      const menuBtn = headerNav.locator('button[aria-label="Toggle navigation menu"]');
      await menuBtn.click();
      await scrollPage.waitForTimeout(180);

      const lockMetrics = await scrollPage.evaluate(() => {
        const menu = document.querySelector('[data-slot="floating-nav-menu"]');
        const cs = getComputedStyle(document.body);
        return {
          menuVisible: Boolean(menu),
          overflow: document.body.style.overflow,
          paddingRightPx: parseFloat(cs.paddingRight) || 0,
          focusInsideMenu: Boolean(menu && document.activeElement && menu.contains(document.activeElement)),
        };
      });
      assert.equal(lockMetrics.menuVisible, true);
      assert.equal(lockMetrics.overflow, 'hidden');
      assert.ok(
        lockMetrics.paddingRightPx >= metricsBefore.scrollbarWidth - 0.5,
        `Expected body paddingRight >= scrollbarWidth (${metricsBefore.scrollbarWidth}px), got ${lockMetrics.paddingRightPx}px`,
      );
      assert.equal(lockMetrics.focusInsideMenu, true, 'Menu dialog must focus close button on open');

      await scrollPage.keyboard.press('Escape');
      await scrollPage.waitForTimeout(420);
      const afterClose = await scrollPage.evaluate(() => ({
        overflow: document.body.style.overflow,
        paddingRight: document.body.style.paddingRight,
        focusedHamburger: document.activeElement?.getAttribute('aria-label') === 'Toggle navigation menu',
      }));
      assert.equal(afterClose.overflow, '');
      assert.equal(afterClose.paddingRight, '');
      assert.equal(afterClose.focusedHamburger, true, 'Escape must restore focus back to hamburger trigger');
    } finally {
      await scrollLockBrowser.close();
    }
  });

  await runCase('Tabs and ToggleGroup sliding pills settle immediately on initial mount (no fly-in) and animate after click', async () => {
    for (const check of [
      {
        hash: '#components/toggle',
        indicator: 'main [data-slot="toggle-group-indicator"]',
        firstActive: 'main [data-slot="toggle"][aria-pressed="true"]',
        nextTarget: 'main [data-slot="toggle"]:not([aria-pressed="true"])',
      },
      {
        hash: '#components/tabs',
        indicator: 'main [data-slot="tabs-indicator"]',
        firstActive: 'main [role="tab"][aria-selected="true"]',
        nextTarget: 'main [role="tab"][aria-selected="false"]',
      },
    ]) {
      await page.goto(`${baseOrigin}/${check.hash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(160);
      const initial = await page.evaluate(
        ({ indSel, actSel }) => {
          const ind = document.querySelector<HTMLElement>(indSel);
          const act = document.querySelector<HTMLElement>(actSel);
          if (!ind || !act) return null;
          const ir = ind.getBoundingClientRect();
          const ar = act.getBoundingClientRect();
          return { width: ir.width, deltaLeft: Math.abs(ir.left - ar.left), activeLeft: ar.left };
        },
        { indSel: check.indicator, actSel: check.firstActive },
      );
      assert.ok(initial && initial.width > 12, `${check.hash} pill indicator must size on mount`);
      assert.ok(initial.deltaLeft <= 12, `${check.hash} pill indicator misaligned at mount by ${initial.deltaLeft}px`);

      await page.locator(check.nextTarget).first().click();
      await page.waitForTimeout(320);
      const moved = await page.evaluate(
        ({ indSel, actSel }) => {
          const ind = document.querySelector<HTMLElement>(indSel);
          const act = document.querySelector<HTMLElement>(actSel);
          if (!ind || !act) return null;
          return {
            indicatorLeft: ind.getBoundingClientRect().left,
            activeLeft: act.getBoundingClientRect().left,
          };
        },
        { indSel: check.indicator, actSel: check.firstActive },
      );
      assert.ok(moved && Math.abs(moved.indicatorLeft - moved.activeLeft) <= 12);
      assert.notEqual(Math.round(moved.indicatorLeft), Math.round(initial.activeLeft));
    }
  });

  await runCase('Drawer pointer overscroll applies rubberBand resistance (< 120px cap) and snaps back cleanly', async () => {
    await page.goto(`${baseOrigin}/#components/drawer`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(180);
    await page.locator('main button', { hasText: /^Open Drawer$/ }).first().click();
    await page.waitForTimeout(260);

    const drawer = page.locator('[data-slot="drawer-content"]').first();
    const box = await drawer.boundingBox();
    assert.ok(box, 'Drawer bounding box missing');

    const startX = box.x + box.width * 0.5;
    const startY = box.y + box.height * 0.5;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX - 180, startY, { steps: 10 });
    await page.waitForTimeout(60);

    const overscrollTx = await drawer.evaluate((el) => {
      const tr = getComputedStyle(el).transform;
      if (!tr || tr === 'none') return 0;
      const m = tr.match(/matrix\(([^)]+)\)/);
      return m ? parseFloat(m[1].split(',')[4]) : 0;
    });
    assert.ok(overscrollTx < -10 && overscrollTx > -120, `Expected damped negative rubberBand drag in (-120, -10), got ${overscrollTx}px`);

    await page.mouse.up();
    await page.waitForTimeout(260);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  });

  await runCase('Chromium prefers-reduced-motion collapses durations and prefers-reduced-transparency falls back to solid surface-2', async () => {
    await page.goto(`${baseOrigin}/#components/dialog`, { waitUntil: 'networkidle' });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForTimeout(120);

    const motionCheck = await page.evaluate(() => {
      const rawDurMicro = getComputedStyle(document.documentElement).getPropertyValue('--dur-micro').trim();
      const durMicroMs = rawDurMicro.endsWith('ms')
        ? parseFloat(rawDurMicro)
        : rawDurMicro.endsWith('s')
          ? parseFloat(rawDurMicro) * 1000
          : NaN;
      return {
        matches: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        durMicro: rawDurMicro,
        durMicroMs,
        btnTransition: parseFloat(
          getComputedStyle(document.querySelector('main button')!).transitionDuration,
        ),
      };
    });
    assert.equal(motionCheck.matches, true);
    assert.ok(
      Number.isFinite(motionCheck.durMicroMs) && motionCheck.durMicroMs <= 1,
      `Expected --dur-micro <= 1ms under reduced motion, got "${motionCheck.durMicro}"`,
    );
    assert.ok(motionCheck.btnTransition <= 0.001, `Expected <= 1ms reduced motion transition, got ${motionCheck.btnTransition}s`);
    await page.emulateMedia({ reducedMotion: 'no-preference' });

    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    });
    await page.waitForTimeout(120);

    await page.locator('main button', { hasText: /^Open Dialog$/ }).first().click();
    await page.waitForTimeout(180);

    const transparencyCheck = await page.evaluate(() => {
      const dialog = document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
      const glassNav = document.querySelector<HTMLElement>('[data-slot="floating-nav"] .glass-meniscus');
      const dCs = dialog ? getComputedStyle(dialog) : null;
      const gCs = glassNav ? getComputedStyle(glassNav) : null;
      // Reduced transparency collapses glass to the *derived* Surface 2, so read it live
      // instead of pinning a hex that moves whenever the OKLCH ladder is recalibrated.
      const probe = document.createElement('div');
      probe.style.backgroundColor = 'var(--surface-2)';
      document.body.appendChild(probe);
      const surface2 = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return {
        matches: window.matchMedia('(prefers-reduced-transparency: reduce)').matches,
        dialogBackdrop: dCs ? dCs.backdropFilter || dCs.webkitBackdropFilter || 'none' : 'missing',
        dialogBg: dCs?.backgroundColor ?? 'missing',
        surface2,
        navBackdrop: gCs ? gCs.backdropFilter || gCs.webkitBackdropFilter || 'none' : 'missing',
      };
    });
    assert.equal(transparencyCheck.matches, true, 'CDP prefers-reduced-transparency emulation did not activate');
    assert.equal(transparencyCheck.dialogBackdrop, 'none', 'Dialog frosted glass must drop backdrop-filter under reduced transparency');
    assert.equal(transparencyCheck.dialogBg, transparencyCheck.surface2, 'Reduced transparency must fall back to opaque --surface-2');
    assert.equal(transparencyCheck.navBackdrop, 'none', 'Clear meniscus glass nav must drop backdrop-filter under reduced transparency');

    await page.keyboard.press('Escape');
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    await cdp.detach();
  });

  await runCase('Single-active frosted glass rule in live Chromium: <= 1 blurred surface across nested & portaled overlays', async () => {
    await page.goto(harness.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);

    // 1. Standalone Select uses .glass-meniscus-frosted with active backdrop-filter
    await page.locator('[data-testid="standalone-select-trigger"]').click();
    await page.waitForTimeout(160);
    const standaloneSelect = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="standalone-select-popup"]');
      const cs = el ? getComputedStyle(el) : null;
      return {
        frosted: el?.classList.contains('glass-meniscus-frosted'),
        stepped: el?.classList.contains('monolith-surface-stepped'),
        blur: cs?.backdropFilter || cs?.webkitBackdropFilter || 'none',
      };
    });
    assert.equal(standaloneSelect.frosted, true);
    assert.equal(standaloneSelect.stepped, false);
    assert.notEqual(standaloneSelect.blur, 'none');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(260);
    const standaloneClosed = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="standalone-select-popup"]');
      return !el || !el.checkVisibility();
    });
    assert.equal(standaloneClosed, true, 'Standalone Select popup must close after Escape');

    // 2. Open Dialog (primary frosted surface) containing nested frosted portals + sibling Toast
    await page.locator('[data-testid="open-nested-dialog"]').click();
    await page.waitForTimeout(200);

    const nestedSurface = await page.evaluate(() => {
      const dlg = document.querySelector<HTMLElement>('[data-slot="dialog-content"]');
      const nestedGlass = document.querySelector<HTMLElement>('[data-testid="nested-glass-surface"]');
      return {
        dlgFrosted: dlg?.classList.contains('glass-meniscus-frosted'),
        dlgBlur: dlg ? getComputedStyle(dlg).backdropFilter || getComputedStyle(dlg).webkitBackdropFilter || 'none' : 'none',
        glassStepped: nestedGlass?.classList.contains('monolith-surface-stepped'),
        glassFrosted: nestedGlass?.classList.contains('glass-meniscus-frosted'),
        glassBlur: nestedGlass ? getComputedStyle(nestedGlass).backdropFilter || getComputedStyle(nestedGlass).webkitBackdropFilter || 'none' : 'missing',
      };
    });
    assert.equal(nestedSurface.dlgFrosted, true);
    assert.notEqual(nestedSurface.dlgBlur, 'none');
    assert.equal(nestedSurface.glassStepped, true, 'Nested GlassSurface inside Dialog must step down');
    assert.equal(nestedSurface.glassFrosted, false);
    assert.equal(nestedSurface.glassBlur, 'none');

    // Open Nested Select (portaled to document.body while Dialog context is ancestor)
    await page.locator('[data-testid="nested-select-trigger"]').click();
    await page.waitForTimeout(160);
    const nestedSelectState = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="nested-select-popup"]');
      const cs = el ? getComputedStyle(el) : null;
      return {
        stepped: el?.classList.contains('monolith-surface-stepped'),
        frosted: el?.classList.contains('glass-meniscus-frosted'),
        blur: cs?.backdropFilter || cs?.webkitBackdropFilter || 'none',
        shadow: cs?.boxShadow || 'none',
        frostedElements: [...document.querySelectorAll<HTMLElement>('.glass-meniscus-frosted')]
          .filter((n) => n.checkVisibility())
          .map((n) => ({
            slot: n.getAttribute('data-slot'),
            testid: n.getAttribute('data-testid'),
          })),
      };
    });
    assert.equal(nestedSelectState.stepped, true, 'Nested portaled Select inside Dialog must step down');
    assert.equal(nestedSelectState.frosted, false);
    assert.equal(nestedSelectState.blur, 'none');
    assert.notEqual(nestedSelectState.shadow, 'none', 'Stepped-down Select must keep elevation shadow');
    assert.equal(
      nestedSelectState.frostedElements.length,
      1,
      `Nested Select case expected 1 frosted element, got ${JSON.stringify(nestedSelectState.frostedElements)}`,
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    // Open Nested Popover
    await page.locator('[data-testid="nested-popover-trigger"]').click();
    await page.waitForTimeout(160);
    const nestedPopoverState = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="nested-popover-popup"]');
      const cs = el ? getComputedStyle(el) : null;
      return {
        stepped: el?.classList.contains('monolith-surface-stepped'),
        frosted: el?.classList.contains('glass-meniscus-frosted'),
        blur: cs?.backdropFilter || cs?.webkitBackdropFilter || 'none',
      };
    });
    assert.equal(nestedPopoverState.stepped, true, 'Nested portaled Popover inside Dialog must step down');
    assert.equal(nestedPopoverState.frosted, false);
    assert.equal(nestedPopoverState.blur, 'none');
    await page.locator('[data-testid="nested-popover-trigger"]').click();
    await page.waitForTimeout(150);

    // Hover Nested Tooltip
    await page.locator('[data-testid="nested-tooltip-trigger"]').hover();
    await page.waitForTimeout(180);
    const nestedTooltipState = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-testid="nested-tooltip-popup"]');
      const cs = el ? getComputedStyle(el) : null;
      return {
        stepped: el?.classList.contains('monolith-surface-stepped'),
        frosted: el?.classList.contains('glass-meniscus-frosted'),
        blur: cs?.backdropFilter || cs?.webkitBackdropFilter || 'none',
      };
    });
    assert.equal(nestedTooltipState.stepped, true, 'Nested portaled Tooltip inside Dialog must step down');
    assert.equal(nestedTooltipState.frosted, false);
    assert.equal(nestedTooltipState.blur, 'none');

    // Trigger Toast while Dialog is open (sibling portal using FrostedRegistryContext globalCheck)
    await page.locator('[data-testid="toast-inside-dialog"]').click();
    await page.waitForTimeout(180);
    const siblingToastState = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-slot="toast"]');
      const cs = el ? getComputedStyle(el) : null;
      return {
        stepped: el?.classList.contains('monolith-surface-stepped'),
        frosted: el?.classList.contains('glass-meniscus-frosted'),
        blur: cs?.backdropFilter || cs?.webkitBackdropFilter || 'none',
        frostedElements: [...document.querySelectorAll<HTMLElement>('.glass-meniscus-frosted')]
          .filter((n) => n.checkVisibility())
          .map((n) => ({
            slot: n.getAttribute('data-slot'),
            testid: n.getAttribute('data-testid'),
          })),
      };
    });
    assert.equal(siblingToastState.stepped, true, 'Sibling Toast shown while Dialog is open must step down via FrostedRegistryContext');
    assert.equal(siblingToastState.frosted, false);
    assert.equal(siblingToastState.blur, 'none');
    assert.equal(
      siblingToastState.frostedElements.length,
      1,
      `Sibling Toast case expected 1 frosted element, got ${JSON.stringify(siblingToastState.frostedElements)}`,
    );
  });

  await runCase('Two sibling dialogs: only the top one keeps a live backdrop filter', async () => {
    await page.goto(harness.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);

    const readDialogs = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('[data-slot="dialog-content"]')).map((el) => {
          const cs = getComputedStyle(el);
          return {
            title: el.querySelector('[data-slot="dialog-title"]')?.textContent?.trim() ?? '',
            frosted: el.classList.contains('glass-meniscus-frosted'),
            stepped: el.classList.contains('monolith-surface-stepped'),
            blur: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
          };
        }),
      );

    await page.locator('[data-testid="open-nested-dialog"]').click();
    await page.waitForTimeout(220);
    const first = await readDialogs();
    assert.equal(first.length, 1, 'the first dialog must be open on its own');
    assert.equal(first[0]!.frosted, true, 'a lone dialog keeps glass');
    assert.notEqual(first[0]!.blur, 'none', 'a lone dialog paints a backdrop filter');

    await page.locator('[data-testid="open-sibling-dialog"]').click();
    await page.waitForTimeout(260);
    const both = await readDialogs();
    assert.equal(both.length, 2, 'both sibling dialogs are mounted');
    const blurred = both.filter((d) => d.blur !== 'none');
    assert.equal(blurred.length, 1, `exactly one sibling dialog may keep a live filter, saw ${blurred.length}`);
    assert.equal(blurred[0]!.title, 'Sibling Dialog', 'the newest dialog owns the filter');
    const stepped = both.find((d) => d.title === 'Nested Overlay Audit');
    assert.equal(stepped?.stepped, true, 'the superseded dialog falls back to solid surface-3');
    assert.equal(stepped?.blur, 'none', 'the superseded dialog carries no filter');

    await page.keyboard.press('Escape');
    await page.waitForFunction(
      () => document.querySelectorAll('[data-slot="dialog-content"]').length === 1,
      undefined,
      { timeout: 1500 },
    );
    const afterClose = await readDialogs();
    assert.equal(afterClose.length, 1, 'closing the top dialog leaves the first one open');
    assert.notEqual(afterClose[0]!.blur, 'none', 'the remaining dialog takes the filter back');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  });

  await runCase('Layout law in Chromium: 4-level spacing monotonicity across viewports/profiles, nested Dense scoping & 100cqw container adaptation', async () => {
    const switchDensity = async (target: 'Editorial' | 'Dense') => {
      const pattern = new RegExp(`^${target}$`, 'i');
      const headerBtn = page.locator('header button', { hasText: pattern }).first();
      if (await headerBtn.isVisible()) {
        await headerBtn.click();
        return;
      }
      const menuBtn = page.locator('[data-slot="floating-nav"] button[aria-label="Toggle navigation menu"]').first();
      await menuBtn.click();
      await page.waitForTimeout(160);
      await page.locator('[data-slot="floating-nav-menu"] button', { hasText: pattern }).first().click();
      await page.waitForTimeout(120);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(260);
    };

    for (const width of [360, 900, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`${baseOrigin}/`, { waitUntil: 'networkidle' });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(160);

      const measure = async () =>
        page.evaluate(() => {
          const readPx = (el: Element, prop: string): number => {
            const probe = document.createElement('div');
            probe.style.position = 'absolute';
            probe.style.visibility = 'hidden';
            probe.style.width = `var(${prop})`;
            el.appendChild(probe);
            const px = probe.getBoundingClientRect().width;
            probe.remove();
            return px;
          };
          const mainHost = document.querySelector('main') ?? document.documentElement;
          const mainEl = mainHost.querySelector(':scope > .monolith-container-inner') ?? mainHost;
          const mainCs = getComputedStyle(mainEl);
          return {
            density: document.documentElement.getAttribute('data-density'),
            l1: readPx(document.documentElement, '--space-level-1'),
            l2: readPx(document.documentElement, '--space-level-2'),
            l3: readPx(document.documentElement, '--space-level-3'),
            l4: readPx(document.documentElement, '--space-level-4'),
            gutter: readPx(document.documentElement, '--space-gutter'),
            mainGutter: readPx(mainEl, '--space-gutter'),
            section: readPx(document.documentElement, '--space-section'),
            ctrlRow: readPx(document.documentElement, '--ctrl-row'),
            mainPadLeft: parseFloat(mainCs.paddingLeft) || 0,
          };
        });

      const ed = await measure();
      assert.ok(ed.l1 < ed.l2 && ed.l2 < ed.l3 && ed.l3 < ed.l4, `Editorial ${width}px levels not monotonic: ${JSON.stringify(ed)}`);
      assert.equal(Math.round(ed.ctrlRow), 36, `Editorial --ctrl-row must be 36px at ${width}px`);
      assert.ok(Math.abs(ed.mainPadLeft - ed.mainGutter) <= 1.5, `Home Region paddingLeft (${ed.mainPadLeft}) must match its container --space-gutter (${ed.mainGutter}) at ${width}px`);

      await switchDensity('Dense');
      await page.waitForTimeout(150);
      const de = await measure();
      assert.ok(de.l1 < de.l2 && de.l2 < de.l3 && de.l3 < de.l4, `Dense ${width}px levels not monotonic: ${JSON.stringify(de)}`);
      assert.equal(Math.round(de.ctrlRow), 24, `Dense --ctrl-row must be 24px at ${width}px`);
      assert.ok(de.gutter < ed.gutter, `Dense gutter (${de.gutter}) must be < Editorial gutter (${ed.gutter}) at ${width}px`);
      assert.ok(de.section < ed.section, `Dense section (${de.section}) must be < Editorial section (${ed.section}) at ${width}px`);

      await switchDensity('Editorial');
      await page.waitForTimeout(120);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(harness.url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(220);

    for (const density of ['editorial', 'dense']) {
      const metrics = await page.locator(`[data-type-probe="${density}"] [data-slot]`).evaluateAll(nodes =>
        nodes.map(node => {
          const css = getComputedStyle(node);
          return [node.getAttribute('data-slot'), parseFloat(css.fontSize), parseFloat(css.lineHeight), parseFloat(css.letterSpacing) || 0] as const;
        }),
      );
      const primary = density === 'dense' ? 12.59 : 15;
      const secondary = density === 'dense' ? 12 : 12.59;
      const slots = metrics.map(([slot]) => slot);
      for (const required of ['text', 'heading', 'button', 'field-label', 'field-description', 'input', 'textarea']) {
        assert.ok(slots.includes(required), `${density}: missing ${required}`);
      }
      for (const [slot, size, line, tracking] of metrics) {
        const single = ['button', 'input', 'field-label'].includes(slot ?? '');
        const flow = ['text', 'heading', 'field-description', 'textarea'].includes(slot ?? '');
        if (!single && !flow) continue;
        const label = `${density} ${slot}`;
        if (single || slot === 'textarea') assert.equal(size, primary, label);
        if (slot === 'field-description') assert.equal(size, secondary, label);
        assert.ok(Math.abs(line - size - (single ? 0 : 7.5)) < 0.01, `${label}: line box ${line}`);
        if (flow) assert.ok(Math.abs(tracking - (15 - size) / 24) < 0.001, `${label}: tracking ${tracking}`);
      }
    }

    const [block, section, gutter] = await page.getByTestId('compact-probe').locator('[data-slot="stack"]').evaluateAll(
      nodes => nodes.map(el => parseFloat(getComputedStyle(el).rowGap)),
    );
    assert.ok(Math.abs(block - 20.09) < 0.01 && section > block && gutter > block, `Dense compact: ${block}, ${section}, ${gutter}`);

    const splits = await page.getByTestId('split-probe').evaluate(host => {
      const main = host.querySelector('[data-slot="split-main"]')!;
      const side = host.querySelector('[data-slot="split-side"]')!;
      return [360, 900, 1200].map(width => {
        host.style.width = `${width}px`;
        const a = main.getBoundingClientRect();
        const b = side.getBoundingClientRect();
        return { width, stacked: b.top > a.top, ratio: a.width / b.width, total: a.width + b.width };
      });
    });
    for (const { width, stacked, ratio, total } of splits) {
      assert.equal(stacked, width === 360, `split wrap at ${width}`);
      assert.ok(Math.abs(total - (stacked ? 2 * width : width - 16)) < 0.1);
      if (!stacked) assert.ok(Math.abs(ratio - 1.41975) < 0.0001, `split ratio ${ratio}`);
    }

    const containerAudit = await page.evaluate(() => {
      const readPx = (sel: string, prop: string): number => {
        const host = document.querySelector<HTMLElement>(sel)!;
        const probe = document.createElement('div');
        probe.style.position = 'absolute';
        probe.style.visibility = 'hidden';
        probe.style.width = `var(${prop})`;
        host.appendChild(probe);
        const px = probe.getBoundingClientRect().width;
        probe.remove();
        return px;
      };
      const chWidth = document.querySelector<HTMLElement>('[data-testid="editorial-ch-probe"]')!.getBoundingClientRect().width;
      const proseWidth = document.querySelector<HTMLElement>('[data-testid="layout-prose"]')!.getBoundingClientRect().width;
      const bentoWide = document.querySelector<HTMLElement>('[data-testid="bento-wide"]')!;
      const bentoWideItem = document.querySelector<HTMLElement>('[data-testid="bento-wide-weighted"]')!;
      const bentoNarrow = document.querySelector<HTMLElement>('[data-testid="bento-narrow"]')!;
      const bentoNarrowItem = document.querySelector<HTMLElement>('[data-testid="bento-narrow-weighted"]')!;

      return {
        nestedDenseRow: readPx('[data-testid="nested-dense-scope"]', '--ctrl-row'),
        nestedDenseBlock: readPx('[data-testid="nested-dense-scope"]', '--space-block'),
        rootEditorialBlock: readPx('html', '--space-block'),
        narrowTypeBase: readPx('[data-testid="container-narrow"]', '--type-base'),
        wideTypeBase: readPx('[data-testid="container-wide"]', '--type-base'),
        narrowBlock: readPx('[data-testid="container-narrow"]', '--space-block'),
        wideBlock: readPx('[data-testid="container-wide"]', '--space-block'),
        proseCh: chWidth > 0 ? proseWidth / chWidth : 0,
        bentoWideCols: Number(bentoWide.dataset.cols),
        bentoWideSpan: Number(bentoWideItem.dataset.span),
        bentoNarrowCols: Number(bentoNarrow.dataset.cols),
        bentoNarrowSpan: Number(bentoNarrowItem.dataset.span),
      };
    });

    assert.equal(Math.round(containerAudit.nestedDenseRow), 24, 'Nested Dense scope must override --ctrl-row to 24px inside Editorial root');
    assert.ok(containerAudit.nestedDenseBlock < containerAudit.rootEditorialBlock, 'Nested Dense scope must recompute --space-block below Editorial');
    assert.ok(containerAudit.narrowTypeBase < containerAudit.wideTypeBase, `100cqw container-narrow --type-base (${containerAudit.narrowTypeBase}) must be < container-wide (${containerAudit.wideTypeBase})`);
    assert.ok(containerAudit.narrowBlock < containerAudit.wideBlock, `100cqw container-narrow --space-block (${containerAudit.narrowBlock}) must be < container-wide (${containerAudit.wideBlock})`);
    assert.ok(containerAudit.proseCh >= 59 && containerAudit.proseCh <= 73, `Prose measure should sit in [60ch, 72ch] (+/-1ch), got ${containerAudit.proseCh.toFixed(2)}ch`);
    assert.ok(containerAudit.bentoWideCols >= 3 && containerAudit.bentoWideSpan === 2, `Wide BentoGrid expected >=3 cols and weighted span=2, got cols=${containerAudit.bentoWideCols}, span=${containerAudit.bentoWideSpan}`);
    assert.equal(containerAudit.bentoNarrowCols, 1, 'Narrow 320px BentoGrid must collapse to 1 column');
    assert.equal(containerAudit.bentoNarrowSpan, 1, 'Narrow 320px BentoItem span must clamp to 1');
  });

  await runCase('Chromium UI craft: --ctrl-row menu height across densities, sticky Docs rail, TreeView collapse height, Slider sync & aria-invalid ring', async () => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Sticky sidebar & zero overflow on Scroll stage
    await page.goto(`${baseOrigin}/#scroll`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    await page.evaluate(() => window.scrollTo(0, 360));
    await page.waitForTimeout(160);
    const docsAudit = await page.evaluate(() => {
      const aside = document.querySelector<HTMLElement>('aside');
      return {
        position: aside ? getComputedStyle(aside).position : 'missing',
        top: aside ? aside.getBoundingClientRect().top : -1,
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    assert.equal(docsAudit.position, 'sticky');
    assert.ok(docsAudit.top >= 40 && docsAudit.top <= 140, `Expected sticky Docs aside to remain docked, got top=${docsAudit.top}`);
    assert.ok(docsAudit.overflowX <= 1, `Docs page overflowed horizontally by ${docsAudit.overflowX}px`);

    // Scroll back to top before switching density in desktop FloatingNav
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(160);

    // 2. --ctrl-row menu height in Editorial (36px) vs Dense (24px)
    await page.goto(`${baseOrigin}/#components/dropdown-menu`, { waitUntil: 'networkidle' });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(160);
    await page.locator('main button', { hasText: /^Actions$/ }).first().click();
    await page.waitForTimeout(160);
    const editorialItemH = await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-slot="dropdown-menu-content"] [role="menuitem"]')?.getBoundingClientRect().height ?? 0,
    );
    assert.ok(Math.abs(editorialItemH - 36) <= 1, `Editorial menuitem height expected 36px, got ${editorialItemH}px`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(140);

    await page.locator('header button', { hasText: /^dense$/i }).click();
    await page.waitForTimeout(140);
    await page.locator('main button', { hasText: /^Actions$/ }).first().click();
    await page.waitForTimeout(160);
    const denseItemH = await page.evaluate(() =>
      document.querySelector<HTMLElement>('[data-slot="dropdown-menu-content"] [role="menuitem"]')?.getBoundingClientRect().height ?? 0,
    );
    assert.ok(Math.abs(denseItemH - 24) <= 1, `Dense menuitem height expected 24px, got ${denseItemH}px`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(140);
    await page.locator('header button', { hasText: /^editorial$/i }).click();
    await page.waitForTimeout(140);

    // 3. TreeView collapse/expand height transition
    await page.goto(`${baseOrigin}/#components/tree-view`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const expandedCount = await page.locator('main [role="treeitem"]:not([data-collapsed])').count();
    await page.locator('main [role="treeitem"]').first().click();
    await page.waitForTimeout(380);
    const collapsedState = await page.evaluate(() => {
      const collapsed = [...document.querySelectorAll<HTMLElement>('main [role="treeitem"][data-collapsed]')];
      return {
        count: collapsed.length,
        maxH: collapsed.reduce((max, el) => Math.max(max, el.getBoundingClientRect().height), 0),
      };
    });
    assert.ok(collapsedState.count >= 1, 'TreeView collapse must mark nested items with data-collapsed');
    assert.ok(collapsedState.maxH <= 1, `Collapsed TreeView rows must shrink to 0px, got ${collapsedState.maxH}px`);
    await page.locator('main [role="treeitem"]').first().click();
    await page.waitForTimeout(380);
    const restoredCount = await page.locator('main [role="treeitem"]:not([data-collapsed])').count();
    assert.equal(restoredCount, expandedCount, 'Re-expanding TreeView root must restore all rows');

    // 4. Slider thumb & indicator sync on keyboard input
    await page.goto(`${baseOrigin}/#components/slider`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const sliderThumb = page.locator('main .monolith-slider-thumb').first();
    await sliderThumb.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(160);
    const sliderSync = await page.evaluate(() => {
      const ind = document.querySelector<HTMLElement>('main .monolith-slider-indicator');
      const thumb = document.querySelector<HTMLElement>('main .monolith-slider-thumb');
      if (!ind || !thumb) return null;
      const ir = ind.getBoundingClientRect();
      const tr = thumb.getBoundingClientRect();
      return {
        indWidth: ir.width,
        deltaCenter: Math.abs(ir.right - (tr.left + tr.width / 2)),
      };
    });
    assert.ok(sliderSync && sliderSync.indWidth > 0, 'Slider indicator must have positive width');
    assert.ok(sliderSync && sliderSync.deltaCenter <= 4, `Slider indicator right edge drifted from thumb center by ${sliderSync?.deltaCenter}px`);

    // 5. Invalid Input focus outline
    await page.goto(`${baseOrigin}/#components/input`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const invalidInput = page.locator('main input[aria-invalid="true"]').first();
    await invalidInput.focus();
    await page.waitForTimeout(100);
    const invalidStyle = await invalidInput.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        outlineStyle: cs.outlineStyle,
        borderColor: cs.borderTopColor,
      };
    });
    assert.notEqual(invalidStyle.outlineStyle, 'none', 'Focused invalid input must show visible focus outline');
  });

  await runCase('Zero uncaught runtime errors during compositor & portal suite', async () => {
    assert.deepEqual(pageErrors, []);
  });

  const failed = results.filter((r) => !r.pass);
  console.log(`\nCOMPOSITOR & MOTION TOTAL: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await componentHarness?.close();
  await harness.close();
}
