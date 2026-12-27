import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { M, rubberBand } from '@mozole/monolith-core';
import { releaseVelocity } from '../src/utils/spring-settle.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/06-patterns/direct-manipulation-and-gestures.md'), 'utf8');

function source(relative: string): string {
  return readFileSync(resolve(repoRoot, relative), 'utf8');
}

test('the printed dead zone is the one the resizer arms with', () => {
  const printed = doc.match(/Dead-Zone Threshold \$M \/ 15 = (\d+)\\text\{ u\}\$/);
  assert.ok(printed, 'direct-manipulation-and-gestures.md no longer prints the dead zone');
  assert.equal(Number(printed[1]), M / 15);
  assert.equal(M / 15, 4);
  const panel = source('packages/ui/src/components/wave6-data-feedback/ResizablePanel.tsx');
  assert.match(panel, /const DEAD_ZONE_PX = M \/ 15;/, 'the resizer must arm on the printed dead zone');
});

test('the printed coupling window is a suppression of transitions, not a shorter duration', () => {
  const printed = doc.match(/`≤ (\d+) ms`, Pöppel/);
  assert.ok(printed, 'the document no longer prints the simultaneity window');
  assert.equal(Number(printed[1]), 30);
  // 1:1 tracking means no transition during contact; a 30 ms transition would itself lag.
  const tokens = source('packages/core/src/generate-tokens.ts');
  assert.match(
    tokens,
    /\.monolith-slider-root\[data-dragging\] \.monolith-slider-indicator \{\s*transition-duration: 0ms;/,
    'a dragged surface must drop its duration outright',
  );
  assert.ok(tokens.includes('inset-inline-start 0ms linear'), 'the thumb follows the pointer with no easing');
});

test('the printed band is asymptotic and never exceeded', () => {
  const printed = doc.match(/D = 2M = (\d+)/);
  assert.ok(printed, 'the document no longer prints the band reach');
  const reach = Number(printed[1]);
  assert.equal(reach, 2 * M);
  assert.ok(rubberBand(1e9, reach) < reach, 'no pointer can drag past the printed reach');
});

test('release velocity is inherited rather than reset', () => {
  // C1 conservation: the settle solver must be fed the gesture's own velocity.
  const forward = [
    { x: 0, y: 0, t: 0 },
    { x: 40, y: 0, t: 16 },
    { x: 90, y: 0, t: 32 },
  ];
  const velocity = releaseVelocity(forward);
  assert.ok(Number.isFinite(velocity), 'the sampler returns a finite velocity');
  assert.ok(velocity > 0, `positive-direction drag must produce positive release velocity (got ${velocity})`);

  const backward = [
    { x: 0, y: 0, t: 0 },
    { x: -40, y: 0, t: 16 },
    { x: -90, y: 0, t: 32 },
  ];
  const reverseVelocity = releaseVelocity(backward);
  assert.ok(Number.isFinite(reverseVelocity), 'the sampler returns a finite reverse velocity');
  assert.ok(
    reverseVelocity < 0,
    `negative-direction drag must produce negative release velocity (got ${reverseVelocity})`,
  );

  const faster = [
    { x: 0, y: 0, t: 0 },
    { x: 80, y: 0, t: 16 },
    { x: 180, y: 0, t: 32 },
  ];
  const fasterVelocity = releaseVelocity(faster);
  assert.ok(Number.isFinite(fasterVelocity), 'the sampler returns a finite faster velocity');
  assert.ok(
    fasterVelocity > velocity,
    `faster drag must scale release velocity monotonically (${fasterVelocity} <= ${velocity})`,
  );

  const drawer = source('packages/ui/src/components/wave5-overlays/Drawer.tsx');
  assert.match(drawer, /releaseVelocity\(/, 'the drawer hands its release velocity to the settle');
});
