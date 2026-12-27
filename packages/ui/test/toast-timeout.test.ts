import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOAST_COALESCE_WINDOW_MS, resolveToastTimeout, toastEventKey } from '../src/components/wave6-data-feedback/Toast.tsx';

/**
 * Toast windows.
 *
 * `docs/05-communication/messaging-and-interruption.md` keeps a plain toast inside 3–5 s and
 * gives an undoable one 6–8 s, because the action has to stay readable long enough to be taken.
 * The provider's `timeout` is a single global default, so the longer window has to be applied
 * where the toast is created. This gate reads the printed window out of the document and then
 * checks what the manager actually stamps on each toast.
 */

const here = dirname(fileURLToPath(import.meta.url));
const doc = readFileSync(
  resolve(here, '../../../docs/05-communication/messaging-and-interruption.md'),
  'utf8',
);

function readActionWindow(): { min: number; max: number } {
  // The document prints the undo window as a range in seconds, e.g. "6–8 s".
  const match = doc.match(/Undo[^\n]*?(\d+)\s*[–-]\s*(\d+)\s*s/);
  assert.ok(match, 'the document must print an undo window in seconds');
  return { min: Number(match[1]) * 1000, max: Number(match[2]) * 1000 };
}

test('[TOAST-01] undo default follows the documented window; plain delegates to provider', () => {
  const window = readActionWindow();
  const plain = resolveToastTimeout({});
  const undoable = resolveToastTimeout({ actionProps: { children: 'Undo' } });

  assert.equal(plain, undefined, 'a plain toast keeps the provider default (3–5 s)');
  assert.ok(
    (undoable ?? 0) >= window.min && (undoable ?? 0) <= window.max,
    `an undoable toast must take the printed ${window.min}–${window.max} ms window, got ${undoable}`,
  );
});

test('[TOAST-02] explicit Undo timeout cannot shorten the reading floor', () => {
  const floor = readActionWindow().min;
  const times = [4200, floor - 1, floor, floor + 1];
  assert.equal(resolveToastTimeout({ timeout: 4200 }), 4200);
  const actual = times.map(timeout => resolveToastTimeout({ timeout, actionProps: { children: 'Undo' } }));
  assert.deepEqual(actual, times.map(ms => Math.max(ms, floor)));
});

test('rapid repeats of one event share a key, so they merge instead of stacking', () => {
  const first = toastEventKey({ title: 'Archived', description: 'Row deleted' });
  const repeat = toastEventKey({ title: 'Archived', description: 'Row deleted' });
  const other = toastEventKey({ title: 'Archived', description: 'Another row' });

  assert.ok(first, 'a string title produces a key');
  assert.equal(first, repeat, 'the same event must collapse onto one key');
  assert.notEqual(first, other, 'a different description is a different event');
  assert.equal(
    toastEventKey({ title: { rendered: true } }),
    undefined,
    'a non-string title cannot be matched, so it is never merged',
  );
  assert.ok(
    TOAST_COALESCE_WINDOW_MS > 0 && TOAST_COALESCE_WINDOW_MS < 5000,
    'the merge window must be shorter than a toast lifetime',
  );
});
