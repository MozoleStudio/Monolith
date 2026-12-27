import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { APCA_PREFERRED, APCA_THRESHOLDS, GAMMA, focusRadius } from '@mozole/monolith-core';
import { Alert } from '../src/components/wave6-data-feedback/Alert.tsx';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/04-human/universal-accessibility.md'), 'utf8');
const tokens = readFileSync(resolve(repoRoot, 'packages/core/tokens/monolith.css'), 'utf8');

function lineWith(phrase: string): string {
  const line = doc.split('\n').find((entry) => entry.includes(phrase));
  assert.ok(line, `the document no longer prints "${phrase}"`);
  return line;
}

test('the printed floors are the exported thresholds', () => {
  const firstNumber = (line: string): number => {
    const match = line.match(/ge (\d+)/);
    assert.ok(match, `no floor found in: ${line.slice(0, 60)}`);
    return Number(match[1]);
  };

  assert.equal(firstNumber(lineWith('Primary text & headings')), APCA_THRESHOLDS.primary);
  assert.equal(firstNumber(lineWith('Secondary copy & inactive labels')), APCA_THRESHOLDS.secondary);
  assert.equal(firstNumber(lineWith('Muted metadata & placeholders')), APCA_THRESHOLDS.muted);
  assert.equal(firstNumber(lineWith('Non-text control boundaries')), APCA_THRESHOLDS.borderControl);

  const borderLine = lineWith('Non-text control boundaries');
  assert.ok(borderLine.includes(String(APCA_THRESHOLDS.focusDark)), 'the dark focus floor is printed');
  assert.ok(borderLine.includes(String(APCA_THRESHOLDS.focusLight)), 'the light focus floor is printed');
  assert.ok(lineWith('Primary text & headings').includes(String(APCA_PREFERRED.primary)), '90 is the preferred target');
});

test('the focus ring is the exact inverse of the nesting law', () => {
  const offsetLine = lineWith('outward offset');
  const offset = Number(offsetLine.match(/`(\d+) u`/)?.[1]);
  assert.equal(offset, 2, 'the printed ring offset is 2 u');
  for (const radius of [8, 16, 24, 36]) {
    assert.equal(focusRadius(radius, offset), radius + GAMMA * offset);
  }
  assert.ok(
    tokens.includes('(var(--r, 16px) + var(--gamma) * var(--focus-ring-offset))'),
    'the stylesheet expresses the same law rather than a rounded copy',
  );
  assert.ok(tokens.includes('--focus-ring-offset: 2px'), 'the printed offset is the token value');
  assert.ok(tokens.includes('--focus-ring-width: 2px'), 'the printed width is the token value');
});

test('the printed inner contour keeps its tint and its inset scale', () => {
  assert.ok(doc.includes('12.5'), 'the document prints the 2^-n tint');
  assert.ok(lineWith('inset superellipse contour').length > 0);
  assert.ok(
    tokens.includes('var(--accent) 12.5%, var(--surface-3)'),
    'the selected-row tint is 12.5 % over Surface 3, not a rounded 10 %',
  );
  assert.ok(
    tokens.includes('inset: var(--focus-ring-offset, 2px)'),
    'the keyboard contour derives its 2 u inset from --focus-ring-offset',
  );
});

test('an alert picks its live role', () => {
  const warning = renderToStaticMarkup(React.createElement(Alert, { variant: 'warning', title: 'Careful' }));
  assert.match(warning, /role="alert"/, 'a warning interrupts');
  const info = renderToStaticMarkup(React.createElement(Alert, { variant: 'info', title: 'FYI' }));
  assert.match(info, /role="status"/, 'an informational alert is polite');
});
