import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  FRESNEL_F0,
  FRESNEL_TABLE_ANGLES,
  GLASS_IOR,
  SPECULAR_BASE_ANGLE_DEG,
  SPECULAR_RIM_ANGLE_DEG,
  fresnelReflectance,
} from '../src/glass.ts';
import { N } from '../src/constants.ts';
import { generateMonolithCss } from '../src/generate-tokens.ts';

/**
 * Fresnel specular reflectance.
 *
 * `docs/03-physics/light-materials-and-elevation.md` binds the glass look to Schlick's
 * approximation:
 *
 *   F(θ) = F₀ + (1 − F₀)(1 − cos θ)⁵,   F₀ = ((n_glass − 1)/(n_glass + 1))²,   n_glass = n/2 = 1.50
 *
 * and prints a six-row table of angles and reflectances. Before this gate the package had no
 * Fresnel term at all: the specular rim was a hand-tuned opacity (`0.22` dark, `0.76` light),
 * so the printed table was the one part of the optical law the code never reproduced.
 *
 * The gate reads the table out of the document, recomputes every cell from the exported law at
 * the printed precision, and checks that the value the law produces is the value the generated
 * stylesheet publishes and the glass elevation consumes.
 */

const here = dirname(fileURLToPath(import.meta.url));
const doc = readFileSync(
  resolve(here, '../../../docs/03-physics/light-materials-and-elevation.md'),
  'utf8',
);

interface PrintedRow {
  angle: number;
  percent: number;
}

function readPrintedTable(): PrintedRow[] {
  const rows: PrintedRow[] = [];
  for (const line of doc.split('\n')) {
    const match = line.match(/^\|\s*`(\d+)°`[^|]*\|\s*`([\d.]+)%`/);
    if (match) rows.push({ angle: Number(match[1]), percent: Number(match[2]) });
  }
  return rows;
}

test('[LIGHT-01] the Fresnel table the document prints is reproduced by the exported law', () => {
  const rows = readPrintedTable();
  assert.equal(rows.length, 6, `expected six printed rows, read ${rows.length}`);
  assert.deepEqual(
    rows.map((row) => row.angle),
    [...FRESNEL_TABLE_ANGLES],
    'the document must print exactly the angles the package exposes',
  );

  for (const row of rows) {
    const recomputed = fresnelReflectance(row.angle) * 100;
    // The table prints two decimals, so half a hundredth is the widest honest tolerance.
    assert.ok(
      Math.abs(recomputed - row.percent) <= 0.005,
      `F(${row.angle}°): document prints ${row.percent}%, law gives ${recomputed.toFixed(4)}%`,
    );
  }
});

test('F₀ comes from the glass index the document fixes, not from a copied number', () => {
  assert.equal(N, 3, 'the root constant n decides the glass index');
  assert.equal(GLASS_IOR, N / 2, 'n_glass must be n/2');
  assert.equal(GLASS_IOR, 1.5, `the document prints n_glass = 1.50, code has ${GLASS_IOR}`);
  assert.ok(
    Math.abs(FRESNEL_F0 - 0.04) < 1e-12,
    `the document prints F₀ = 0.04, ((n−1)/(n+1))² gives ${FRESNEL_F0}`,
  );
  assert.match(doc, /1\.50/, 'the document must state the glass index');
  assert.match(doc, /F_0 = 0\.04|=\s*0\.04/, 'the document must state F₀');
});

test('[LIGHT-02] the published stylesheet carries the law and the glass elevation consumes it', () => {
  const css = generateMonolithCss();
  const rim = fresnelReflectance(SPECULAR_RIM_ANGLE_DEG).toFixed(4);
  const base = fresnelReflectance(SPECULAR_BASE_ANGLE_DEG).toFixed(4);

  // The rim is the grazing bevel; the lower bevel catches its light at 60°. Both come from the
  // same curve, in both polarities — a hand-tuned opacity cannot pass this.
  for (const ink of ['rgba(244, 241, 234, ', 'rgba(255, 255, 255, ']) {
    assert.ok(
      css.includes(`--glass-specular-top: ${ink}${rim})`),
      `the specular rim must publish F(${SPECULAR_RIM_ANGLE_DEG}°) = ${rim}, ${ink}${rim}) is missing`,
    );
  }
  // Both polarities: the lower bevel flips its ink with the ground, and a hand-tuned alpha on
  // either side would slip through a single-polarity check.
  for (const ink of ['rgba(244, 241, 234, ', 'rgba(13, 10, 7, ']) {
    assert.ok(
      css.includes(`--glass-specular-bottom: ${ink}${base})`),
      `the lower bevel must publish F(${SPECULAR_BASE_ANGLE_DEG}°) = ${base} in ${ink})`,
    );
  }
  assert.ok(
    css.includes('inset 0 1px 1px var(--glass-specular-top)'),
    'the elevation must consume the rim token, or the law never reaches a surface',
  );
  assert.ok(
    !/--glass-specular-top: rgba\(244, 241, 234, 0\.22\)/.test(css),
    'the hand-tuned 0.22 rim opacity may not come back',
  );
});

test('the curve is monotone and reaches total reflection at the tangent', () => {
  let previous = -1;
  for (let angle = 0; angle <= 90; angle += 5) {
    const value = fresnelReflectance(angle);
    assert.ok(value >= previous, `F(θ) must not fall as θ grows: F(${angle}°) = ${value}`);
    previous = value;
  }
  assert.ok(Math.abs(fresnelReflectance(0) - 0.04) < 1e-12, 'head-on reflectance is F₀');
  assert.ok(Math.abs(fresnelReflectance(90) - 1) < 1e-12, 'the exact tangent reflects everything');
});
