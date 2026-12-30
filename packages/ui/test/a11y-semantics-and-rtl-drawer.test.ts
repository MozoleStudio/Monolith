import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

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
  Avatar,
  Button,
  Calendar,
  ColorPicker,
  DataTable,
  DatePicker,
  DateRangePicker,
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
  Field,
  FieldDescription,
  FieldLabel,
  FileDropzone,
  FloatingNav,
  FloatingNavLink,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  Input,
  InputOTP,
  MonolithProvider,
  PropertyInspector,
  RadioGroup,
  RadioItem,
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
  SplitButton,
  Stepper,
  TagInput,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './src/index.ts';

function App() {
  const [navClicked, setNavClicked] = useState(0);
  const [splitClicked, setSplitClicked] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <MonolithProvider theme="dark" density="editorial">
      <TooltipProvider delay={0}>
        <main style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
          <section id="radio-field-section">
            <Field>
              <FieldLabel>Binding choice</FieldLabel>
              <RadioGroup defaultValue="web" name="binding-choice">
                <RadioItem value="web" label="Web" />
                <RadioItem value="native" label="Native" />
                <RadioItem value="headless" label="Headless" />
              </RadioGroup>
              <FieldDescription>Applies to exported packages.</FieldDescription>
            </Field>
          </section>

          <section id="tooltip-section">
            <Tooltip>
              <TooltipTrigger render={<Button id="tooltip-btn" variant="secondary" />}>
                Bookmark
              </TooltipTrigger>
              <TooltipContent>Save this chapter for quick recall</TooltipContent>
            </Tooltip>
          </section>

          <section id="stepper-section">
            <div id="stepper-static">
              <Stepper
                activeStep={1}
                steps={[
                  { id: 's1', label: 'Draft' },
                  { id: 's2', label: 'Proof', status: 'error' },
                  { id: 's3', label: 'Issue' },
                ]}
              />
            </div>
            <div id="stepper-interactive">
              <Stepper
                activeStep={1}
                onStepChange={() => {}}
                steps={[
                  { id: 'i1', label: 'Draft' },
                  { id: 'i2', label: 'Proof', status: 'error' },
                  { id: 'i3', label: 'Issue' },
                ]}
              />
            </div>
          </section>

          <section id="button-link-section">
            <Button id="link-btn" nativeButton={false} render={<a href="#destination" />}>
              Read color law
            </Button>
          </section>

          <section id="rtl-drawer-section" dir="rtl">
            <Drawer open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DrawerTrigger render={<Button id="rtl-drawer-trigger" variant="secondary" />}>
                Open RTL drawer
              </DrawerTrigger>
              <DrawerContent side="right" draggable>
                <DrawerHeader>
                  <DrawerTitle>Local RTL drawer</DrawerTitle>
                </DrawerHeader>
                <p>Dragged toward the physical left edge to dismiss.</p>
              </DrawerContent>
            </Drawer>
          </section>

          <section id="wave3-a11y-section">
            <p id="shared-help">Shared validation hint</p>
            <div id="otp-wrap">
              <InputOTP length={4} {...({ 'aria-describedby': 'shared-help' } as Record<string, unknown>)} />
            </div>
            <div id="tag-wrap">
              <TagInput defaultValue={['Alpha']} {...({ 'aria-describedby': 'shared-help' } as Record<string, unknown>)} />
            </div>
            <div id="dp-wrap">
              <DatePicker aria-label="Single date" {...({ 'aria-describedby': 'shared-help' } as Record<string, unknown>)} />
            </div>
            <div id="drp-wrap">
              <DateRangePicker aria-label="Range date" {...({ 'aria-describedby': 'shared-help' } as Record<string, unknown>)} />
            </div>
            <div id="cal-wrap">
              <Calendar {...({ invalid: true, 'aria-describedby': 'shared-help' } as Record<string, unknown>)} />
            </div>
            <div id="cp-wrap">
              <ColorPicker value="#9046CF" {...({ invalid: true, 'aria-describedby': 'shared-help' } as Record<string, unknown>)} />
            </div>
            <div id="dropzone-wrap">
              <FileDropzone label="Upload proof" errorMessage="File exceeds 5 MB limit" />
            </div>
          </section>

          <section id="wave45-state-section">
            <div id="split-btn-wrap">
              <SplitButton
                label="Publish"
                onClick={() => setSplitClicked((n) => n + 1)}
                items={[{ id: 'draft', label: 'Save draft' }]}
                {...({ loading: true } as Record<string, unknown>)}
              />
              <span id="split-count">{splitClicked}</span>
            </div>
            <div id="nav-disabled-wrap">
              <FloatingNav
                sticky={false}
                glass={false}
                brand="Brand"
                links={
                  <FloatingNavLink
                    id="disabled-nav-link"
                    href="#blocked"
                    onClick={(e) => {
                      e.preventDefault();
                      setNavClicked((n) => n + 1);
                    }}
                    {...({ disabled: true } as Record<string, unknown>)}
                  >
                    Locked route
                  </FloatingNavLink>
                }
              />
              <span id="nav-count">{navClicked}</span>
            </div>
            <div id="hovercard-disabled-wrap">
              <HoverCard openDelay={0} closeDelay={0}>
                <HoverCardTrigger
                  render={<Button id="disabled-hover-trigger" variant="secondary" />}
                  {...({ disabled: true } as Record<string, unknown>)}
                >
                  Disabled preview
                </HoverCardTrigger>
                <HoverCardContent>Should not open while disabled</HoverCardContent>
              </HoverCard>
            </div>
          </section>

          <section id="wave6-a11y-section">
            <div id="table-named-wrap">
              <DataTable
                data={[{ id: '1', name: 'Sheet A1' }]}
                getRowId={(r) => r.id}
                columns={[{ id: 'name', header: 'Sheet', accessor: (r) => r.name }]}
                {...({ caption: 'Issued architectural sheets' } as Record<string, unknown>)}
              />
            </div>
            <div id="avatar-initials-wrap">
              <Avatar name="Ada Lovelace" />
            </div>
            <div id="resizable-named-wrap" style={{ height: '120px', width: '400px' }}>
              <ResizableGroup>
                <ResizablePanel index={0}>Left</ResizablePanel>
                <ResizableHandle {...({ 'aria-label': 'Resize navigation and canvas' } as Record<string, unknown>)} />
                <ResizablePanel index={1}>Right</ResizablePanel>
              </ResizableGroup>
            </div>
            <div id="inspector-wrap">
              <PropertyInspector
                title="Sheet properties"
                sections={[
                  {
                    id: 'meta',
                    title: 'Drawing',
                    items: [
                      {
                        id: 'ref',
                        label: 'Reference code',
                        htmlFor: 'prop-ref-input',
                        value: <Input id="prop-ref-input" defaultValue="A-104" />,
                      } as never,
                    ],
                  },
                ]}
              />
            </div>
          </section>
        </main>
      </TooltipProvider>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith Part A2 regressions</title>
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
      sourcefile: 'a11y-semantics-and-rtl-drawer-harness.tsx',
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

describe('A11y, Semantics, RTL Drawer & State Forwarding', { concurrency: true }, () => {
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

  it('keeps unique IDs on RadioItems inside a shared Field and associates label/description with RadioGroup', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    const info = await page.evaluate(() => {
      const root = document.querySelector('#radio-field-section')!;
      const allIds = [...root.querySelectorAll('[id]')].map((el) => el.id).filter(Boolean);
      const duplicates = allIds.filter((id, idx) => allIds.indexOf(id) !== idx);
      const group = root.querySelector('[role="radiogroup"]');
      const label = root.querySelector('[data-slot="field-label"]');
      const desc = root.querySelector('[data-slot="field-description"]');
      return {
        allIds,
        duplicates,
        groupLabelledBy: group?.getAttribute('aria-labelledby'),
        groupDescribedBy: group?.getAttribute('aria-describedby'),
        labelId: label?.id,
        descId: desc?.id,
      };
    });

    assert.deepEqual(info.duplicates, [], `Duplicate IDs inside Field+RadioGroup: ${info.duplicates.join(', ')}`);
    assert.ok(
      info.labelId && info.groupLabelledBy?.includes(info.labelId),
      `RadioGroup must be labelled by FieldLabel (${info.labelId}), got aria-labelledby=${info.groupLabelledBy}`,
    );
    assert.ok(
      info.descId && info.groupDescribedBy?.includes(info.descId),
      `RadioGroup must be described by FieldDescription (${info.descId}), got aria-describedby=${info.groupDescribedBy}`,
    );

    await page.close();
  });

  it('exposes role="tooltip" and wires aria-describedby onto TooltipTrigger by default', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    await page.locator('#tooltip-btn').hover();
    await page.locator('[data-slot="tooltip-content"]').waitFor({ state: 'visible' });

    const info = await page.evaluate(() => {
      const trigger = document.querySelector('#tooltip-btn')!;
      const content = document.querySelector('[data-slot="tooltip-content"]')!;
      return {
        role: content.getAttribute('role'),
        contentId: content.id,
        describedBy: trigger.getAttribute('aria-describedby'),
      };
    });

    assert.equal(info.role, 'tooltip', `TooltipContent must expose role="tooltip" by default, got ${info.role}`);
    assert.ok(info.contentId.length > 0, 'TooltipContent must have a generated id');
    assert.ok(
      info.describedBy?.split(/\s+/).includes(info.contentId),
      `TooltipTrigger must reference tooltip id (${info.contentId}) via aria-describedby, got ${info.describedBy}`,
    );

    await page.close();
  });

  it('preserves aria-current="step" on the active Stepper step when status="error"', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    const info = await page.evaluate(() => {
      const staticItems = [...document.querySelectorAll('#stepper-static li')];
      const interactiveButtons = [...document.querySelectorAll('#stepper-interactive li button')];
      return {
        staticCurrent: staticItems[1]?.getAttribute('aria-current'),
        interactiveCurrent: interactiveButtons[1]?.getAttribute('aria-current'),
      };
    });

    assert.equal(info.staticCurrent, 'step', 'Static Stepper active error step must keep aria-current="step"');
    assert.equal(info.interactiveCurrent, 'step', 'Interactive Stepper active error step must keep aria-current="step"');

    await page.close();
  });

  it('preserves native link semantics and hover feedback when Button renders an anchor element', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    const rest = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('#link-btn')!;
      return {
        tag: el.tagName,
        role: el.getAttribute('role'),
        bg: getComputedStyle(el).backgroundColor,
      };
    });

    assert.equal(rest.tag, 'A', 'Button with render={<a />} must render an anchor');
    assert.equal(rest.role, null, `Anchor Button must not inject role="button", got ${rest.role}`);

    await page.locator('#link-btn').hover();
    await page.waitForTimeout(160);
    const hoveredBg = await page.evaluate(() => getComputedStyle(document.querySelector('#link-btn')!).backgroundColor);
    assert.notEqual(
      hoveredBg,
      rest.bg,
      `Anchor Button must apply hover background shift (rest=${rest.bg}, hovered=${hoveredBg})`,
    );

    await page.close();
  });

  it('resolves Drawer edge placement and drag polarity from local RTL subtree without mutating documentElement', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    await page.locator('#rtl-drawer-trigger').click();
    const slab = page.locator('[data-slot="drawer-content"]');
    await slab.waitFor({ state: 'visible' });
    await page.waitForTimeout(250);

    const openState = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>('[data-slot="drawer-content"]')!;
      const r = el.getBoundingClientRect();
      return {
        docDir: document.documentElement.dir,
        slabDir: getComputedStyle(el).direction,
        left: Math.round(r.left),
        right: Math.round(r.right),
      };
    });

    assert.equal(openState.docDir, '', 'documentElement dir must stay LTR');
    assert.equal(openState.slabDir, 'rtl', 'DrawerContent must inherit RTL direction from local Drawer subtree');
    assert.ok(
      openState.left < 100,
      `In local RTL, side="right" (inline-end) must anchor on physical left edge, got left=${openState.left}`,
    );

    // Drag leftward (toward physical left edge) past dismiss threshold (90px) -> should dismiss
    const box = await slab.boundingBox();
    assert.ok(box);
    const sx = box.x + box.width * 0.5;
    const sy = box.y + box.height * 0.5;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(sx - 18 * i, sy);
      await page.waitForTimeout(12);
    }
    await page.mouse.up();

    await slab.waitFor({
      state: 'hidden',
      timeout: 3000,
    });
    assert.equal(await slab.isVisible(), false, 'Dragging local-RTL drawer leftward past threshold must dismiss it');

    await page.close();
  });

  it('forwards ARIA associations, invalid/loading/disabled states, and accessible names across Waves 3–6', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(baseUrl, { waitUntil: 'load' });

    const a11y = await page.evaluate(() => {
      const q = (sel: string) => document.querySelector<HTMLElement>(sel);
      const otpInput = q('#otp-wrap input');
      const otpGroup = q('#otp-wrap [data-slot="input-otp"]');
      const tagInput = q('#tag-wrap input');
      const dpTrigger = q('#dp-wrap button');
      const drpTrigger = q('#drp-wrap button');
      const cal = q('#cal-wrap [data-slot="calendar"]');
      const cp = q('#cp-wrap [data-slot="color-picker"]');
      const dzCtrl = q('#dropzone-wrap [role="button"], #dropzone-wrap button, #dropzone-wrap input[type="file"]');
      const dzErr = q('#dropzone-wrap [role="alert"]');

      const splitPrimary = q('#split-btn-wrap [data-slot="split-button"] button');
      const disabledNav = q('#disabled-nav-link');

      const tableCaption = q('#table-named-wrap table caption')?.textContent?.trim() ?? null;
      const avatarImg = q('#avatar-initials-wrap [role="img"]');
      const handle = q('#resizable-named-wrap [role="separator"]');
      const inspectorLabel = q('#inspector-wrap label[for="prop-ref-input"]');

      return {
        otpDesc: otpInput?.getAttribute('aria-describedby') ?? otpGroup?.getAttribute('aria-describedby'),
        tagDesc: tagInput?.getAttribute('aria-describedby'),
        dpDesc: dpTrigger?.getAttribute('aria-describedby'),
        drpDesc: drpTrigger?.getAttribute('aria-describedby'),
        calInvalid: cal?.getAttribute('aria-invalid'),
        calDesc: cal?.getAttribute('aria-describedby'),
        cpInvalid: cp?.getAttribute('aria-invalid'),
        cpDesc: cp?.getAttribute('aria-describedby'),
        dzErrId: dzErr?.id ?? '',
        dzCtrlDesc: dzCtrl?.getAttribute('aria-describedby') ?? '',
        splitBusy: splitPrimary?.getAttribute('aria-busy'),
        disabledNavAria: disabledNav?.getAttribute('aria-disabled'),
        tableCaption,
        avatarLabel: avatarImg?.getAttribute('aria-label'),
        handleLabel: handle?.getAttribute('aria-label'),
        inspectorLabelFor: inspectorLabel?.getAttribute('for'),
      };
    });

    assert.ok(a11y.otpDesc?.includes('shared-help'), `InputOTP must forward aria-describedby, got ${a11y.otpDesc}`);
    assert.ok(a11y.tagDesc?.includes('shared-help'), `TagInput must forward aria-describedby, got ${a11y.tagDesc}`);
    assert.ok(a11y.dpDesc?.includes('shared-help'), `DatePicker must forward aria-describedby, got ${a11y.dpDesc}`);
    assert.ok(a11y.drpDesc?.includes('shared-help'), `DateRangePicker must forward aria-describedby, got ${a11y.drpDesc}`);
    assert.equal(a11y.calInvalid, 'true', `Calendar must expose aria-invalid="true", got ${a11y.calInvalid}`);
    assert.ok(a11y.calDesc?.includes('shared-help'), `Calendar must forward aria-describedby, got ${a11y.calDesc}`);
    assert.equal(a11y.cpInvalid, 'true', `ColorPicker must expose aria-invalid="true", got ${a11y.cpInvalid}`);
    assert.ok(a11y.cpDesc?.includes('shared-help'), `ColorPicker must forward aria-describedby, got ${a11y.cpDesc}`);
    assert.ok(
      a11y.dzErrId.length > 0 && a11y.dzCtrlDesc.includes(a11y.dzErrId),
      `FileDropzone must expose error id (${a11y.dzErrId}) linked via aria-describedby (${a11y.dzCtrlDesc})`,
    );

    assert.equal(a11y.splitBusy, 'true', `SplitButton loading must set aria-busy="true", got ${a11y.splitBusy}`);
    assert.equal(a11y.disabledNavAria, 'true', `FloatingNavLink disabled must set aria-disabled="true", got ${a11y.disabledNavAria}`);
    assert.equal(a11y.tableCaption, 'Issued architectural sheets', 'DataTable must render caption prop');
    assert.equal(a11y.avatarLabel, 'Ada Lovelace', 'Initials Avatar must expose accessible full name via role="img" + aria-label');
    assert.equal(a11y.handleLabel, 'Resize navigation and canvas', 'ResizableHandle must forward aria-label');
    assert.equal(a11y.inspectorLabelFor, 'prop-ref-input', 'PropertyInspector item must render <label htmlFor> when htmlFor is supplied');

    // Interactive checks: disabled nav link does not fire click; loading split button does not fire click; disabled hover card does not open
    await page.locator('#disabled-nav-link').click({ force: true });
    assert.equal(await page.locator('#nav-count').textContent(), '0', 'Disabled FloatingNavLink must suppress clicks');

    await page.locator('#split-btn-wrap [data-slot="split-button"] button').first().click({ force: true });
    assert.equal(await page.locator('#split-count').textContent(), '0', 'Loading SplitButton must suppress primary click');

    await page.locator('#disabled-hover-trigger').hover();
    await page.waitForTimeout(160);
    assert.equal(
      await page.locator('[data-slot="hover-card-content"]').count(),
      0,
      'Disabled HoverCardTrigger must suppress HoverCard popup',
    );

    await page.close();
  });
});
