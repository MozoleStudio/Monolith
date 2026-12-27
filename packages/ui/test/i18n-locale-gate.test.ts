import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatDateDisplay,
  formatMonthYear,
  getWeekdayLabels,
  resolveWeekStart,
} from '../src/components/wave3-advanced-forms/helpers.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(
  resolve(repoRoot, 'docs/05-communication/internationalization-and-continuity.md'),
  'utf8',
);
const helpers = readFileSync(
  resolve(repoRoot, 'packages/ui/src/components/wave3-advanced-forms/helpers.ts'),
  'utf8',
);

test('the document still demands locale-driven formatting and a per-locale week start', () => {
  assert.match(doc, /Format strictly through locale rules/, 'the formatting clause moved');
  assert.match(doc, /Adapt first day of week/, 'the week-start clause moved');
});

test('[INTL-02] the same date is ordered by the locale, not by a fixed pattern', () => {
  const date = new Date(2026, 4, 10);
  const tr = formatDateDisplay(date, 'tr');
  const en = formatDateDisplay(date, 'en');
  assert.equal(tr, '10 May 2026');
  assert.equal(en, 'May 10, 2026');
  assert.notEqual(tr, en, 'two locales must not produce the same string order');
  assert.notEqual(
    formatMonthYear(2026, 4, 'tr'),
    formatMonthYear(2026, 4, 'en'),
    'the month title follows the locale as well',
  );
});

test('the week starts on the day each locale names', () => {
  assert.equal(resolveWeekStart('tr'), 1, 'the Turkish week starts on Monday');
  assert.equal(resolveWeekStart('en'), 0, 'the US English week starts on Sunday');

  const trLabels = getWeekdayLabels('tr');
  const enLabels = getWeekdayLabels('en');
  assert.equal(trLabels.length, 7);
  assert.equal(enLabels.length, 7);
  assert.notEqual(trLabels[0], enLabels[0], 'the first column is a different day in each locale');
  assert.equal(getWeekdayLabels('tr', 0)[0], 'Paz', 'an explicit Sunday start rotates the Turkish labels');
  assert.equal(getWeekdayLabels('en', 1)[0], 'Mon', 'an explicit Monday start rotates the English labels');
});

test('no hand-written month or weekday table survives', () => {
  assert.ok(helpers.includes('Intl.DateTimeFormat'), 'the labels come from Intl');
  assert.ok(helpers.includes('Intl.Locale'), 'the week start comes from Intl where the engine has it');
  for (const table of ['Ocak', 'Şubat', 'January', 'February', 'Pzt', 'Çar']) {
    assert.equal(helpers.includes(table), false, `"${table}" must not be re-typed in the source`);
  }
});
