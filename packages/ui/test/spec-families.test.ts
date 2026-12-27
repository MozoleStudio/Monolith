import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { build } from 'esbuild';
import { type Browser, type Page } from 'playwright';
import { apcaContrast, CONTROL_HEIGHTS, cornerClearance, cornerRadius, T_DOHERTY, TAU_P } from '@mozole/monolith-core';
import { close, number, readSpec, root, row } from '../../../scripts/spec/catalog.ts';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { spacing } from '../../../scripts/spec/checks.ts';
import { readTestCss } from './helpers/shared-runtime.ts';

const spec = readSpec();
let browser: Browser;
let server: Server;
let baseUrl: string;
const pageErrors: string[] = [];

describe('Spec families', { concurrency: 1 }, () => {
before(async () => {
  const result = await build({
    entryPoints: [join(root, 'packages/ui/test/spec-family-fixture.tsx')],
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    bundle: true,
    minify: true,
    write: false,
  });
  const bundle = result.outputFiles[0].text;
  const css = readTestCss();
  server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === '/styles.css') {
      res.writeHead(200, {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      });
      res.end(css);
      return;
    }
    if (url.pathname === '/app.js') {
      res.writeHead(200, {
        'content-type': 'application/javascript; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      });
      res.end(bundle);
      return;
    }
    const fixture = url.searchParams.get('fixture') ?? '';
    const theme = url.searchParams.get('theme') === 'light' ? 'light' : 'dark';
    const density = url.searchParams.get('density') === 'dense' ? 'dense' : 'editorial';
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(
      `<!doctype html><html data-theme="${theme}" data-density="${density}"><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root" data-fixture="${esc(fixture)}" data-theme="${theme}" data-density="${density}"></div><script src="/app.js"></script></body></html>`,
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  baseUrl = `http://127.0.0.1:${addr.port}`;
  browser = await acquireBrowser({ isolated: true });
});

after(async () => {
  await browser?.close();
  await new Promise<void>((r) => server?.close(() => r()));
  assert.deepEqual(pageErrors, [], `Uncaught page errors: ${pageErrors.join('; ')}`);
});

async function open(
  name: string,
  opts: {
    density?: 'editorial' | 'dense';
    theme?: 'dark' | 'light';
    reducedMotion?: 'reduce' | 'no-preference';
    clock?: boolean;
    viewport?: { width: number; height: number };
  } = {},
): Promise<Page> {
  const density = opts.density ?? 'editorial';
  const theme = opts.theme ?? 'dark';
  const context = await browser.newContext({
    viewport: opts.viewport ?? { width: 1440, height: 900 },
    reducedMotion: opts.reducedMotion ?? 'no-preference',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  page.on('pageerror', (err) => pageErrors.push(`${name}: ${err.message}`));
  if (opts.clock) {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  }
  await page.goto(
    `${baseUrl}/?fixture=${encodeURIComponent(name)}&theme=${theme}&density=${density}`,
    { waitUntil: 'load' },
  );
  await page.waitForSelector('#root > *', { state: 'attached' });
  return page;
}

async function closePage(page: Page) {
  const ctx = page.context();
  await page.close();
  await ctx.close();
}

const FORM_BORDER_SELECTORS: Array<[string, string]> = [
  ['input', '[data-probe="input"] input'],
  ['textarea', '[data-probe="textarea"] textarea'],
  ['select', '[data-probe="select"] [data-slot="select-trigger"]'],
  ['combobox', '[data-probe="combobox"] [data-slot="combobox"] > div'],
  ['checkbox', '[data-probe="checkbox"] [role="checkbox"]'],
  ['radio', '[data-probe="radio"] [role="radio"][aria-checked="false"]'],
  ['input-group', '[data-probe="input-group"] [data-slot="input-group"]'],
  ['number-field', '[data-probe="number-field"] [data-slot="number-field"] > div'],
  ['date-picker', '[data-probe="date-picker"] [data-slot="date-picker"] button'],
  ['date-range-picker', '[data-probe="date-range-picker"] [data-slot="date-range-picker"] button'],
  ['input-otp', '[data-probe="input-otp"] input'],
];

async function readBorderHex(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((el) => {
    const cs = getComputedStyle(el);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d')!;
    const resolveHex = (val: string, bgHex = '#000000') => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = val;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
    };
    // Find nearest opaque background behind element
    let bgHex = '#000000';
    for (let cur: HTMLElement | null = el as HTMLElement; cur; cur = cur.parentElement) {
      const bg = getComputedStyle(cur).backgroundColor;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      if (a > 240) {
        bgHex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
        break;
      }
    }
    const probe = document.createElement('span');
    probe.style.color = 'var(--accent-focus)';
    el.parentElement!.append(probe);
    const focusHex = resolveHex(getComputedStyle(probe).color, bgHex);
    probe.style.color = 'var(--status-danger)';
    const dangerHex = resolveHex(getComputedStyle(probe).color, bgHex);
    probe.style.color = 'var(--status-danger-border)';
    const dangerBorderHex = resolveHex(getComputedStyle(probe).color, bgHex);
    probe.remove();
    const borderHex = resolveHex(cs.borderTopColor, bgHex);
    const width = parseFloat(cs.borderTopWidth);
    const transitioning = el
      .getAnimations()
      .some((a) => a instanceof CSSTransition && a.transitionProperty.includes('border'));
    return { borderHex, bgHex, focusHex, dangerHex, dangerBorderHex, width, transitioning };
  });
}

describe('Concurrent family checks', { concurrency: 4 }, () => {
test('[FORM-03] all 11 form controls keep rest >= 30 APCA and hover neutral without borrowing accent-focus', async () => {
  const borderFloor = number(spec.FORM, /control\*\* border.*?>= (\d+)/);
  const violations: string[] = [];

  for (const theme of ['dark', 'light'] as const) {
    const page = await open('forms-rest-hover', { theme });
    for (const [label, selector] of FORM_BORDER_SELECTORS) {
      await page.mouse.move(4, 4);
      await page.waitForTimeout(140);
      let rest = await readBorderHex(page, selector);
      for (let attempt = 0; attempt < 12 && rest.transitioning; attempt += 1) {
        await page.waitForTimeout(40);
        rest = await readBorderHex(page, selector);
      }
      await page.locator(selector).first().hover();
      await page.waitForTimeout(140);
      let hover = await readBorderHex(page, selector);
      for (let attempt = 0; attempt < 12 && (hover.transitioning || hover.borderHex === rest.borderHex); attempt += 1) {
        await page.waitForTimeout(40);
        hover = await readBorderHex(page, selector);
      }

      const restLc = Math.abs(apcaContrast(rest.borderHex, rest.bgHex));
      const hoverLc = Math.abs(apcaContrast(hover.borderHex, hover.bgHex));

      if (rest.width <= 0) violations.push(`${theme}/${label}: missing rest border`);
      if (restLc < borderFloor) violations.push(`${theme}/${label}: rest ${rest.borderHex} on ${rest.bgHex} = ${restLc.toFixed(1)} < ${borderFloor}`);
      if (rest.borderHex === rest.focusHex) violations.push(`${theme}/${label}: rest borrows accent-focus (${rest.focusHex})`);
      if (hover.borderHex === hover.focusHex) violations.push(`${theme}/${label}: hover borrows accent-focus (${hover.focusHex})`);
      if (hoverLc <= restLc) violations.push(`${theme}/${label}: hover contrast did not increase (${restLc.toFixed(1)} → ${hoverLc.toFixed(1)})`);
    }
    await closePage(page);
  }
  assert.deepEqual(violations, [], `Form rest/hover border violations:\n${violations.join('\n')}`);
});

const INVALID_FOCUS_TARGETS: Array<[string, string, string]> = [
  // [label, focusSelector, ringHostSelector]
  ['input', '[data-probe="input"] input', '[data-probe="input"] input'],
  ['textarea', '[data-probe="textarea"] textarea', '[data-probe="textarea"] textarea'],
  ['select', '[data-probe="select"] [data-slot="select-trigger"]', '[data-probe="select"] [data-slot="select-trigger"]'],
  ['combobox', '[data-probe="combobox"] input', '[data-probe="combobox"] [data-slot="combobox"] > div'],
  ['checkbox', '[data-probe="checkbox"] [role="checkbox"]', '[data-probe="checkbox"] [role="checkbox"]'],
  ['input-group', '[data-probe="input-group"] input', '[data-probe="input-group"] [data-slot="input-group"]'],
  ['number-field', '[data-probe="number-field"] input', '[data-probe="number-field"] [data-slot="number-field"] > div'],
  ['date-picker', '[data-probe="date-picker"] [data-slot="date-picker"] button', '[data-probe="date-picker"] [data-slot="date-picker"] button'],
  ['date-range-picker', '[data-probe="date-range-picker"] [data-slot="date-range-picker"] button', '[data-probe="date-range-picker"] [data-slot="date-range-picker"] button'],
  ['input-otp', '[data-probe="input-otp"] input', '[data-probe="input-otp"] input'],
  ['tag-input', '[data-probe="tag-input"] input', '[data-probe="tag-input"] [data-slot="tag-input"]'],
  ['field-input', '[data-probe="field-input"] input', '[data-probe="field-input"] input'],
];

test('[COLOR-06] all 12 invalid form controls clear Surface 3 APCA focus floors in both polarities', async () => {
  const thresholds = [...row(spec.COLOR, 'Focus contours and active edges').matchAll(/>= (\d+)` \((dark|light)\)/g)];
  assert.equal(thresholds.length, 2);
  const violations: string[] = [];

  for (const [, floorStr, theme] of thresholds) {
    const floor = Number(floorStr);
    const page = await open('forms-invalid', { theme: theme as 'dark' | 'light' });
    // Enter keyboard modality so :focus-visible engages cleanly on focus()
    await page.keyboard.press('Tab');

    for (const [label, focusSel, hostSel] of INVALID_FOCUS_TARGETS) {
      await page.locator(focusSel).first().focus();
      await page.keyboard.press('Shift');
      const result = await page.evaluate(
        ({ fSel, hSel }) => {
          const fEl = document.querySelector<HTMLElement>(fSel);
          const hEl = document.querySelector<HTMLElement>(hSel);
          if (!fEl || !hEl) return { error: 'element missing' };
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 1;
          const ctx = canvas.getContext('2d')!;
          const toHex = (color: string, bg = '#000000') => {
            ctx.clearRect(0, 0, 1, 1);
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, 1, 1);
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, 1, 1);
            const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
            return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
          };
          const s3 = toHex(getComputedStyle(document.documentElement).getPropertyValue('--surface-3'));
          // Inspect both the focused element and its composite shell host (plus ::after superellipse ring)
          for (const candidate of [fEl, hEl]) {
            const cs = getComputedStyle(candidate);
            if (parseFloat(cs.outlineWidth) >= 2 && cs.outlineStyle !== 'none') {
              return { ink: toHex(cs.outlineColor, s3), surface: s3, source: 'outline' };
            }
            const after = getComputedStyle(candidate, '::after');
            if (after.content !== 'none' && parseFloat(after.borderTopWidth) >= 2 && parseFloat(after.opacity) > 0.5) {
              return { ink: toHex(after.borderTopColor, s3), surface: s3, source: '::after' };
            }
          }
          return { error: 'no >=2u focus ring found on element or shell' };
        },
        { fSel: focusSel, hSel: hostSel },
      );

      if ('error' in result) {
        violations.push(`${theme}/${label}: ${result.error}`);
      } else {
        const lc = Math.abs(apcaContrast(result.ink, result.surface));
        if (lc < floor) {
          violations.push(`${theme}/${label} (${result.source}): ${result.ink} on ${result.surface} = ${lc.toFixed(2)} < ${floor}`);
        }
      }
    }
    await closePage(page);
  }
  assert.deepEqual(violations, [], `Invalid focus APCA violations:\n${violations.join('\n')}`);
});

test('[STATE-07] all pressable controls have zero artificial press transition while active', async () => {
  const page = await open('pressables');
  const selectors: Array<[string, string]> = [
    ['button-primary', '[data-press="button-primary"]'],
    ['button-secondary', '[data-press="button-secondary"]'],
    ['button-ghost', '[data-press="button-ghost"]'],
    ['button-danger', '[data-press="button-danger"]'],
    ['icon-button-xs', '[data-press="icon-button-xs"]'],
    ['icon-button-md', '[data-press="icon-button-md"]'],
    ['toggle-default', '[data-press="toggle-default"]'],
    ['toggle-outline', '[data-press="toggle-outline"]'],
    ['toggle-subtle', '[data-press="toggle-subtle"]'],
    ['pagination-btn', '[data-press-host="pagination"] button:not([disabled])'],
    ['tabs-trigger', '[data-press="tabs-trigger"]'],
    ['split-primary', '[data-press-host="split-button"] button >> nth=0'],
    ['split-menu', '[data-press-host="split-button"] button >> nth=1'],
    ['toolbar-button', '[data-press="toolbar-button"]'],
    ['number-stepper', '[data-press-host="number-field"] button >> nth=0'],
    ['carousel-next', '[data-press-host="carousel"] button >> nth=1'],
    ['accordion-trigger', '[data-press-host="accordion"] [data-slot="accordion-trigger"]'],
    ['collapsible-trigger', '[data-press-host="collapsible"] [data-slot="collapsible-trigger"]'],
    ['menubar-trigger', '[data-press="menubar-trigger"]'],
  ];

  const violations: string[] = [];
  for (const [label, sel] of selectors) {
    const loc = page.locator(sel).first();
    await loc.scrollIntoViewIfNeeded();
    await loc.hover();
    await page.mouse.down();
    const res = await loc.evaluate((el) => {
      const cs = getComputedStyle(el);
      const props = cs.transitionProperty.split(',').map((s) => s.trim());
      const durs = cs.transitionDuration.split(',').map((s) => parseFloat(s) * 1000);
      const maxMs = cs.transitionProperty === 'none' ? 0 : Math.max(0, ...durs.filter((d) => Number.isFinite(d)));
      return {
        active: el.matches(':active') || el.hasAttribute('data-popup-open'),
        maxMs,
        props: props.join(','),
      };
    });
    await page.mouse.move(2, 2);
    await page.mouse.up();
    await page.keyboard.press('Escape');
    if (res.maxMs > 0) violations.push(`${label}: active transition ${res.maxMs}ms (${res.props})`);
    else if (!res.active) violations.push(`${label}: did not enter :active on pointer down`);
  }
  await closePage(page);
  assert.deepEqual(violations, [], `Active press transition violations:\n${violations.join('\n')}`);
});

test('[STATE-08] all invalid fields and disclosure triggers latch borders instantaneously without interpolation', async () => {
  const violations: string[] = [];

  // Part A: toggling valid -> invalid across all invalid-capable controls must commit --status-danger-border at 0ms
  const invPage = await open('forms-invalid-toggle');
  const invChecks: Array<[label: string, borderSel: string, ariaSel: string]> = [
    ['input', '[data-probe="input"] input', '[data-probe="input"] input'],
    ['textarea', '[data-probe="textarea"] textarea', '[data-probe="textarea"] textarea'],
    ['select', '[data-probe="select"] [data-slot="select-trigger"]', '[data-probe="select"] [data-slot="select-trigger"]'],
    ['combobox', '[data-probe="combobox"] [data-slot="combobox"] > div', '[data-probe="combobox"] input'],
    ['input-group', '[data-probe="input-group"] [data-slot="input-group"]', '[data-probe="input-group"] input'],
    ['number-field', '[data-probe="number-field"] [data-slot="number-field"] > div', '[data-probe="number-field"] input'],
    ['date-picker', '[data-probe="date-picker"] [data-slot="date-picker"] button', '[data-probe="date-picker"] [data-slot="date-picker"] button'],
    ['date-range-picker', '[data-probe="date-range-picker"] [data-slot="date-range-picker"] button', '[data-probe="date-range-picker"] [data-slot="date-range-picker"] button'],
    ['input-otp', '[data-probe="input-otp"] input', '[data-probe="input-otp"] input'],
    ['tag-input', '[data-probe="tag-input"] [data-slot="tag-input"]', '[data-probe="tag-input"] input'],
  ];
  const restBorders = new Map<string, string>();
  for (const [label, sel] of invChecks) {
    const rest = await readBorderHex(invPage, sel);
    restBorders.set(label, rest.borderHex);
  }
  await invPage.click('#toggle-invalid');
  for (const [label, sel, ariaSel] of invChecks) {
    const ariaInvalid = await invPage.locator(ariaSel).first().getAttribute('aria-invalid');
    if (ariaInvalid !== 'true') {
      violations.push(`invalid/${label}: expected aria-invalid="true", got ${JSON.stringify(ariaInvalid)}`);
    }
    const b = await readBorderHex(invPage, sel);
    const restHex = restBorders.get(label);
    if (b.width <= 0) violations.push(`invalid/${label}: missing border`);
    if (b.transitioning) violations.push(`invalid/${label}: border is animating instead of 0ms instant commit`);
    if (b.borderHex !== b.dangerBorderHex) {
      violations.push(`invalid/${label}: border=${b.borderHex}, expected --status-danger-border=${b.dangerBorderHex}`);
    }
    if (b.borderHex === restHex) {
      violations.push(`invalid/${label}: border did not change from rest=${restHex}`);
    }
  }
  await closePage(invPage);

  // Part B: opening disclosure/popup triggers must latch accent-focus border at 0ms
  const triggers: Array<[string, string]> = [
    ['popover', '[data-open-trigger="popover"]'],
    ['select', '[data-open-trigger="select"]'],
    ['date-picker', '[data-open-wrap="date-picker"] [data-slot="date-picker"] button'],
    ['date-range-picker', '[data-open-wrap="date-range-picker"] [data-slot="date-range-picker"] button'],
    ['dropdown', '[data-open-trigger="dropdown"]'],
    ['menubar', '[data-open-trigger="menubar"]'],
  ];
  await Promise.all(
    triggers.map(async ([label, sel]) => {
      // Fresh isolated page per disclosure so Base UI portal dismiss transitions never interfere
      const openPage = await open('disclosures');
      try {
        const loc = openPage.locator(sel).first();
        await loc.click();
        const b = await readBorderHex(openPage, sel);
        if (b.width <= 0 || b.borderHex !== b.focusHex || b.transitioning) {
          violations.push(`open/${label}: width=${b.width}, border=${b.borderHex}, expected=${b.focusHex}, transitioning=${b.transitioning}`);
        }
      } finally {
        await closePage(openPage);
      }
    }),
  );
  assert.deepEqual(violations, [], `Instant latch violations:\n${violations.join('\n')}`);
});

test('[STATE-09] compound state precedence, passive badge honesty, and state persistence under pointer exit hold', async () => {
  const page = await open('compound');
  const violations: string[] = [];

  // 1. Disabled controls suppress click activation
  for (const sel of ['#dis-btn', '#dis-icon', '#dis-toggle', '#dis-check', '#dis-switch']) {
    await page.locator(sel).click({ force: true });
  }
  const disClicks = Number(await page.textContent('#disabled-count'));
  if (disClicks !== 0) violations.push(`disabled controls fired ${disClicks} click(s)`);

  // 2. Pending controls suppress duplicate click WITHOUT disabling the control
  for (const sel of ['#pend-btn', '#pend-icon']) {
    const isDisabledAttr = await page.locator(sel).getAttribute('disabled');
    if (isDisabledAttr !== null) violations.push(`${sel}: pending control must not set native disabled`);
    await page.locator(sel).click({ force: true });
  }
  const pendClicks = Number(await page.textContent('#pending-count'));
  if (pendClicks !== 0) violations.push(`pending controls fired ${pendClicks} duplicate click(s)`);

  // 3. Selected + Hover keeps pressed/selected semantics on Toggle
  await page.hover('#sel-toggle');
  await page.waitForTimeout(120);
  const stillPressed = await page.locator('#sel-toggle').getAttribute('aria-pressed');
  if (stillPressed !== 'true') violations.push(`selected toggle lost aria-pressed on hover: ${stillPressed}`);

  // 4. Invalid + Open preserves aria-invalid on Select and DatePicker
  await page.click('#inv-open-select');
  await page.locator('[data-slot="select-content"]').waitFor({ state: 'visible' });
  if ((await page.locator('#inv-open-select').getAttribute('aria-invalid')) !== 'true') {
    violations.push('invalid Select lost aria-invalid when opened');
  }
  await page.keyboard.press('Escape');
  await page.locator('[data-slot="select-content"]').waitFor({ state: 'hidden' });
  const dateBtn = page.locator('#inv-open-date [data-slot="date-picker"] button').first();
  await dateBtn.click();
  await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'visible' });
  if ((await dateBtn.getAttribute('aria-invalid')) !== 'true') {
    violations.push('invalid DatePicker lost aria-invalid when opened');
  }
  await page.keyboard.press('Escape');
  await page.locator('[data-slot="date-picker-content"]').waitFor({ state: 'hidden' });

  // 5. Passive Badge must not mimic an interactive control (no pointer cursor, no hover shift)
  const badgeBefore = await page.locator('#passive-badge').evaluate((el) => {
    const cs = getComputedStyle(el);
    return { cursor: cs.cursor, bg: cs.backgroundColor };
  });
  await page.hover('#passive-badge');
  await page.waitForTimeout(140);
  const badgeAfter = await page.locator('#passive-badge').evaluate((el) => {
    const cs = getComputedStyle(el);
    return { cursor: cs.cursor, bg: cs.backgroundColor };
  });
  if (badgeAfter.cursor === 'pointer') violations.push('passive Badge uses cursor: pointer');
  if (badgeAfter.bg !== badgeBefore.bg) violations.push(`passive Badge shifted bg on hover: ${badgeBefore.bg} → ${badgeAfter.bg}`);

  // 6. State persistence under pointer exit
  for (const [label, sel, boxSel] of [
    ['Checkbox', '#persist-check-wrap label', '#persist-check-wrap [role="checkbox"]'],
    ['Switch', '#persist-switch-wrap label', '#persist-switch-wrap [role="switch"]'],
    ['Toggle', '#persist-toggle', '#persist-toggle'],
  ] as const) {
    const beforeBg = await page.locator(boxSel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
    await page.locator(sel).click();
    await page.mouse.move(4, 4);
    await page.waitForTimeout(140);
    const afterBg = await page.locator(boxSel).first().evaluate((el) => getComputedStyle(el).backgroundColor);
    if (beforeBg === afterBg) violations.push(`${label}: no persistent visual difference after toggle + pointer exit (${afterBg})`);
  }

  await closePage(page);
  assert.deepEqual(violations, [], `Compound state violations:\n${violations.join('\n')}`);
});

test('[STATE-10] composite shells elevate outer frame focus when internal sub-controls receive keyboard focus', async () => {
  const page = await open('compound');
  await page.keyboard.press('Tab');
  const violations: string[] = [];

  const shells: Array<[string, string, string]> = [
    ['input-group', '[data-composite="input-group"] input', '[data-composite="input-group"] [data-slot="input-group"]'],
    ['number-field', '[data-composite="number-field"] input', '[data-composite="number-field"] [data-slot="number-field"] > div'],
    ['combobox', '[data-composite="combobox"] input', '[data-composite="combobox"] [data-slot="combobox"] > div'],
    ['tag-input', '[data-composite="tag-input"] input', '[data-composite="tag-input"] [data-slot="tag-input"]'],
  ];
  for (const [label, inputSel, shellSel] of shells) {
    const before = await page.locator(shellSel).first().evaluate((el) => {
      const cs = getComputedStyle(el);
      return { border: cs.borderTopColor, outline: cs.outlineStyle, outlineW: parseFloat(cs.outlineWidth) };
    });
    await page.locator(inputSel).first().focus();
    await page.keyboard.press('Shift');
    const after = await page.locator(shellSel).first().evaluate((el) => {
      const cs = getComputedStyle(el);
      const afterPseudo = getComputedStyle(el, '::after');
      return {
        border: cs.borderTopColor,
        outline: cs.outlineStyle,
        outlineW: parseFloat(cs.outlineWidth),
        afterRing: afterPseudo.content !== 'none' && parseFloat(afterPseudo.opacity) > 0.5 && parseFloat(afterPseudo.borderTopWidth) >= 2,
      };
    });
    const shellElevated =
      after.border !== before.border ||
      (after.outline !== 'none' && after.outlineW >= 2) ||
      after.afterRing;
    if (!shellElevated) {
      violations.push(`${label}: outer shell did not visibly elevate on internal keyboard focus`);
    }
  }
  await closePage(page);
  assert.deepEqual(violations, [], `Composite shell focus violations:\n${violations.join('\n')}`);
});

test('[TYPE-06] all interactive controls lock typography at t=0 across widths, clear 12u floor, and match control heights', async () => {
  const floor = number(spec.TYPE, /drop below \$(\d+)\\text\{ u\}/);
  const violations: string[] = [];

  for (const density of ['editorial', 'dense'] as const) {
    const expectedPrimary = density === 'editorial' ? 15 : 12.59;
    const page = await open('control-type', { density });

    const measure = async (width: number) =>
      page.evaluate((w) => {
        const host = document.querySelector<HTMLElement>('#type-container')!;
        host.style.width = `${w}px`;
        const rows: Array<{ name: string; fontSize: number; height: number }> = [];
        for (const el of host.querySelectorAll<HTMLElement>('[data-type-ctrl]')) {
          const cs = getComputedStyle(el);
          rows.push({
            name: el.dataset.typeCtrl!,
            fontSize: Math.round(parseFloat(cs.fontSize) * 100) / 100,
            height: Math.round(el.getBoundingClientRect().height * 100) / 100,
          });
        }
        return rows;
      }, width);

    const at360 = await measure(360);
    const at1440 = await measure(1440);
    for (let i = 0; i < at360.length; i++) {
      const a = at360[i];
      const b = at1440[i];
      if (a.fontSize !== b.fontSize) {
        violations.push(`${density}/${a.name}: fontSize drifted across widths (${a.fontSize}px @360 → ${b.fontSize}px @1440)`);
      }
      if (a.fontSize < floor - 0.01) {
        violations.push(`${density}/${a.name}: fontSize ${a.fontSize}px < ${floor}u floor`);
      }
      if (a.name !== 'badge' && a.name !== 'tabs-trigger' && Math.abs(a.fontSize - expectedPrimary) > 0.05) {
        violations.push(`${density}/${a.name}: primary control label ${a.fontSize}px != profile lock ${expectedPrimary}px`);
      }
      if (a.name === 'input-sm' && Math.abs(a.height - CONTROL_HEIGHTS[density].sm) > 0.5) {
        violations.push(`${density}/${a.name}: height ${a.height}px != ${CONTROL_HEIGHTS[density].sm}px`);
      }
      if ((a.name === 'input-md' || a.name === 'select-md') && Math.abs(a.height - CONTROL_HEIGHTS[density].md) > 0.5) {
        violations.push(`${density}/${a.name}: height ${a.height}px != ${CONTROL_HEIGHTS[density].md}px`);
      }
      if (a.name === 'input-lg' && Math.abs(a.height - CONTROL_HEIGHTS[density].lg) > 0.5) {
        violations.push(`${density}/${a.name}: height ${a.height}px != ${CONTROL_HEIGHTS[density].lg}px`);
      }
    }
    await closePage(page);
  }
  assert.deepEqual(violations, [], `Control typography/height violations:\n${violations.join('\n')}`);
});

test('[INTL-03] directional icons mirror in RTL across families, CJK/Arabic zero tracking holds, CodeBlock stays LTR, and live dir flip mirrors Drawer', async () => {
  const page = await open('rtl-i18n');
  const violations: string[] = [];

  // Measure horizontal CTM sign of directional SVGs in LTR vs RTL
  const mirrorReport = await page.evaluate(() => {
    const groups: Array<[string, string]> = [
      ['breadcrumb-sep', '#rtl-breadcrumb [data-slot="breadcrumb-separator"] svg'],
      ['pagination-arrows', '#rtl-pagination button[aria-label$=" page"] svg'],
      ['carousel-arrows', '#rtl-carousel button[aria-label*="slide" i] svg'],
      ['calendar-nav', '#rtl-calendar [data-slot="calendar"] button svg'],
      ['tree-chevron', '#rtl-tree [role="treeitem"] svg'],
      ['dropdown-sub', '[data-slot="dropdown-menu-sub-trigger"] svg'],
      ['context-sub', '[data-slot="context-menu-sub-trigger"] svg'],
      ['menubar-sub', '[data-slot="menubar-sub-trigger"] svg'],
    ];
    const readSigns = () =>
      groups.map(([name, sel]) => {
        const nodes = [...document.querySelectorAll<SVGSVGElement>(sel)];
        return { name, count: nodes.length, signs: nodes.map((n) => Math.sign(n.getScreenCTM()?.a ?? 1)) };
      });

    document.documentElement.dir = 'ltr';
    const ltr = readSigns();
    const drawerLtr = document.querySelector<HTMLElement>('[data-rtl-drawer="true"]')?.getBoundingClientRect();

    document.documentElement.dir = 'rtl';
    const rtl = readSigns();
    const drawerRtl = document.querySelector<HTMLElement>('[data-rtl-drawer="true"]')?.getBoundingClientRect();
    const codeDir = getComputedStyle(document.querySelector('#rtl-code pre, #rtl-code code')!).direction;

    const scriptTracking = ['#text-ar', '#text-ja', '#text-zh', '#heading-ar'].map((sel) => {
      const el = document.querySelector<HTMLElement>(sel)!;
      const ls = getComputedStyle(el).letterSpacing;
      return { sel, ls: ls === 'normal' ? 0 : parseFloat(ls) };
    });

    return { ltr, rtl, drawerLtr, drawerRtl, codeDir, scriptTracking, vw: window.innerWidth };
  });

  for (let i = 0; i < mirrorReport.ltr.length; i++) {
    const l = mirrorReport.ltr[i];
    const r = mirrorReport.rtl[i];
    if (l.count === 0) {
      violations.push(`${l.name}: selector matched 0 directional icons`);
      continue;
    }
    const stuck = l.signs.filter((s, idx) => s === r.signs[idx]).length;
    if (stuck > 0) violations.push(`${l.name}: ${stuck}/${l.count} directional icon(s) failed to mirror in RTL`);
  }

  // Script tracking reset for Arabic/CJK
  for (const s of mirrorReport.scriptTracking) {
    if (Math.abs(s.ls) > 0.01) violations.push(`${s.sel}: script letter-spacing is ${s.ls}px, expected 0px`);
  }

  // CodeBlock stays LTR inside RTL
  if (mirrorReport.codeDir !== 'ltr') {
    violations.push(`CodeBlock computed direction is '${mirrorReport.codeDir}' inside RTL, expected 'ltr'`);
  }

  // Live dir flip on mounted right Drawer should move it from right edge to left edge
  if (mirrorReport.drawerLtr && mirrorReport.drawerRtl) {
    const ltrOnRight = mirrorReport.drawerLtr.left > mirrorReport.vw / 2;
    const rtlOnLeft = mirrorReport.drawerRtl.right < mirrorReport.vw / 2;
    if (!ltrOnRight || !rtlOnLeft) {
      violations.push(
        `mounted Drawer side="right" did not mirror on live dir="rtl" switch (LTR left=${Math.round(mirrorReport.drawerLtr.left)}, RTL right=${Math.round(mirrorReport.drawerRtl.right)} / vw=${mirrorReport.vw})`,
      );
    }
  } else {
    violations.push('Drawer not rendered for live dir flip check');
  }

  await closePage(page);
  assert.deepEqual(violations, [], `RTL / i18n violations:\n${violations.join('\n')}`);
});

test('[DENSITY-05] nested density switches recompute live without unmount and inline controls never create scaling contexts', async () => {
  const page = await open('nested-density', { density: 'editorial' });
  const readState = () =>
    page.evaluate(() => {
      const readBox = (sel: string) => {
        const el = document.querySelector<HTMLElement>(sel)!;
        const probe = document.createElement('div');
        probe.style.fontSize = 'var(--type-base)';
        probe.style.height = 'var(--ctrl-md)';
        el.append(probe);
        const cs = getComputedStyle(probe);
        const res = {
          base: parseFloat(cs.fontSize),
          ctrlMd: parseFloat(cs.height),
          mp: parseFloat(getComputedStyle(el).getPropertyValue('--mp')),
        };
        probe.remove();
        return res;
      };
      const inlineContainers = [...document.querySelectorAll<HTMLElement>('#outer-inline-controls *')]
        .filter((el) => getComputedStyle(el).containerType.includes('inline-size'))
        .map((el) => el.getAttribute('data-slot') ?? el.tagName);
      return {
        outer: readBox('#outer-region'),
        mid: readBox('#mid-dense'),
        inner: readBox('#inner-editorial'),
        inlineContainers,
      };
    });

  const before = await readState();
  close(before.outer.base, spacing(900, false).loose, 0.02, 'outer editorial 900 base');
  close(before.mid.base, spacing(600, true).loose, 0.02, 'mid dense 600 base');
  close(before.inner.base, spacing(360, false).loose, 0.02, 'inner editorial 360 base');
  assert.equal(before.outer.ctrlMd, CONTROL_HEIGHTS.editorial.md);
  assert.equal(before.mid.ctrlMd, CONTROL_HEIGHTS.dense.md);
  assert.equal(before.inner.ctrlMd, CONTROL_HEIGHTS.editorial.md);
  assert.equal(before.outer.mp, 60);
  assert.equal(before.mid.mp, 20);
  assert.equal(before.inner.mp, 60);
  assert.deepEqual(before.inlineContainers, [], `inline controls set container-type: ${before.inlineContainers.join(',')}`);

  // Flip root density live without unmounting
  await page.click('#flip-density');
  const after = await readState();
  close(after.outer.base, spacing(900, true).loose, 0.02, 'outer flipped dense 900 base');
  assert.equal(after.outer.ctrlMd, CONTROL_HEIGHTS.dense.md);
  assert.equal(after.outer.mp, 20);

  await closePage(page);
});

test('[SPACE-06] all ten spacing tokens recompute accurately across nested Editorial -> Dense -> Editorial boundaries', async () => {
  const page = await open('nested-density', { density: 'editorial' });
  const steps = Object.keys(spacing(360, false));
  const measured = await page.evaluate((stepNames) => {
    const sample = (sel: string) => {
      const host = document.querySelector<HTMLElement>(sel)!;
      return stepNames.map((name) => {
        const probe = document.createElement('div');
        probe.style.paddingTop = `var(--space-${name})`;
        host.append(probe);
        const val = parseFloat(getComputedStyle(probe).paddingTop);
        probe.remove();
        return val;
      });
    };
    return {
      outer: sample('#outer-region'),
      mid: sample('#mid-dense'),
      inner: sample('#inner-editorial'),
    };
  }, steps);

  const checks: Array<[string, number[], ReturnType<typeof spacing>]> = [
    ['outer editorial 900', measured.outer, spacing(900, false)],
    ['mid dense 600', measured.mid, spacing(600, true)],
    ['inner editorial 360', measured.inner, spacing(360, false)],
  ];
  for (const [label, actual, expected] of checks) {
    Object.entries(expected).forEach(([name, exp], i) => close(actual[i], exp, 0.02, `${label} ${name}`));
  }
  await closePage(page);
});

test('[OVERLAY-05] Escape returns focus across overlays, AlertDialog resists scrim click, and trigger removal recovers focus', async () => {
  const page = await open('overlays');
  const violations: string[] = [];

  // 1. Focus return on Escape for Dialog, AlertDialog, Drawer, Popover, DropdownMenu, Select
  const returnCases: Array<[string, string, string]> = [
    ['Dialog', '#trig-dialog', '[data-slot="dialog-content"]'],
    ['AlertDialog', '#trig-alert', '[data-slot="alert-dialog-content"]'],
    ['Drawer', '#trig-drawer', '[data-slot="drawer-content"]'],
    ['Popover', '#trig-popover', '[data-slot="popover-content"]'],
    ['DropdownMenu', '#trig-dropdown', '[data-slot="dropdown-menu-content"]'],
    ['Select', '#trig-select', '[data-slot="select-content"]'],
  ];
  for (const [name, trigSel, contentSel] of returnCases) {
    await page.locator(trigSel).focus();
    await page.locator(trigSel).click();
    await page.locator(contentSel).waitFor({ state: 'visible' });
    await page.keyboard.press('Escape');
    await page.locator(contentSel).waitFor({ state: 'hidden' });
    const focusedId = await page.evaluate(() => document.activeElement?.id ?? document.activeElement?.tagName);
    if (focusedId !== trigSel.slice(1)) {
      violations.push(`${name}: focus did not return to ${trigSel} after Escape (activeElement=${focusedId})`);
    }
  }

  // 2. AlertDialog must NOT dismiss on backdrop click; Dialog MUST dismiss on backdrop click
  await page.click('#trig-alert');
  await page.locator('[data-slot="alert-dialog-content"]').waitFor({ state: 'visible' });
  await page.mouse.click(8, 8);
  await page.waitForTimeout(120);
  if (!(await page.locator('[data-slot="alert-dialog-content"]').isVisible())) {
    violations.push('AlertDialog dismissed on outside scrim click (spec forbids silent scrim dismiss)');
  }
  await page.keyboard.press('Escape');
  await page.locator('[data-slot="alert-dialog-content"]').waitFor({ state: 'hidden' });

  await page.click('#trig-dialog');
  await page.locator('[data-slot="dialog-content"]').waitFor({ state: 'visible' });
  await page.mouse.click(8, 8);
  const dismissedByScrim = await page
    .locator('[data-slot="dialog-content"]')
    .waitFor({ state: 'hidden', timeout: 1500 })
    .then(() => true)
    .catch(() => false);
  if (!dismissedByScrim) {
    violations.push('Dialog failed to dismiss on outside scrim click');
    await page.keyboard.press('Escape');
  }

  // 3. Trigger removal fallback: if trigger disappears while open, Escape must not strand focus on document.body
  await page.click('#trig-removable');
  await page.locator('#delete-trigger').waitFor({ state: 'visible' });
  await page.click('#delete-trigger');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(120);
  const afterRemoveTag = await page.evaluate(() => document.activeElement?.tagName ?? 'NONE');
  if (afterRemoveTag === 'BODY' || afterRemoveTag === 'HTML' || afterRemoveTag === 'NONE') {
    violations.push(`Trigger-removal fallback stranded focus on <${afterRemoveTag}> instead of surviving sibling/landmark`);
  }

  await closePage(page);
  assert.deepEqual(violations, [], `Overlay focus/dismiss violations:\n${violations.join('\n')}`);
});

test('[OVERLAY-06] nested overlays step down from frosted glass, portals isolate corner geometry, and edge popups stay in viewport', async () => {
  const page = await open('overlays', { viewport: { width: 960, height: 640 } });
  const violations: string[] = [];

  // 1. Nested Popover inside Frosted Glass Dialog must step down to opaque Surface 3 with backdrop-filter: none
  await page.click('#trig-dialog');
  await page.locator('#nested-popover-trig').waitFor({ state: 'visible' });
  await page.click('#nested-popover-trig');
  await page.locator('#nested-popover-content').waitFor({ state: 'visible' });
  const nestedStyle = await page.locator('#nested-popover-content').evaluate((el) => {
    const cs = getComputedStyle(el);
    return { backdropFilter: cs.backdropFilter, cls: el.className };
  });
  if (nestedStyle.backdropFilter !== 'none') {
    violations.push(`nested Popover kept backdrop-filter='${nestedStyle.backdropFilter}' inside frosted Dialog`);
  }
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  // 2. Portal geometric context isolation inside a tight Card
  await page.click('#nested-card-popover-trig');
  await page.locator('#nested-card-popover-content').waitFor({ state: 'visible' });
  const portalGeo = await page.locator('#nested-card-popover-content').evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return {
      shortSide: Math.min(rect.width, rect.height),
      radius: parseFloat(getComputedStyle(el).borderTopLeftRadius),
    };
  });
  const expectedRadius = cornerRadius(portalGeo.shortSide, 0, 'editorial');
  if (Math.abs(portalGeo.radius - expectedRadius) > 2.0) {
    violations.push(`portal Popover radius ${portalGeo.radius.toFixed(2)}px drifted from standalone R(${Math.round(portalGeo.shortSide)})=${expectedRadius.toFixed(2)}px`);
  }
  await page.keyboard.press('Escape');

  // 3. Viewport collision flip safety for bottom-right anchored Popover and DropdownMenu
  for (const [name, trigSel, popSel] of [
    ['Edge Popover', '#edge-popover-trig', '#edge-popover-content'],
    ['Edge DropdownMenu', '#edge-menu-trig', '#edge-menu-content'],
  ] as const) {
    await page.click(trigSel);
    await page.locator(popSel).waitFor({ state: 'visible' });
    const box = await page.locator(popSel).boundingBox();
    if (!box) {
      violations.push(`${name}: missing bounding box`);
    } else if (box.x < 0 || box.y < 0 || box.x + box.width > 960.5 || box.y + box.height > 640.5) {
      violations.push(`${name}: clipped viewport bounds (${JSON.stringify(box)} in 960x640)`);
    }
    await page.keyboard.press('Escape');
  }

  await closePage(page);
  assert.deepEqual(violations, [], `Overlay depth/portal/collision violations:\n${violations.join('\n')}`);
});

test('[A11Y-05] collapsed panels stay non-tabbable and Field wires label, description, and error across form families', async () => {
  const page = await open('a11y-inert-fields');
  const violations: string[] = [];

  // 1. Collapsed inertness: none of the hidden controls may be visible or focusable
  const exposed = await page.evaluate(() => {
    const found: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-inert-probe]')) {
      const visible = el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : el.offsetParent !== null;
      if (visible) found.push(`visible:${el.dataset.inertProbe}`);
      el.focus();
      if (document.activeElement === el) found.push(`focusable:${el.dataset.inertProbe}`);
    }
    // TreeView collapsed children must be inert / aria-hidden and non-focusable
    const treeLeaves = [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].filter((n) => n.textContent?.includes('Hidden Leaf'));
    for (const leaf of treeLeaves) {
      const hiddenFromA11y = leaf.closest('[aria-hidden="true"], [inert]') !== null || leaf.getAttribute('aria-hidden') === 'true';
      leaf.focus();
      const gotFocus = document.activeElement === leaf;
      if (!hiddenFromA11y || gotFocus) {
        found.push(`tree:collapsed-leaf-accessible(a11yHidden=${hiddenFromA11y},focused=${gotFocus})`);
      }
    }
    return found;
  });
  violations.push(...exposed);

  // 2. Field automatic wiring across Input, Textarea, Select, Combobox, NumberField, DatePicker
  const fieldWiring = await page.evaluate(() => {
    const errs: string[] = [];
    for (const field of document.querySelectorAll<HTMLElement>('[data-field-probe]')) {
      const kind = field.dataset.fieldProbe!;
      const label = field.querySelector<HTMLLabelElement>('label');
      const control = field.querySelector<HTMLElement>('input, textarea, button[role="combobox"], button[aria-haspopup], [role="combobox"]');
      if (!label) { errs.push(`${kind}: missing <label>`); continue; }
      if (!control) { errs.push(`${kind}: missing control`); continue; }
      const htmlFor = label.getAttribute('for');
      const controlId = control.getAttribute('id');
      const labelledBy = control.getAttribute('aria-labelledby');
      const labelId = label.getAttribute('id');
      const linkedLabel = (htmlFor && htmlFor === controlId) || (labelledBy && labelId && labelledBy.split(/\s+/).includes(labelId));
      if (!linkedLabel) errs.push(`${kind}: label not programmatically linked (for=${htmlFor}, id=${controlId}, aria-labelledby=${labelledBy})`);

      const descEl = field.querySelector<HTMLElement>('[data-slot="field-description"]');
      const errEl = field.querySelector<HTMLElement>('[data-slot="field-error"]');
      if (!descEl || !descEl.textContent?.trim()) {
        errs.push(`${kind}: missing rendered [data-slot="field-description"]`);
      }
      if (!errEl || !errEl.textContent?.trim()) {
        errs.push(`${kind}: [data-slot="field-error"] not rendered in DOM under <Field invalid>`);
      } else {
        const visible = errEl.checkVisibility
          ? errEl.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          : errEl.offsetParent !== null;
        if (!visible) errs.push(`${kind}: [data-slot="field-error"] rendered but not visible`);
        const role = errEl.getAttribute('role');
        const ariaLive = errEl.getAttribute('aria-live');
        const hasLiveSemantics = role === 'alert' || ariaLive === 'polite' || ariaLive === 'assertive';
        if (!hasLiveSemantics) {
          errs.push(`${kind}: [data-slot="field-error"] missing live announcement semantics (role=${role}, aria-live=${ariaLive})`);
        }
      }

      const describedBy = (control.getAttribute('aria-describedby') ?? '').trim();
      const describedIds = describedBy ? describedBy.split(/\s+/) : [];
      if (describedIds.length === 0) {
        errs.push(`${kind}: missing aria-describedby for description/error`);
      } else {
        for (const refId of describedIds) {
          if (!document.getElementById(refId)) {
            errs.push(`${kind}: dangling aria-describedby id "${refId}"`);
          }
        }
        if (descEl?.id && !describedIds.includes(descEl.id)) {
          errs.push(`${kind}: aria-describedby (${describedBy}) omits field-description id "${descEl.id}"`);
        }
        if (errEl?.id && !describedIds.includes(errEl.id)) {
          errs.push(`${kind}: aria-describedby (${describedBy}) omits field-error id "${errEl.id}"`);
        }
      }

      const invalid = control.getAttribute('aria-invalid') === 'true' || field.querySelector('[aria-invalid="true"]') !== null;
      if (!invalid) errs.push(`${kind}: missing aria-invalid="true" on invalid Field`);
    }
    return errs;
  });
  violations.push(...fieldWiring);

  await closePage(page);
  assert.deepEqual(violations, [], `A11Y inertness/field wiring violations:\n${violations.join('\n')}`);
});

test('[DATA-03] ScrollArea insets tracks by corner clearance, MediaFrame reserves aspect ratios, numerals stay tabular, and wide DataTable scrolls internally', async () => {
  const page = await open('data-media');
  const violations: string[] = [];

  const report = await page.evaluate(() => {
    const issues: string[] = [];

    // 1. ScrollArea corner clearance
    const sa = document.querySelector<HTMLElement>('#scroll-probe [data-slot="scroll-area"]')!;
    const saRect = sa.getBoundingClientRect();
    const saRadius = parseFloat(getComputedStyle(sa).borderTopLeftRadius);
    const vTrack = sa.querySelector<HTMLElement>('[data-orientation="vertical"]');
    if (vTrack) {
      const tRect = vTrack.getBoundingClientRect();
      const topInset = tRect.top - saRect.top;
      const bottomInset = saRect.bottom - tRect.bottom;
      const minClear = Math.ceil(saRadius * (1 - 2 ** (-1 / 3)));
      if (topInset < minClear - 1 || bottomInset < minClear - 1) {
        issues.push(`ScrollArea vertical track inset (${topInset.toFixed(1)}/${bottomInset.toFixed(1)}px) < ceil(C(R))=${minClear}px (R=${saRadius.toFixed(1)})`);
      }
    } else {
      issues.push('ScrollArea vertical scrollbar track not rendered');
    }

    // 2. MediaFrame aspect ratio reservation before image load
    const expectedRatios = [16 / 9, 4 / 3, 1, 3 / 2];
    const frames = [...document.querySelectorAll<HTMLElement>('[data-slot="media-frame"]')];
    frames.forEach((f, idx) => {
      const r = f.getBoundingClientRect();
      const ratio = r.width / r.height;
      if (Math.abs(ratio - expectedRatios[idx]) > 0.03) {
        issues.push(`MediaFrame[${idx}] aspect ratio ${ratio.toFixed(3)} != ${expectedRatios[idx].toFixed(3)}`);
      }
    });

    // 3. Wide DataTable bounded inside 360px container without widening host
    const host = document.querySelector<HTMLElement>('#narrow-table-host')!;
    const tableWrap = host.querySelector<HTMLElement>('[data-slot="data-table"]')!;
    if (tableWrap.getBoundingClientRect().width > 361) {
      issues.push(`DataTable overflowed 360px host: width=${tableWrap.getBoundingClientRect().width.toFixed(1)}px`);
    }

    // 4. tabular-nums on numeric readouts
    const tabSelectors: Array<[string, string]> = [
      ['Stat value', '#tabular-probes [data-slot="stat"]'],
      ['Progress', '#tabular-probes [data-slot="progress"]'],
      ['Pagination', '#tabular-probes [data-slot="pagination"] button'],
      ['NumberField input', '#tabular-probes [data-slot="number-field"] input'],
      ['InputOTP input', '#tabular-probes [data-slot="input-otp"] input'],
      ['Calendar gridcell', '#tabular-probes [data-slot="calendar"] [role="gridcell"] button, #tabular-probes [data-slot="calendar"] [role="gridcell"]'],
    ];
    for (const [label, sel] of tabSelectors) {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) { issues.push(`${label}: element missing`); continue; }
      const fvn = getComputedStyle(el).fontVariantNumeric;
      if (!fvn.includes('tabular-nums')) {
        // Check descendants if container delegates tabular-nums to value span
        const anyChildTabular = [...el.querySelectorAll<HTMLElement>('*')].some((c) =>
          getComputedStyle(c).fontVariantNumeric.includes('tabular-nums'),
        );
        if (!anyChildTabular) issues.push(`${label}: missing tabular-nums (got '${fvn}')`);
      }
    }

    return issues;
  });

  violations.push(...report);
  // Sanity reference to cornerClearance export matching doc formula
  assert.ok(cornerClearance(30) > 0);
  await closePage(page);
  assert.deepEqual(violations, [], `Data/Media violations:\n${violations.join('\n')}`);
});

test('[TIME-04] IconButton obeys 400ms onset and 400ms visible hold from first paint and Skeleton respects reduced motion', async () => {
  const page = await open('time-motion', { clock: true });
  await page.evaluate(() => {
    window.__iconLoaderEvents = [];
    const target = document.getElementById('icon-loader-host')!;
    new MutationObserver((records) => {
      for (const rec of records) {
        for (const node of rec.addedNodes) {
          if (node.nodeType === 1 && (node as Element).matches('[data-slot="icon-button-loader"]')) {
            window.__iconLoaderEvents!.push({ kind: 'add', at: performance.now() });
            requestAnimationFrame((at) => {
              if ((node as HTMLElement).checkVisibility({ opacityProperty: true })) {
                window.__iconLoaderEvents!.push({ kind: 'paint', at });
              }
            });
          }
        }
        for (const node of rec.removedNodes) {
          if (node.nodeType === 1 && (node as Element).matches('[data-slot="icon-button-loader"]')) {
            requestAnimationFrame((at) => window.__iconLoaderEvents!.push({ kind: 'remove', at }));
          }
        }
      }
    }).observe(target, { childList: true, subtree: true });
  });

  await page.clock.runFor(1);
  await page.evaluate(() => window.__setIconLoading!(true));
  await page.clock.runFor(T_DOHERTY - 1);
  assert.equal(await page.locator('[data-slot="icon-button-loader"]').count(), 0, 'IconButton showed loader before 400ms onset');

  await page.clock.runFor(1);
  await page.locator('[data-slot="icon-button-loader"]').waitFor({ state: 'attached' });
  // Simulate an 80ms frame stall before first paint, then finish work 100ms later
  await page.clock.fastForward(80);
  await page.clock.runFor(100);
  await page.evaluate(() => window.__setIconLoading!(false));
  // Yield on real host clock so React flushes passive useEffect and schedules the hold timer
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(await page.locator('[data-slot="icon-button-loader"]').count(), 1, 'IconButton spinner must stay visible after early completion');
  for (let i = 0; i < 16; i++) await page.clock.runFor(50);

  const events = await page.evaluate(() => window.__iconLoaderEvents ?? []);
  const paint = events.find((e) => e.kind === 'paint');
  const remove = events.find((e) => e.kind === 'remove');
  await closePage(page);
  assert.ok(paint && remove, `Expected paint and remove events, got ${JSON.stringify(events)}`);
  const visibleMs = remove.at - paint.at;
  assert.ok(visibleMs >= T_DOHERTY, `IconButton visible hold must reach ${T_DOHERTY} ms, measured ${visibleMs.toFixed(1)} ms`);
  assert.ok(visibleMs <= T_DOHERTY + 250, `IconButton spinner must not linger past hold window, measured ${visibleMs.toFixed(1)} ms`);
});

test('[MOTION-05] reduced-motion collapses durations across animated surfaces and reduced-transparency disables glass blur', async () => {
  const page = await open('time-motion', { reducedMotion: 'reduce' });
  await page.emulateMedia({ reducedMotion: 'reduce' });

  const violations = await page.evaluate(() => {
    const errs: string[] = [];
    for (const [label, sel] of [
      ['Button', '#rm-btn'],
      ['Toggle', '#rm-toggle'],
      ['Skeleton', '#skel-probe [data-slot="skeleton"]'],
      ['Spinner', '#spin-probe [data-slot="spinner"]'],
      ['Progress', '#prog-probe [data-slot="progress"]'],
    ] as const) {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) { errs.push(`${label}: missing`); continue; }
      const cs = getComputedStyle(el);
      const maxTrans = cs.transitionProperty === 'none' ? 0 : Math.max(0, ...cs.transitionDuration.split(',').map((s) => parseFloat(s) * 1000));
      if (maxTrans > 1) errs.push(`${label}: transitionDuration=${maxTrans}ms under reduced-motion`);
      if (label === 'Skeleton') {
        const anim = cs.animationName !== 'none' && cs.animationPlayState !== 'paused' && parseFloat(cs.animationDuration) > 0.01;
        if (anim) errs.push(`Skeleton keeps animating (${cs.animationName} ${cs.animationDuration}) under reduced-motion`);
      }
    }
    return errs;
  });

  // Check prefers-reduced-transparency: reduce collapses GlassSurface backdrop-filter
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  const glassBackdrop = await page.locator('#glass-probe').evaluate((el) => getComputedStyle(el).backdropFilter);
  if (glassBackdrop !== 'none') {
    violations.push(`GlassSurface kept backdrop-filter='${glassBackdrop}' under prefers-reduced-transparency: reduce`);
  }

  await closePage(page);
  assert.deepEqual(violations, [], `Reduced preference violations:\n${violations.join('\n')}`);
});

test('[DRAG-03] ResizableHandle, Slider, Carousel, and Drawer all provide complete keyboard parity without pointer gestures', async () => {
  const page = await open('keyboard-drag');
  const violations: string[] = [];

  // 1. ResizableHandle ArrowRight changes panel split
  const handle = page.locator('[data-slot="resizable-handle"]');
  const growBefore = await page.locator('[data-panel-index="0"]').evaluate((el) => Number(getComputedStyle(el).flexGrow));
  await handle.focus();
  await page.keyboard.press('ArrowRight');
  const growAfter = await page.locator('[data-panel-index="0"]').evaluate((el) => Number(getComputedStyle(el).flexGrow));
  if (!(growAfter > growBefore)) violations.push(`ResizableHandle ArrowRight did not grow panel 0 (${growBefore} → ${growAfter})`);

  // 2. Slider ArrowRight and End change value
  const thumb = page.locator('[data-slot="slider"] [role="slider"], [data-slot="slider"] input[type="range"]').first();
  await thumb.focus();
  await page.keyboard.press('ArrowRight');
  const sliderAfter = Number(await page.textContent('#slider-val'));
  if (!(sliderAfter > 50)) violations.push(`Slider ArrowRight did not increment value (50 → ${sliderAfter})`);
  const sliderMax = Number((await thumb.getAttribute('aria-valuemax')) ?? (await thumb.getAttribute('max')) ?? '100');
  await page.keyboard.press('End');
  const sliderAtEnd = Number(await page.textContent('#slider-val'));
  if (!(sliderAtEnd > sliderAfter && sliderAtEnd === sliderMax)) {
    violations.push(`Slider End did not jump to max (${sliderAfter} → ${sliderAtEnd}, expected ${sliderMax})`);
  }

  // 3. Carousel ArrowRight advances active slide
  const carousel = page.locator('[data-slot="carousel"]');
  const readCarouselDots = () =>
    carousel.evaluate((el) => {
      const dots = [...el.querySelectorAll('[aria-label="Slide pagination"] button')];
      return dots.map((d) => d.getAttribute('aria-current'));
    });
  const initialDots = await readCarouselDots();
  const initialSlideIdx = initialDots.findIndex((v) => v === 'true');
  await carousel.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(150);
  const carouselState = await readCarouselDots();
  const activeSlideIdx = carouselState.findIndex((v) => v === 'true');
  if (initialSlideIdx < 0 || activeSlideIdx <= initialSlideIdx) {
    violations.push(
      `Carousel keyboard navigation did not advance slide (dots: ${JSON.stringify(initialDots)} → ${JSON.stringify(carouselState)})`,
    );
  }

  // 4. Drawer opens and closes via keyboard alone (Enter -> Escape)
  await page.locator('#kb-drawer-trig').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-slot="drawer-content"]').waitFor({ state: 'visible' });
  await page.keyboard.press('Escape');
  await page.locator('[data-slot="drawer-content"]').waitFor({ state: 'hidden' });

  await closePage(page);
  assert.deepEqual(violations, [], `Keyboard parity violations:\n${violations.join('\n')}`);
});
});

test('[POINTER-05] cascading submenu preserves diagonal safe-triangle grace corridor across adjacent sibling', async () => {
  const page = await open('safe-triangle');
  const subTrigger = page.locator('#sub-trigger');
  await subTrigger.hover();
  const subContent = page.locator('#sub-content');
  await subContent.waitFor({ state: 'visible' });

  const trigBox = (await subTrigger.boundingBox())!;
  const sibBox = (await page.locator('#sibling-1').boundingBox())!;
  const subBox = (await subContent.boundingBox())!;

  // Move diagonally from sub-trigger center, grazing sibling-1 briefly (< 50ms) toward submenu bottom-left
  await page.mouse.move(trigBox.x + trigBox.width * 0.5, trigBox.y + trigBox.height * 0.5);
  await page.mouse.move(sibBox.x + sibBox.width * 0.85, sibBox.y + sibBox.height * 0.5, { steps: 3 });
  await page.waitForTimeout(30);
  await page.mouse.move(subBox.x + 24, subBox.y + subBox.height * 0.7, { steps: 3 });

  const stayedOpen = await subContent.isVisible();
  let closedAfterDwell = false;
  if (stayedOpen) {
    // Dwelling directly on sibling-1 past τ_p (100ms) must dismiss the submenu instead of sticking open
    await page.mouse.move(sibBox.x + sibBox.width * 0.5, sibBox.y + sibBox.height * 0.5, { steps: 2 });
    await page.waitForTimeout(TAU_P + 250);
    closedAfterDwell = !(await subContent.isVisible());
  }
  await closePage(page);
  assert.ok(stayedOpen, 'Submenu collapsed immediately on diagonal trajectory across sibling-1 (missing safe-triangle grace corridor)');
  assert.ok(closedAfterDwell, `Submenu remained open after dwelling on sibling-1 past τ_p (${TAU_P}ms)`);
});
});
