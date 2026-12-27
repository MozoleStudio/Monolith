import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveDrawerSide } from '../src/components/wave5-overlays/helpers.ts';

/**
 * The drawer's edge follows the page direction.
 *
 * `docs/05-communication/internationalization-and-continuity.md` requires the spatial layout to
 * mirror in a right-to-left locale, and the overlay document repeats it for the drawer's edge. The
 * mapping is a pure rule so it can be checked without opening a panel: the visual proof needs an
 * RTL harness (a document served with `dir="rtl"`), which the default LTR component harness does not provide.
 */

const here = dirname(fileURLToPath(import.meta.url));
const doc = readFileSync(
  resolve(here, '../../../docs/05-communication/internationalization-and-continuity.md'),
  'utf8',
);

test('the document requires a mirrored layout', () => {
  assert.match(
    doc,
    /mirror/i,
    'the internationalization document must state that the layout mirrors',
  );
});

test('a drawer mirrors its edge only in a right-to-left locale', () => {
  assert.equal(resolveDrawerSide('left', 'ltr'), 'left', 'LTR keeps the declared edge');
  assert.equal(resolveDrawerSide('right', 'ltr'), 'right', 'LTR keeps the declared edge');
  assert.equal(resolveDrawerSide('left', 'rtl'), 'right', 'RTL swaps a left drawer to the right');
  assert.equal(resolveDrawerSide('right', 'rtl'), 'left', 'RTL swaps a right drawer to the left');
});

test('a horizontal drawer is not mirrored', () => {
  assert.equal(resolveDrawerSide('top', 'rtl'), 'top', 'a top sheet has no horizontal edge');
  assert.equal(resolveDrawerSide('bottom', 'rtl'), 'bottom', 'a bottom sheet has no horizontal edge');
});
