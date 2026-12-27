import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { M } from '@mozole/monolith-core';
import { resolveSidebarMode } from '../src/components/wave4-navigation/Sidebar.tsx';

/**
 * The sidebar collapses on its container, not on the window.
 *
 * `docs/06-patterns/navigation-and-orientation.md` says the rail yields "on narrow containers
 * (`W <= 12M`)". The component used a `max-width` media query, which answers the *window*: a 500 px
 * column inside a 1400 px viewport kept a rail that did not fit. This gate pins the scope.
 */

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/06-patterns/navigation-and-orientation.md'), 'utf8');

test('the document still scopes the collapse to the container', () => {
  assert.match(doc, /narrow containers/, 'the container wording moved');
  assert.match(doc, /W \\le 12M/, 'the 12M threshold moved');
});

test('the threshold is 12M, and the container decides it', () => {
  const threshold = 12 * M;
  assert.equal(threshold, 720);
  // A narrow column inside a wide window must still collapse; that is the whole point.
  assert.equal(resolveSidebarMode(500, threshold, false), true);
  // A wide column inside a narrow window keeps the rail: the container has room.
  assert.equal(resolveSidebarMode(1400, threshold, true), false);
  // The viewport answers only before the parent has been measured.
  assert.equal(resolveSidebarMode(null, threshold, true), true);
  assert.equal(resolveSidebarMode(null, threshold, false), false);
  // An explicit opt-out keeps the rail at every width.
  assert.equal(resolveSidebarMode(200, null, true), false);
});
