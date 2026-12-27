import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  MOTION_DURATIONS,
  TAU_P,
  T_DOHERTY,
  motionDurationMs,
} from '../src/index.ts';

/**
 * `time-and-feedback.md` fixes the two bounds every duration in the system sits between: the
 * perceptual cycle `τ_p` and the Doherty threshold. `motion.ts` encodes them as `TAU_P` and
 * `T_DOHERTY`, and `motionDurationMs` interpolates between exactly those two. Nothing compared the
 * constants with the document, so a drifting bound would have gone unnoticed.
 */

const docsRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../docs');

function readDoc(relativePath: string): string {
  return readFileSync(resolve(docsRoot, relativePath), 'utf8');
}

test('[TIME-01] time-and-feedback: the perceptual cycle and Doherty bound match the document', () => {
  const markdown = readDoc('04-human/time-and-feedback.md');

  const perceptual = /\\tau_p = (\d+)\\text\{ ms\}/.exec(markdown);
  assert.ok(perceptual, 'the document states the perceptual cycle as τ_p = N ms');
  assert.equal(TAU_P, Number(perceptual[1]), 'TAU_P follows the printed perceptual cycle');

  const explicit = /Onset Delay \(\$?\\ge T_\{\\text\{Doherty\}\} = (\d+)\\text\{ ms\}/.exec(markdown);
  assert.ok(explicit, 'the document prints the Doherty onset delay as a constant');
  assert.equal(T_DOHERTY, Number(explicit[1]), 'T_DOHERTY follows the printed onset delay');
  assert.ok(/Doherty Threshold/.test(markdown), 'the Doherty threshold is stated in prose as well');
});

test('time-and-feedback: every duration token stays inside [τ_p, T_Doherty]', () => {
  const markdown = readDoc('04-human/time-and-feedback.md');
  const range = /\[(\d+), ?(\d+)\]\\text\{ ms\}/.exec(markdown);
  assert.ok(range, 'the document bounds hyperbolic durations as [low, high] ms');

  const low = Number(range[1]);
  const high = Number(range[2]);
  assert.equal(low, TAU_P, 'the printed lower bound is the perceptual cycle');
  assert.equal(high, T_DOHERTY, 'the printed upper bound is the Doherty threshold');

  const tokens = Object.entries(MOTION_DURATIONS).filter(([name]) => name !== 'cap');
  assert.equal(tokens.length, 4, 'four duration tiers');
  for (const [name, value] of tokens) {
    assert.ok(value >= low, `${name} (${value} ms) must not undercut the perceptual cycle`);
    assert.ok(value <= high, `${name} (${value} ms) must not pass the Doherty threshold`);
  }

  assert.equal(MOTION_DURATIONS.micro, TAU_P, 'the micro tier IS the perceptual cycle');
  assert.equal(MOTION_DURATIONS.cap, T_DOHERTY, 'the asymptotic cap IS the Doherty threshold');
});

test('time-and-feedback: the hyperbolic ramp is bounded by the same two constants', () => {
  assert.equal(motionDurationMs(0), TAU_P, 'a zero-distance change resolves at the cycle itself');
  assert.ok(motionDurationMs(10_000_000) < T_DOHERTY, 'a huge travel stays under the Doherty bound');
  for (const distance of [1, 60, 240, 720, 5000]) {
    const duration = motionDurationMs(distance);
    assert.ok(duration >= TAU_P, `T(${distance}) must not undercut the cycle`);
    assert.ok(duration <= T_DOHERTY, `T(${distance}) must not pass the Doherty bound`);
  }
});
