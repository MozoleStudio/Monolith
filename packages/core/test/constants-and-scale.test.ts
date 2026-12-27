import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BODY_GROWTH_RATIO,
  CONTROL_HEIGHTS,
  FOURTH_ROOT_GAMMA,
  GAMMA,
  K_SUPERELLIPSE,
  LAYOUT_LIMITS,
  M,
  MIN_LABEL_PX,
  N,
  ROW_HEIGHTS,
  SQRT_GAMMA,
  TOUCH_MIN_PX,
  bodySize,
  computeBentoColumns,
  fluidProgress,
  layoutLevels,
  layoutSteps,
  letterSpacingEm,
  lineBox,
  lineHeight,
  negativeScaleRatio,
  profileCap,
  rowHeight,
  scaleRatio,
  spacingScale,
  stepSize,
  typographyStep,
} from '../src/index.ts';

function assertClose(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test('Root constants and profile caps match constants-and-density specification', () => {
  assert.equal(M, 60);
  assert.equal(N, 3);
  assertClose(K_SUPERELLIPSE, Math.log2(3), 1e-12, 'k = log2(3)');
  assertClose(K_SUPERELLIPSE, 1.58496, 0.00001, 'k rounded');
  assertClose(GAMMA, (2 - Math.SQRT2) / (2 - Math.pow(2, 2 / 3)), 1e-12, 'gamma formula');
  assertClose(GAMMA, 1.41975, 0.00001, 'gamma rounded');
  assertClose(SQRT_GAMMA, Math.sqrt(GAMMA), 1e-12, 'sqrt(gamma)');
  assertClose(FOURTH_ROOT_GAMMA, Math.pow(GAMMA, 0.25), 1e-12, 'gamma^(1/4)');
  assert.equal(BODY_GROWTH_RATIO, 0.125);
  assert.equal(profileCap('editorial'), 60);
  assert.equal(profileCap('dense'), 20);
});

test('Fluid cube-root viewport progress t(W) clamps at 360px and 1440px', () => {
  assert.equal(fluidProgress(0), 0);
  assert.equal(fluidProgress(200), 0);
  assert.equal(fluidProgress(360), 0);
  assert.equal(fluidProgress(1440), 1);
  assert.equal(fluidProgress(2560), 1);

  const expected720 = (Math.cbrt(720) - Math.cbrt(360)) / (Math.cbrt(1440) - Math.cbrt(360));
  assertClose(fluidProgress(720), expected720, 1e-12, 't(720)');
  // Cube root rises faster below midpoint than linear interpolation
  assert.ok(fluidProgress(720) > (720 - 360) / (1440 - 360));
});

test('Fluid typographic ladder matches typography.md table across Editorial and Dense', () => {
  const tableCases: Array<{
    step: number;
    ed360: number;
    ed1440: number;
    dense360: number;
    dense1440: number;
  }> = [
    { step: -1, ed360: 12.59, ed1440: 14.16, dense360: 12.0, dense1440: 12.97 },
    { step: 0, ed360: 15.0, ed1440: 16.88, dense360: 12.59, dense1440: 14.16 },
    { step: 1, ed360: 17.87, ed1440: 23.96, dense360: 13.74, dense1440: 16.88 },
    { step: 2, ed360: 21.3, ed1440: 34.01, dense360: 15.0, dense1440: 20.11 },
    { step: 3, ed360: 25.38, ed1440: 48.29, dense360: 16.37, dense1440: 23.96 },
    { step: 4, ed360: 30.24, ed1440: 68.56, dense360: 17.87, dense1440: 28.55 },
    { step: 5, ed360: 36.03, ed1440: 97.34, dense360: 19.51, dense1440: 34.01 },
  ];

  for (const row of tableCases) {
    const clamp = row.step < 0;
    assertClose(
      typographyStep(row.step, 360, 'editorial', clamp).fontSizePx,
      row.ed360,
      0.02,
      `Editorial 360 step ${row.step}`,
    );
    assertClose(
      typographyStep(row.step, 1440, 'editorial', clamp).fontSizePx,
      row.ed1440,
      0.02,
      `Editorial 1440 step ${row.step}`,
    );
    assertClose(
      typographyStep(row.step, 360, 'dense', clamp).fontSizePx,
      row.dense360,
      0.02,
      `Dense 360 step ${row.step}`,
    );
    assertClose(
      typographyStep(row.step, 1440, 'dense', clamp).fontSizePx,
      row.dense1440,
      0.02,
      `Dense 1440 step ${row.step}`,
    );
  }

  assertClose(bodySize(0, 'editorial'), 15, 1e-6, 'Editorial B(0)');
  assertClose(bodySize(1, 'editorial'), 16.875, 1e-6, 'Editorial B(1)');
  assertClose(bodySize(0, 'dense'), 15 / SQRT_GAMMA, 1e-6, 'Dense B(0) = B_ed(0)/√γ');
  assertClose(bodySize(1, 'dense'), 16.875 / SQRT_GAMMA, 1e-6, 'Dense B(1) = B_ed(1)/√γ');

  assertClose(scaleRatio(0, 'editorial'), SQRT_GAMMA, 1e-6, 'Editorial r(0)');
  assertClose(scaleRatio(1, 'editorial'), GAMMA, 1e-6, 'Editorial r(1)');
  assertClose(scaleRatio(0, 'dense'), FOURTH_ROOT_GAMMA, 1e-6, 'Dense r(0)');
  assertClose(scaleRatio(1, 'dense'), SQRT_GAMMA, 1e-6, 'Dense r(1)');
});

test('Negative steps preserve monotonicity and enforce 12px MIN_LABEL_PX floor', () => {
  assert.equal(MIN_LABEL_PX, 12);
  assert.equal(negativeScaleRatio('editorial'), SQRT_GAMMA);
  assert.equal(negativeScaleRatio('dense'), FOURTH_ROOT_GAMMA);

  for (const step of [-1, -2]) {
    // The ladder clamps negative steps at M/5, so growth is non-decreasing: once the floor
    // binds, a wider container can no longer shrink the label.
    assert.ok(stepSize(step, 1, 'editorial') >= stepSize(step, 0, 'editorial'));
    assert.ok(stepSize(step, 1, 'dense') >= stepSize(step, 0, 'dense'));
    assert.ok(stepSize(step, 0, 'editorial') >= MIN_LABEL_PX);
    assert.ok(stepSize(step, 0, 'dense') >= MIN_LABEL_PX);
    assert.ok(typographyStep(step, 360, 'dense', true).fontSizePx >= MIN_LABEL_PX);
    assert.ok(typographyStep(step, 360, 'editorial', true).fontSizePx >= MIN_LABEL_PX);
  }

  // The floor lives inside the law, not in an optional clamp at the call site.
  assert.equal(stepSize(-2, 0, 'dense'), MIN_LABEL_PX);
  assert.equal(stepSize(-2, 0, 'editorial'), MIN_LABEL_PX);
});

test('Inverse typographic continuity tightens lineHeight and letterSpacing as size grows', () => {
  const continuityCases: Array<[number, number, number]> = [
    [12, 1.625, 0.0104],
    [15, 1.5, 0.0],
    [24, 1.313, -0.0156],
    [48, 1.156, -0.0286],
    [72, 1.104, -0.033],
  ];

  for (const [s, expectedLh, expectedLs] of continuityCases) {
    assertClose(lineHeight(s), expectedLh, 0.001, `lineHeight(${s})`);
    assertClose(letterSpacingEm(s), expectedLs, 0.0001, `letterSpacingEm(${s})`);
  }

  // Line box law: s + M/2^n (15 → 22.50 exact at the body size).
  assertClose(lineBox(15), 22.5, 1e-12, 'lineBox(15) = 22.50');
  assertClose(lineBox(12), 19.5, 1e-12, 'lineBox(12) = 19.50');
});

test('Viewport-independent ergonomic CONTROL_HEIGHTS, spacing steps, and LAYOUT_LIMITS match spec', () => {
  assert.deepEqual(CONTROL_HEIGHTS.editorial, {
    xs: 20,
    chip: 30,
    row: 36,
    sm: 40,
    md: 45,
    lg: 48,
  });
  assert.deepEqual(CONTROL_HEIGHTS.dense, {
    xs: 20,
    chip: 24,
    row: 24,
    sm: 24,
    md: 30,
    lg: 36,
  });

  const ed1440 = spacingScale(1440, 'editorial');
  const edSteps1440 = layoutSteps(1440, 'editorial');
  const edRhythm1440 = edSteps1440.block;
  assertClose(ed1440.gap, edSteps1440.sibling, 1e-9, 'Editorial gap = sibling (matches CSS --grid-gap)');
  assertClose(ed1440.gutter, stepSize(3, 1, 'editorial'), 1e-9, 'Editorial gutter step +3');
  assertClose(ed1440.section, Math.min(stepSize(6, 1, 'editorial'), 5 * edRhythm1440), 1e-9, 'Editorial section capped at 5 * rhythm');

  const dense1440 = spacingScale(1440, 'dense');
  const dnSteps1440 = layoutSteps(1440, 'dense');
  assertClose(dense1440.gap, dnSteps1440.sibling, 1e-9, 'Dense gap = sibling (matches CSS --grid-gap)');
  assertClose(dense1440.gutter, dnSteps1440.block * scaleRatio(1, 'dense'), 1e-9, 'Dense gutter = rhythm * r');
  assertClose(
    dense1440.section,
    Math.min(dnSteps1440.block * Math.pow(scaleRatio(1, 'dense'), 3), 3 * dnSteps1440.block),
    1e-9,
    'Dense section = min(rhythm * r^3, 3 * rhythm)',
  );

  // Strict 10-step monotonicity and Level_1 < Level_2 < Level_3 < Level_4 across both profiles
  for (const density of ['editorial', 'dense'] as const) {
    for (const width of [360, 900, 1440]) {
      const s = layoutSteps(width, density);
      assert.ok(
        s.hairline < s.inline &&
          s.inline < s.micro &&
          s.micro < s.tight &&
          s.tight < s.snug &&
          s.snug < s.sibling &&
          s.sibling < s.loose &&
          s.loose < s.block &&
          s.block < s.gutter &&
          s.gutter < s.section,
        `Non-monotone 10-step ladder for ${density} @ ${width}px`,
      );
      const lvl = layoutLevels(width, density);
      assert.ok(
        lvl.level1 < lvl.level2 && lvl.level2 < lvl.level3 && lvl.level3 < lvl.level4,
        `Non-monotone grouping levels for ${density} @ ${width}px`,
      );
    }
  }

  assert.equal(TOUCH_MIN_PX, 44);
  assert.equal(rowHeight('editorial'), 36);
  assert.equal(rowHeight('dense'), 24);
  assert.deepEqual(ROW_HEIGHTS, { editorial: 36, dense: 24 });

  assert.equal(LAYOUT_LIMITS.editorialCardMinCh, 26);
  assert.equal(LAYOUT_LIMITS.denseCardMinCh, 22);
  // composition-and-grids.md derives `cardMin` from characters only: no pixel minimum may return.
  assert.equal(Object.hasOwn(LAYOUT_LIMITS, 'editorialCardMinPx'), false);
  assert.equal(Object.hasOwn(LAYOUT_LIMITS, 'denseCardMinPx'), false);
  assert.equal(LAYOUT_LIMITS.measureMinCh, 60);
  assert.equal(LAYOUT_LIMITS.measureMaxCh, 72);
  assert.equal(LAYOUT_LIMITS.regionMaxCh, 132);
  assert.equal(LAYOUT_LIMITS.maxGridColumns, 4);
  assertClose(LAYOUT_LIMITS.asymmetricMainFlex, GAMMA, 1e-9, 'asymmetric ratio');
  assert.equal(LAYOUT_LIMITS.asymmetricMainMinCh, 38);
  assert.equal(LAYOUT_LIMITS.asymmetricSideMinCh, 28);

  assert.equal(computeBentoColumns(309, 246, 18, 4), 1);
  assert.equal(computeBentoColumns(520, 246, 18, 4), 2);
  assert.equal(computeBentoColumns(1200, 246, 18, 4), 4);
});
