import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ACCENT_FILL_BAND,
  ACCENT_FILL_LOCK_STEP,
  APCA_THRESHOLDS,
  ON_ACCENT_CANDIDATES,
  ROOT_COLORS,
  SURFACE_COLORS,
  apcaContrast,
  maxSrgbChroma,
  buildAccentScale,
  chooseOnAccent,
  hexToRgb,
  lockAccentFill,
  oklchToHex,
  resolveAccentTokens,
  rgbToOklch,
} from '../src/index.ts';
import type { AccentStop } from '../src/index.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(testDir, '../../../docs');

function readDoc(relativePath: string): string {
  return readFileSync(resolve(docsRoot, relativePath), 'utf8');
}

/** One row of the `color-and-perception.md` ink table, e.g. "Primary body and headings". */
function inkRow(role: string): string {
  const row = readDoc('03-physics/color-and-perception.md')
    .split('\n')
    .find((line) => line.includes(role));
  assert.ok(row, `color-and-perception.md must keep the "${role}" ink row`);
  return row;
}

/**
 * Every APCA `>= N` figure of an ink table row, in the order the row lists them. The document is
 * the source of truth for these floors, so no threshold is written into this file.
 * `Primary body and headings` → [75, 90]; `Focus contours and active edges` → [48, 58, 60].
 */
function readInkThresholds(role: string): number[] {
  const row = inkRow(role);
  const thresholds = [...row.matchAll(/`>=\s*(\d+)`/g)].map((match) => Number(match[1]));
  assert.ok(thresholds.length >= 1, `Could not parse an APCA floor from: ${row}`);
  return thresholds;
}

/** The canonical mid-band `[0.49, 0.59]` of the brand synthesis section. */
function readBand(): { min: number; max: number } {
  const line = readDoc('03-physics/color-and-perception.md')
    .split('\n')
    .find((candidate) => candidate.includes('canonical mid-band'));
  assert.ok(line, 'color-and-perception.md must keep the canonical mid-band sentence');

  const band = line.match(/\[([\d.]+),\s*([\d.]+)\]/);
  assert.ok(band, `Could not parse the canonical mid-band from: ${line}`);
  return { min: Number(band[1]), max: Number(band[2]) };
}

/**
 * Brand seeds whose 500 stop sits at the very top of the canonical mid-band, where a light ink is
 * the best candidate yet still short of the primary floor (measured before the lock: 70.72 /
 * 71.48 / 71.81 / 73.66 / 73.64). `#00964c` is the green seed of the accent analysis; the other
 * four are OKLCH L = 0.59 at maximum sRGB chroma in the turquoise / cyan / blue / yellow hue
 * families (hue 190 / 210 / 255 / 95).
 */
const BAND_TOP_SEEDS = ['#00964c', '#00908b', '#008d9f', '#007aec', '#947b00'] as const;

function fillOf(scale: readonly AccentStop[]): AccentStop {
  const stop = scale.find((candidate) => candidate.step === 500);
  assert.ok(stop, 'the accent ramp must carry a 500 stop');
  return stop;
}

/** |APCA Lc| of a text ink on a fill. */
function pairLc(inkHex: string, fillHex: string): number {
  return Math.abs(apcaContrast(inkHex, fillHex));
}

/** The same fill the lock would build after `steps` 0.005-lightness steps from `stop`. */
function steppedFill(stop: AccentStop, steps: number): AccentStop {
  const oklch = { l: stop.oklch.l - steps * ACCENT_FILL_LOCK_STEP, c: stop.oklch.c, h: stop.oklch.h };
  return { step: 500, oklch, hex: oklchToHex(oklch) };
}

test('primary ink floor and canonical mid-band are read out of color-and-perception.md', () => {
  const [primaryFloor, primaryPreferred] = readInkThresholds('Primary body and headings');
  assert.equal(primaryFloor, 75, 'documented primary body-copy floor');
  assert.equal(primaryPreferred, 90, 'documented primary preferred target');
  assert.equal(APCA_THRESHOLDS.primary, primaryFloor, 'APCA_THRESHOLDS.primary tracks the document');

  const band = readBand();
  assert.equal(band.min, 0.49, 'documented mid-band floor');
  assert.equal(band.max, 0.59, 'documented mid-band ceiling');
  assert.deepEqual(
    { min: ACCENT_FILL_BAND.min, max: ACCENT_FILL_BAND.max },
    band,
    'ACCENT_FILL_BAND tracks the document',
  );
  assert.ok(
    ACCENT_FILL_LOCK_STEP > 0 && ACCENT_FILL_LOCK_STEP <= 0.005,
    `the fill lock must step by at most 0.005, got ${ACCENT_FILL_LOCK_STEP}`,
  );
});

test('the default brand accent (#9046cf) keeps its ramp, its fill and its 81 |Lc| pair untouched', () => {
  const tokens = resolveAccentTokens(ROOT_COLORS.accent);
  const pristine = buildAccentScale(ROOT_COLORS.accent);

  assert.equal(tokens.baseHex, ROOT_COLORS.accent, '--accent stays the brand colour');
  assert.deepEqual(
    tokens.scale.map((stop) => stop.hex),
    pristine.map((stop) => stop.hex),
    'the default ramp is emitted unchanged',
  );
  assert.equal(fillOf(tokens.scale).hex, ROOT_COLORS.accent, 'stop 500 stays exactly #9046cf');
  assert.equal(lockAccentFill(fillOf(pristine)).steps, 0, 'a passing fill spends no lightness step');

  const primaryFloor = readInkThresholds('Primary body and headings')[0];
  const lc = pairLc(tokens.onAccent, tokens.baseHex);
  assert.ok(lc >= primaryFloor, `default brand pair must clear ${primaryFloor}, got ${lc.toFixed(2)}`);
  assert.ok(
    Math.abs(lc - 81.06) <= 0.01,
    `default brand pair regressed: expected 81.06, got ${lc.toFixed(2)}`,
  );
});

test('band-top light seeds clear the primary floor on the emitted fill, and that fill stays in the band', () => {
  const primaryFloor = readInkThresholds('Primary body and headings')[0];
  const band = readBand();

  for (const seed of BAND_TOP_SEEDS) {
    const seedL = rgbToOklch(hexToRgb(seed)).l;
    assert.ok(
      seedL >= band.max - 0.01 && seedL <= band.max,
      `${seed} must sit at the top of the band (L=${seedL.toFixed(4)})`,
    );

    const tokens = resolveAccentTokens(seed);
    const fill = fillOf(tokens.scale);
    const fillL = rgbToOklch(hexToRgb(fill.hex)).l;

    // The failure this gate removes: on the seed itself the best candidate ink is short of the floor.
    const preLockLc = pairLc(chooseOnAccent(seed, primaryFloor), seed);
    assert.ok(
      preLockLc < primaryFloor,
      `${seed} must reproduce the under-threshold pair, got ${preLockLc.toFixed(2)}`,
    );

    // After the lock the emitted pair is the emitted fill plus its ink.
    assert.equal(tokens.baseHex, fill.hex, `${seed} must publish the locked fill as --accent`);
    assert.ok(
      (ON_ACCENT_CANDIDATES as readonly string[]).includes(tokens.onAccent),
      `${seed} on-accent ${tokens.onAccent} must come from the documented candidate set`,
    );

    const lc = pairLc(tokens.onAccent, fill.hex);
    assert.ok(
      lc >= primaryFloor,
      `${seed} pair ${tokens.onAccent} on ${fill.hex} is |Lc| ${lc.toFixed(2)} < ${primaryFloor}`,
    );
    assert.ok(
      pairLc(tokens.onAccent, tokens.baseHex) >= primaryFloor,
      `${seed} published pair must clear ${primaryFloor}`,
    );

    // The fill never leaves the canonical mid-band, and it only ever moves darker.
    assert.ok(
      fillL >= band.min - 1e-9 && fillL <= band.max + 1e-9,
      `${seed} locked fill L=${fillL.toFixed(4)} must stay inside [${band.min}, ${band.max}]`,
    );
    assert.ok(fill.oklch.l <= seedL + 1e-9, `${seed} locked fill must not get lighter`);
  }
});

test('the 500 stop is darkened by ≤0.005 steps until the floor holds, and stops at the first passing step', () => {
  const primaryFloor = readInkThresholds('Primary body and headings')[0];

  for (const seed of BAND_TOP_SEEDS) {
    const seedStop = fillOf(buildAccentScale(seed));
    const tokens = resolveAccentTokens(seed);
    const locked = fillOf(tokens.scale);

    const steps = Math.round((seedStop.oklch.l - locked.oklch.l) / ACCENT_FILL_LOCK_STEP);
    assert.ok(steps >= 1, `${seed} must spend at least one step, got ${steps}`);
    assert.ok(
      Math.abs(seedStop.oklch.l - steps * ACCENT_FILL_LOCK_STEP - locked.oklch.l) <= 1e-12,
      `${seed} locked L=${locked.oklch.l} is not a whole ${ACCENT_FILL_LOCK_STEP} step from ${seedStop.oklch.l}`,
    );
    // The lock follows the seed's own chroma envelope C(L) = C_ref·sin(πL), so chroma moves with
    // lightness instead of being frozen at the seed's value.
    const envelopeRef = seedStop.oklch.c / Math.sin(Math.PI * seedStop.oklch.l);
    const expectedChroma = envelopeRef * Math.sin(Math.PI * locked.oklch.l);
    assert.ok(
      Math.abs(locked.oklch.c - Math.min(expectedChroma, maxSrgbChroma(locked.oklch.l, seedStop.oklch.h))) < 1e-9,
      `${seed} lock must follow the seed's chroma envelope`,
    );
    assert.equal(locked.oklch.h, seedStop.oklch.h, `${seed} lock must keep the seed hue`);

    // The returned ramp carries the corrected fill, reproducible from the seed ramp alone.
    assert.equal(
      locked.hex,
      steppedFill(seedStop, steps).hex,
      `${seed} returned ramp must carry the corrected fill`,
    );

    // Minimality: every shorter step still misses the floor.
    for (let shorter = 0; shorter < steps; shorter++) {
      const candidate = steppedFill(seedStop, shorter);
      const lc = pairLc(chooseOnAccent(candidate.hex, primaryFloor), candidate.hex);
      assert.ok(
        lc < primaryFloor,
        `${seed} stopped late: ${shorter} step(s) already gives |Lc| ${lc.toFixed(2)} >= ${primaryFloor}`,
      );
    }

    // And the ink is solved against the corrected fill, not the seed.
    assert.equal(
      tokens.onAccent,
      chooseOnAccent(locked.hex, primaryFloor),
      `${seed} on-accent must be solved against the corrected fill`,
    );
  }
});

test('--accent-focus keeps its 48/58 floors and does not inherit the 500 stop lock', () => {
  const [darkFloor, lightFloor] = readInkThresholds('Focus contours and active edges');
  assert.equal(darkFloor, 48, 'documented dark-polarity focus floor');
  assert.equal(lightFloor, 58, 'documented light-polarity focus floor');
  assert.equal(APCA_THRESHOLDS.focusDark, darkFloor, 'APCA_THRESHOLDS.focusDark tracks the document');
  assert.equal(APCA_THRESHOLDS.focusLight, lightFloor, 'APCA_THRESHOLDS.focusLight tracks the document');

  for (const seed of BAND_TOP_SEEDS) {
    const tokens = resolveAccentTokens(seed);
    const darkFocusLc = pairLc(tokens.darkFocus, SURFACE_COLORS.dark[3]);
    const lightFocusLc = pairLc(tokens.lightFocus, SURFACE_COLORS.light[3]);

    assert.ok(
      darkFocusLc >= darkFloor,
      `${seed} darkFocus ${tokens.darkFocus} |Lc| ${darkFocusLc.toFixed(2)} < ${darkFloor}`,
    );
    assert.ok(
      lightFocusLc >= lightFloor,
      `${seed} lightFocus ${tokens.lightFocus} |Lc| ${lightFocusLc.toFixed(2)} < ${lightFloor}`,
    );

    // Focus walks 300→200→100 (dark) and 600→700→800→900 (light); none of those is stop 500,
    // so the fill lock must leave them exactly where the ramp put them.
    const pristine = buildAccentScale(seed);
    for (const step of [100, 200, 300, 600, 700, 800, 900] as const) {
      assert.equal(
        tokens.scale.find((stop) => stop.step === step)!.hex,
        pristine.find((stop) => stop.step === step)!.hex,
        `${seed} stop ${step} must be untouched by the fill lock`,
      );
    }
  }
});
