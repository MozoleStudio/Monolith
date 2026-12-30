import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONTROL_HEIGHTS, LAYOUT_LIMITS, MOTION_DURATIONS } from '@mozole/monolith-core';
import { controlType } from '../src/utils/typography.ts';

/**
 * Input and form geometry.
 *
 * Verifies the control heights, `t = 0` typography lock, and `ch` slot reservations
 * directly against `docs/06-patterns/input-and-forms.md`.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/06-patterns/input-and-forms.md'), 'utf8');
const tokensCss = readFileSync(resolve(repoRoot, 'packages/core/tokens/monolith.css'), 'utf8');

function printed(pattern: RegExp, what: string): RegExpMatchArray {
  const match = doc.match(pattern);
  assert.ok(match, `input-and-forms.md no longer prints ${what}`);
  return match;
}

const heightRow = printed(
  /Editorial \(`sm = (\d+) u`, `md = (\d+) u`, `lg = (\d+) u`\) and Dense \(`sm = (\d+) u`, `md = (\d+) u`, `lg = (\d+) u`\)/,
  'the six control heights',
);
const [edSm, edMd, edLg, denseSm, denseMd, denseLg] = heightRow.slice(1).map(Number);

const lockRow = printed(
  /`([\d.]+) u` \/ `([\d.]+) u` Editorial; `([\d.]+) u` \/ `([\d.]+) u` Dense/,
  'the t = 0 typography lock',
);
const [edPrimary, edSecondary, densePrimary, denseSecondary] = lockRow.slice(1).map(Number);

const slotRow = printed(
  /tag inputs reserve `>= (\d+) ch`; single-date pickers reserve `>= (\d+) ch`; date-range pickers reserve `>= (\d+) ch`/,
  'the ch slot reservations',
);
const [tagCh, dateCh, rangeCh] = slotRow.slice(1).map(Number);

const overlayRange = printed(
  /anchored picker and select overlays size within `\[(\d+) ch, (\d+) ch\]`/,
  'the overlay width range',
);
const [overlayMinCh, overlayMaxCh] = overlayRange.slice(1).map(Number);

test('[FORM-01] the six printed control heights are the exported heights', () => {
  assert.equal(CONTROL_HEIGHTS.editorial.sm, edSm);
  assert.equal(CONTROL_HEIGHTS.editorial.md, edMd);
  assert.equal(CONTROL_HEIGHTS.editorial.lg, edLg);
  assert.equal(CONTROL_HEIGHTS.dense.sm, denseSm);
  assert.equal(CONTROL_HEIGHTS.dense.md, denseMd);
  assert.equal(CONTROL_HEIGHTS.dense.lg, denseLg);
});

test('field typography is locked at t = 0 in both densities', () => {
  // The document prints the unit values; the helper carries the same numbers as pixel strings.
  assert.equal(Number(controlType.editorial.primaryPx), edPrimary);
  assert.equal(Number(controlType.editorial.secondaryPx), edSecondary);
  assert.equal(Number(controlType.dense.primaryPx), densePrimary);
  assert.equal(Number(controlType.dense.secondaryPx), denseSecondary);
  // A lock means "no t(W)": the class carries a fixed unit count scaled only by --type-unit (1rem/16), not --type-base / --fluid-t.
  const escapeRegexNum = (value: number) => String(value).replace('.', '\\.');
  assert.match(
    controlType.editorial.primary,
    new RegExp(`^text-\\[length:calc\\(${escapeRegexNum(edPrimary)}\\*var\\(--type-unit,1px\\)\\)\\]$`),
  );
  assert.match(
    controlType.dense.secondary,
    new RegExp(`^text-\\[length:calc\\(${escapeRegexNum(denseSecondary)}\\*var\\(--type-unit,1px\\)\\)\\]$`),
  );
});

test('the printed ch reservations are the exported limits and reach the stylesheet', () => {
  assert.equal(LAYOUT_LIMITS.panelWidthCh.datePickerMin, dateCh);
  assert.equal(LAYOUT_LIMITS.panelWidthCh.dateRangeMin, rangeCh);
  assert.ok(tokensCss.includes(`--panel-date-min: ${dateCh}ch;`));
  assert.ok(tokensCss.includes(`--panel-range-min: ${rangeCh}ch;`));
  // The tag draft slot is a class rather than a token; the doc prints the same number.
  const tagInput = readFileSync(
    resolve(repoRoot, 'packages/ui/src/components/wave3-advanced-forms/TagInput.tsx'),
    'utf8',
  );
  assert.ok(
    tagInput.includes(`min-w-[min(100%,${tagCh}ch)]`),
    `TagInput must reserve the printed ${tagCh} ch while capping at the available inline width`,
  );
});

test('every anchored overlay width sits inside the printed range', () => {
  const { panelWidthCh } = LAYOUT_LIMITS;
  const anchored = [
    panelWidthCh.menuMin,
    panelWidthCh.datePickerMin,
    panelWidthCh.dateRangeMin,
    panelWidthCh.tooltipMax,
    panelWidthCh.popover,
    panelWidthCh.pickerMax,
  ];
  for (const width of anchored) {
    assert.ok(
      width >= overlayMinCh && width <= overlayMaxCh,
      `${width} ch is outside the printed [${overlayMinCh}, ${overlayMaxCh}] range`,
    );
  }
});

test('the toggle pill rides the printed duration and curve', () => {
  const toggle = readFileSync(
    resolve(repoRoot, 'packages/ui/src/components/wave1-surfaces-actions/Toggle.tsx'),
    'utf8',
  );
  const printedMs = Number(printed(/`dur-md` \(`(\d+) ms`\)/, 'the toggle duration')[1]);
  assert.equal(MOTION_DURATIONS.md, printedMs);
  assert.ok(toggle.includes('duration-[var(--dur-md)]'));
  assert.ok(toggle.includes('ease-[var(--ease-c2)]'));
});
