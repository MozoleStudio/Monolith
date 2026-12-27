import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import {
  BentoGrid,
  BentoItem,
  Calendar,
  Card,
  MonolithProvider,
  getSafePadding,
} from '../src/index.ts';
import {
  blockInteriorPadding,
  inlineInteriorPadding,
} from '../src/components/interior-padding.ts';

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
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  Calendar,
  Card,
  Checkbox,
  Combobox,
  DataTable,
  DatePicker,
  DateRangePicker,
  DensityScope,
  Field,
  FieldLabel,
  FileDropzone,
  FloatingNav,
  FloatingNavLink,
  GlassSurface,
  Input,
  InputGroup,
  InputOTP,
  MonolithProvider,
  NumberField,
  Pagination,
  RadioGroup,
  RadioItem,
  Region,
  Section,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Slider,
  Switch,
  Tabs,
  TabsList,
  TabsTrigger,
  TagInput,
  Text,
  Textarea,
  TreeView,
} from './src/index.ts';

function LayoutAndRemStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: '16px' }}>
        <div id="wide-host" style={{ width: '1200px' }}>
          <Region id="wide-region" maxWidth="full">
            <Section id="wide-section">
              <div id="wide-child-1">Wide A</div>
              <div id="wide-child-2">Wide B</div>
            </Section>
          </Region>
        </div>

        <div id="narrow-host" style={{ width: '360px' }}>
          <Region id="narrow-region" maxWidth="full">
            <Section id="narrow-section">
              <div id="narrow-child-1">Narrow A</div>
              <div id="narrow-child-2">Narrow B</div>
            </Section>
          </Region>
        </div>

        <div id="rem-probes">
          <Text id="rem-body" variant="body">Fluid body text</Text>
          <Button id="rem-btn" size="md">Action</Button>
          <div id="ch-ed" style={{ width: '10ch' }}>10ch</div>
          <DensityScope density="dense">
            <div id="ch-dense" style={{ width: '10ch' }}>10ch</div>
          </DensityScope>
        </div>
      </div>
    </MonolithProvider>
  );
}

function ApiAndControlsStage() {
  const [cardClicks, setCardClicks] = useState(0);
  const opts = [{ value: 'a', label: 'Alpha' }];

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Calendar today post-mount */}
        <div id="live-cal">
          <Calendar />
        </div>

        {/* Default GlassSurface variant="frosted" + nested step-down */}
        <GlassSurface id="default-glass" style={{ width: '240px', height: '120px' }}>
          <span>Outer Default Frosted</span>
          <GlassSurface id="nested-default-glass" style={{ width: '140px', height: '60px' }}>
            <span>Inner Stepped</span>
          </GlassSurface>
        </GlassSurface>

        {/* Pagination density binding */}
        <div id="pg-editorial">
          <Pagination totalPages={5} defaultPage={2} />
        </div>
        <DensityScope density="dense">
          <div id="pg-dense">
            <Pagination totalPages={5} defaultPage={2} />
          </div>
        </DensityScope>

        {/* Interactive Card keyboard activation */}
        <Card
          id="inter-card"
          interactive
          onClick={() => setCardClicks((c) => c + 1)}
          style={{ width: '240px' }}
        >
          <span>Clickable card</span>
        </Card>
        <span id="inter-card-count">{cardClicks}</span>

        {/* Field invalid propagation across all 15 form controls */}
        <div id="field-invalid-grid" style={{ display: 'flex', flexDirection: 'column', gap: '12px', width: '360px' }}>
          <div data-fi="input"><Field invalid><FieldLabel>Input</FieldLabel><Input /></Field></div>
          <div data-fi="textarea"><Field invalid><FieldLabel>Textarea</FieldLabel><Textarea /></Field></div>
          <div data-fi="select">
            <Field invalid>
              <FieldLabel>Select</FieldLabel>
              <Select defaultValue="a">
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="a">Alpha</SelectItem></SelectContent>
              </Select>
            </Field>
          </div>
          <div data-fi="combobox"><Field invalid><FieldLabel>Combo</FieldLabel><Combobox options={opts} ariaLabel="Combo" /></Field></div>
          <div data-fi="checkbox"><Field invalid><Checkbox label="Accept" /></Field></div>
          <div data-fi="input-group"><Field invalid><FieldLabel>Group</FieldLabel><InputGroup leading="$"><Input /></InputGroup></Field></div>
          <div data-fi="number-field"><Field invalid><FieldLabel>Num</FieldLabel><NumberField defaultValue={1} /></Field></div>
          <div data-fi="radio-group">
            <Field invalid>
              <FieldLabel>Radio</FieldLabel>
              <RadioGroup defaultValue="a"><RadioItem value="a" label="Opt A" /></RadioGroup>
            </Field>
          </div>
          <div data-fi="switch"><Field invalid><Switch label="Enable" /></Field></div>
          <div data-fi="slider"><Field invalid><Slider defaultValue={50} label="Level" /></Field></div>
          <div data-fi="date-picker"><Field invalid><FieldLabel>Date</FieldLabel><DatePicker /></Field></div>
          <div data-fi="date-range-picker"><Field invalid><FieldLabel>Range</FieldLabel><DateRangePicker /></Field></div>
          <div data-fi="input-otp"><Field invalid><FieldLabel>OTP</FieldLabel><InputOTP length={4} /></Field></div>
          <div data-fi="tag-input"><Field invalid><FieldLabel>Tags</FieldLabel><TagInput defaultValue={['a']} /></Field></div>
          <div data-fi="file-dropzone"><Field invalid><FieldLabel>Files</FieldLabel><FileDropzone /></Field></div>
        </div>

        {/* Wave 3/4/6 control typography checks (Editorial + Dense) */}
        <div id="typo-editorial">
          <DatePicker aria-label="Ed Date" />
          <DateRangePicker aria-label="Ed Range" />
          <Tabs defaultValue="t1"><TabsList><TabsTrigger value="t1">Tab 1</TabsTrigger></TabsList></Tabs>
          <TreeView items={[{ id: 'n1', label: 'Node 1' }]} />
          <DataTable
            searchable
            columns={[{ id: 'c1', header: 'Col', accessor: (r: { id: string; v: string }) => r.v }]}
            data={[{ id: '1', v: 'Cell' }]}
            getRowId={(r) => r.id}
          />
        </div>
        <DensityScope density="dense">
          <div id="typo-dense">
            <DatePicker aria-label="Dense Date" />
            <DateRangePicker aria-label="Dense Range" />
            <Tabs defaultValue="t1"><TabsList><TabsTrigger value="t1">Tab 1</TabsTrigger></TabsList></Tabs>
            <TreeView items={[{ id: 'n1', label: 'Node 1' }]} />
            <DataTable
              searchable
              columns={[{ id: 'c1', header: 'Col', accessor: (r: { id: string; v: string }) => r.v }]}
              data={[{ id: '1', v: 'Cell' }]}
              getRowId={(r) => r.id}
            />
          </div>
        </DensityScope>
      </div>
    </MonolithProvider>
  );
}

function MobileNavStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <FloatingNav
        layout="split"
        brand={<span>Monolith</span>}
        links={
          <>
            <FloatingNavLink href="#a">Alpha</FloatingNavLink>
            <FloatingNavLink href="#b">Beta</FloatingNavLink>
            <FloatingNavLink href="#c">Gamma</FloatingNavLink>
          </>
        }
      />
    </MonolithProvider>
  );
}

const stage = new URLSearchParams(window.location.search).get('stage') || 'layout';
const rootEl = document.getElementById('root')!;
createRoot(rootEl).render(
  stage === 'api'
    ? <ApiAndControlsStage />
    : stage === 'mobilenav'
      ? <MobileNavStage />
      : <LayoutAndRemStage />,
);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'ssr-containers-and-api-harness.tsx',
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

describe('Self-Query Containers, rem Scaling, SSR Hydration, and v0.1 API Cleanup', () => {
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

  it('computes Region/Section spacing from own inline width, scales typography with root rem, and binds ch to active density', async () => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=layout`, { waitUntil: 'load' });
      await page.waitForSelector('#wide-region');

      // 1. Self-query container check: 360px Region/Section must resolve smaller gutter and gap than 1200px
      const layoutMetrics = await page.evaluate(() => {
        const readInner = (id: string) => {
          const host = document.getElementById(id)!;
          const inner = host.querySelector<HTMLElement>('.monolith-container-inner') ?? host;
          const cs = getComputedStyle(inner);
          return {
            padLeft: parseFloat(cs.paddingLeft),
            gap: parseFloat(cs.rowGap || cs.gap),
          };
        };
        return {
          wideReg: readInner('wide-region'),
          narrowReg: readInner('narrow-region'),
          wideSec: readInner('wide-section'),
          narrowSec: readInner('narrow-section'),
        };
      });
      assert.ok(
        layoutMetrics.narrowReg.padLeft < layoutMetrics.wideReg.padLeft - 6,
        `360px Region must compute smaller gutter than 1200px Region: ${JSON.stringify(layoutMetrics)}`,
      );
      assert.ok(
        layoutMetrics.narrowReg.gap < layoutMetrics.wideReg.gap - 10,
        `360px Region must compute smaller gap than 1200px Region: ${JSON.stringify(layoutMetrics)}`,
      );
      assert.ok(
        layoutMetrics.narrowSec.gap < layoutMetrics.wideSec.gap - 1,
        `360px Section (Editorial Level 3 block: 22.50px vs ~23.96px) must compute smaller gap than 1200px Section: ${JSON.stringify(layoutMetrics)}`,
      );

      // 2. rem accessibility scaling (16px -> 24px scales body & button font-size by 1.5x)
      const beforeRem = await page.evaluate(() => ({
        body: parseFloat(getComputedStyle(document.getElementById('rem-body')!).fontSize),
        btn: parseFloat(getComputedStyle(document.getElementById('rem-btn')!).fontSize),
        chEd: document.getElementById('ch-ed')!.getBoundingClientRect().width,
        chDense: document.getElementById('ch-dense')!.getBoundingClientRect().width,
      }));
      assert.ok(
        beforeRem.chDense < beforeRem.chEd - 2,
        `Dense ch width must track smaller --type-base than Editorial: ${JSON.stringify(beforeRem)}`,
      );

      await page.evaluate(() => {
        document.documentElement.style.fontSize = '24px';
      });
      const afterRem = await page.evaluate(() => ({
        body: parseFloat(getComputedStyle(document.getElementById('rem-body')!).fontSize),
        btn: parseFloat(getComputedStyle(document.getElementById('rem-btn')!).fontSize),
      }));
      assert.ok(
        Math.abs(afterRem.body / beforeRem.body - 1.5) < 0.03,
        `Body font-size must scale 1.5x when root font-size=24px: before=${beforeRem.body}, after=${afterRem.body}`,
      );
      assert.ok(
        Math.abs(afterRem.btn / beforeRem.btn - 1.5) < 0.03,
        `Control font-size must scale 1.5x when root font-size=24px: before=${beforeRem.btn}, after=${afterRem.btn}`,
      );
    } finally {
      await context.close();
    }
  });

  it('eliminates SSR hydration mismatches and initial single-column/mobile flashes', async () => {
    // 1. SSR Calendar defers today aria-current="date" until post-mount effect
    const Provider = MonolithProvider as unknown as React.ComponentType<Record<string, unknown>>;
    const calHtml = renderToStaticMarkup(
      React.createElement(Provider, { theme: 'dark', density: 'editorial' }, React.createElement(Calendar, null)),
    );
    assert.equal(
      calHtml.includes('aria-current="date"'),
      false,
      'SSR Calendar must defer today aria-current="date" to client effect to prevent timezone hydration mismatch',
    );

    // 2. SSR BentoGrid does not flash weighted items down to span 1
    const bentoHtml = renderToStaticMarkup(
      React.createElement(
        Provider,
        { theme: 'dark', density: 'editorial' },
        React.createElement(
          BentoGrid,
          { maxColumns: 3 },
          React.createElement(BentoItem, { weight: 2 }, 'Primary'),
          React.createElement(BentoItem, null, 'Secondary'),
        ),
      ),
    );
    assert.ok(
      bentoHtml.includes('data-span="2"'),
      `SSR BentoGrid must not collapse weight=2 item to span 1 during SSR: ${bentoHtml}`,
    );

    // 3. useMeasuredRadius uses isomorphic layout effect (zero SSR warning on Card)
    const providerSrc = readFileSync(join(uiRoot, 'src/context/MonolithProvider.tsx'), 'utf8');
    const measuredBlock = providerSrc.slice(
      providerSrc.indexOf('export function useMeasuredRadius'),
      providerSrc.indexOf('export function getSafePadding'),
    );
    assert.ok(
      measuredBlock.includes('useIsoLayoutEffect'),
      'useMeasuredRadius must use useIsoLayoutEffect so client measurement runs before first paint',
    );

    // 4. SSR Card renders cleanly without throwing
    const cardHtml = renderToStaticMarkup(
      React.createElement(Provider, { theme: 'dark', density: 'editorial' }, React.createElement(Card, null, 'OK')),
    );
    assert.ok(cardHtml.includes('data-slot="card"'));

    // 5. Client Calendar hydrates today highlight post-mount
    const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=api`, { waitUntil: 'load' });
      await page.waitForSelector('#live-cal button[aria-current="date"]', { timeout: 2000 });
    } finally {
      await context.close();
    }

    // 6. FloatingNav on 390px mobile viewport does not leave horizontal desktop nav visible
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 700 } });
    const mobilePage = await mobileCtx.newPage();
    try {
      await mobilePage.goto(`${baseUrl}/?stage=mobilenav`, { waitUntil: 'load' });
      await mobilePage.waitForSelector('[data-slot="floating-nav"]');
      const mobileNav = await mobilePage.evaluate(() => {
        const nav = document.querySelector<HTMLElement>('[data-slot="floating-nav"] nav');
        const link = document.querySelector<HTMLElement>('[data-slot="floating-nav"] nav a');
        const menuBtn = document.querySelector<HTMLElement>('[data-slot="floating-nav"] button[aria-expanded]');
        const linkVisible = link ? link.getBoundingClientRect().width > 0 && getComputedStyle(link).visibility !== 'hidden' : false;
        const navRect = nav?.getBoundingClientRect();
        return {
          hasMenuBtn: Boolean(menuBtn),
          navVisibleWidth: navRect ? navRect.width : 0,
          linkVisible,
        };
      });
      assert.equal(mobileNav.hasMenuBtn, true, 'Mobile FloatingNav must expose compact menu button');
      assert.ok(
        !mobileNav.linkVisible || mobileNav.navVisibleWidth < 2,
        `Mobile FloatingNav must collapse desktop nav links at 390px: ${JSON.stringify(mobileNav)}`,
      );
    } finally {
      await mobileCtx.close();
    }
  });

  it('enforces unified invalid API, Field invalid propagation, frosted GlassSurface default, density-bound Pagination, keyboard Card, controlType alignment, and unified getSafePadding', async () => {
    // 1. Static source contracts: no legacy error?: boolean on Wave 2, errorMessage on FileDropzone, no Pagination size prop
    for (const file of [
      'src/components/wave2-core-forms/Input.tsx',
      'src/components/wave2-core-forms/Textarea.tsx',
      'src/components/wave2-core-forms/Select.tsx',
      'src/components/wave2-core-forms/Combobox.tsx',
      'src/components/wave2-core-forms/Checkbox.tsx',
      'src/components/wave2-core-forms/InputGroup.tsx',
      'src/components/wave2-core-forms/NumberField.tsx',
    ]) {
      const src = readFileSync(join(uiRoot, file), 'utf8');
      assert.equal(/error\?:\s*boolean/.test(src), false, `${file} must replace error?: boolean with invalid?: boolean`);
      assert.equal(/invalid\?:\s*boolean/.test(src), true, `${file} must declare invalid?: boolean`);
    }
    const dropzoneSrc = readFileSync(join(uiRoot, 'src/components/wave3-advanced-forms/FileDropzone.tsx'), 'utf8');
    assert.equal(/error\?:\s*string/.test(dropzoneSrc), false, 'FileDropzone must rename error?: string to errorMessage?: string');
    assert.equal(/errorMessage\?:\s*string/.test(dropzoneSrc), true, 'FileDropzone must declare errorMessage?: string');

    const paginationSrc = readFileSync(join(uiRoot, 'src/components/wave4-navigation/Pagination.tsx'), 'utf8');
    assert.equal(/\bsize\?:/.test(paginationSrc), false, 'Pagination must remove size prop and follow DensityScope');

    // 2. Unified getSafePadding == interiorPaddingStyleXY
    for (const r of [8.57, 12, 16.36, 24, 30]) {
      const safe = getSafePadding(r);
      assert.equal(safe.x, inlineInteriorPadding(r), `getSafePadding(${r}).x must match inlineInteriorPadding`);
      assert.equal(safe.y, blockInteriorPadding(r), `getSafePadding(${r}).y must match blockInteriorPadding`);
      assert.equal(safe.block, blockInteriorPadding(r), `getSafePadding(${r}).block must match blockInteriorPadding`);
    }

    // 3. Live Chromium behavioral checks
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?stage=api`, { waitUntil: 'load' });
      await page.waitForSelector('#default-glass');

      // GlassSurface default is 'frosted' and steps down when nested
      const glassInfo = await page.evaluate(() => {
        const outer = document.getElementById('default-glass')!;
        const inner = document.getElementById('nested-default-glass')!;
        return {
          outerVariant: outer.getAttribute('data-glass-variant'),
          outerFrosted: outer.classList.contains('glass-meniscus-frosted'),
          innerVariant: inner.getAttribute('data-glass-variant'),
          innerStepped: inner.classList.contains('monolith-surface-stepped'),
        };
      });
      assert.equal(glassInfo.outerVariant, 'frosted', 'GlassSurface default variant must be frosted');
      assert.equal(glassInfo.outerFrosted, true, 'Default GlassSurface must apply glass-meniscus-frosted');
      assert.equal(glassInfo.innerStepped, true, 'Nested default GlassSurface must step down');

      // Pagination binds to DensityScope
      const pgHeights = await page.evaluate(() => ({
        ed: document.querySelector<HTMLElement>('#pg-editorial button[aria-current="page"]')!.getBoundingClientRect().height,
        dense: document.querySelector<HTMLElement>('#pg-dense button[aria-current="page"]')!.getBoundingClientRect().height,
      }));
      assert.equal(Math.round(pgHeights.ed), CONTROL_HEIGHTS.editorial.sm);
      assert.equal(Math.round(pgHeights.dense), CONTROL_HEIGHTS.dense.md);

      // Card interactive: role="button", tabIndex=0, Enter and Space trigger onClick
      const cardMeta = await page.evaluate(() => {
        const c = document.getElementById('inter-card')!;
        return { role: c.getAttribute('role'), tabIndex: c.getAttribute('tabindex') };
      });
      assert.equal(cardMeta.role, 'button', 'Interactive Card must expose role="button"');
      assert.equal(cardMeta.tabIndex, '0', 'Interactive Card must be keyboard focusable');
      await page.locator('#inter-card').focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
      assert.equal(await page.locator('#inter-card-count').textContent(), '2', 'Enter and Space must trigger interactive Card onClick');

      // <Field invalid> propagates invalid state to ALL 15 controls
      const fieldViolations = await page.evaluate(() => {
        const expected = [
          'input',
          'textarea',
          'select',
          'combobox',
          'checkbox',
          'input-group',
          'number-field',
          'radio-group',
          'switch',
          'slider',
          'date-picker',
          'date-range-picker',
          'input-otp',
          'tag-input',
          'file-dropzone',
        ];
        const missing: string[] = [];
        for (const name of expected) {
          const wrap = document.querySelector<HTMLElement>(`[data-fi="${name}"]`);
          const hasInvalid = Boolean(
            wrap?.querySelector('[aria-invalid="true"], [data-invalid]'),
          );
          if (!hasInvalid) missing.push(name);
        }
        return missing;
      });
      assert.deepEqual(fieldViolations, [], `<Field invalid> did not propagate to: ${fieldViolations.join(', ')}`);

      // Wave 3/4/6 interactive typography binds to controlType (15px Editorial / 12.59px Dense)
      const typoCheck = await page.evaluate(() => {
        const readGroup = (rootSel: string) => ({
          dp: parseFloat(getComputedStyle(document.querySelector(`${rootSel} [data-slot="date-picker"] button`)!).fontSize),
          drp: parseFloat(getComputedStyle(document.querySelector(`${rootSel} [data-slot="date-range-picker"] button`)!).fontSize),
          tab: parseFloat(getComputedStyle(document.querySelector(`${rootSel} [data-slot="tabs-trigger"]`)!).fontSize),
          tree: parseFloat(getComputedStyle(document.querySelector(`${rootSel} [role="treeitem"]`)!).fontSize),
          dtSearch: parseFloat(getComputedStyle(document.querySelector(`${rootSel} [data-slot="data-table"] input[type="search"]`)!).fontSize),
        });
        return {
          ed: readGroup('#typo-editorial'),
          dense: readGroup('#typo-dense'),
        };
      });
      for (const [k, px] of Object.entries(typoCheck.ed)) {
        assert.ok(Math.abs(px - 15) <= 0.2, `Editorial ${k} font-size expected 15px (controlType), got ${px}px`);
      }
      for (const [k, px] of Object.entries(typoCheck.dense)) {
        assert.ok(Math.abs(px - 12.59) <= 0.2, `Dense ${k} font-size expected 12.59px (controlType), got ${px}px`);
      }
    } finally {
      await context.close();
    }
  });
});
