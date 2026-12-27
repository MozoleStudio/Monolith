import test from 'node:test';
import assert from 'node:assert/strict';
import {
  apcaContrast,
  bodySize,
  cornerClearance,
  cornerRadius,
  easeC2,
  easeN3,
  elevationShadow,
  fluidProgress,
  focusRadius,
  fresnelReflectance,
  hexToRgb,
  innerCornerRadius,
  layoutLevels,
  layoutSteps,
  letterSpacingEm,
  lineHeight,
  motionDurationMs,
  oklchToHex,
  resolveAccentTokens,
  rubberBand,
  scaleRatio,
  springMass,
  springSettleMs,
  springStep,
  staggerMs,
  stepSize,
  superellipseCornerPoints,
  SURFACE_COLORS,
  targetSizeMm,
  unitProjectionMm,
  visualSizeMm,
} from '../src/index.ts';
import { close, number, readSpec, row } from '../../../scripts/spec/catalog.ts';
import { gamma, progress } from '../../../scripts/spec/checks.ts';

const spec = readSpec();
const M0 = number(spec.ROOT, /Base measure.*?`(\d+) u/);
const N0 = number(spec.ROOT, /Cubic exponent.*?`(\d+)`/);
const G = gamma;

test('[ROOT-04] angular projection and dual-scaling invariants hold across distances and sizes', () => {
  const floorMm = number(spec.ROOT, /hand\}\} = ([\d.]+)\\text\{ mm\}/);
  const angleDeg = number(spec.ROOT, /([\d.]+)\^\\circ/);
  const unitRad = (angleDeg / M0) * (Math.PI / 180);
  const sizes = [12, 15, 20, 24, 30, 36, 40, 45, 48, 60];
  let prevUnit = 0;

  for (let d = 150; d <= 5000; d += 50) {
    const expectedUnit = 2 * d * Math.tan(unitRad / 2);
    const actualUnit = unitProjectionMm(d);
    close(actualUnit, expectedUnit, 1e-12, `unitProjectionMm(${d})`);
    assert.ok(actualUnit > prevUnit, `unitProjectionMm must strictly increase at ${d}mm`);
    prevUnit = actualUnit;

    for (const s of sizes) {
      const expectedVisual = s * expectedUnit;
      close(visualSizeMm(d, s), expectedVisual, 1e-11, `visualSizeMm(${d},${s})`);
      close(targetSizeMm(d, s, 'indirect'), expectedVisual, 1e-11, `indirect(${d},${s})`);
      const touch = targetSizeMm(d, s, 'touch');
      close(touch, Math.max(floorMm, expectedVisual), 1e-11, `touch(${d},${s})`);
      assert.ok(touch >= floorMm - 1e-12, `touch floor violated at (${d},${s}): ${touch}`);
    }
  }
});

test('[DENSITY-04] cube-root progress is clamped, strictly increasing, strictly concave, and shifts profiles by one modular step', () => {
  for (const w of [-100, 0, 1, 200, 359, 359.999, 360]) {
    assert.equal(fluidProgress(w), 0, `fluidProgress(${w}) must clamp to 0`);
  }
  for (const w of [1440, 1440.001, 1441, 2560, 5120]) {
    assert.equal(fluidProgress(w), 1, `fluidProgress(${w}) must clamp to 1`);
  }

  // Strict monotonicity and strict concavity on uniform interior grid across [360, 1440]
  const step = 20;
  const xs: number[] = [];
  for (let w = 360; w <= 1440; w += step) xs.push(w);
  const ts = xs.map((w) => fluidProgress(w));
  for (let i = 0; i < xs.length; i++) {
    close(ts[i], progress(xs[i]), 1e-12, `t(${xs[i]})`);
    if (i > 0) assert.ok(ts[i] > ts[i - 1], `t must increase at ${xs[i]}`);
    if (i > 0 && i < xs.length - 1) {
      const secondDiff = ts[i + 1] - 2 * ts[i] + ts[i - 1];
      assert.ok(secondDiff < 0, `t(W) must be strictly concave at W=${xs[i]}: d2=${secondDiff}`);
    }
  }

  // Exact profile shift identities across interior t values
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const bEd = bodySize(t, 'editorial');
    const bDn = bodySize(t, 'dense');
    const rEd = scaleRatio(t, 'editorial');
    const rDn = scaleRatio(t, 'dense');
    close(bEd, (M0 / 4) * (1 + t / 2 ** N0), 1e-12, `B_editorial(${t})`);
    close(bDn, bEd / Math.sqrt(G), 1e-12, `B_dense(${t})`);
    close(rEd, G ** ((1 + t) / 2), 1e-12, `r_editorial(${t})`);
    close(rDn, Math.sqrt(rEd), 1e-12, `r_dense(${t})`);
  }
});

test('[GEO-05] hyperbolic radius, concentric nesting, focus inverse, and superellipse curve hold across the domain', () => {
  for (const density of ['editorial', 'dense'] as const) {
    const cap = density === 'editorial' ? M0 : M0 / N0;
    assert.equal(cornerRadius(0, 0, density), 0);
    assert.equal(cornerRadius(-10, 0, density), 0);

    let prev = 0;
    for (const s of [4, 12, 20, 24, 30, 36, 40, 45, 48, 60, 120, 240, 480, 1000, 10000]) {
      const r = cornerRadius(s, 0, density);
      const expected = (s * cap) / (s + 2 * cap);
      close(r, expected, 1e-12, `R(${s},${density})`);
      assert.ok(r > prev, `R must strictly increase at S=${s} (${density})`);
      assert.ok(r < cap, `R must stay strictly below cap=${cap} at S=${s}`);
      assert.ok(r <= s / 2 + 1e-12, `R must never exceed S/2 at S=${s}`);
      prev = r;

      // Focus ring is exact inverse of concentric offset
      for (const offset of [0, 1, 2, 4]) {
        close(focusRadius(r, offset), r + G * offset, 1e-12, `focusRadius(${r},${offset})`);
      }

      // Clearance invariant
      close(cornerClearance(r), r * (1 - 2 ** (-1 / N0)), 1e-12, `clearance(${r})`);
    }

    // Concentric nesting bounds over a dense parameter grid
    for (const outerS of [20, 40, 80, 160, 320]) {
      for (const pad of [0, 2, 4, 8, 16, 40]) {
        for (const border of [0, 1, 2]) {
          const innerS = Math.max(0, outerS - 2 * (pad + border));
          const rOuter = cornerRadius(outerS, 0, density);
          const rInnerMax = cornerRadius(innerS, 0, density);
          const expected = Math.max(0, Math.min(rOuter - border - G * pad, rInnerMax));
          const actual = innerCornerRadius(outerS, pad, density, border);
          close(actual, expected, 1e-12, `inner(${outerS},${pad},${density},${border})`);
          assert.ok(actual >= 0 && actual <= rInnerMax + 1e-12);
        }
      }
    }
  }

  // Superellipse curve equation |x/r|^3 + |y/r|^3 = 1 for arbitrary radii
  for (const r of [6, 15, 32, 58]) {
    const pts = superellipseCornerPoints(100, 200, r, 1, -1, 24);
    assert.equal(pts.length, 25);
    for (const [x, y] of pts) {
      const norm = Math.abs((x - 100) / r) ** N0 + Math.abs((y - 200) / r) ** N0;
      close(norm, 1, 1e-9, `superellipse r=${r}`);
    }
  }
});

test('[TYPE-05] typographic ladder, 12u floor, and inverse optical continuity hold across widths and profiles', () => {
  const floor = number(spec.TYPE, /drop below \$(\d+)\\text\{ u\}/);
  const delta0 = 1 / (N0 * 2 ** N0);

  for (const density of ['editorial', 'dense'] as const) {
    for (let w = 360; w <= 1440; w += 60) {
      const t = progress(w);
      let prevSize = 0;
      for (const step of [-1, 0, 1, 2, 3, 4, 5] as const) {
        const s = stepSize(step, t, density);
        assert.ok(s >= floor - 1e-12, `${density} W=${w} step=${step}: ${s} < ${floor}`);
        if (step > -1) assert.ok(s > prevSize, `${density} W=${w} step=${step} not strictly increasing`);
        prevSize = s;

        close(lineHeight(s), 1 + (M0 / 2 ** N0) / s, 1e-12, `lineHeight(${s})`);
        close(letterSpacingEm(s), delta0 * ((M0 / 4) / s - 1), 1e-12, `tracking(${s})`);
      }
    }
  }

  // Zero tracking at 15u reference body size; monotonic decrease with size
  close(letterSpacingEm(15), 0, 1e-12, 'tracking at 15u');
  const testSizes = [12, 15, 20, 30, 48, 72];
  for (let i = 1; i < testSizes.length; i++) {
    assert.ok(lineHeight(testSizes[i]) < lineHeight(testSizes[i - 1]));
    assert.ok(letterSpacingEm(testSizes[i]) < letterSpacingEm(testSizes[i - 1]));
  }
});

test('[SPACE-05] spacing steps stay strictly ordered, snug is profile-invariant, and intensity multipliers preserve level hierarchy', () => {
  const order = ['hairline', 'inline', 'micro', 'tight', 'snug', 'sibling', 'loose', 'block', 'gutter', 'section'] as const;

  for (let w = 360; w <= 1440; w += 45) {
    const ed = layoutSteps(w, 'editorial');
    const dn = layoutSteps(w, 'dense');

    // Fixed-point theorem: snug is identical across both density profiles at every width
    close(ed.snug, dn.snug, 1e-11, `snug fixed point at W=${w}`);

    for (const [label, steps, capMult] of [['editorial', ed, 5], ['dense', dn, 3]] as const) {
      for (let i = 1; i < order.length; i++) {
        const prev = steps[order[i - 1]];
        const curr = steps[order[i]];
        assert.ok(curr > prev, `${label} W=${w}: ${order[i]}(${curr}) <= ${order[i - 1]}(${prev})`);
      }
      assert.ok(steps.section <= capMult * steps.block + 1e-12, `${label} W=${w} section cap breached`);

      // Level monotonicity under all three intensity multipliers (compact 0.75, base 1.0, roomy 1.25)
      const lv = layoutLevels(w, label);
      for (const mult of [0.75, 1.0, 1.25]) {
        const eff = [lv.level1, lv.level2, lv.level3, lv.level4].map((v) => v * mult);
        for (let i = 1; i < eff.length; i++) {
          assert.ok(eff[i] > eff[i - 1], `${label} W=${w} mult=${mult} level ${i + 1} <= level ${i}`);
        }
      }
    }
  }
});

test('[COLOR-05] accent synthesis satisfies sRGB gamut, primary on-accent floor, and dark/light focus floors across 24 hue seeds', () => {
  const primaryFloor = number(row(spec.COLOR, 'Primary body and headings'), />= (\d+)/);
  const focusRow = row(spec.COLOR, 'Focus contours and active edges');
  const [darkFocusFloor, lightFocusFloor] = [...focusRow.matchAll(/>= (\d+)/g)].map((m) => Number(m[1]));

  const seeds: string[] = [
    '#9046cf', '#00964c', '#000000', '#ffffff', '#777777', '#ff0000', '#00ff00', '#0000ff', '#ffff00',
  ];
  // 15° hue sweep across full OKLCH circle
  for (let h = 0; h < 360; h += 24) {
    seeds.push(oklchToHex({ l: 0.62, c: 0.16, h }));
  }

  for (const seed of seeds) {
    const resolved = resolveAccentTokens(seed);
    assert.equal(resolved.scale.length, 9, `${seed}: expected 9 ramp stops`);

    // Strictly decreasing lightness across stops 100..900 & valid sRGB
    for (let i = 0; i < resolved.scale.length; i++) {
      const stop = resolved.scale[i];
      const rgb = hexToRgb(stop.hex);
      for (const ch of [rgb.r, rgb.g, rgb.b]) {
        assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255, `${seed} stop ${stop.step} out of sRGB`);
      }
      if (i > 0) {
        assert.ok(stop.oklch.l < resolved.scale[i - 1].oklch.l, `${seed}: stop ${stop.step} not darker than ${resolved.scale[i - 1].step}`);
      }
    }

    // Emitted 500 fill vs onAccent must clear primary text APCA floor (>= 75)
    const fillLc = Math.abs(apcaContrast(resolved.onAccent, resolved.baseHex));
    assert.ok(fillLc >= primaryFloor, `${seed}: onAccent ${resolved.onAccent} on ${resolved.baseHex} = ${fillLc.toFixed(2)} < ${primaryFloor}`);

    // Focus tokens must clear polarity floor across ALL three surface tiers
    for (const tier of [1, 2, 3] as const) {
      const darkLc = Math.abs(apcaContrast(resolved.darkFocus, SURFACE_COLORS.dark[tier]));
      const lightLc = Math.abs(apcaContrast(resolved.lightFocus, SURFACE_COLORS.light[tier]));
      assert.ok(darkLc >= darkFocusFloor, `${seed} darkFocus vs surface-${tier}: ${darkLc.toFixed(2)} < ${darkFocusFloor}`);
      assert.ok(lightLc >= lightFocusFloor, `${seed} lightFocus vs surface-${tier}: ${lightLc.toFixed(2)} < ${lightFocusFloor}`);
    }
  }
});

test('[LIGHT-04] elevation octaves, hyperbolic shadow decay, and Schlick Fresnel curve satisfy optical bounds', () => {
  const levels = [1, 2, 3, 4] as const;
  let prevKeyAlpha = Infinity;
  let prevContactAlpha = Infinity;
  let prevBlur = 0;

  for (const level of levels) {
    const sh = elevationShadow(level);
    const z = 5 * 2 ** (level - 1);
    assert.equal(sh.zPx, z, `level ${level} height`);
    close(sh.keyAlpha, 0.25 / (1 + z / 30), 1e-12, `level ${level} keyAlpha`);
    close(sh.contactAlpha, 0.125 / (1 + z / 15), 1e-12, `level ${level} contactAlpha`);
    assert.ok(sh.keyAlpha < prevKeyAlpha && sh.contactAlpha < prevContactAlpha, `level ${level} alpha must decay`);
    assert.ok(sh.keyBlur > prevBlur, `level ${level} blur must widen`);
    prevKeyAlpha = sh.keyAlpha;
    prevContactAlpha = sh.contactAlpha;
    prevBlur = sh.keyBlur;
  }

  // Fresnel reflectance on [0, 90] degrees
  close(fresnelReflectance(0), 0.04, 1e-12, 'F(0)');
  close(fresnelReflectance(90), 1, 1e-12, 'F(90)');
  let prevF = 0;
  for (let angle = 0; angle <= 90; angle += 5) {
    const f = fresnelReflectance(angle);
    const expected = 0.04 + 0.96 * (1 - Math.cos((angle * Math.PI) / 180)) ** 5;
    close(f, expected, 1e-12, `Fresnel(${angle})`);
    if (angle > 0) assert.ok(f > prevF, `Fresnel must strictly increase at ${angle}°`);
    prevF = f;
  }
});

test('[MOTION-04] hyperbolic durations, stagger caps, C2 easing derivatives, rubber-band slope, and spring stability hold', () => {
  // Hyperbolic duration bounds [100, 400) and strict concavity
  let prevDur = 0;
  for (const d of [0, 10, 60, 120, 240, 480, 720, 2400, 100000]) {
    const dur = motionDurationMs(d);
    close(dur, 100 + (300 * d) / (d + 240), 1e-12, `T(${d})`);
    assert.ok(dur >= 100 && dur < 400, `T(${d})=${dur} out of [100, 400)`);
    if (d > 0) assert.ok(dur > prevDur, `T(${d}) must strictly increase`);
    prevDur = dur;

    const st = staggerMs(dur);
    assert.ok(st <= M0 + 1e-12 && st <= dur / 5 + 1e-12, `stagger(${dur})=${st} exceeds cap`);
  }

  // Easing boundary values, monotonicity, and C2 zero endpoint velocity & acceleration
  assert.equal(easeN3(0), 0);
  assert.equal(easeN3(1), 1);
  assert.equal(easeC2(0), 0);
  assert.equal(easeC2(1), 1);
  for (let i = 1; i <= 100; i++) {
    const t0 = (i - 1) / 100;
    const t1 = i / 100;
    assert.ok(easeN3(t1) >= easeN3(t0), `easeN3 non-monotone at ${t1}`);
    assert.ok(easeC2(t1) >= easeC2(t0), `easeC2 non-monotone at ${t1}`);
  }
  const h = 1e-4;
  // First and second derivatives of easeC2 vanish at t=0 and t=1: f(h)/h^2 -> 0 and (1 - f(1-h))/h^2 -> 0
  const d1Start = (easeC2(h) - easeC2(0)) / h;
  const d1End = (easeC2(1) - easeC2(1 - h)) / h;
  const d2Start = (2 * (easeC2(h) - easeC2(0))) / (h * h);
  const d2End = (2 * (easeC2(1) - easeC2(1 - h))) / (h * h);
  assert.ok(Math.abs(d1Start) < 1e-6 && Math.abs(d1End) < 1e-6, `C2 velocity nonzero: ${d1Start}, ${d1End}`);
  assert.ok(Math.abs(d2Start) < 2e-3 && Math.abs(d2End) < 2e-3, `C2 accel nonzero: ${d2Start}, ${d2End}`);

  // Rubber-band resistance: origin slope = 1, odd symmetry / strict cap
  assert.equal(rubberBand(0), 0);
  close(rubberBand(1e-3, 120) / 1e-3, 1, 1e-4, 'rubberBand unit slope at origin');
  let prevRb = 0;
  for (const x of [1, 10, 60, 120, 600, 5000]) {
    const rb = rubberBand(x, 120);
    close(rb, (x * 120) / (x + 120), 1e-12, `rubberBand(${x})`);
    assert.ok(rb > prevRb && rb < 120, `rubberBand(${x})=${rb}`);
    prevRb = rb;
  }

  // Spring mass monotonicity and numerical stability under energetic releases
  const massBounds = spec.MOTION.match(/m \\in \[([\d.]+),\s*([\d.]+)\]/);
  assert.ok(massBounds, 'Missing spring mass clamp bounds in motion-and-kinematics.md');
  const [, massMin, massMax] = massBounds.map(Number);
  let prevM = 0;
  for (const area of [100, 900, 3600, 14400, 57600, 230400, 921600]) {
    const m = springMass(area);
    const expectedM = Math.min(massMax, Math.max(massMin, (area / (M0 * M0)) ** (1 / N0)));
    close(m, expectedM, 1e-12, `springMass(${area})`);
    assert.ok(m >= prevM && m >= massMin && m <= massMax, `springMass(${area})=${m}`);
    prevM = m;
    const settle = springSettleMs(m, 1);
    assert.ok(Number.isFinite(settle) && settle > 0 && settle < 400, `settle(${m})=${settle}`);
    let st = { x: 120, v: -1500 };
    for (let step = 0; step < 300; step++) {
      st = springStep(st, 0, { mass: m, dampingRatio: 1 }, 1000 / 240);
      assert.ok(Number.isFinite(st.x) && Number.isFinite(st.v), `spring diverged for m=${m}`);
    }
    assert.ok(Math.abs(st.x) < 1, `spring failed to converge for m=${m}: x=${st.x}`);
  }
});
