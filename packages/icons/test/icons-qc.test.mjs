import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svgRoot = join(pkgRoot, 'svg');
const spritesRoot = join(pkgRoot, 'sprites');

const OPTICAL_SIZES = [
  { size: 12, strokeWidth: 1 },
  { size: 15, strokeWidth: 1.25 },
  { size: 20, strokeWidth: 1.67 },
  { size: 24, strokeWidth: 2 },
  { size: 30, strokeWidth: 2.5 },
];

const VALID_FILENAME_RE = /^[A-Z][A-Za-z0-9]*(-filled)?\.svg$/;
const DISALLOWED_CONSTRUCT_RE = /<script|javascript:|on[a-z]+=|xlink:href=["']http|href=["']http|<foreignObject|<image/i;
const BAD_NUMBER_RE = /\b(NaN|Infinity|undefined|null)\b/;
const DRAWABLE_PRIMITIVE_RE = /<(path|circle|rect|line|polyline|polygon|ellipse)\b/;
const HARDCODED_DIMENSION_RE = /(?<![a-z-])(width|height)="[^"]+"/;
const COLOR_ATTR_RE = /(fill|stroke)="([^"]+)"/g;
const SYMBOL_RE = /<symbol\s+id="([^"]+)"([^>]*)>([\s\S]*?)<\/symbol>/g;
const ROOT_OPEN_RE = /^<svg[^>]*>/;
const ROOT_CLOSE_RE = /<\/svg>\s*$/;

function listSvgFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.svg'))
    .map((entry) => entry.name)
    .toSorted();
}

function stripSvgWrapper(svg) {
  return svg.replace(ROOT_OPEN_RE, '').replace(ROOT_CLOSE_RE, '');
}

function normalizeSymbolKey(fileName) {
  return fileName.replace(/\.svg$/, '').replaceAll('-', '').toLowerCase();
}

function validateSvgMarkup(label, fileName, content, size, expectedStrokeWidth) {
  const fullLabel = `${label}/${fileName}`;
  const isFilled = fileName.endsWith('-filled.svg');
  const rootTag = content.match(ROOT_OPEN_RE)?.[0] ?? '';

  assert.ok(rootTag.length > 0, `${fullLabel}: missing opening <svg> tag`);
  assert.ok(ROOT_CLOSE_RE.test(content), `${fullLabel}: missing closing </svg> tag`);
  assert.ok(rootTag.includes('xmlns="http://www.w3.org/2000/svg"'), `${fullLabel}: missing SVG namespace`);
  assert.ok(rootTag.includes(`viewBox="0 0 ${size} ${size}"`), `${fullLabel}: invalid viewBox`);
  assert.ok(rootTag.includes('aria-hidden="true"'), `${fullLabel}: missing aria-hidden="true"`);
  assert.ok(!HARDCODED_DIMENSION_RE.test(rootTag), `${fullLabel}: root <svg> must not hardcode width/height`);
  assert.ok(!DISALLOWED_CONSTRUCT_RE.test(content), `${fullLabel}: contains disallowed script/external construct`);
  assert.ok(!BAD_NUMBER_RE.test(content), `${fullLabel}: contains invalid numeric token`);
  assert.ok(!content.includes('d=""'), `${fullLabel}: contains empty path`);
  assert.ok(DRAWABLE_PRIMITIVE_RE.test(content), `${fullLabel}: contains no drawable SVG primitive`);

  for (const match of content.matchAll(COLOR_ATTR_RE)) {
    const value = match[2];
    assert.ok(value === 'none' || value === 'currentColor', `${fullLabel}: disallowed ${match[1]}="${value}"`);
  }

  if (isFilled) {
    assert.ok(rootTag.includes('fill="currentColor"'), `${fullLabel}: filled icon must set fill="currentColor"`);
  } else {
    assert.ok(rootTag.includes('fill="none"'), `${fullLabel}: outline icon must set fill="none"`);
    const swMatch = rootTag.match(/stroke-width="([^"]+)"/);
    assert.equal(Number(swMatch?.[1]), expectedStrokeWidth, `${fullLabel}: stroke-width must equal S / 12`);
  }
}

test('package metadata, exports, and required publish files are valid', () => {
  const pkg = JSON.parse(readFileSync(join(pkgRoot, 'package.json'), 'utf8'));

  assert.equal(pkg.name, '@mozole/monolith-icons');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.publishConfig?.access, 'public');
  assert.equal(pkg.sideEffects, false);
  assert.ok(Array.isArray(pkg.files) && pkg.files.includes('svg') && pkg.files.includes('sprites'));
  assert.ok(pkg.files.includes('LICENSE') && pkg.files.includes('README.md'));
  assert.ok(existsSync(join(pkgRoot, 'LICENSE')), 'LICENSE file must exist');
  assert.ok(existsSync(join(pkgRoot, 'README.md')), 'README.md file must exist');
  assert.equal(pkg.exports?.['./svg/*.svg'], './svg/*.svg');
  assert.equal(pkg.exports?.['./sprites/*.svg'], './sprites/*.svg');
  assert.equal(pkg.exports?.['./package.json'], './package.json');
});

test('all five optical sizes and default svg root maintain strict inventory, naming, and pairing parity', () => {
  const rootFiles = listSvgFiles(svgRoot);
  assert.ok(rootFiles.length > 0, 'svg root must not be empty');

  const seenLower = new Set();
  const outlineNames = new Set();
  const filledFiles = [];

  for (const file of rootFiles) {
    assert.match(file, VALID_FILENAME_RE, `Invalid icon filename: ${file}`);
    const lower = file.toLowerCase();
    assert.ok(!seenLower.has(lower), `Case collision detected for ${file}`);
    seenLower.add(lower);

    if (file.endsWith('-filled.svg')) {
      filledFiles.push(file);
    } else {
      outlineNames.add(file);
    }
  }

  for (const filled of filledFiles) {
    const baseOutline = filled.replace(/-filled\.svg$/, '.svg');
    assert.ok(outlineNames.has(baseOutline), `Orphan filled icon without outline counterpart: ${filled}`);
  }

  for (const { size } of OPTICAL_SIZES) {
    const sizeFiles = listSvgFiles(join(svgRoot, String(size)));
    assert.deepEqual(sizeFiles, rootFiles, `svg/${size} inventory differs from svg/ root`);
  }

  const seen24Content = new Map();
  for (const file of rootFiles) {
    const rootContent = readFileSync(join(svgRoot, file), 'utf8');
    const size24Content = readFileSync(join(svgRoot, '24', file), 'utf8');
    assert.equal(rootContent, size24Content, `svg/${file} must be identical to svg/24/${file}`);

    const duplicateOf = seen24Content.get(size24Content);
    assert.equal(duplicateOf, undefined, `Duplicate SVG content in svg/24: ${file} duplicates ${duplicateOf}`);
    seen24Content.set(size24Content, file);
  }
});

test('every standalone SVG across all sizes conforms to Monolith optical stroke, color, and safety contracts', () => {
  const rootFiles = listSvgFiles(svgRoot);

  for (const file of rootFiles) {
    const rootContent = readFileSync(join(svgRoot, file), 'utf8');
    validateSvgMarkup('svg', file, rootContent, 24, 2);
  }

  for (const { size, strokeWidth } of OPTICAL_SIZES) {
    const dir = join(svgRoot, String(size));
    for (const file of rootFiles) {
      const content = readFileSync(join(dir, file), 'utf8');
      validateSvgMarkup(`svg/${size}`, file, content, size, strokeWidth);
    }
  }
});

test('all six SVG sprites match standalone SVGs with unique mozole-* symbol IDs', () => {
  const rootFiles = listSvgFiles(svgRoot);
  const defaultSprite = readFileSync(join(spritesRoot, 'sprite.svg'), 'utf8');
  const sprite24 = readFileSync(join(spritesRoot, 'sprite-24.svg'), 'utf8');
  assert.equal(defaultSprite, sprite24, 'sprites/sprite.svg must be identical to sprites/sprite-24.svg');

  for (const { size } of OPTICAL_SIZES) {
    const spriteName = `sprite-${size}.svg`;
    const spriteText = readFileSync(join(spritesRoot, spriteName), 'utf8');
    const symbols = [...spriteText.matchAll(SYMBOL_RE)];

    assert.equal(symbols.length, rootFiles.length, `${spriteName}: symbol count must match svg/${size}`);

    const byKey = new Map();
    const seenIds = new Set();
    for (const match of symbols) {
      const id = match[1];
      const attrs = match[2];
      const inner = match[3];

      assert.ok(id.startsWith('mozole-'), `${spriteName}: symbol ${id} missing mozole- prefix`);
      assert.ok(!seenIds.has(id), `${spriteName}: duplicate symbol ID ${id}`);
      assert.ok(attrs.includes(`viewBox="0 0 ${size} ${size}"`), `${spriteName}: symbol ${id} has wrong viewBox`);

      seenIds.add(id);
      const key = id.replace(/^mozole-/, '').replaceAll('-', '');
      byKey.set(key, inner);
    }

    for (const file of rootFiles) {
      const svgInner = stripSvgWrapper(readFileSync(join(svgRoot, String(size), file), 'utf8'));
      const key = normalizeSymbolKey(file);
      assert.equal(byKey.get(key), svgInner, `${spriteName}: inner markup mismatch for ${file}`);
    }
  }
});
