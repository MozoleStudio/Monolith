import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ELEVATION_Z, M, rubberBand } from '@mozole/monolith-core';

/**
 * Overlay depth and material.
 *
 * `docs/06-patterns/overlays-and-depth.md` prints a six-row table binding each overlay family to a
 * material level and a height in `u`, plus the rubber-band reach of a dismissing surface. The gate
 * reads both from the document and compares them with the exported elevation series and the sources
 * that paint each surface, so a surface cannot quietly move a tier.
 *
 * The second half checks the single-active-pass rule: an overlay nested inside another one steps
 * down, which the components implement by handing `steppedDown` to `FrostedOverlayScope`.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/06-patterns/overlays-and-depth.md'), 'utf8');

function source(relative: string): string {
  return readFileSync(resolve(repoRoot, relative), 'utf8');
}

interface Tier {
  family: string;
  level: number;
  units: number;
}

function printedTiers(): Tier[] {
  const tiers: Tier[] = [];
  const pattern = /\|\s*\*\*([^*]+)\*\*\s*\|[^|]*\|\s*Frosted Glass, Level (\d) \(`(\d+) u`\)/g;
  for (const match of doc.matchAll(pattern)) {
    tiers.push({ family: match[1]!.trim(), level: Number(match[2]), units: Number(match[3]) });
  }
  return tiers;
}

const tiers = printedTiers();

test('the printed depth table has six families and matches the exported elevation series', () => {
  assert.equal(tiers.length, 6, 'the document prints six overlay families');
  for (const tier of tiers) {
    assert.equal(
      ELEVATION_Z[tier.level as 1 | 2 | 3 | 4],
      tier.units,
      `${tier.family} prints ${tier.units} u at level ${tier.level}`,
    );
  }
  // The series is the printed octave, not a lookup that could drift from it.
  assert.deepEqual(
    [1, 2, 3, 4].map((level) => ELEVATION_Z[level as 1 | 2 | 3 | 4]),
    [5, 10, 20, 40],
  );
});

test('[OVERLAY-01] each family paints the material height its row prints', () => {
  const expected: Array<{ family: RegExp; files: string[] }> = [
    {
      family: /Tooltip/,
      files: ['packages/ui/src/components/wave5-overlays/Tooltip.tsx'],
    },
    {
      family: /HoverCard/,
      files: ['packages/ui/src/components/wave5-overlays/HoverCard.tsx'],
    },
    {
      family: /Menu/,
      files: [
        'packages/ui/src/components/wave5-overlays/DropdownMenu.tsx',
        'packages/ui/src/components/wave5-overlays/ContextMenu.tsx',
        'packages/ui/src/components/wave5-overlays/Popover.tsx',
      ],
    },
    {
      family: /Drawer/,
      files: ['packages/ui/src/components/wave5-overlays/Drawer.tsx'],
    },
    {
      family: /Dialog/,
      files: ['packages/ui/src/components/wave5-overlays/Dialog.tsx'],
    },
    {
      family: /Toast/,
      files: ['packages/ui/src/components/wave6-data-feedback/Toast.tsx'],
    },
  ];
  for (const row of expected) {
    const tier = tiers.find((entry) => row.family.test(entry.family));
    assert.ok(tier, `the document still prints a row for ${row.family}`);
    for (const file of row.files) {
      assert.ok(
        source(file).includes(`--glass-elevation:var(--shadow-${tier.level})`),
        `${file} must paint --shadow-${tier.level} for level ${tier!.level}`,
      );
    }
  }
});

test('a nested overlay steps down instead of stacking a second filter', () => {
  const nested = [
    'wave5-overlays/ContextMenu.tsx',
    'wave5-overlays/DropdownMenu.tsx',
    'wave5-overlays/HoverCard.tsx',
    'wave5-overlays/Popover.tsx',
    'wave5-overlays/Tooltip.tsx',
    'wave2-core-forms/Combobox.tsx',
    'wave2-core-forms/Select.tsx',
    'wave4-navigation/Menubar.tsx',
    'wave4-navigation/NavigationMenu.tsx',
  ];
  for (const relative of nested) {
    const file = `packages/ui/src/components/${relative}`;
    const body = source(file);
    assert.ok(
      body.includes('steppedDown='),
      `${file} must hand its step-down state to FrostedOverlayScope`,
    );
  }
});

test('the printed rubber band is the reach the drawer applies', () => {
  const printed = doc.match(/rubber-band resistance \(\$D = 2M = (\d+)\\text\{ u\}\$\)/);
  assert.ok(printed, 'overlays-and-depth.md no longer prints the band reach');
  const reach = Number(printed[1]);
  assert.equal(reach, 2 * M, 'the printed reach is 2M');
  assert.equal(Math.round(reach), 120);
  // Diminishing, never exceeding the printed reach.
  assert.equal(rubberBand(reach, reach), reach / 2);
  assert.ok(rubberBand(1e6, reach) < reach, 'no drag can exceed the printed reach');
  assert.ok(
    source('packages/ui/src/components/wave5-overlays/helpers.ts').includes('rubberBand(directionalDelta, 2 * M)'),
    'the drawer must feed the band with the printed reach',
  );
});
