import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOUCH_MIN_PX } from '../src/index.ts';
import { generateMonolithCss } from '../src/generate-tokens.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(testDir, '../../..');

test('styles-no-preflight.css layers Tailwind imports so host utilities and @layer components keep proper cascade order', (t) => {
  const srcPath = resolve(repoRoot, 'packages/ui/src/styles-no-preflight.css');
  const src = readFileSync(srcPath, 'utf8');
  assert.match(
    src,
    /@import\s+["']tailwindcss\/theme\.css["']\s+layer\(theme\);/,
    'styles-no-preflight.css must import tailwindcss/theme.css into layer(theme)',
  );
  assert.match(
    src,
    /@import\s+["']tailwindcss\/utilities\.css["']\s+layer\(utilities\);/,
    'styles-no-preflight.css must import tailwindcss/utilities.css into layer(utilities)',
  );

  const distPath = resolve(repoRoot, 'packages/ui/dist/styles-no-preflight.css');
  if (!existsSync(distPath)) {
    t.skip('packages/ui/dist/styles-no-preflight.css not built');
    return;
  }
  const dist = readFileSync(distPath, 'utf8');
  assert.match(
    dist,
    /@layer\s+utilities\s*\{/,
    'built styles-no-preflight.css must keep Tailwind utilities inside @layer utilities',
  );
});

test('coarse hit-area clamps inset with min(0px, ...) and includes any-pointer: coarse', () => {
  const css = generateMonolithCss();
  assert.match(
    css,
    /@media\s*\(pointer:\s*coarse\)\s*,\s*\(any-pointer:\s*coarse\)/,
    'coarse hit-area media query must cover both (pointer: coarse) and (any-pointer: coarse)',
  );
  assert.match(
    css,
    new RegExp(
      `\\.monolith-hit-area::before\\s*\\{[^}]*inset:\\s*min\\(0px,\\s*calc\\(\\(var\\(--touch-min,\\s*${TOUCH_MIN_PX}px\\)\\s*-\\s*100%\\)\\s*/\\s*-2\\)\\)`,
    ),
    'coarse .monolith-hit-area::before must clamp horizontal/vertical inset with min(0px, ...) so wide controls never shrink inward',
  );
});

test('monolith.css provides non-@scope Dense container fallback for Firefox ESR and Safari < 17.4', () => {
  const css = generateMonolithCss();
  const scopeStart = css.indexOf('@scope');
  assert.ok(scopeStart > 0, 'monolith.css must retain @scope for arbitrary nested density subtrees');
  const beforeScope = css.slice(0, scopeStart);

  assert.match(
    beforeScope,
    /\[data-density="dense"\]\.monolith-container[\s\S]*?--mp:\s*20;/,
    'Dense self-marked .monolith-container fallback must appear before @scope',
  );
  assert.match(
    beforeScope,
    /\[data-density="dense"\]\s+\.monolith-container[\s\S]*?--mp:\s*20;/,
    'Dense descendant .monolith-container fallback must appear before @scope',
  );
});

test('monolith.css publishes @media (forced-colors: active) focus and selection rules', () => {
  const css = generateMonolithCss();
  const idx = css.indexOf('@media (forced-colors: active)');
  assert.ok(idx !== -1, 'monolith.css must declare @media (forced-colors: active)');

  const open = css.indexOf('{', idx);
  let depth = 0;
  let end = open;
  for (; end < css.length; end += 1) {
    if (css[end] === '{') depth += 1;
    else if (css[end] === '}') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  const block = css.slice(open, end + 1);
  assert.match(block, /\.monolith-focusable/, 'forced-colors must cover .monolith-focusable');
  assert.match(block, /\.monolith-focus-directional/, 'forced-colors must cover .monolith-focus-directional');
  assert.match(block, /Highlight|CanvasText/, 'forced-colors must use system colors (Highlight / CanvasText)');
});

test('Chromium 139+ meniscus refraction filter is gated behind mounted filter attribute so headless CSS never turns transparent', () => {
  const css = generateMonolithCss();
  const supportsIdx = css.indexOf('@supports (corner-shape: superellipse(1.585))');
  assert.ok(supportsIdx !== -1);
  const supportsSlice = css.slice(supportsIdx);

  assert.match(
    supportsSlice,
    /\[data-monolith-glass-filter="ready"\]\s+\.glass-meniscus\b/,
    '.glass-meniscus SVG refraction must be gated on [data-monolith-glass-filter="ready"]',
  );
  assert.match(
    supportsSlice,
    /\[data-monolith-glass-filter="ready"\]\s+\.glass-meniscus-frosted\b/,
    '.glass-meniscus-frosted SVG refraction must be gated on [data-monolith-glass-filter="ready"]',
  );
});

test('script tracking reset covers extended joining and complex scripts beyond ar/zh/ja/ko', () => {
  const css = generateMonolithCss();
  for (const lang of ['ar', 'fa', 'ur', 'ps', 'he', 'hi', 'bn', 'th', 'zh', 'ja', 'ko']) {
    assert.match(
      css,
      new RegExp(`:lang\\(${lang}\\)`),
      `monolith.css must reset negative letter-spacing for :lang(${lang})`,
    );
  }
});

test('circular fallback focus rings keep ring width and inset border width outside --corner-scale', () => {
  const css = generateMonolithCss();
  assert.match(
    css,
    /\.monolith-focusable:not\(input\):not\(textarea\):focus-visible::after[\s\S]*?border-radius:\s*calc\(\s*\(var\(--r, 16px\) \+ var\(--gamma\) \* var\(--focus-ring-offset\)\) \* var\(--corner-scale\) \+ var\(--focus-ring-width\)\s*\)/,
    'outward focus ring must keep --focus-ring-width outside --corner-scale for exact circular fallback',
  );
  assert.match(
    css,
    /\.monolith-focusable-inset:focus-visible::after[\s\S]*?border-radius:\s*max\(\s*0px,\s*calc\(\(var\(--r, 16px\) - var\(--gamma\) \* var\(--focus-ring-offset, 2px\)\) \* var\(--corner-scale\) - var\(--focus-inset-border, 0px\)\)\s*\)/,
    'inset focus ring must keep --focus-inset-border outside --corner-scale for exact circular fallback',
  );
});

test('monolith.css provides explicit data-reduced-transparency="true" fallback alongside media query', () => {
  const css = generateMonolithCss();
  assert.match(
    css,
    /\[data-reduced-transparency="true"\]\s+\.glass-meniscus[\s\S]*?backdrop-filter:\s*none;/,
    'explicit reduced-transparency attribute must collapse optical glass to opaque Surface 2',
  );
  assert.match(
    css,
    /html\[data-monolith-glass-filter="ready"\]\[data-reduced-transparency="true"\]\s+\.glass-meniscus-frosted:not\(\[data-glass-refract="off"\]\)/,
    'root reduced-transparency attribute must override Chromium meniscus refraction rule',
  );
});
