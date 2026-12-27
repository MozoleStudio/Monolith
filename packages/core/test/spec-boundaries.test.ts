import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { apcaContrast, resolveAccentTokens, SURFACE_COLORS, targetSizeMm } from '../src/index.ts';
import { close, number, readSpec, row } from '../../../scripts/spec/catalog.ts';

const spec = readSpec();

test('[ROOT-03] exact target projection on both sides of the anatomical crossover', () => {
  const floor = number(spec.ROOT, /hand\}\} = ([\d.]+)\\text\{ mm\}/);
  const unit = 2 * Math.tan(Math.PI / (48 * 360));
  for (const size of [12, 24, 45, 60]) {
    const boundary = floor / (unit * size);
    for (const d of [250, 350, 711.2, 1500, boundary - 0.01, boundary, boundary + 0.01]) {
      const visual = size * unit * d;
      close(targetSizeMm(d, size, 'touch'), Math.max(floor, visual), 1e-10, `touch(${d},${size})`);
      close(targetSizeMm(d, size, 'indirect'), visual, 1e-10, `indirect(${d},${size})`);
    }
  }
});

test('[COLOR-02] focus chooses the first sufficient ramp stop on Surface 3', () => {
  const rule = row(spec.COLOR, 'Focus Accent (`accent-focus`)');
  const walks = [...rule.matchAll(/`(\d+(?: -> \d+)+)`.*?ge (\d+)/g)];
  assert.equal(walks.length, 2);
  for (const seed of ['#00964c', '#9046cf', '#ff0000', '#00ff00', '#000000', '#ffffff']) {
    const tokens = resolveAccentTokens(seed);
    for (const [i, theme] of (['dark', 'light'] as const).entries()) {
      const [, walk, floor] = walks[i];
      const candidates = walk.split(' -> ').map(step => tokens.scale.find(s => s.step === Number(step))!.hex);
      const expected = candidates.find(hex => Math.abs(apcaContrast(hex, SURFACE_COLORS[theme][3])) >= Number(floor));
      assert.ok(expected, `no compliant stop for ${seed} on ${theme}`);
      const actual = tokens[`${theme}Focus`];
      assert.equal(actual, expected, `${theme} ${seed}: expected ${expected}, actual ${actual}`);
      for (const tier of [1, 2, 3] as const) {
        const lc = Math.abs(apcaContrast(actual, SURFACE_COLORS[theme][tier]));
        assert.ok(lc >= Number(floor), `${theme} ${seed} surface ${tier}: ${lc} < ${floor}`);
      }
    }
  }
});

test('[LIGHT-03] published elevation alpha preserves the printed precision in every theme', () => {
  const sheet = readFileSync(new URL('../../ui/dist/tokens.css', import.meta.url), 'utf8');
  const violations = new Set<string>();
  for (const level of [1, 2, 3, 4]) {
    const printed = row(spec.LIGHT, `| **Level ${level}**`);
    const alphas = [...printed.matchAll(/alpha = ([\d.]+)/g)].map(m => Number(m[1]));
    assert.equal(alphas.length, 2);
    const declarations = [...sheet.matchAll(new RegExp(`--shadow-${level}: ([^;]+);`, 'g'))];
    assert.ok(declarations.length >= 2);
    for (const [, shadow] of declarations) {
      const rgba = [...shadow.matchAll(/rgba\(0, 0, 0, ([\d.]+)\)/g)].map(m => Number(m[1]));
      assert.equal(rgba.length, 2);
      alphas.forEach((a, i) => {
        if (Math.abs(a - rgba[i]) > 0.0005 + 1e-12) violations.add(`L${level} ${i ? 'contact' : 'key'} ${rgba[i]} vs ${a}`);
      });
    }
  }
  assert.deepEqual([...violations], []);
});
