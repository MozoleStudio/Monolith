import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APCA_THRESHOLDS,
  ROOT_COLORS,
  SURFACE_COLORS,
  WCAG_THRESHOLDS,
  apcaContrast,
  buildAccentScale,
  resolveAccentTokens,
  wcagContrast,
} from '../src/index.ts';

test('preserves bright yellow (#facc15) and monochrome (#0a0a0a, #fafafa) brand seeds when |Lc| >= 75', () => {
  const cases = [
    { seed: '#facc15', expectedInk: ROOT_COLORS.dark },
    { seed: '#0a0a0a', expectedInk: ROOT_COLORS.light },
    { seed: '#fafafa', expectedInk: ROOT_COLORS.dark },
  ] as const;

  for (const { seed, expectedInk } of cases) {
    const scale = buildAccentScale(seed);
    const stop500 = scale.find((s) => s.step === 500)!;
    const tokens = resolveAccentTokens(seed);

    assert.equal(stop500.hex, seed, `${seed}: stop 500 must preserve brand seed color`);
    assert.equal(tokens.baseHex, seed, `${seed}: --accent must preserve brand seed color`);
    assert.equal(tokens.onAccent, expectedInk, `${seed}: --on-accent must select ${expectedInk}`);

    const lc = Math.abs(apcaContrast(tokens.onAccent, tokens.baseHex));
    assert.ok(lc >= APCA_THRESHOLDS.primary, `${seed}: |Lc|=${lc.toFixed(2)} must be >= 75`);

    const darkFocusLc = Math.abs(apcaContrast(tokens.darkFocus, SURFACE_COLORS.dark[3]));
    const lightFocusLc = Math.abs(apcaContrast(tokens.lightFocus, SURFACE_COLORS.light[3]));
    assert.ok(darkFocusLc >= APCA_THRESHOLDS.focusDark, `${seed}: darkFocus |Lc|=${darkFocusLc.toFixed(2)} < 48`);
    assert.ok(lightFocusLc >= APCA_THRESHOLDS.focusLight, `${seed}: lightFocus |Lc|=${lightFocusLc.toFixed(2)} < 58`);

    const darkIndLc = Math.abs(apcaContrast(tokens.darkIndicator, SURFACE_COLORS.dark[3]));
    const lightIndLc = Math.abs(apcaContrast(tokens.lightIndicator, SURFACE_COLORS.light[3]));
    const darkIndWcag = wcagContrast(tokens.darkIndicator, SURFACE_COLORS.dark[3]);
    const lightIndWcag = wcagContrast(tokens.lightIndicator, SURFACE_COLORS.light[3]);
    assert.ok(darkIndLc >= APCA_THRESHOLDS.borderControl, `${seed}: darkIndicator |Lc|=${darkIndLc.toFixed(2)} < 30`);
    assert.ok(lightIndLc >= APCA_THRESHOLDS.borderControl, `${seed}: lightIndicator |Lc|=${lightIndLc.toFixed(2)} < 30`);
    assert.ok(darkIndWcag >= WCAG_THRESHOLDS.nonTextAA, `${seed}: darkIndicator WCAG=${darkIndWcag.toFixed(2)} < 3.0`);
    assert.ok(lightIndWcag >= WCAG_THRESHOLDS.nonTextAA, `${seed}: lightIndicator WCAG=${lightIndWcag.toFixed(2)} < 3.0`);
  }
});

test('preserves mid-band lock for #9046cf and band-top #00964c and falls back safely for low-contrast out-of-band seeds', () => {
  const defaultBrand = resolveAccentTokens(ROOT_COLORS.accent);
  assert.equal(defaultBrand.baseHex, '#9046cf');
  assert.ok(Math.abs(apcaContrast(defaultBrand.onAccent, defaultBrand.baseHex)) >= 75);

  const greenBandTop = resolveAccentTokens('#00964c');
  assert.notEqual(greenBandTop.baseHex, '#00964c', 'mid-band #00964c must still darken inside [0.49, 0.59] to pass 75 Lc');
  assert.ok(Math.abs(apcaContrast(greenBandTop.onAccent, greenBandTop.baseHex)) >= 75);

  // Out-of-band mid-gray (#999999, L ≈ 0.68) where neither dark nor light ink hits 75 Lc
  const gray = resolveAccentTokens('#999999');
  assert.ok(
    Math.abs(apcaContrast(gray.onAccent, gray.baseHex)) >= APCA_THRESHOLDS.primary,
    `Fallback out-of-band #999999 must still clear 75 Lc on emitted fill ${gray.baseHex}`,
  );
});
