import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APCA_THRESHOLDS,
  INTERACTION_STATES,
  ROOT_COLORS,
  STATUS_COLORS,
  SURFACE_COLORS,
  WCAG_THRESHOLDS,
  apcaContrast,
  buildAccentScale,
  c2GradientStops,
  hexToRgb,
  lockAccentFill,
  maxSrgbChroma,
  oklchToHex,
  resolveAccentTokens,
  rgbToHex,
  rgbToOklch,
  solveInteractiveStateFills,
  wcagContrast,
} from '../src/index.ts';
import { generateMonolithCss } from '../src/generate-tokens.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(testDir, '../../../docs');

function readDoc(relativePath: string): string {
  return readFileSync(resolve(docsRoot, relativePath), 'utf8');
}

function assertClose(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

/** Simulates CSS `color-mix(in oklab, hexA pctA%, hexB)` so token ink contrast can be verified across all surfaces. */
function mixInOklab(hexA: string, pctA: number, hexB: string): string {
  const a = rgbToOklch(hexToRgb(hexA));
  const b = rgbToOklch(hexToRgb(hexB));
  const ax = a.c * Math.cos((a.h * Math.PI) / 180);
  const ay = a.c * Math.sin((a.h * Math.PI) / 180);
  const bx = b.c * Math.cos((b.h * Math.PI) / 180);
  const by = b.c * Math.sin((b.h * Math.PI) / 180);
  const w = pctA / 100;
  const l = w * a.l + (1 - w) * b.l;
  const mx = w * ax + (1 - w) * bx;
  const my = w * ay + (1 - w) * by;
  const c = Math.hypot(mx, my);
  let h = (Math.atan2(my, mx) * 180) / Math.PI;
  if (h < 0) h += 360;
  return oklchToHex({ l, c, h: c < 1e-6 ? 0 : h });
}

test('Root polarity surfaces match OKLCH ΔL steps and color.md hex ladder', () => {
  assert.equal(ROOT_COLORS.dark, '#0d0a07');
  assert.equal(ROOT_COLORS.light, '#f4f1ea');
  assert.equal(ROOT_COLORS.accent, '#9046cf');

  assert.deepEqual(SURFACE_COLORS.dark, {
    1: '#0d0a07',
    2: '#1a1713',
    3: '#282521',
  });
  assert.deepEqual(SURFACE_COLORS.light, {
    1: '#f4f1ea',
    2: '#e8e5de',
    3: '#dddad3',
  });
});

test('Primary, secondary, and muted inks pass APCA floors across surface-1, surface-2, and surface-3', () => {
  assert.equal(APCA_THRESHOLDS.primary, 75);
  assert.equal(APCA_THRESHOLDS.secondary, 60);
  assert.equal(APCA_THRESHOLDS.muted, 45);
  assert.equal(APCA_THRESHOLDS.focusDark, 48);
  assert.equal(APCA_THRESHOLDS.focusLight, 58);
  assert.equal(APCA_THRESHOLDS.borderSubtle, 15);
  assert.equal(APCA_THRESHOLDS.borderControl, 30);

  const darkSecondary = mixInOklab(ROOT_COLORS.light, 84, ROOT_COLORS.dark);
  const darkMuted = mixInOklab(ROOT_COLORS.light, 68, ROOT_COLORS.dark);
  const lightSecondary = mixInOklab(ROOT_COLORS.dark, 74, ROOT_COLORS.light);
  const lightMuted = mixInOklab(ROOT_COLORS.dark, 59, ROOT_COLORS.light);

  for (const tier of [1, 2, 3] as const) {
    const darkBg = SURFACE_COLORS.dark[tier];
    assert.ok(Math.abs(apcaContrast(ROOT_COLORS.light, darkBg)) >= 75, `dark primary on surface-${tier}`);
    assert.ok(Math.abs(apcaContrast(darkSecondary, darkBg)) >= 60, `dark secondary on surface-${tier}`);
    assert.ok(Math.abs(apcaContrast(darkMuted, darkBg)) >= 45, `dark muted on surface-${tier}`);
    assert.ok(wcagContrast(ROOT_COLORS.light, darkBg) >= WCAG_THRESHOLDS.textAA, `dark primary WCAG AA on surface-${tier}`);
    assert.ok(wcagContrast(darkSecondary, darkBg) >= WCAG_THRESHOLDS.textAA, `dark secondary WCAG AA on surface-${tier}`);
    assert.ok(wcagContrast(darkMuted, darkBg) >= WCAG_THRESHOLDS.textAA, `dark muted WCAG AA on surface-${tier}`);

    const lightBg = SURFACE_COLORS.light[tier];
    assert.ok(Math.abs(apcaContrast(ROOT_COLORS.dark, lightBg)) >= 75, `light primary on surface-${tier}`);
    assert.ok(Math.abs(apcaContrast(lightSecondary, lightBg)) >= 60, `light secondary on surface-${tier}`);
    assert.ok(Math.abs(apcaContrast(lightMuted, lightBg)) >= 45, `light muted on surface-${tier}`);
    assert.ok(wcagContrast(ROOT_COLORS.dark, lightBg) >= WCAG_THRESHOLDS.textAA, `light primary WCAG AA on surface-${tier}`);
    assert.ok(wcagContrast(lightSecondary, lightBg) >= WCAG_THRESHOLDS.textAA, `light secondary WCAG AA on surface-${tier}`);
    assert.ok(wcagContrast(lightMuted, lightBg) >= WCAG_THRESHOLDS.textAA, `light muted WCAG AA on surface-${tier}`);
  }
});

test('buildAccentScale preserves stop 500 inside L ∈ [0.49, 0.59] and keeps all stops within sRGB gamut', () => {
  const defaultScale = buildAccentScale(ROOT_COLORS.accent);
  assert.equal(defaultScale.length, 9);
  assert.equal(defaultScale[0].step, 100);
  assert.equal(defaultScale[4].step, 500);
  assert.equal(defaultScale[4].hex, ROOT_COLORS.accent);
  assert.equal(defaultScale[8].step, 900);

  // Target lightness decreases monotonically from 100 (0.90) to 900 (0.19)
  assertClose(defaultScale[0].oklch.l, 0.9, 1e-6, '100 target L');
  assertClose(defaultScale[8].oklch.l, 0.19, 1e-6, '900 target L');
  for (let i = 1; i < defaultScale.length; i++) {
    assert.ok(defaultScale[i].oklch.l < defaultScale[i - 1].oklch.l, `monotonic L at step ${defaultScale[i].step}`);
  }

  for (const hex of ['#9046cf', '#facc15', '#0f172a', '#bae6fd', '#ef4444', '#10b981']) {
    const scale = buildAccentScale(hex);
    for (const stop of scale) {
      assert.match(stop.hex, /^#[0-9a-f]{6}$/);
      assert.ok(
        stop.oklch.c <= maxSrgbChroma(stop.oklch.l, stop.oklch.h) + 1e-6,
        `${hex} stop ${stop.step} stays inside sRGB gamut`,
      );
    }
  }
});

test('resolveAccentTokens locks --on-accent and enforces |Lc| >= 48 (dark) / >= 58 (light) on --surface-3', () => {
  // 48 / 58 are APCA_THRESHOLDS.focusDark / focusLight — the focus contour floors of the ink table.
  const brandColors = [
    '#9046cf',
    '#facc15', // bright yellow
    '#0f172a', // deep navy
    '#bae6fd', // pastel sky
    '#ef4444', // red
    '#10b981', // emerald
    '#ffffff', // pure white edge
    '#000000', // pure black edge
  ];

  for (const brandHex of brandColors) {
    const tokens = resolveAccentTokens(brandHex);
    // The ink is painted on the emitted 500 stop, not on the raw seed. Measuring against the seed
    // used to pass while the rendered pair could sit at |Lc| 27, because an out-of-band seed's 500
    // stop comes from the profile rather than from the seed itself.
    const emittedFill = tokens.baseHex;
    const onAccentLc = Math.abs(apcaContrast(tokens.onAccent, emittedFill));
    const darkFocusLc = Math.abs(apcaContrast(tokens.darkFocus, SURFACE_COLORS.dark[3]));
    const lightFocusLc = Math.abs(apcaContrast(tokens.lightFocus, SURFACE_COLORS.light[3]));

    assert.ok(
      onAccentLc >= 75,
      `${brandHex} onAccent ${tokens.onAccent} on the emitted fill ${emittedFill} must reach |Lc| >= 75, got ${onAccentLc.toFixed(2)}`,
    );
    assert.ok(
      darkFocusLc >= APCA_THRESHOLDS.focusDark,
      `${brandHex} darkFocus ${tokens.darkFocus} Lc=${darkFocusLc.toFixed(2)} < ${APCA_THRESHOLDS.focusDark}`,
    );
    assert.ok(
      lightFocusLc >= APCA_THRESHOLDS.focusLight,
      `${brandHex} lightFocus ${tokens.lightFocus} Lc=${lightFocusLc.toFixed(2)} < ${APCA_THRESHOLDS.focusLight}`,
    );
  }
});


test('solid interactive fills stay in gamut, distinct and >=75 Lc at white/black edges in both polarities', () => {
  const edgePairs = [
    ['#ffffff', ROOT_COLORS.dark],
    ['#000000', ROOT_COLORS.light],
  ] as const;
  for (const theme of ['dark', 'light'] as const) {
    for (const [fill, ink] of edgePairs) {
      const states = solveInteractiveStateFills(fill, ink, theme);
      const all = [fill, states.hoverHex, states.activeHex];
      assert.equal(new Set(all).size, 3, `${theme} ${fill}: rest/hover/active must be distinct (${all.join(', ')})`);
      for (const hex of all) {
        assert.match(hex, /^#[0-9a-f]{6}$/);
        assert.ok(
          Math.abs(apcaContrast(ink, hex)) >= APCA_THRESHOLDS.primary,
          `${theme} ${fill} state ${hex} on ${ink} must clear |Lc| >= 75`,
        );
        const oklch = rgbToOklch(hexToRgb(hex));
        assert.ok(
          oklch.c <= maxSrgbChroma(oklch.l, oklch.h) + 1e-6,
          `${theme} ${fill} state ${hex} must remain inside sRGB gamut`,
        );
      }
    }
    for (const seed of ['#ffffff', '#000000']) {
      const resolved = resolveAccentTokens(seed);
      const states = solveInteractiveStateFills(resolved.baseHex, resolved.onAccent, theme);
      const all = [resolved.baseHex, states.hoverHex, states.activeHex];
      assert.equal(new Set(all).size, 3, `${theme} brand ${seed}: emitted states must be distinct (${all.join(', ')})`);
      for (const hex of all) {
        assert.ok(
          Math.abs(apcaContrast(resolved.onAccent, hex)) >= APCA_THRESHOLDS.primary,
          `${theme} brand ${seed}: state ${hex} loses primary contrast`,
        );
      }
    }
  }
  assert.throws(
    () => solveInteractiveStateFills('#ffffff', '#ffffff', 'dark'),
    /unsatisfied|no candidate|resting/i,
  );
});

test('generated muted ink keeps its rest ratios and a stronger hovered Surface 3 state in both polarities', () => {
  const css = generateMonolithCss();
  const darkBlock = declarationBlock(css, ':root');
  const lightBlock = declarationBlock(css, '[data-theme="light"]');
  const declaration = (block: string, token: string): string => {
    const match = block.match(new RegExp(`${token}:\\s*([^;]+);`));
    assert.ok(match, `${token} must be declared`);
    return match[1]!.trim();
  };

  const restRecipes = {
    dark: declaration(darkBlock, '--ink-muted'),
    light: declaration(lightBlock, '--ink-muted'),
  } as const;
  assert.equal(
    restRecipes.dark,
    'color-mix(in oklab, var(--color-light-1) 68%, var(--color-dark-1))',
    'dark resting muted must keep the documented 68% ratio',
  );
  assert.equal(
    restRecipes.light,
    'color-mix(in oklab, var(--color-dark-1) 59%, var(--color-light-1))',
    'light resting muted must keep the documented 59% ratio',
  );
  assert.equal(
    declaration(darkBlock, '--ink-muted-on-surface-3-hover'),
    'var(--ink-secondary)',
    'dark hovered S3 muted uses the stronger secondary tier',
  );
  assert.equal(
    declaration(lightBlock, '--ink-muted-on-surface-3-hover'),
    'var(--ink-secondary)',
    'light hovered S3 muted uses the stronger secondary tier',
  );

  const restMixes = { dark: [68, 84] as const, light: [59, 74] as const };
  for (const theme of ['dark', 'light'] as const) {
    const pole = theme === 'dark' ? ROOT_COLORS.light : ROOT_COLORS.dark;
    const opposite = theme === 'dark' ? ROOT_COLORS.dark : ROOT_COLORS.light;
    const [mutedPercent, secondaryPercent] = restMixes[theme];
    const restInk = mixInOklab(pole, mutedPercent, opposite);
    const strongInk = mixInOklab(pole, secondaryPercent, opposite);
    const surface3 = rgbToOklch(hexToRgb(SURFACE_COLORS[theme][3]));
    const shifted = (deltaL: number) =>
      oklchToHex({
        l: surface3.l + deltaL,
        c: surface3.c,
        h: surface3.h,
      });
    const s2Hover = (() => {
      const surface2 = rgbToOklch(hexToRgb(SURFACE_COLORS[theme][2]));
      return oklchToHex({
        l: surface2.l + INTERACTION_STATES.hoverDeltaL[theme],
        c: surface2.c,
        h: surface2.h,
      });
    })();
    const s3Hover = shifted(INTERACTION_STATES.hoverDeltaL[theme]);
    const s3Active = shifted(INTERACTION_STATES.activeDeltaL[theme]);

    for (const bg of [
      SURFACE_COLORS[theme][1],
      SURFACE_COLORS[theme][2],
      SURFACE_COLORS[theme][3],
      s2Hover,
      s3Active,
    ]) {
      assert.ok(
        Math.abs(apcaContrast(restInk, bg)) >= APCA_THRESHOLDS.muted,
        `${theme} rest muted ${restInk} on ${bg} must clear APCA ${APCA_THRESHOLDS.muted}`,
      );
      assert.ok(
        wcagContrast(restInk, bg) >= WCAG_THRESHOLDS.textAA,
        `${theme} rest muted ${restInk} on ${bg} must clear WCAG AA ${WCAG_THRESHOLDS.textAA}`,
      );
    }
    assert.ok(
      Math.abs(apcaContrast(restInk, s3Hover)) < APCA_THRESHOLDS.muted ||
        wcagContrast(restInk, s3Hover) < WCAG_THRESHOLDS.textAA,
      `${theme} rest muted is expected to need strengthening specifically on hovered S3`,
    );
    assert.ok(
      Math.abs(apcaContrast(strongInk, s3Hover)) >= APCA_THRESHOLDS.muted,
      `${theme} stronger hovered S3 muted ${strongInk} must clear APCA ${APCA_THRESHOLDS.muted}`,
    );
    assert.ok(
      wcagContrast(strongInk, s3Hover) >= WCAG_THRESHOLDS.textAA,
      `${theme} stronger hovered S3 muted ${strongInk} must clear WCAG AA ${WCAG_THRESHOLDS.textAA}`,
    );
  }
});

test('Semantic status OKLCH values and C2 9-stop scrim gradient match color.md and motion.md', () => {
  assert.deepEqual(STATUS_COLORS, {
    success: { l: 0.58, c: 0.145, h: 152 },
    warning: { l: 0.72, c: 0.135, h: 82 },
    danger: { l: 0.565, c: 0.195, h: 24 },
  });

  const stops = c2GradientStops(8);
  assert.equal(stops.length, 9);
  assert.equal(stops[0].opacity, 1);
  assertClose(stops[1].opacity, 0.984, 0.002, '12.5% stop');
  assertClose(stops[2].opacity, 0.896, 0.002, '25% stop');
  assertClose(stops[3].opacity, 0.725, 0.002, '37.5% stop');
  assert.equal(stops[4].opacity, 0.5);
  assertClose(stops[7].opacity, 0.016, 0.002, '87.5% stop');
  assert.equal(stops[8].opacity, 0);
});

test('--scrim-c2 is a 9-stop C² radial gradient in both polarities (overlays-and-depth.md, web-and-react.md)', () => {
  const css = generateMonolithCss();
  const declarations = [...css.matchAll(/--scrim-c2:\s*([^;]+);/g)].map((match) => match[1].trim());
  assert.ok(declarations.length >= 2, '--scrim-c2 must be declared for the root and both polarities');

  const expectedStops = c2GradientStops(8);
  const dark = hexToRgb(ROOT_COLORS.dark);
  const light = hexToRgb(ROOT_COLORS.light);
  const rgbKeys = new Set([`${dark.r}, ${dark.g}, ${dark.b}`, `${light.r}, ${light.g}, ${light.b}`]);
  const polarities = new Set<string>();

  for (const declaration of declarations) {
    assert.ok(
      declaration.startsWith('radial-gradient('),
      `--scrim-c2 must attenuate radially, got "${declaration.split('\n')[0]}"`,
    );

    const stops = [...declaration.matchAll(/rgba\((\d+), (\d+), (\d+), ([\d.]+)\) ([\d.]+)%/g)];
    assert.equal(stops.length, 9, '--scrim-c2 carries nine C² stops');

    stops.forEach((stop, index) => {
      const rgbKey = `${stop[1]}, ${stop[2]}, ${stop[3]}`;
      assert.ok(rgbKeys.has(rgbKey), `--scrim-c2 stop ${index} uses a root polarity colour`);
      polarities.add(rgbKey);
      assertClose(Number(stop[5]), expectedStops[index].positionPercent, 1e-9, `stop ${index} position`);
      assertClose(
        Number(stop[4]),
        Math.round(expectedStops[index].opacity * 1000) / 1000,
        1e-9,
        `stop ${index} opacity`,
      );
    });

    // The attenuation profile survives the geometry change: full at the centre, zero at the rim.
    assert.equal(Number(stops[0][4]), 1);
    assert.equal(Number(stops[4][4]), 0.5);
    assert.equal(Number(stops[8][4]), 0);
  }

  assert.equal(polarities.size, 2, 'both dark and light scrims are generated');
});

test('apcaContrast matches published APCA-W3 0.0.98G-4g reference vectors', () => {
  // Independent APCA-W3 0.0.98G-4g reference pairs (mainTRC=2.4, positive = dark on light).
  const vectors: ReadonlyArray<readonly [textHex: string, bgHex: string, expectedLc: number]> = [
    ['#000000', '#ffffff', 106.04],
    ['#ffffff', '#000000', -107.88],
    ['#888888', '#ffffff', 63.06],
    ['#888888', '#000000', -38.62],
    ['#aaaaaa', '#000000', -56.24],
    ['#595959', '#ffffff', 84.29],
    ['#888888', '#888888', 0],
    ['#111111', '#000000', 0],
  ];

  for (const [textHex, bgHex, expectedLc] of vectors) {
    assertClose(
      apcaContrast(textHex, bgHex),
      expectedLc,
      0.05,
      `APCA-W3 0.0.98G-4g ${textHex} on ${bgHex}`,
    );
  }
});

/**
 * Reads the non-text boundary floors out of the ink table in `color-and-perception.md`
 * (`>= 15` subtle dividers / `>= 30` control contours). The document is the source of truth,
 * so no floor is written into this file.
 */
function readBorderFloors(): { subtle: number; control: number } {
  const row = readDoc('03-physics/color-and-perception.md')
    .split('\n')
    .find((line) => line.includes('Non-text structural boundaries'));
  assert.ok(row, 'color-and-perception.md must keep the non-text structural boundary row');

  const subtle = row.match(/`>=\s*(\d+)`\s*\(subtle\)/);
  const control = row.match(/`>=\s*(\d+)`\s*\(control\)/);
  assert.ok(subtle && control, `Could not parse the boundary floors from: ${row}`);

  return { subtle: Number(subtle[1]), control: Number(control[1]) };
}

/** Returns the body of a top-level rule block, e.g. `[data-theme="light"] { … }`. */
function declarationBlock(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `monolith.css must declare ${selector}`);
  const end = css.indexOf('\n}', start);
  assert.ok(end > start, `unterminated ${selector} block`);
  return css.slice(start, end);
}

/** Reads `--border-*: color-mix(in oklab, var(--color-<ink>-1) N%, transparent)` back out of the CSS. */
function readBorderContour(css: string, selector: string, token: string): { ink: 'dark' | 'light'; alpha: number } {
  const declaration = declarationBlock(css, selector).match(
    new RegExp(`${token}: color-mix\\(in oklab, var\\(--color-(dark|light)-1\\) ([\\d.]+)%, transparent\\);`),
  );
  assert.ok(declaration, `${selector} must declare ${token} as a translucent color-mix`);
  return { ink: declaration[1] as 'dark' | 'light', alpha: Number(declaration[2]) / 100 };
}

/** CSS alpha compositing of a `color-mix(in oklab, fg α%, transparent)` layer over an opaque surface. */
function overSurface(fgHex: string, alpha: number, bgHex: string): string {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  const channel = (front: number, back: number) => front * alpha + back * (1 - alpha);
  return rgbToHex({ r: channel(fg.r, bg.r), g: channel(fg.g, bg.g), b: channel(fg.b, bg.b) });
}

test('Border contours clear documented APCA floors and WCAG 2.2 AA control borders on surface-1/2/3 in both polarities', () => {
  const floors = readBorderFloors();
  assert.equal(floors.subtle, APCA_THRESHOLDS.borderSubtle, 'code must track the documented subtle floor');
  assert.equal(floors.control, APCA_THRESHOLDS.borderControl, 'code must track the documented control floor');

  const css = generateMonolithCss();
  const themes = [
    { theme: 'dark', ink: 'light', selectors: [':root', '[data-theme="dark"]'] },
    { theme: 'light', ink: 'dark', selectors: ['[data-theme="light"]'] },
  ] as const;

  for (const { theme, ink, selectors } of themes) {
    const inkHex = ink === 'light' ? ROOT_COLORS.light : ROOT_COLORS.dark;
    const contours: ReadonlyArray<{ token: string; floor: number; wcagFloor?: number }> = [
      { token: '--border-subtle', floor: floors.subtle },
      { token: '--border-strong', floor: floors.control, wcagFloor: WCAG_THRESHOLDS.nonTextAA },
    ];

    for (const selector of selectors) {
      const subtle = readBorderContour(css, selector, '--border-subtle');
      const strong = readBorderContour(css, selector, '--border-strong');
      const hover = readBorderContour(css, selector, '--border-hover');
      assert.ok(
        subtle.alpha < strong.alpha && strong.alpha < hover.alpha,
        `${selector} borders must stay strictly ordered (subtle < strong < hover)`,
      );

      for (const { token, floor, wcagFloor } of contours) {
        const { ink: declaredInk, alpha } = readBorderContour(css, selector, token);
        assert.equal(declaredInk, ink, `${selector} ${token} must be mixed from the ${ink} ink`);

        for (const tier of [1, 2, 3] as const) {
          const surface = SURFACE_COLORS[theme][tier];
          const composited = overSurface(inkHex, alpha, surface);
          const lc = Math.abs(apcaContrast(composited, surface));
          assert.ok(
            lc >= floor,
            `${selector} ${token} at ${(alpha * 100).toFixed(2)}% on ${theme} surface-${tier}: |Lc| ${lc.toFixed(2)} < ${floor}`,
          );
          if (wcagFloor !== undefined) {
            const ratio = wcagContrast(composited, surface);
            assert.ok(
              ratio >= wcagFloor,
              `${selector} ${token} at ${(alpha * 100).toFixed(2)}% on ${theme} surface-${tier}: WCAG ${ratio.toFixed(2)}:1 < ${wcagFloor}:1`,
            );
          }
        }
      }
    }
  }
});

test('lockAccentFill reports failure explicitly instead of silently returning an under-threshold fill', () => {
  const stop500 = buildAccentScale('#00964c').find((stop) => stop.step === 500)!;
  assert.throws(
    () => lockAccentFill(stop500, 99),
    /no in-band stop/,
    'unsatisfiable in-band threshold must throw instead of silently returning unchanged',
  );
});
