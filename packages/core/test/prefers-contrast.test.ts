/// <reference lib="dom" />
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

import {
  APCA_PREFERRED,
  APCA_THRESHOLDS,
  apcaContrast,
  hexToRgb,
  oklchToHex,
  resolveAccentTokens,
  rgbToHex,
  ROOT_COLORS,
  SURFACE_COLORS,
  WCAG_THRESHOLDS,
  solveBorderAlpha,
} from '../src/index.ts';
import { generateMonolithCss, PREFERS_CONTRAST_TARGETS } from '../src/generate-tokens.ts';

/**
 * Increased-contrast preference (`docs/04-human/universal-accessibility.md` — User-Preference
 * Adaptation Invariants, `docs/03-physics/color-and-perception.md` — Ink Hierarchy).
 *
 * The document states two floors for a system that asks for "more contrast": primary text
 * `|Lc| >= 90` and subtle structural borders `|Lc| >= 45`. Nothing in the sheet answered that
 * request before this layer, so the numbers below are read out of the documents, compared with
 * the APCA tables the generator derives them from, and finally **measured in Chromium** through
 * `emulateMedia({ contrast: 'more' })` — the same switch the operating system throws.
 *
 * Every measurement goes through `apcaContrast()` on the color the browser actually resolved, so
 * a token that only *looks* strong in the source file cannot pass here.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(testDir, '../../../docs');
const CONTRAST_MEDIA_QUERY = '@media (prefers-contrast: more)';
const TEXT_TOKENS = ['--ink-primary', '--ink-secondary'] as const;
const MUTED_TOKENS = ['--ink-muted'] as const;
const CONTOUR_TOKENS = ['--border-subtle', '--border-strong', '--border-hover', '--accent-focus'] as const;

type Theme = 'dark' | 'light';
type Preference = 'more' | 'no-preference';

/* -------------------------------------------------------------------------------------------- */
/* Documents                                                                                     */
/* -------------------------------------------------------------------------------------------- */

function readDoc(relativePath: string): string {
  return readFileSync(resolve(docsRoot, relativePath), 'utf8');
}

interface DocTable {
  header: string[];
  rows: string[][];
}

/** Splits a Markdown table row on unescaped pipes and trims each cell. */
function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
    } else if (char === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseTables(markdown: string): DocTable[] {
  const lines = markdown.split('\n');
  const tables: DocTable[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line.trim().startsWith('|')) continue;
    const separator = lines[i + 1] ?? '';
    if (!/^\s*\|[\s:|-]+\|\s*$/.test(separator)) continue;

    const header = splitRow(line);
    const rows: string[][] = [];
    let j = i + 2;
    while (j < lines.length && lines[j]!.trim().startsWith('|')) {
      rows.push(splitRow(lines[j]!));
      j++;
    }
    tables.push({ header, rows });
    i = j - 1;
  }
  return tables;
}

function findTable(markdown: string, headerPrefix: string): DocTable {
  const table = parseTables(markdown).find((candidate) => candidate.header[0]?.startsWith(headerPrefix));
  assert.ok(table, `Missing table whose first header is "${headerPrefix}…"`);
  return table;
}

function cellNumbers(cell: string): number[] {
  const cleaned = cell.replace(/\*\*/g, '').replace(/`/g, '').replace(/\*/g, '');
  return (cleaned.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/**
 * The two floors the accessibility document prints for the "Increased Contrast" preference, in
 * the order the sentence states them: primary text first, then subtle structural borders.
 */
function documentedIncreasedContrastFloors(): { text: number; borders: number } {
  const markdown = readDoc('04-human/universal-accessibility.md');
  const row = findTable(markdown, 'User Preference').rows.find((candidate) =>
    (candidate[0] ?? '').includes('Increased Contrast'),
  );
  assert.ok(row, 'Missing the "Increased Contrast" row of the user-preference table');

  // `$|L_c|$` carries unescaped pipes, so the sentence lives across several table cells.
  const sentence = row.slice(1).join('|');
  const floors = [...sentence.matchAll(/\\ge\s*(\d+)/g)].map((match) => Number(match[1]));
  assert.equal(floors.length, 2, 'The increased-contrast row must state exactly two |Lc| floors');
  return { text: floors[0]!, borders: floors[1]! };
}

/* -------------------------------------------------------------------------------------------- */
/* Stylesheet                                                                                    */
/* -------------------------------------------------------------------------------------------- */

/** Index just past the `}` that closes the block opened at `openBrace`. */
function blockEnd(css: string, openBrace: number): number {
  let depth = 0;
  for (let index = openBrace; index < css.length; index += 1) {
    if (css[index] === '{') depth += 1;
    if (css[index] === '}') {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  assert.fail('Unbalanced braces in the generated stylesheet');
}

function contrastLayerSpan(css: string): { start: number; end: number } {
  const start = css.indexOf(CONTRAST_MEDIA_QUERY);
  assert.ok(start >= 0, `Generated CSS must declare ${CONTRAST_MEDIA_QUERY}`);
  assert.equal(
    css.indexOf(CONTRAST_MEDIA_QUERY, start + CONTRAST_MEDIA_QUERY.length),
    -1,
    'The increased-contrast layer must be declared exactly once',
  );
  const end = blockEnd(css, css.indexOf('{', start));
  return { start, end };
}

/** The generated sheet with the increased-contrast layer removed: the pre-layer stylesheet. */
function withoutContrastLayer(css: string): string {
  const { start, end } = contrastLayerSpan(css);
  // The layer is an addition between two blank lines; dropping it must leave the sheet exactly as
  // it was, blank-line rhythm included.
  return css.slice(0, start) + css.slice(end).replace(/^\n\n/, '');
}

interface CssRule {
  selector: string;
  declarations: Map<string, string>;
}

function parseRules(source: string): CssRule[] {
  // Comments carry prose with no braces; dropping them keeps selectors clean.
  const body = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRule[] = [];
  let cursor = 0;
  for (;;) {
    const open = body.indexOf('{', cursor);
    if (open === -1) break;
    const selector = body
      .slice(cursor, open)
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .join(' ');
    const close = blockEnd(body, open);
    const declarations = new Map<string, string>();
    for (const part of body.slice(open + 1, close - 1).split(';')) {
      const colon = part.indexOf(':');
      if (colon === -1) continue;
      const name = part.slice(0, colon).trim();
      if (!name.startsWith('--')) continue;
      declarations.set(name, part.slice(colon + 1).trim());
    }
    rules.push({ selector, declarations });
    cursor = close;
  }
  return rules;
}

function ruleFor(css: string, selector: string): CssRule {
  const rule = parseRules(css).find((candidate) => candidate.selector === selector);
  assert.ok(rule, `Generated CSS must declare the "${selector}" rule`);
  return rule;
}

function contrastLayerRules(css: string): CssRule[] {
  const { start, end } = contrastLayerSpan(css);
  const bodyStart = css.indexOf('{', start) + 1;
  return parseRules(css.slice(bodyStart, end - 1));
}

/** Reads the `oklab` mix weight out of `color-mix(in oklab, var(--color-x-1) N%, …)`. */
function mixPercent(declaration: string | undefined): number | undefined {
  if (!declaration) return undefined;
  const match = declaration.match(/^color-mix\(in oklab, var\(--color-[a-z]+-1\) ([\d.]+)%,/);
  return match ? Number(match[1]) : undefined;
}

/* -------------------------------------------------------------------------------------------- */
/* Chromium                                                                                      */
/* -------------------------------------------------------------------------------------------- */

function findSystemChromium(): string | undefined {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/playwright-browsers';
  if (!existsSync(base)) return undefined;
  for (const dir of readdirSync(base)) {
    if (dir.startsWith('chromium-')) {
      const candidate = join(base, dir, 'chrome-linux64', 'chrome');
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

interface TokenProbe {
  token: string;
  property: string;
}

/**
 * The tokens this layer is allowed to move, read through the property they actually feed: ink
 * colors a box, border contours paint `border-top-color`, the focus ring paints `outline-color`.
 * Surfaces ride along so every pair is measured against the ground the browser really paints.
 */
const TOKEN_PROBES: TokenProbe[] = [
  { token: '--ink-primary', property: 'color' },
  { token: '--ink-secondary', property: 'color' },
  { token: '--ink-muted', property: 'color' },
  { token: '--border-subtle', property: 'border-top-color' },
  { token: '--border-strong', property: 'border-top-color' },
  { token: '--border-hover', property: 'border-top-color' },
  { token: '--accent-focus', property: 'outline-color' },
  { token: '--surface-1', property: 'background-color' },
  { token: '--surface-2', property: 'background-color' },
  { token: '--surface-3', property: 'background-color' },
];

/** The Chromium this repository installs to `/opt/playwright-browsers`, or Playwright's own build. */
function browserExecutable(): string | undefined {
  const system = findSystemChromium();
  if (system) return system;
  const bundled = chromium.executablePath();
  return existsSync(bundled) ? bundled : undefined;
}

/**
 * A machine without Chromium cannot run the measured half of this file. It is skipped with a loud
 * reason rather than silently passing: the skip line names the missing browser.
 */
const SKIP_WITHOUT_BROWSER: string | false = browserExecutable()
  ? false
  : `Chromium not found (PLAYWRIGHT_BROWSERS_PATH or ${chromium.executablePath()}); increased contrast could not be measured`;

let browserPromise: Promise<Browser> | undefined;

function getBrowser(): Promise<Browser> {
  browserPromise ??= acquireBrowser();
  return browserPromise;
}

after(async () => {
  if (browserPromise) await (await browserPromise).close();
});

async function openSheet(css: string): Promise<Page> {
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
  const page = await context.newPage();
  await page.setContent(
    `<!doctype html><html><head><style>${css}</style></head><body></body></html>`,
    { waitUntil: 'load' },
  );
  return page;
}

/** Resolves every probed token for one theme under one preference, as the browser computed it. */
async function sampleTokens(
  page: Page,
  preference: Preference,
  theme: Theme | null,
): Promise<Record<string, string>> {
  await page.emulateMedia({ contrast: preference });
  return page.evaluate(
    ({ theme: themeAttr, probes }) => {
      const root = document.documentElement;
      if (themeAttr) root.setAttribute('data-theme', themeAttr);
      else root.removeAttribute('data-theme');

      const host = document.createElement('div');
      document.body.appendChild(host);
      const sampled: Record<string, string> = {};
      for (const { token, property } of probes) {
        const element = document.createElement('div');
        element.style.setProperty(property, `var(${token})`);
        host.appendChild(element);
        sampled[token] = getComputedStyle(element).getPropertyValue(property);
        element.remove();
      }
      host.remove();
      return sampled;
    },
    { theme, probes: TOKEN_PROBES.map((probe) => ({ ...probe })) },
  );
}

interface ResolvedColor {
  hex: string;
  alpha: number;
}

/**
 * Parses the serializations Chromium produces for these tokens (`rgb()`, `oklab()` — what
 * `color-mix(in oklab, …)` resolves to — and, defensively, `color(srgb …)`) back to an 8-bit hex
 * plus alpha, so `apcaContrast()` sees the quantized color a display would actually paint.
 */
function parseCssColor(serialized: string): ResolvedColor {
  const rgb = serialized.match(/^rgba?\(([^)]+)\)$/);
  if (rgb) {
    const parts = rgb[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
    return { hex: rgbToHex({ r: parts[0]!, g: parts[1]!, b: parts[2]! }), alpha: parts[3] ?? 1 };
  }

  const oklab = serialized.match(/^oklab\(([^)]+)\)$/);
  if (oklab) {
    const [coordinates, alphaText] = oklab[1]!.split('/');
    const [l, a, b] = coordinates!.trim().split(/\s+/).map(Number);
    const chroma = Math.hypot(a!, b!);
    let hue = (Math.atan2(b!, a!) * 180) / Math.PI;
    if (hue < 0) hue += 360;
    return {
      hex: oklchToHex({ l: l!, c: chroma, h: chroma < 1e-6 ? 0 : hue }),
      alpha: readAlpha(alphaText),
    };
  }

  const srgb = serialized.match(/^color\(srgb ([^)]+)\)$/);
  if (srgb) {
    const [coordinates, alphaText] = srgb[1]!.split('/');
    const [r, g, b] = coordinates!.trim().split(/\s+/).map(Number);
    return { hex: rgbToHex({ r: r! * 255, g: g! * 255, b: b! * 255 }), alpha: readAlpha(alphaText) };
  }

  assert.fail(`Unsupported computed color serialization: "${serialized}"`);
}

function readAlpha(text: string | undefined): number {
  if (!text) return 1;
  const value = text.trim();
  return value.endsWith('%') ? Number.parseFloat(value) / 100 : Number(value);
}

/** CSS source-over compositing of a translucent contour over the surface it is drawn on. */
function overSurface(color: ResolvedColor, surfaceHex: string): string {
  if (color.alpha >= 1) return color.hex;
  const front = hexToRgb(color.hex);
  const back = hexToRgb(surfaceHex);
  const channel = (frontChannel: number, backChannel: number) =>
    frontChannel * color.alpha + backChannel * (1 - color.alpha);
  return rgbToHex({
    r: channel(front.r, back.r),
    g: channel(front.g, back.g),
    b: channel(front.b, back.b),
  });
}

function surfaceHex(tokens: Record<string, string>, tier: 1 | 2 | 3): string {
  return parseCssColor(tokens[`--surface-${tier}`]!).hex;
}

/** |Lc| the browser's own color achieves on the surface the browser's own color paints. */
function measuredLc(tokens: Record<string, string>, token: string, tier: 1 | 2 | 3): number {
  const surface = surfaceHex(tokens, tier);
  const painted = overSurface(parseCssColor(tokens[token]!), surface);
  return Math.abs(apcaContrast(painted, surface));
}

/** The strongest |Lc| sRGB can express on this surface: pure white on dark, pure black on light. */
function srgbCeilingLc(theme: Theme, surface: string): number {
  return Math.abs(apcaContrast(theme === 'dark' ? '#ffffff' : '#000000', surface));
}

/** The strongest |Lc| the loose ground ink of this polarity reaches on this surface. */
function palettePoleLc(theme: Theme, surface: string): number {
  return Math.abs(apcaContrast(theme === 'dark' ? ROOT_COLORS.light : ROOT_COLORS.dark, surface));
}

/* -------------------------------------------------------------------------------------------- */
/* 1 · The document owns the numbers                                                             */
/* -------------------------------------------------------------------------------------------- */

test('prefers-contrast: the 90 / 45 floors are read out of the documents, not invented here', () => {
  const floors = documentedIncreasedContrastFloors();
  assert.equal(floors.text, 90, 'The document raises primary text toward |Lc| >= 90');
  assert.equal(floors.borders, 45, 'The document strengthens subtle structural borders to |Lc| >= 45');

  // Both numbers already live in the APCA tables, which is why the generator derives them.
  const inkTable = findTable(readDoc('03-physics/color-and-perception.md'), 'Ink Role');
  const primary = inkTable.rows.find((row) => (row[0] ?? '').includes('Primary body'));
  assert.ok(primary, 'Missing the primary ink row of the ink hierarchy table');
  assert.deepEqual(cellNumbers(primary[2] ?? ''), [APCA_PREFERRED.primary]);
  assert.equal(cellNumbers(primary[1] ?? '')[0], APCA_THRESHOLDS.primary);

  assert.equal(APCA_PREFERRED.primary, floors.text, 'text floor = preferred primary target');
  assert.equal(APCA_THRESHOLDS.muted, floors.borders, 'border floor = the muted legibility floor');

  assert.equal(PREFERS_CONTRAST_TARGETS.text, floors.text);
  assert.equal(PREFERS_CONTRAST_TARGETS.contour, floors.borders);
  assert.equal(PREFERS_CONTRAST_TARGETS.focus, floors.text);
});

/* -------------------------------------------------------------------------------------------- */
/* 2 · The layer exists and only moves contrast-bearing tokens                                   */
/* -------------------------------------------------------------------------------------------- */

test('prefers-contrast: the generated sheet declares one media layer that leaves surfaces and ramp alone', () => {
  const css = generateMonolithCss();
  const rules = contrastLayerRules(css);
  assert.deepEqual(
    rules.map((rule) => rule.selector),
    [':root, [data-theme="dark"]', '[data-theme="light"]'],
    'The layer must cover the default dark root and both explicit themes',
  );

  const contrastTokens: string[] = [...TEXT_TOKENS, ...MUTED_TOKENS, ...CONTOUR_TOKENS];
  for (const rule of rules) {
    for (const token of contrastTokens) {
      assert.ok(rule.declarations.has(token), `${rule.selector} must re-declare ${token}`);
    }
    for (const token of rule.declarations.keys()) {
      assert.ok(
        contrastTokens.includes(token),
        `${rule.selector} must not touch non-contrast token ${token}`,
      );
    }
  }

  // Nothing in the layer may repaint a surface, a ramp stop or a status hue: only ink, contours
  // and the focus ring. Checked on declaration names, because values legitimately reference the
  // ramp (`var(--color-light-1)`).
  const declaredNames = rules.flatMap((rule) => [...rule.declarations.keys()]);
  const FORBIDDEN_PREFIXES = [
    '--surface-',
    '--color-accent-',
    '--color-dark-',
    '--color-light-',
    '--status-',
    '--accent-',
  ];
  for (const forbidden of FORBIDDEN_PREFIXES) {
    assert.ok(
      !declaredNames.some((name) => name.startsWith(forbidden) && name !== '--accent-focus'),
      `The layer must not redeclare ${forbidden}* (found ${declaredNames.filter((n) => n.startsWith(forbidden)).join(', ')})`,
    );
  }

  // The default profile still declares the unchanged formulas at the same weights and alphas.
  const darkBase = ruleFor(css, ':root');
  const lightBase = ruleFor(css, '[data-theme="light"]');
  assert.equal(
    darkBase.declarations.get('--ink-secondary'),
    'color-mix(in oklab, var(--color-light-1) 84%, var(--color-dark-1))',
  );
  assert.equal(
    lightBase.declarations.get('--ink-secondary'),
    'color-mix(in oklab, var(--color-dark-1) 74%, var(--color-light-1))',
  );
  assert.equal(darkBase.declarations.get('--ink-primary'), 'var(--color-light-1)');
  assert.equal(lightBase.declarations.get('--ink-primary'), 'var(--color-dark-1)');

  for (const [theme, base] of [
    ['dark', darkBase],
    ['light', lightBase],
  ] as const) {
    assert.equal(
      mixPercent(base.declarations.get('--border-subtle')),
      solveBorderAlpha(theme, APCA_THRESHOLDS.borderSubtle).percent,
      `${theme} --border-subtle still solves the documented subtle floor`,
    );
    assert.equal(
      mixPercent(base.declarations.get('--border-strong')),
      solveBorderAlpha(theme, APCA_THRESHOLDS.borderControl, WCAG_THRESHOLDS.nonTextAA).percent,
      `${theme} --border-strong still solves the documented APCA + WCAG 2.2 AA control floor`,
    );
  }

  const accent = resolveAccentTokens(ROOT_COLORS.accent);
  assert.equal(darkBase.declarations.get('--accent-focus'), accent.darkFocus);
  assert.equal(lightBase.declarations.get('--accent-focus'), accent.lightFocus);
});

test('prefers-contrast: the layer changes exactly the six tokens the default profile leaves below the floors', () => {
  const css = generateMonolithCss();
  const pairs: Array<{ media: string; base: string }> = [
    { media: ':root, [data-theme="dark"]', base: ':root' },
    { media: '[data-theme="light"]', base: '[data-theme="light"]' },
  ];

  for (const { media, base } of pairs) {
    const layer = contrastLayerRules(css).find((rule) => rule.selector === media);
    assert.ok(layer, `Missing the "${media}" rule inside the layer`);
    const baseline = ruleFor(css, base).declarations;

    const changed = [...layer.declarations.entries()]
      .filter(([token, value]) => baseline.get(token) !== value)
      .map(([token]) => token)
      .sort();
    assert.deepEqual(
      changed,
      ['--accent-focus', '--border-hover', '--border-strong', '--border-subtle', '--ink-muted', '--ink-secondary'],
      `${media}: primary ink is already at the polarity pole and must stay byte-identical`,
    );
  }
});

/* -------------------------------------------------------------------------------------------- */
/* 3 · Measured: the preference off changes nothing at all                                       */
/* -------------------------------------------------------------------------------------------- */

test('prefers-contrast: with the preference off every token resolves to its pre-layer value', async (t) => {
  if (SKIP_WITHOUT_BROWSER) {
    t.skip(SKIP_WITHOUT_BROWSER);
    return;
  }

  const css = generateMonolithCss();
  const stripped = withoutContrastLayer(css);
  assert.notEqual(stripped, css, 'The layer must be removable: the old sheet is the sheet minus the layer');

  const withLayer = await openSheet(css);
  const without = await openSheet(stripped);
  try {
    for (const theme of [null, 'dark', 'light'] as const) {
      const current = await sampleTokens(withLayer, 'no-preference', theme);
      const previous = await sampleTokens(without, 'no-preference', theme);
      for (const { token } of TOKEN_PROBES) {
        assert.equal(
          current[token],
          previous[token],
          `${theme ?? 'default root'}: ${token} must resolve to the pre-layer value when the preference is off`,
        );
      }
    }

    // Surfaces keep their documented ladder in both polarities — the layer never repaints them.
    for (const theme of ['dark', 'light'] as const) {
      const tokens = await sampleTokens(withLayer, 'no-preference', theme);
      for (const tier of [1, 2, 3] as const) {
        assert.equal(surfaceHex(tokens, tier), SURFACE_COLORS[theme][tier]);
      }
    }
  } finally {
    await withLayer.context().close();
    await without.context().close();
  }
});

/* -------------------------------------------------------------------------------------------- */
/* 4 · Measured: the preference on reaches 90 for text and 45 for contours                       */
/* -------------------------------------------------------------------------------------------- */

test('[A11Y-03] prefers-contrast: more lifts text to |Lc| >= 90 and contours to >= 45 in Chromium', async (t) => {
  if (SKIP_WITHOUT_BROWSER) {
    t.skip(SKIP_WITHOUT_BROWSER);
    return;
  }

  const floors = documentedIncreasedContrastFloors();
  const css = generateMonolithCss();
  const page = await openSheet(css);
  try {
    for (const theme of ['dark', 'light'] as const) {
      const more = await sampleTokens(page, 'more', theme);
      const before = await sampleTokens(page, 'no-preference', theme);

      const label = (token: string, tier: number) => `${theme} ${token} on surface-${tier}`;

      for (const token of TEXT_TOKENS) {
        for (const tier of [1, 2, 3] as const) {
          const lc = measuredLc(more, token, tier);
          const ceiling = srgbCeilingLc(theme, surfaceHex(more, tier));
          const pole = palettePoleLc(theme, surfaceHex(more, tier));
          if (ceiling >= floors.text) {
            assert.ok(
              lc >= floors.text,
              `${label(token, tier)}: |Lc| ${lc.toFixed(2)} < ${floors.text} (sRGB ceiling ${ceiling.toFixed(2)})`,
            );
          } else {
            // The ground itself caps the polarity: no sRGB color reaches the floor on this tier.
            // Then the token must at least sit on the strongest ink the palette owns.
            assert.ok(
              ceiling < floors.text,
              `${label(token, tier)}: ceiling ${ceiling.toFixed(2)} unexpectedly reaches ${floors.text}`,
            );
            assert.ok(
              lc >= pole - 1e-9,
              `${label(token, tier)}: |Lc| ${lc.toFixed(2)} must sit at the palette pole ${pole.toFixed(2)} when sRGB caps at ${ceiling.toFixed(2)}`,
            );
          }
        }
      }

      for (const token of MUTED_TOKENS) {
        for (const tier of [1, 2, 3] as const) {
          const lc = measuredLc(more, token, tier);
          assert.ok(
            lc >= APCA_THRESHOLDS.primary,
            `${label(token, tier)}: |Lc| ${lc.toFixed(2)} < ${APCA_THRESHOLDS.primary}`,
          );
          const baseline = measuredLc(before, token, tier);
          assert.ok(
            lc >= baseline,
            `${label(token, tier)}: ${lc.toFixed(2)} must not be weaker than the default ${baseline.toFixed(2)}`,
          );
        }
      }

      for (const token of CONTOUR_TOKENS) {
        for (const tier of [1, 2, 3] as const) {
          const lc = measuredLc(more, token, tier);
          assert.ok(
            lc >= floors.borders,
            `${label(token, tier)}: |Lc| ${lc.toFixed(2)} < ${floors.borders}`,
          );
          const baseline = measuredLc(before, token, tier);
          assert.ok(
            lc >= baseline,
            `${label(token, tier)}: ${lc.toFixed(2)} must not be weaker than the default ${baseline.toFixed(2)}`,
          );
        }
      }

      // The focus ring is a contour too, but the document grades it on Surface 3: it must clear
      // the polarity floor (48 dark / 58 light) and it must replace the brand-tinted default.
      const focusFloor = theme === 'dark' ? APCA_THRESHOLDS.focusDark : APCA_THRESHOLDS.focusLight;
      const focusOnSurface3 = measuredLc(more, '--accent-focus', 3);
      assert.ok(
        focusOnSurface3 >= focusFloor,
        `${theme} --accent-focus on surface-3: |Lc| ${focusOnSurface3.toFixed(2)} < ${focusFloor}`,
      );
      assert.ok(
        focusOnSurface3 > measuredLc(before, '--accent-focus', 3),
        `${theme} --accent-focus must strengthen on surface-3`,
      );

      // Text tokens that were below the floor must now clear it wherever the ground allows.
      for (const token of TEXT_TOKENS) {
        for (const tier of [1, 2, 3] as const) {
          const lc = measuredLc(more, token, tier);
          const baseline = measuredLc(before, token, tier);
          assert.ok(
            lc >= baseline,
            `${label(token, tier)}: ${lc.toFixed(2)} must not be weaker than the default ${baseline.toFixed(2)}`,
          );
        }
      }

      // Print the measured table: the numbers behind every assertion above, before -> after.
      const rows = [...TEXT_TOKENS, ...MUTED_TOKENS, ...CONTOUR_TOKENS].flatMap((token) =>
        ([1, 2, 3] as const).map((tier) => ({
          pair: label(token, tier),
          before: measuredLc(before, token, tier),
          after: measuredLc(more, token, tier),
          ceiling: srgbCeilingLc(theme, surfaceHex(more, tier)),
        })),
      );
      console.log(
        `\nprefers-contrast: more — measured APCA |Lc| in Chromium (${theme})\n` +
          rows
            .map(
              (row) =>
                `  ${row.pair.padEnd(42)} default ${row.before.toFixed(2).padStart(7)}` +
                ` -> more ${row.after.toFixed(2).padStart(7)}   sRGB ceiling ${row.ceiling.toFixed(2)}`,
            )
            .join('\n'),
      );
    }
  } finally {
    await page.context().close();
  }
});
