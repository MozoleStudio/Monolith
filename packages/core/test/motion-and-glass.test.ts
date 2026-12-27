import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EASE_C2_CSS,
  EASE_N3_CSS,
  ELEVATION_Z,
  GLASS_CONFIG,
  M,
  MOTION_DURATIONS,
  PRISM_REFRACTION,
  STATIC_MENISCUS_MAP_96,
  Z_INDEX,
  buildCubicMeniscusMapUri,
  cubicNorm,
  elevationShadow,
  formatElevationCss,
  meniscusIntensity,
  motionDurationMs,
  rubberBand,
  staggerMs,
} from '../src/index.ts';

function assertClose(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test('Hyperbolic motion durations, stagger cap, and Z_INDEX contract match motion-and-kinematics.md', () => {
  assert.equal(MOTION_DURATIONS.micro, 100);
  assert.equal(MOTION_DURATIONS.sm, 160);
  assert.equal(MOTION_DURATIONS.md, 250);
  assert.equal(MOTION_DURATIONS.lg, 325);
  assert.equal(MOTION_DURATIONS.cap, 400);

  assert.equal(motionDurationMs(0), 100);
  assert.equal(motionDurationMs(M), 160);
  assert.equal(motionDurationMs(4 * M), 250);
  assert.equal(motionDurationMs(12 * M), 325);
  assert.ok(motionDurationMs(10_000_000) < 400);

  assert.equal(staggerMs(100), 20);
  assert.equal(staggerMs(250), 50);
  assert.equal(staggerMs(325), 60);

  assert.deepEqual(Z_INDEX, {
    sticky: 10,
    header: 20,
    drawer: 30,
    modal: 40,
    toast: 50,
  });
});

test('Easing curves: n=3 ease-out and C2 minimum-jerk smootherstep with zero boundary velocity & acceleration', async () => {
  const { easeC2, easeN3 } = await import('../src/index.ts');
  assert.equal(EASE_N3_CSS, 'cubic-bezier(0.3333, 1, 0.6667, 1)');
  assert.ok(EASE_C2_CSS.startsWith('linear('));
  assert.equal(EASE_C2_CSS.split(',').length, 21);

  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    assertClose(easeN3(t), 1 - Math.pow(1 - t, 3), 1e-12, `easeN3(${t})`);
  }

  // Numerical first & second derivatives at t = 0 and t = 1 must vanish as h -> 0 (C2 continuity)
  const eps = 1e-5;
  const f0 = easeC2(0);
  const fEps = easeC2(eps);
  const f2Eps = easeC2(2 * eps);
  const v0 = (fEps - f0) / eps;
  const a0 = (f2Eps - 2 * fEps + f0) / (eps * eps);
  assertClose(v0, 0, 1e-8, 'C2 start velocity');
  assertClose(a0, 0, 1e-3, 'C2 start acceleration');

  const f1 = easeC2(1);
  const f1mEps = easeC2(1 - eps);
  const f1m2Eps = easeC2(1 - 2 * eps);
  const v1 = (f1 - f1mEps) / eps;
  const a1 = (f1 - 2 * f1mEps + f1m2Eps) / (eps * eps);
  assertClose(v1, 0, 1e-8, 'C2 end velocity');
  assertClose(a1, 0, 1e-3, 'C2 end acceleration');
});

test('easeN3, easeC2, and rubberBand overscroll physics match motion.md', async () => {
  const { easeN3, easeC2 } = await import('../src/index.ts');
  assert.equal(easeN3(0), 0);
  assert.equal(easeN3(1), 1);
  assertClose(easeN3(0.5), 0.875, 1e-9, 'easeN3(0.5) = 1 - 0.5^3');

  assert.equal(easeC2(0), 0);
  assert.equal(easeC2(0.5), 0.5);
  assert.equal(easeC2(1), 1);

  assert.equal(rubberBand(0), 0);
  assert.equal(rubberBand(120), 60);
  assert.equal(rubberBand(-120), -60);
  assert.ok(rubberBand(10_000) < 120);
  assert.ok(rubberBand(-10_000) > -120);
});

test('Four-level elevation shadows and dark top rim highlight match materials-and-elevation.md', () => {
  assert.deepEqual(ELEVATION_Z, { 1: 5, 2: 10, 3: 20, 4: 40 });

  // Octave series: y_key = z/2, b_key = (n/2)z, α_key = 2⁻²/(1 + z/(M/2)),
  // b_con = 1 + z/4, α_con = 2⁻ⁿ/(1 + z/(M/4)).
  const expected: Array<[1 | 2 | 3 | 4, number, number, number, number, number]> = [
    [1, 2.5, 7.5, 0.214, 2.25, 0.094],
    [2, 5, 15, 0.188, 3.5, 0.075],
    [3, 10, 30, 0.15, 6, 0.054],
    [4, 20, 60, 0.107, 11, 0.034],
  ];

  for (const [level, keyY, keyBlur, keyAlpha, contactBlur, contactAlpha] of expected) {
    const s = elevationShadow(level);
    assert.equal(s.keyY, keyY, `L${level} keyY`);
    assert.equal(s.keyBlur, keyBlur, `L${level} keyBlur`);
    assertClose(s.keyAlpha, keyAlpha, 0.005, `L${level} keyAlpha`);
    assert.equal(s.contactBlur, contactBlur, `L${level} contactBlur`);
    assertClose(s.contactAlpha, contactAlpha, 0.005, `L${level} contactAlpha`);
  }

  assert.ok(formatElevationCss(2, 'dark').includes('inset 0 1px 0 rgba(244, 241, 234, 0.08)'));
  assert.equal(formatElevationCss(2, 'light').includes('inset 0 1px 0'), false);
});

test('[WEB-02] Two-tier meniscus glass config and 96x96 static BMP meniscus map keep center flat', () => {
  // ρ0 = 2(1 - 2^(-1/n)) — the flat optical core of the cubic meniscus.
  assertClose(GLASS_CONFIG.meniscusThreshold, 0.4126, 1e-5, 'meniscus flat core');
  assert.equal(GLASS_CONFIG.displacementScalePx, 20);
  assert.equal(GLASS_CONFIG.preBlurPx, 1.6);
  assert.equal(GLASS_CONFIG.clearBlurPx, 2);
  assert.equal(GLASS_CONFIG.fallbackClearBlurPx, 8);
  assert.equal(GLASS_CONFIG.frostedPreBlurPx, 6);
  assert.equal(GLASS_CONFIG.frostedPostBlurPx, 2);
  assert.equal(GLASS_CONFIG.fallbackFrostedBlurPx, 12);
  assert.equal(GLASS_CONFIG.frostedDarkAlpha, 44);
  assert.equal(GLASS_CONFIG.frostedLightAlpha, 54);
  assert.equal(GLASS_CONFIG.maxActiveFrostedPerStack, 1);

  assert.equal(cubicNorm(0, 0), 0);
  assert.equal(meniscusIntensity(0.2, 0.2), 0);
  assert.ok(meniscusIntensity(0.95, 0.1) > 0.9);
  assert.equal(PRISM_REFRACTION.mapUri, STATIC_MENISCUS_MAP_96);

  // Validate BMP binary structure and neutral center displacement
  const uri = buildCubicMeniscusMapUri(96);
  assert.equal(uri, STATIC_MENISCUS_MAP_96);
  assert.ok(uri.startsWith('data:image/bmp;base64,'));
  const bytes = Buffer.from(uri.slice('data:image/bmp;base64,'.length), 'base64');
  assert.equal(bytes[0], 0x42); // 'B'
  assert.equal(bytes[1], 0x4d); // 'M'
  assert.equal(bytes.readUInt32LE(2), 54 + 96 * 3 * 96);
  assert.equal(bytes.readInt32LE(18), 96);
  assert.equal(bytes.readInt32LE(22), -96);
  assert.equal(bytes.readUInt16LE(28), 24);

  // Center pixel (48, 48): rho ~ 0 <= ρ0 => neutral (128, 128, 128)
  const stride = 96 * 3;
  const centerOffset = 54 + 48 * stride + 48 * 3;
  assert.deepEqual(
    [bytes[centerOffset], bytes[centerOffset + 1], bytes[centerOffset + 2]],
    [128, 128, 128],
  );

  // Edge pixel (95, 48): positive X edge refracts inward => R (dx) shifts away from 128
  const edgeOffset = 54 + 48 * stride + 95 * 3;
  assert.notEqual(bytes[edgeOffset + 2], 128);
});
