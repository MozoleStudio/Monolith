import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BODY_GROWTH_RATIO,
  CONTROL_HEIGHTS,
  CORNER_CLEARANCE_RATIO,
  ELEVATION_Z,
  FOURTH_ROOT_GAMMA,
  GAMMA,
  GLASS_CONFIG,
  HAND_FLOOR_MM,
  INTERACTION_STATES,
  INV_CUBIC_QUANTUM,
  K_SUPERELLIPSE,
  M,
  MENISCUS_FLAT_CORE,
  MIN_LABEL_PX,
  MOTION_DURATIONS,
  N,
  REFERENCE_DISTANCE_MM,
  ROW_HEIGHTS,
  SQRT_GAMMA,
  SURFACE_COLORS,
  SURFACE_STEP_DELTA_L,
  UNIT_ANGLE_DEG,
  APCA_PREFERRED,
  APCA_THRESHOLDS,
  ZETA_TACTILE,
  bodySize,
  cardPadding,
  cornerClearance,
  cornerRadius,
  elevationShadow,
  fluidProgress,
  hexToRgb,
  layoutSteps,
  letterSpacingEm,
  lineHeight,
  lineBox,
  motionDurationMs,
  negativeScaleRatio,
  rgbToOklch,
  SPRING,
  T_DOHERTY,
  buildAccentScale,
  maxSrgbChroma,
  TAU_P,
  springAngularFrequency,
  springCriticalDamping,
  springDamping,
  springMass,
  springSettleMs,
  springStep,
  rowHeight,
  scaleRatio,
  staggerMs,
  stepSize,
  targetSizeMm,
  unitProjectionMm,
  visualSizeMm,
} from '../src/index.ts';
import type { PointerModality } from '../src/index.ts';

/**
 * Specification conformance instrument.
 *
 * Every assertion below parses a table (or a stated equation) out of `docs/` and compares it
 * with the live `@mozole/monolith-core` output. The documentation is the source of truth: a red test
 * here means the code drifted from the specification, never the other way around.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(testDir, '../../../docs');

interface DocTable {
  header: string[];
  rows: string[][];
}

function readDoc(relativePath: string): string {
  return readFileSync(resolve(docsRoot, relativePath), 'utf8');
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
    const line = lines[i];
    if (!line.trim().startsWith('|')) continue;
    const separator = lines[i + 1] ?? '';
    if (!/^\s*\|[\s:|-]+\|\s*$/.test(separator)) continue;

    const header = splitRow(line);
    const rows: string[][] = [];
    let j = i + 2;
    while (j < lines.length && lines[j].trim().startsWith('|')) {
      rows.push(splitRow(lines[j]));
      j++;
    }
    tables.push({ header, rows });
    i = j - 1;
  }
  return tables;
}

function findTable(markdown: string, headerPrefix: string): DocTable {
  const table = parseTables(markdown).find((candidate) =>
    candidate.header[0]?.startsWith(headerPrefix),
  );
  assert.ok(table, `Missing table whose first header is "${headerPrefix}…"`);
  return table;
}

/** Reads the first numeric literal out of a cell such as `` `12.00 u`* `` or `L ≈ 0.955`. */
function cellNumber(cell: string): number {
  const cleaned = cell.replace(/\*\*/g, '').replace(/`/g, '').replace(/\*/g, '');
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  assert.ok(match, `Cell "${cell}" does not contain a number`);
  return Number(match[0]);
}

function cellNumbers(cell: string): number[] {
  const cleaned = cell.replace(/\*\*/g, '').replace(/`/g, '').replace(/\*/g, '');
  return (cleaned.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

/** Reads a `u`-suffixed length, resolving forms such as `$4M = 240\text{ u}$` to 240. */
function unitNumber(cell: string): number {
  const cleaned = cell.replace(/\$/g, '').replace(/[`*]/g, '');
  const matches = [...cleaned.matchAll(/([\d.]+)\s*(?:M|u|\\text\{\s*u\})/g)];
  assert.ok(matches.length > 0, `Cell "${cell}" does not state a unit length`);
  return Number(matches[matches.length - 1]![1]);
}

function assertClose(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: doc says ${expected}, code yields ${actual} (tolerance ${tolerance})`,
  );
}

/** True when two printed values agree at the printed precision (two decimals). */
function assertPrinted(actual: number, printed: number, label: string) {
  assertClose(actual, printed, 0.005 + 1e-12, label);
}

type ProfileName = 'editorial' | 'dense';

const PROFILE_WORDS: Record<string, ProfileName> = {
  Editorial: 'editorial',
  Dense: 'dense',
};

const STEP_NAMES = [
  'hairline',
  'inline',
  'micro',
  'tight',
  'snug',
  'sibling',
  'loose',
  'block',
  'gutter',
  'section',
] as const;

const TABLE_WIDTHS = [360, 900, 1440] as const;


test('[SPACE-01] rhythm-and-spacing: the ten monotone steps match the Verified Computed Table at 360/900/1440 in both profiles', () => {
  const markdown = readDoc('02-mathematics/rhythm-and-spacing.md');
  const table = findTable(markdown, 'Profile & Width');
  assert.equal(table.rows.length, 6, 'Verified Computed Table must have six profile/width rows');
  assert.deepEqual(
    table.header.slice(1).map((cell) => cell.replace(/[*`]/g, '').trim()),
    [...STEP_NAMES],
    'Ten step columns in law order',
  );

  for (const row of table.rows) {
    const label = row[0] ?? '';
    const profileKey = Object.keys(PROFILE_WORDS).find((word) => label.includes(word));
    const width = cellNumber(label);
    assert.ok(profileKey, `Cannot read the profile from "${label}"`);
    const density = PROFILE_WORDS[profileKey];

    const steps = layoutSteps(width, density);
    for (let i = 0; i < STEP_NAMES.length; i++) {
      const name = STEP_NAMES[i];

      assertPrinted(steps[name], cellNumber(row[i + 1] ?? ''), `${density} ${width}u ${name}`);
    }
  }
});

test('rhythm-and-spacing: Editorial and Dense resolve every ten-step value from the stated anchors', () => {
  for (const width of TABLE_WIDTHS) {
    const t = fluidProgress(width);
    const base = bodySize(t, 'editorial');
    const ratio = scaleRatio(t, 'editorial');
    const rhythm = lineBox(base);
    const steps = layoutSteps(width, 'editorial');

    assertClose(steps.hairline, base / 8, 1e-9, `Editorial ${width} hairline = B/8`);
    assertClose(steps.inline, base / 4, 1e-9, `Editorial ${width} inline = B/4`);
    assertClose(steps.micro, (3 * base) / 8, 1e-9, `Editorial ${width} micro = 3B/8`);
    assertClose(steps.tight, base / 2, 1e-9, `Editorial ${width} tight = B/2`);
    assertClose(steps.snug, base / GAMMA, 1e-9, `Editorial ${width} snug = B/γ`);
    assertClose(steps.sibling, base / SQRT_GAMMA, 1e-9, `Editorial ${width} sibling = B/√γ`);
    assertClose(steps.loose, base, 1e-9, `Editorial ${width} loose = B`);
    assertClose(steps.block, rhythm, 1e-9, `Editorial ${width} block = L = B + M/2^n`);
    assertClose(steps.gutter, base * Math.pow(ratio, 3), 1e-9, `Editorial ${width} gutter = B·r³`);
    assertClose(
      steps.section,
      Math.min(base * Math.pow(ratio, 6), 5 * rhythm),
      1e-9,
      `Editorial ${width} section = min(B·r⁶, 5L)`,
    );
  }

  for (const width of TABLE_WIDTHS) {
    const t = fluidProgress(width);
    const base = bodySize(t, 'dense');
    const ratio = scaleRatio(t, 'dense');
    const rhythm = lineBox(base);
    const steps = layoutSteps(width, 'dense');

    assertClose(steps.gutter, rhythm * ratio, 1e-9, `Dense ${width} gutter = L·r`);
    assertClose(
      steps.section,
      Math.min(rhythm * Math.pow(ratio, 3), 3 * rhythm),
      1e-9,
      `Dense ${width} section = min(L·r³, 3L)`,
    );
  }
});

test('rhythm-and-spacing: only Editorial reaches its section cap at the upper clamp', () => {
  const editorial = layoutSteps(1440, 'editorial');
  assertClose(editorial.section, 5 * editorial.block, 1e-9, 'Editorial 1440 section cap = 5L');

  const uncappedEditorial = bodySize(1, 'editorial') * Math.pow(scaleRatio(1, 'editorial'), 6);
  assert.ok(uncappedEditorial > 5 * editorial.block, 'Editorial 1440 must actually be capped');

  const dense = layoutSteps(1440, 'dense');
  assert.ok(dense.section <= 3 * dense.block + 1e-9, 'Dense section never exceeds 3L');
  assertClose(dense.section, dense.block * scaleRatio(1, 'dense') ** 3, 1e-9, 'Dense stays below its cap');
});

test('rhythm-and-spacing: snug is the exact fixed point of the modular shift', () => {
  const markdown = readDoc('02-mathematics/rhythm-and-spacing.md');
  const table = findTable(markdown, 'Profile & Width');
  const snugIndex = STEP_NAMES.indexOf('snug') + 1;

  for (const width of TABLE_WIDTHS) {
    const editorialRow = table.rows.find((row) => (row[0] ?? '').includes(`Editorial \`${width} u\``));
    const denseRow = table.rows.find((row) => (row[0] ?? '').includes(`Dense \`${width} u\``));
    assert.ok(editorialRow && denseRow, `Missing ${width}u rows`);

    const editorial = layoutSteps(width, 'editorial');
    const dense = layoutSteps(width, 'dense');

    // The stated formula is B/r_neg² in both profiles, and both printed cells reproduce it.
    assertClose(
      editorial.snug,
      editorial.loose / Math.pow(negativeScaleRatio('editorial'), 2),
      1e-9,
      `Editorial ${width}u snug = B/r_neg²`,
    );
    assertClose(
      dense.snug,
      dense.loose / Math.pow(negativeScaleRatio('dense'), 2),
      1e-9,
      `Dense ${width}u snug = B/r_neg²`,
    );
    assertClose(cellNumber(editorialRow[snugIndex] ?? ''), editorial.snug, 0.005 + 1e-12, `printed Editorial ${width}u snug`);
    assertClose(cellNumber(denseRow[snugIndex] ?? ''), dense.snug, 0.005 + 1e-12, `printed Dense ${width}u snug`);

    // B_dense = B_editorial/√γ and Dense r_neg² = √γ, so the shift cancels exactly here.
    assertClose(dense.snug, editorial.snug, 1e-9, `snug is the exact fixed point at ${width}u`);
  }

  for (let width = 360; width <= 1440; width++) {
    const editorial = layoutSteps(width, 'editorial');
    const dense = layoutSteps(width, 'dense');
    assertClose(dense.snug, editorial.snug, 1e-9, `snug at ${width}u`);
    for (const name of STEP_NAMES) {
      if (name === 'snug') continue;
      assert.ok(
        dense[name] < editorial[name],
        `${name} at ${width}u: Dense (${dense[name]}) must stay below Editorial (${editorial[name]})`,
      );
    }
  }
});

test('rhythm-and-spacing: spacing is strictly monotone in both profiles at every width', () => {
  for (const density of ['editorial', 'dense'] as const) {
    for (const width of TABLE_WIDTHS) {
      const steps = layoutSteps(width, density);
      for (let i = 1; i < STEP_NAMES.length; i++) {
        const previous = steps[STEP_NAMES[i - 1]];
        const current = steps[STEP_NAMES[i]];
        assert.ok(
          current > previous,
          `${density} ${width}u: ${STEP_NAMES[i]} (${current}) must exceed ${STEP_NAMES[i - 1]} (${previous})`,
        );
      }
    }
  }
});

test('[SPACE-02] rhythm-and-spacing: harmonic control heights match the ergonomic tier table', () => {
  const markdown = readDoc('02-mathematics/rhythm-and-spacing.md');
  const table = findTable(markdown, 'Tier');
  assert.equal(table.rows.length, 6, 'Six ergonomic tiers');

  const seen: string[] = [];
  for (const row of table.rows) {
    const tier = (row[0] ?? '').replace(/[*`]/g, '').trim();
    const editorialHeight = cellNumber(row[1] ?? '');
    const denseHeight = cellNumber(row[3] ?? '');
    seen.push(tier);

    assert.equal(
      CONTROL_HEIGHTS.editorial[tier as keyof typeof CONTROL_HEIGHTS.editorial],
      editorialHeight,
      `Editorial control height for ${tier}`,
    );
    assert.equal(
      CONTROL_HEIGHTS.dense[tier as keyof typeof CONTROL_HEIGHTS.dense],
      denseHeight,
      `Dense control height for ${tier}`,
    );
  }

  assert.deepEqual(seen, ['xs', 'chip', 'row', 'sm', 'md', 'lg']);
});

test('rhythm-and-spacing: control heights resolve to exact fractions of M', () => {
  const fractions: Record<string, { editorial: number; dense: number }> = {
    xs: { editorial: 1 / 3, dense: 1 / 3 },
    chip: { editorial: 1 / 2, dense: 2 / 5 },
    row: { editorial: 3 / 5, dense: 2 / 5 },
    sm: { editorial: 2 / 3, dense: 2 / 5 },
    md: { editorial: 3 / 4, dense: 1 / 2 },
    lg: { editorial: 4 / 5, dense: 3 / 5 },
  };
  for (const [tier, fraction] of Object.entries(fractions)) {
    assertClose(
      CONTROL_HEIGHTS.editorial[tier as keyof typeof CONTROL_HEIGHTS.editorial],
      M * fraction.editorial,
      1e-9,
      `Editorial ${tier} = fraction of M`,
    );
    assertClose(
      CONTROL_HEIGHTS.dense[tier as keyof typeof CONTROL_HEIGHTS.dense],
      M * fraction.dense,
      1e-9,
      `Dense ${tier} = fraction of M`,
    );
  }
});

test('rhythm-and-spacing: rowHeight and ROW_HEIGHTS expose the `row` tier (36u / 24u)', () => {
  const markdown = readDoc('02-mathematics/rhythm-and-spacing.md');
  const table = findTable(markdown, 'Tier');
  const rowTier = table.rows.find((row) => (row[0] ?? '').includes('`row`'));
  assert.ok(rowTier, 'Missing `row` tier');

  const editorialRow = cellNumber(rowTier[1] ?? '');
  const denseRow = cellNumber(rowTier[3] ?? '');

  assert.equal(rowHeight('editorial'), editorialRow);
  assert.equal(rowHeight('dense'), denseRow);
  assert.deepEqual(ROW_HEIGHTS, { editorial: editorialRow, dense: denseRow });
  assert.equal(ROW_HEIGHTS.dense, 24, 'WCAG 2.2 SC 2.5.8 precision-pointer floor');
});

test('[TYPE-01] typography-and-reading: the computed type ladder matches the Complete Computed Typographic Scale', () => {
  const markdown = readDoc('02-mathematics/typography-and-reading.md');
  const table = findTable(markdown, 'Step');
  assert.equal(table.rows.length, 7, 'Steps -1 … +5');

  for (const row of table.rows) {
    const step = cellNumber(row[0] ?? '');
    let column = 1;
    for (const density of ['editorial', 'dense'] as const) {
      for (const width of TABLE_WIDTHS) {
        const size = stepSize(step, fluidProgress(width), density);
        const clamped = step < 0 ? Math.max(MIN_LABEL_PX, size) : size;
        assertPrinted(clamped, cellNumber(row[column] ?? ''), `${density} ${width}u step ${step}`);
        column++;
      }
    }
  }
});

test('typography-and-reading: line-height, line box and tracking follow the zero-constant inverse laws', () => {
  const markdown = readDoc('02-mathematics/typography-and-reading.md');
  const table = findTable(markdown, 'Font Size');
  assert.equal(table.rows.length, 10, 'Ten reference sizes');

  for (const row of table.rows) {
    const size = cellNumber(row[0] ?? '');
    const printedLineHeight = cellNumber(row[1] ?? '');
    const printedLineBox = cellNumber(row[2] ?? '');
    const printedTracking = cellNumber(row[3] ?? '');

    // Printed to three decimals (lineHeight) / two decimals (lineBox) / four (tracking).
    assertClose(lineHeight(size), printedLineHeight, 0.0005 + 1e-12, `lineHeight(${size})`);
    assertClose(lineBox(size), printedLineBox, 0.005 + 1e-12, `lineBox(${size})`);
    assertClose(letterSpacingEm(size), printedTracking, 0.00005 + 1e-12, `tracking(${size})`);
  }

  // Closed form: 1 + (M / 2^n)/s and (1/(n·2^n))·(B0/s − 1).
  for (const size of [12, 15, 24, 96]) {
    assertClose(
      lineHeight(size),
      1 + M / Math.pow(2, N) / size,
      1e-12,
      `lineHeight(${size}) = 1 + (M/2^n)/s`,
    );
    assertClose(
      lineBox(size),
      size + M / Math.pow(2, N),
      1e-12,
      `lineBox(${size}) = s + M/2^n`,
    );
    assertClose(
      letterSpacingEm(size),
      INV_CUBIC_QUANTUM * (M / 4 / size - 1),
      1e-12,
      `tracking(${size}) = Δ₀(B₀/s − 1)`,
    );
  }

  // 15u body lands on 1.500 exact and tracking is centred at zero there.
  assertClose(lineHeight(15), 1.5, 1e-12, 'lineHeight(15) = 1.500 exact');
  assertClose(letterSpacingEm(15), 0, 1e-12, 'tracking(15) = 0');
});

test('typography-and-reading: Dense body is the Editorial body shifted by one modular step', () => {
  for (const width of TABLE_WIDTHS) {
    const t = fluidProgress(width);
    assertClose(
      bodySize(t, 'dense'),
      bodySize(t, 'editorial') / SQRT_GAMMA,
      1e-12,
      `Dense body at ${width}u = Editorial / √γ`,
    );
  }
  assertClose(bodySize(0, 'dense'), 12.59, 0.005, 'Dense B(0) ≈ 12.59u');
  assertClose(bodySize(1, 'dense'), 14.16, 0.005, 'Dense B(1) ≈ 14.16u');
  assertClose(bodySize(1, 'editorial'), 16.875, 1e-12, 'Editorial B(1) = B(0)(1 + 2^-n)');
  assert.equal(BODY_GROWTH_RATIO, Math.pow(2, -N));
});

test('adaptation-and-density: scale ratios span √γ → γ (Editorial) and γ^¼ → √γ (Dense)', () => {
  assertClose(scaleRatio(0, 'editorial'), SQRT_GAMMA, 1e-12, 'Editorial r(0)');
  assertClose(scaleRatio(1, 'editorial'), GAMMA, 1e-12, 'Editorial r(1)');
  assertClose(scaleRatio(0, 'dense'), FOURTH_ROOT_GAMMA, 1e-12, 'Dense r(0)');
  assertClose(scaleRatio(1, 'dense'), SQRT_GAMMA, 1e-12, 'Dense r(1)');

  // "Exact square-root compression": every Dense ratio is the square root of its Editorial sibling.
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    assertClose(
      scaleRatio(t, 'dense'),
      Math.sqrt(scaleRatio(t, 'editorial')),
      1e-12,
      `Dense r(${t}) = √(Editorial r(${t}))`,
    );
  }

  // Strictly increasing in t, so type grows monotonically with container width.
  for (const density of ['editorial', 'dense'] as const) {
    assert.ok(scaleRatio(0.5, density) > scaleRatio(0, density));
    assert.ok(scaleRatio(1, density) > scaleRatio(0.5, density));
  }
});

test('[GEO-01] geometry-and-continuity: hyperbolic radius, clearance and panel padding match the radius table', () => {
  const markdown = readDoc('02-mathematics/geometry-and-continuity.md');
  const table = findTable(markdown, 'Short Side');
  assert.equal(table.rows.length, 10, 'Ten reference short sides');

  for (const row of table.rows) {
    const shortSide = cellNumber(row[0] ?? '');
    for (const [density, offset] of [
      ['editorial', 1],
      ['dense', 4],
    ] as const) {
      const radius = cornerRadius(shortSide, 0, density);
      assertPrinted(radius, cellNumber(row[offset] ?? ''), `${density} R(${shortSide})`);
      assertPrinted(
        cornerClearance(radius),
        cellNumber(row[offset + 1] ?? ''),
        `${density} C(R) at ${shortSide}`,
      );
      assertPrinted(
        cardPadding(radius).md,
        cellNumber(row[offset + 2] ?? ''),
        `${density} panel pad R/γ at ${shortSide}`,
      );
    }
  }
});

test('geometry-and-continuity: corner clearance is exactly (1 − 2^(−1/n))·R', () => {
  assertClose(CORNER_CLEARANCE_RATIO, 1 - Math.pow(2, -1 / N), 1e-12, 'clearance factor');
  for (const radius of [1, 8.5714, 20, 60]) {
    assertClose(
      cornerClearance(radius),
      radius * CORNER_CLEARANCE_RATIO,
      1e-12,
      `C(${radius})`,
    );
  }
});

test('[MOTION-01] motion-and-kinematics: hyperbolic durations and stagger caps match the semantic tier table', () => {
  const markdown = readDoc('03-physics/motion-and-kinematics.md');
  const table = findTable(markdown, 'Semantic Tier');
  assert.equal(table.rows.length, 4, 'Four semantic duration tiers');

  for (const row of table.rows) {
    const tier = (row[0] ?? '').replace(/[*`]/g, '').trim();
    const distance = unitNumber(row[1] ?? '');
    const duration = cellNumber(row[2] ?? '');
    const stagger = cellNumber(row[3] ?? '');

    assertClose(motionDurationMs(distance), duration, 0.5, `${tier} duration at d=${distance}`);
    assertClose(staggerMs(duration), stagger, 0.5, `${tier} stagger for ${duration}ms`);
  }

  assert.equal(MOTION_DURATIONS.micro, 100);
  assert.equal(MOTION_DURATIONS.sm, 160);
  assert.equal(MOTION_DURATIONS.md, 250);
  assert.equal(MOTION_DURATIONS.lg, 325);
  assert.equal(TAU_P, 100, 'perceptual processor cycle');
  assert.equal(T_DOHERTY, 400, 'Doherty cognitive-flow ceiling');
  assert.equal(MOTION_DURATIONS.cap, T_DOHERTY, 'no standard transition exceeds the Doherty ceiling');
  assert.ok(motionDurationMs(1e9) <= MOTION_DURATIONS.cap, 'T(d) stays inside the Doherty ceiling');
});

test('light-materials-and-elevation: the octave elevation series and hyperbolic shadow opacities match', () => {
  assert.deepEqual(ELEVATION_Z, { 1: 5, 2: 10, 3: 20, 4: 40 });
  for (const level of [1, 2, 3, 4] as const) {
    assertClose(
      ELEVATION_Z[level],
      (M / 12) * Math.pow(2, level - 1),
      1e-12,
      `z_${level} = (M/12)·2^(k−1)`,
    );
  }

  const markdown = readDoc('03-physics/light-materials-and-elevation.md');
  const table = findTable(markdown, 'Elevation Level');
  const rows = table.rows.filter((row) => !(row[0] ?? '').includes('Level 0'));
  assert.equal(rows.length, 4, 'Four elevated levels');

  for (const row of rows) {
    const level = cellNumber((row[0] ?? '').replace('Level', '')) as 1 | 2 | 3 | 4;
    const height = cellNumber(row[1] ?? '');
    const key = row[3] ?? '';
    const contact = row[4] ?? '';

    const shadow = elevationShadow(level);
    assert.equal(shadow.zPx, height, `L${level} height`);

    assertClose(shadow.keyY, cellNumber(key.match(/y = [\d.]+/)?.[0] ?? '0'), 0.001, `L${level} keyY`);
    assertClose(shadow.keyBlur, cellNumber(key.match(/b = [\d.]+/)?.[0] ?? '0'), 0.005 + 1e-12, `L${level} keyBlur`);
    assertClose(
      shadow.keyAlpha,
      cellNumber(key.match(/alpha = [\d.]+/)?.[0] ?? '0'),
      0.0005 + 1e-12,
      `L${level} keyAlpha`,
    );
    assertClose(
      shadow.contactY,
      cellNumber(contact.match(/y = [\d.]+/)?.[0] ?? '0'),
      0.001,
      `L${level} contactY`,
    );
    assertClose(
      shadow.contactBlur,
      cellNumber(contact.match(/b = [\d.]+/)?.[0] ?? '0'),
      0.005 + 1e-12,
      `L${level} contactBlur`,
    );
    assertClose(
      shadow.contactAlpha,
      cellNumber(contact.match(/alpha = [\d.]+/)?.[0] ?? '0'),
      0.0005 + 1e-12,
      `L${level} contactAlpha`,
    );
  }

  // Closed forms from the master equation sheet.
  for (const level of [1, 2, 3, 4] as const) {
    const z = ELEVATION_Z[level];
    const shadow = elevationShadow(level);
    assertClose(shadow.keyY, z / 2, 1e-12, `L${level} keyY = z/2`);
    assertClose(shadow.keyBlur, (N / 2) * z, 1e-12, `L${level} keyBlur = (n/2)z`);
    assertClose(shadow.keyAlpha, Math.pow(2, -2) / (1 + z / (M / 2)), 1e-12, `L${level} α_key`);
    assertClose(shadow.contactBlur, 1 + z / 4, 1e-12, `L${level} b_contact = 1 + z/4`);
    assertClose(
      shadow.contactAlpha,
      Math.pow(2, -N) / (1 + z / (M / 4)),
      1e-12,
      `L${level} α_contact`,
    );
  }
});

test('[COLOR-01] color-and-perception: APCA ink floors and preferred targets match the contrast lock table', () => {
  const markdown = readDoc('03-physics/color-and-perception.md');
  const table = findTable(markdown, 'Ink Role');
  assert.equal(table.rows.length, 5, 'Five ink roles');

  const byRole = (name: string) => {
    const row = table.rows.find((candidate) => (candidate[0] ?? '').includes(name));
    assert.ok(row, `Missing ink role "${name}"`);
    return row;
  };

  const primary = byRole('Primary body');
  assert.deepEqual(cellNumbers(primary[1] ?? ''), [APCA_THRESHOLDS.primary]);
  assert.deepEqual(cellNumbers(primary[2] ?? ''), [APCA_PREFERRED.primary]);
  assert.equal(APCA_THRESHOLDS.primary, 75);
  assert.equal(APCA_PREFERRED.primary, 90);

  const secondary = byRole('Secondary prose');
  assert.deepEqual(cellNumbers(secondary[1] ?? ''), [APCA_THRESHOLDS.secondary]);
  assert.deepEqual(cellNumbers(secondary[2] ?? ''), [APCA_PREFERRED.secondary]);
  assert.equal(APCA_THRESHOLDS.secondary, 60);

  const muted = byRole('Muted metadata');
  assert.deepEqual(cellNumbers(muted[1] ?? ''), [APCA_THRESHOLDS.muted]);
  assert.deepEqual(cellNumbers(muted[2] ?? ''), [APCA_PREFERRED.muted]);
  assert.equal(APCA_THRESHOLDS.muted, 45);

  const focus = byRole('Focus contours');
  assert.deepEqual(cellNumbers(focus[1] ?? ''), [APCA_THRESHOLDS.focusDark, APCA_THRESHOLDS.focusLight]);
  assert.deepEqual(cellNumbers(focus[2] ?? ''), [APCA_PREFERRED.focus]);

  const structural = byRole('Non-text structural');
  assert.deepEqual(cellNumbers(structural[1] ?? ''), [
    APCA_THRESHOLDS.borderSubtle,
    APCA_THRESHOLDS.borderControl,
  ]);
  assert.deepEqual(cellNumbers(structural[2] ?? ''), [APCA_PREFERRED.borderControl]);
});

test('color-and-perception: polarity surface steps and the three-tier ladder match', () => {
  const markdown = readDoc('03-physics/color-and-perception.md');
  const table = findTable(markdown, 'Surface Tier');
  assert.equal(table.rows.length, 3, 'Three surface tiers');

  const lightTargets = table.rows.map((row) => cellNumber(row[1] ?? ''));
  const darkTargets = table.rows.map((row) => cellNumber(row[2] ?? ''));

  // The table prints L to three decimals; its own step is the mean tier-to-tier delta.
  const printedLightStep = (lightTargets[2]! - lightTargets[0]!) / 2;
  const printedDarkStep = (darkTargets[2]! - darkTargets[0]!) / 2;
  assertClose(SURFACE_STEP_DELTA_L.light, printedLightStep, 0.0005 + 1e-12, 'light surface step per tier');
  assertClose(SURFACE_STEP_DELTA_L.dark, printedDarkStep, 0.0005 + 1e-12, 'dark surface step per tier');

  // Closed forms: ΔL_light = −ΔL0/√γ and ΔL_dark = +ΔL0·γ.
  assertClose(SURFACE_STEP_DELTA_L.light, -INV_CUBIC_QUANTUM / SQRT_GAMMA, 1e-12, 'ΔL_light');
  assertClose(SURFACE_STEP_DELTA_L.dark, INV_CUBIC_QUANTUM * GAMMA, 1e-12, 'ΔL_dark');

  for (let tier = 1; tier <= 3; tier++) {
    const lightL = rgbToOklch(hexToRgb(SURFACE_COLORS.light[tier as 1 | 2 | 3])).l;
    const darkL = rgbToOklch(hexToRgb(SURFACE_COLORS.dark[tier as 1 | 2 | 3])).l;
    assertClose(lightL, lightTargets[tier - 1]!, 0.004, `light Surface ${tier} L`);
    assertClose(darkL, darkTargets[tier - 1]!, 0.004, `dark Surface ${tier} L`);
  }

  // Interactive state shifts derive from the same quantum.
  assertClose(INTERACTION_STATES.hoverDeltaL.dark, INV_CUBIC_QUANTUM, 1e-12, 'hover ΔL dark');
  assertClose(INTERACTION_STATES.hoverDeltaL.light, -INV_CUBIC_QUANTUM, 1e-12, 'hover ΔL light');
  assertClose(
    INTERACTION_STATES.activeDeltaL.dark,
    -INV_CUBIC_QUANTUM / SQRT_GAMMA,
    1e-12,
    'pressed ΔL dark',
  );
  assertClose(
    INTERACTION_STATES.activeDeltaL.light,
    INV_CUBIC_QUANTUM / SQRT_GAMMA,
    1e-12,
    'pressed ΔL light',
  );
  assertClose(INTERACTION_STATES.disabledOpacity, Math.pow(GAMMA, -N), 1e-12, 'disabled opacity');
  assertClose(INTERACTION_STATES.disabledOpacity, 0.349, 0.0005 + 1e-12, 'disabled opacity printed value');
});

test('light-materials-and-elevation: the meniscus flat core is ρ₀ = 2(1 − 2^(−1/n))', () => {
  assertClose(MENISCUS_FLAT_CORE, 2 * CORNER_CLEARANCE_RATIO, 1e-12, 'ρ₀ = 2·clearance');
  assertClose(MENISCUS_FLAT_CORE, 0.4126, 1e-4, 'ρ₀ printed value');
  assertClose(GLASS_CONFIG.meniscusThreshold, MENISCUS_FLAT_CORE, 1e-12, 'glass flat core');
});

test('[ROOT-01] root-constants-and-units: the derived constant table reproduces every printed value', () => {
  const markdown = readDoc('01-axioms/root-constants-and-units.md');
  const table = findTable(markdown, 'Constant');
  const valueOf = (name: string): string => {
    const row = table.rows.find((candidate) => (candidate[0] ?? '').includes(name));
    assert.ok(row, `Missing derived constant "${name}"`);
    return row[2] ?? '';
  };

  assertClose(GAMMA, cellNumber(valueOf('Concentric factor')), 5e-6, 'γ');
  assertClose(SQRT_GAMMA, cellNumber(valueOf('Square-root ratio')), 5e-6, '√γ');
  assertClose(FOURTH_ROOT_GAMMA, cellNumber(valueOf('Fourth-root ratio')), 5e-6, 'γ^¼');

  assertClose(BODY_GROWTH_RATIO, cellNumber(valueOf('Binary cube depth')), 0, '2^-n');
  assertClose(CORNER_CLEARANCE_RATIO, cellNumber(valueOf('Corner clearance factor')), 5e-6, 'clearance');
  assertClose(MENISCUS_FLAT_CORE, cellNumber(valueOf('Meniscus flat core')), 5e-6, 'ρ₀');
  assertClose(1 / GAMMA, cellNumber(valueOf('Circular fallback scale')), 5e-6, '1/γ');
  assertClose(K_SUPERELLIPSE, cellNumber(valueOf('Superellipse log parameter')), 5e-6, 'log2(3)');
  assertClose(INV_CUBIC_QUANTUM, cellNumber(valueOf('Inverse cubic quantum')), 5e-6, 'Δ₀');
  assert.equal(Number(ZETA_TACTILE.toFixed(5)), cellNumber(valueOf('Tactile damping ratio')));
  assert.equal(Number(Math.pow(GAMMA, -N).toFixed(5)), cellNumber(valueOf('Disabled attenuation')));
});

test('root-constants-and-units: root parameters and unit projection keep their exact values', () => {
  const markdown = readDoc('01-axioms/root-constants-and-units.md');
  assert.ok(markdown.includes('$M = 60\\text{ u}$'), 'M = 60 u is stated as the base measure');
  assert.ok(markdown.includes('$\\theta_u = \\frac{\\theta_M}{M}'), 'foveolar unit projection is stated');

  assert.equal(M, 60);
  assert.equal(N, 3);
  assert.equal(INV_CUBIC_QUANTUM, 1 / (N * Math.pow(2, N)));
  assertClose(INV_CUBIC_QUANTUM, 1 / 24, 1e-15, 'Δ₀ = 1/24');
  assert.equal(UNIT_ANGLE_DEG, 1.25 / M);
  assertClose(UNIT_ANGLE_DEG, 0.0208333333, 1e-9, 'θ_u = 1/48° = 1.25′');
  assert.equal(REFERENCE_DISTANCE_MM, 711.2);
  assert.equal(HAND_FLOOR_MM, 9.6);
});

test('[ROOT-02] root-constants-and-units: every cell of the Cross-Medium Projection Table resolves from 1u(D)', () => {
  const markdown = readDoc('01-axioms/root-constants-and-units.md');
  const table = findTable(markdown, 'Medium Class');
  assert.equal(table.rows.length, 7, 'The table covers seven viewing distances');
  assert.equal(table.header.length, 8, 'Eight columns: medium, D, 1u, M, B₀, md, target, regime');

  // The units of the last three numeric columns are stated in their own headers, not hardcoded here.
  const baseUnits = unitNumber(table.header[3]);
  const bodyUnits = unitNumber(table.header[4]);
  const mdUnits = unitNumber(table.header[5]);
  assert.equal(baseUnits, M, 'Base Measure column states M');
  assert.equal(bodyUnits, M / 4, 'Body column states B₀ = M/4');
  assert.equal(mdUnits, (3 * M) / 4, 'md column states 45 u = 3M/4');

  assert.deepEqual(
    table.rows.map((row) => cellNumber(row[1])),
    [250, 350, 450, 550, 711.2, 1500, 2500],
    'Documented viewing distances',
  );

  for (const row of table.rows) {
    const label = (row[0] ?? '').replace(/[*`]/g, '').trim();
    const distanceMm = cellNumber(row[1]);
    const unit = unitProjectionMm(distanceMm);
    const regime = row[7] ?? '';
    const modality: PointerModality = /touch/i.test(regime)
      ? 'touch'
      : /gaze/i.test(regime)
        ? 'gaze'
        : 'indirect';

    const printed = [
      cellNumber(row[2]),
      cellNumber(row[3]),
      cellNumber(row[4]),
      cellNumber(row[5]),
      ...cellNumbers(row[6]),
    ];
    const targetMm = targetSizeMm(distanceMm, mdUnits, modality);
    const computed: number[] = [
      unit,
      visualSizeMm(distanceMm, baseUnits),
      visualSizeMm(distanceMm, bodyUnits),
      visualSizeMm(distanceMm, mdUnits),
      targetMm,
      targetMm / unit,
    ];

    // 1 u prints three decimals, millimetre columns two, and the unit equivalent of the target one.
    const precision = [3, 2, 2, 2, 2, 1];
    assert.equal(printed.length, computed.length, `${label}: six printed values`);
    assert.deepEqual(
      computed.map((value, index) => Number(value.toFixed(precision[index]))),
      printed,
      `${label} row of the projection table`,
    );

    if (modality === 'touch') {
      assert.ok(targetMm >= HAND_FLOOR_MM, `${label}: the anatomical floor governs a touching target`);
    }
  }

  // Reference desktop: 1 u = 0.259 mm prints as 0.2586 mm in the prose anchor.
  assert.equal(unitProjectionMm(REFERENCE_DISTANCE_MM).toFixed(4), '0.2586');
  assert.equal(targetSizeMm(250, 45, 'touch'), HAND_FLOOR_MM);
  assert.equal(targetSizeMm(250, 45, 'indirect'), 45 * unitProjectionMm(250));
  assert.equal(targetSizeMm(250, 45, 'indirect') < HAND_FLOOR_MM, true);
});

test('bibliography: the master equation sheet agrees with the core closed forms', () => {
  const markdown = readDoc('07-bindings/bibliography.md');
  for (const equation of [
    '1 + \\dfrac{M / 2^n}{s}',
    '\\dfrac{1}{n \\cdot 2^n}',
    '\\dfrac{M_p \\cdot S_0}{S_0 + 2 M_p}',
    'R\\left(1 - 2^{-1/3}\\right)',
    '100 + 300 \\cdot \\dfrac{d}{d + 4M}',
    'k = \\operatorname{clamp}\\!\\left(1,',
  ]) {
    assert.ok(markdown.includes(equation), `Master equation sheet must state ${equation}`);
  }
});

test('motion-and-kinematics: retargeting preserves position and velocity through the next RK4 step', () => {
  const options = { mass: 4 };
  const state = springStep({ x: 0, v: 0 }, 100, options, 50);
  assert.ok(state.v > 0);
  const target = -100;
  const handoff = springStep(state, target, options, 0);
  assertClose(handoff.x, state.x, 1e-12, 'position at retarget');
  assert.equal(handoff.v, state.v);

  // Closed-form critical response with the inherited velocity, not a fresh step from rest.
  const omega = 15;
  const y = state.x - target;
  const b = state.v + omega * y;
  for (const ms of [4, 50, 400]) {
    const t = ms / 1000;
    const decay = Math.exp(-omega * t);
    const next = springStep(handoff, target, options, ms);
    assertClose(next.x, target + (y + b * t) * decay, 1e-4, `position at ${ms}ms`);
    assertClose(next.v, (state.v - omega * b * t) * decay, 0.001, `velocity at ${ms}ms`);
  }
});

test('[MOTION-02] motion-and-kinematics: bounded cube-root mass, natural frequency, damping and 2% settle match', () => {
  const markdown = readDoc('03-physics/motion-and-kinematics.md');
  const table = findTable(markdown, 'Surface Class');
  assert.equal(table.rows.length, 5, 'Five surface classes');

  for (const row of table.rows) {
    const label = (row[0] ?? '').replace(/[*`]/g, '').trim();
    const areaMultiplier = cellNumber(row[1] ?? '');
    const printedMass = cellNumber(row[2] ?? '');
    const printedFrequency = cellNumber(row[3] ?? '');
    const printedDamping = cellNumber(row[4] ?? '');
    const printedSettle = cellNumber(row[5] ?? '');

    const mass = springMass(areaMultiplier * M * M);
    assertClose(mass, printedMass, 0.005, `${label} mass`);
    assertClose(
      springAngularFrequency(mass),
      printedFrequency,
      0.02,
      `${label} natural frequency`,
    );
    assertClose(
      springCriticalDamping(mass),
      printedDamping,
      0.06,
      `${label} critical damping`,
    );
    const settle = springSettleMs(mass);
    const q = (30 / Math.sqrt(mass)) * settle / 1000;
    assertClose((1 + q) * Math.exp(-q), 0.02, 1e-12, `${label} remaining distance`);
    assert.equal(Math.round(settle), printedSettle, `${label} 2% settle time`);
  }

  // Reference values from the same section: ω_ref = M/2, k_ref = 900, c_crit(M²) = 60 = M.
  assert.equal(SPRING.omegaRef, M / 2);
  assert.equal(SPRING.stiffnessRef, 900);
  assert.equal(springCriticalDamping(1), M);
  assert.ok(springSettleMs(SPRING.massMax) <= T_DOHERTY);

  // Clamp: [0.5, 4] keeps microscopic icons and full-canvas sheets inside the ceiling.
  assert.equal(springMass(0), SPRING.massMin);
  assert.equal(springMass(1e9), SPRING.massMax);
  assert.equal(springSettleMs(SPRING.massMin).toFixed(2), '137.51');
  assert.equal(springSettleMs(SPRING.massMax).toFixed(2), '388.93');

  // Tactile regime peak overshoot is 0.78%.
  const zeta = SPRING.tactile;
  const overshoot = Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
  assertClose(overshoot, 0.0078, 0.0002, 'tactile peak overshoot');
  assert.equal(springDamping(1, SPRING.structural), M);
});

test('[COLOR-04] color-and-perception: the brand ramp follows C(L) = min(Cref·sin(πL), Cmax_gamut)', () => {
  const brandSeeds = ['#9046cf', '#facc15', '#0f172a', '#bae6fd', '#ef4444', '#10b981'];

  for (const seed of brandSeeds) {
    const base = rgbToOklch(hexToRgb(seed));
    const sinBase = Math.sin(Math.PI * Math.min(0.95, Math.max(0.05, base.l)));
    const cRef = sinBase > 1e-6 ? base.c / sinBase : base.c;
    const preservesFiveHundred = base.l >= 0.49 && base.l <= 0.59;

    for (const stop of buildAccentScale(seed)) {
      // Stop 500 keeps the exact seed colour when it already sits inside the canonical mid-band.
      if (preservesFiveHundred && stop.step === 500) continue;
      const envelope = Math.min(cRef * Math.sin(Math.PI * stop.oklch.l), maxSrgbChroma(stop.oklch.l, stop.oklch.h));
      assertClose(stop.oklch.c, envelope, 1e-9, `${seed} stop ${stop.step} chroma envelope`);
    }
  }

  // Ramp bounds stay strictly inside the polarity grounds (0.955 light / 0.145 dark).
  const scale = buildAccentScale('#9046cf');
  assertClose(scale[0]!.oklch.l, 0.9, 1e-12, 'L100');
  assertClose(scale[8]!.oklch.l, 0.19, 1e-12, 'L900');
});
