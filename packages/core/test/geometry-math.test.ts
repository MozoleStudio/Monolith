import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GAMMA,
  N,
  bentoShellPadding,
  cardPadding,
  concentricShellPadding,
  cornerClearance,
  cornerRadius,
  fallbackCornerRadius,
  focusRadius,
  innerCornerRadius,
  isTightShellPadding,
  panelShellPadding,
  stripShellPadding,
  superellipseCornerPoints,
} from '../src/index.ts';

function assertClose(actual: number, expected: number, tolerance: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

test('Hyperbolic corner radius matches geometry-and-layout.md table across Editorial and Dense', () => {
  const cases: Array<[number, number, number]> = [
    [24, 10.0, 7.5],
    [36, 13.85, 9.47],
    [48, 17.14, 10.91],
    [120, 30.0, 15.0],
    [240, 40.0, 17.14],
    [480, 48.0, 18.46],
  ];

  for (const [s0, editorialExpected, denseExpected] of cases) {
    assertClose(cornerRadius(s0, 0, 'editorial'), editorialExpected, 0.01, `Editorial R(${s0})`);
    assertClose(cornerRadius(s0, 0, 'dense'), denseExpected, 0.01, `Dense R(${s0})`);
  }

  // Asymptotically bounded below Mp even at huge dimensions
  assert.ok(cornerRadius(10_000, 0, 'editorial') < 60);
  assert.ok(cornerRadius(10_000, 0, 'dense') < 20);
  // Clamped to zero for non-positive dimensions
  assert.equal(cornerRadius(0, 0, 'editorial'), 0);
});

test('[GEO-04] Border-aware concentric nesting implements R_outer - b - gamma * P with bounds', () => {
  const outer = cornerRadius(240, 0, 'editorial'); // 40.00px
  const pad = 8;
  const border = 1;
  assertClose(
    innerCornerRadius(240, pad, 'editorial', border),
    outer - border - GAMMA * pad,
    1e-9,
    'Border-aware R_inner',
  );

  // Omitting b shifts radius by exact border thickness b
  const withoutBorder = innerCornerRadius(240, pad, 'editorial', 0);
  const withBorder = innerCornerRadius(240, pad, 'editorial', 1);
  assertClose(withoutBorder - withBorder, 1, 1e-9, 'Border thickness delta');

  // Lower clamp at 0 when P >= (R - b) / gamma
  assert.equal(innerCornerRadius(240, 40, 'editorial', 1), 0);
  // Upper clamp at R(S_inner) for small child short side
  const smallOuter = cornerRadius(20, 0, 'editorial');
  assert.ok(smallOuter <= 10);
  assert.equal(innerCornerRadius(20, 4, 'editorial', 1), Math.max(0, Math.min(smallOuter - 1 - GAMMA * 4, cornerRadius(20 - 2 * 5, 0, 'editorial'))));
});

test('Shell padding regimes: tight shells, spacious promotion in Dense, and fallback ratio', () => {
  // Fallback corner scale 1 / gamma ≈ 0.70435
  assertClose(fallbackCornerRadius(100) / 100, 0.70435, 0.0001, '1 / gamma fallback ratio');

  // Bento shell preserves ~64.5% of outer radius
  const r240 = cornerRadius(240, 0, 'editorial');
  const bentoPad = bentoShellPadding(r240);
  assertClose(bentoPad, r240 / 4, 1e-9, 'bentoShellPadding = R/4');
  assertClose(cornerRadius(240, bentoPad, 'editorial') / r240, 0.645, 0.005, 'Bento inner/outer ratio');

  // Strip shell padding stays inside tight regime
  const denseStripPad = stripShellPadding(28, 'dense', 1);
  assert.equal(denseStripPad, 2);
  assert.equal(isTightShellPadding(denseStripPad, cornerRadius(34, 0, 'dense'), 1), true);

  // Tight vs spacious threshold P < (R_outer - b) / gamma
  assert.equal(isTightShellPadding(0, 40, 1), false);
  assert.equal(isTightShellPadding(27, 40, 1), true);
  assert.equal(isTightShellPadding(28, 40, 1), false);

  // Dense multi-control panels (ColorPicker / Calendar) promote to spacious mode (ceil(R / gamma))
  // whenever concentric padding drops below the inner control's cardPadding.md
  const densePanelRadius = cornerRadius(312, 0, 'dense');
  const denseControlRadius = cornerRadius(32, 0, 'dense');
  const panel = panelShellPadding(densePanelRadius, denseControlRadius, 1);
  assert.equal(panel.spacious, true);
  assert.equal(panel.padding, Math.ceil(cardPadding(densePanelRadius).md));
  assert.equal(isTightShellPadding(panel.padding, densePanelRadius, 1), false);

  // Editorial panel keeps tight concentric solve when concentric >= innerCardPad
  const edMenuPad = concentricShellPadding(
    cornerRadius(160, 0, 'editorial'),
    cornerRadius(36, 0, 'editorial'),
    1,
  );
  assert.ok(edMenuPad >= Math.round(bentoShellPadding(cornerRadius(160, 0, 'editorial'))));
});

test('Corner clearance, outward focus ring radius, and cubic superellipse points match math', () => {
  // C(R) = R * (1 - 2^(-1/3)) ≈ 0.2063 * R
  assertClose(cornerClearance(48), 48 * (1 - Math.pow(2, -1 / 3)), 1e-9, 'C(48) exact');
  assertClose(cornerClearance(48), 48 * 0.2063, 0.01, 'C(48) approx');

  // R_focus = R_el + gamma * offset
  assertClose(focusRadius(17.14, 2), 17.14 + GAMMA * 2, 1e-9, 'focusRadius');

  // Every sampled superellipse point lies on |x/r|^3 + |y/r|^3 = 1
  const r = 24;
  const pts = superellipseCornerPoints(0, 0, r, 1, 1, 16);
  assert.equal(pts.length, 17);
  assertClose(pts[0][0], r, 1e-9, 'start x');
  assertClose(pts[0][1], 0, 1e-9, 'start y');
  assertClose(pts[16][0], 0, 1e-9, 'end x');
  assertClose(pts[16][1], r, 1e-9, 'end y');

  for (const [x, y] of pts) {
    const norm = Math.pow(Math.abs(x / r), N) + Math.pow(Math.abs(y / r), N);
    assertClose(norm, 1, 1e-9, `superellipse invariant at (${x}, ${y})`);
  }
});

test('[GEO-03] raw panel guard promotes before snapping and keeps equality tight', () => {
  const samples = [[240, 28], [266, 30]].map(([outer, child]) => [20 * outer / (outer + 40), 20 * child / (child + 40)]);
  const cases = [...samples, ...[-1e-6, 0, 1e-6].map(epsilon => [17 + epsilon, 8])];
  const results = cases.map(([outer, child]) => panelShellPadding(outer, child, 1));
  const expected = cases.map(([outer, child]) => {
    const spacious = outer - 1 < 2 * child;
    return { spacious, padding: spacious ? Math.ceil(outer / GAMMA) : Math.round((outer - 1 - child) / GAMMA) };
  });
  assert.deepEqual(results, expected, `panels 240/28,266/30,below,equal,above: ${JSON.stringify(results)}`);
});
