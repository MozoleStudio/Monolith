import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HAND_FLOOR_MM, REFERENCE_DISTANCE_MM, targetSizeMm } from '@mozole/monolith-core';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/04-human/pointing-and-motor-control.md'), 'utf8');

interface FittsRow {
  distanceU: number;
  widthU: number;
  printedBits: number;
}

function fittsRows(): FittsRow[] {
  const rows: FittsRow[] = [];
  const pattern = /^\|\s*`(\d+) u`[^|]*\|\s*`(\d+) u`[^|]*\|\s*`([\d.]+) bits`/gm;
  for (const match of doc.matchAll(pattern)) {
    rows.push({
      distanceU: Number(match[1]),
      widthU: Number(match[2]),
      printedBits: Number(match[3]),
    });
  }
  return rows;
}

test('[POINTER-01] the printed anatomical floor is the exported floor', () => {
  const printed = doc.match(/L_\{\\text\{hand\}\} = ([\d.]+)\\text\{ mm\}/);
  assert.ok(printed, 'pointing-and-motor-control.md no longer prints L_hand');
  assert.equal(Number(printed[1]), HAND_FLOOR_MM, 'the floor is read from the document, not restated');
});

test('every printed Fitts row is the Shannon index for its own D and W', () => {
  const rows = fittsRows();
  assert.equal(rows.length, 6, 'the document prints six Fitts rows');
  for (const row of rows) {
    const id = Math.log2(row.distanceU / row.widthU + 1);
    assert.ok(
      Math.abs(id - row.printedBits) <= 0.005,
      `ID for D=${row.distanceU}, W=${row.widthU}: printed ${row.printedBits}, computed ${id.toFixed(3)}`,
    );
  }
});

test('the floor clamps direct touch and leaves indirect pointing alone', () => {
  for (const distance of [300, REFERENCE_DISTANCE_MM, 1500]) {
    assert.ok(
      targetSizeMm(distance, 12, 'touch') >= HAND_FLOOR_MM,
      `a 12 u touch target at D=${distance} mm must reach the anatomical floor`,
    );
  }
  // The same 12 u target under an indirect pointer is allowed to sit below the floor: the document
  // applies it to direct touch only, and a gate that clamped both would be stricter than the text.
  assert.ok(targetSizeMm(REFERENCE_DISTANCE_MM, 12, 'indirect') < HAND_FLOOR_MM);
  assert.ok(targetSizeMm(REFERENCE_DISTANCE_MM, 45, 'touch') > HAND_FLOOR_MM);
});
