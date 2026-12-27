import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * RTL readiness ratchet.
 *
 * `docs/05-communication/internationalization-and-continuity.md` requires logical start/end
 * properties so a `dir="rtl"` subtree mirrors without a second stylesheet. Components still carry
 * physical direction utilities, so this gate starts as a frozen inventory: the count may only
 * shrink, and any new physical utility fails immediately.
 *
 * The budget is the measured debt, not an allowance to grow.
 */

const uiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const componentsDir = resolve(uiRoot, 'src/components');

/** Physical-direction utilities that must become logical (`ms-`, `me-`, `ps-`, `pe-`, `text-start`, `start-`). */
const PHYSICAL_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'margin-inline (ml-/mr-)', regex: /\bml-[a-z0-9[]/g },
  { label: 'margin-inline (ml-/mr-) right', regex: /\bmr-[a-z0-9[]/g },
  { label: 'padding-inline (pl-/pr-)', regex: /\bpl-[a-z0-9[]/g },
  { label: 'padding-inline (pl-/pr-) right', regex: /\bpr-[a-z0-9[]/g },
  { label: 'text-align (text-left/right)', regex: /\btext-(?:left|right)\b/g },
  { label: 'inset (left-/right-)', regex: /(?<![a-z0-9_])(?<!\w-)(?:left|right)-[a-z0-9[]/g },
  { label: 'border side (border-l/r)', regex: /\bborder-[lr]\b/g },
  { label: 'corner side (rounded-l-/r-)', regex: /\brounded-[lr]\b/g },
];

/**
 * Measured inventory: the number of offending utilities per pattern. It may only go down.
 * When a migration lands, lower the number; never raise it.
 */
const PHYSICAL_BUDGET: Record<string, number> = {
  'margin-inline (ml-/mr-)': 0,
  'margin-inline (ml-/mr-) right': 0,
  'padding-inline (pl-/pr-)': 0,
  'padding-inline (pl-/pr-) right': 0,
  // Quantities keep the physical right in both directions (`data-media-and-content.md`): a currency
  // column must not drift to the left in an RTL page. Categorical labels use `text-start`.
  'text-align (text-left/right)': 3,
  // `Drawer` now uses logical `start-`/`end-` utilities, leaving zero physical inset utilities.
  'inset (left-/right-)': 0,
  'border side (border-l/r)': 0,
  'corner side (rounded-l-/r-)': 0,
};

function componentFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) componentFiles(full, acc);
    else if (entry.name.endsWith('.tsx')) acc.push(full);
  }
  return acc;
}

function stripTsxComments(source: string, fileName: string): string {
  const sourceFile = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const ranges: ts.CommentRange[] = [];
  const seen = new Set<string>();
  const addRanges = (list: ts.CommentRange[] | undefined) => {
    if (!list) return;
    for (const range of list) {
      const key = `${range.pos}:${range.end}`;
      if (!seen.has(key)) {
        seen.add(key);
        ranges.push(range);
      }
    }
  };
  const visit = (node: ts.Node) => {
    addRanges(ts.getLeadingCommentRanges(source, node.getFullStart()));
    addRanges(ts.getTrailingCommentRanges(source, node.getEnd()));
    for (const child of node.getChildren(sourceFile)) visit(child);
  };
  visit(sourceFile);
  ranges.sort((a, b) => a.pos - b.pos);

  let out = '';
  let cursor = 0;
  for (const range of ranges) {
    if (range.pos < cursor) continue;
    out += source.slice(cursor, range.pos);
    out += source.slice(range.pos, range.end).replace(/[^\n]/g, ' ');
    cursor = range.end;
  }
  out += source.slice(cursor);
  return out;
}

function measure(): Record<string, { count: number; samples: string[] }> {
  const result: Record<string, { count: number; samples: string[] }> = {};
  for (const { label } of PHYSICAL_PATTERNS) result[label] = { count: 0, samples: [] };

  for (const file of componentFiles(componentsDir)) {
    const source = stripTsxComments(readFileSync(file, 'utf8'), file);
    for (const { label, regex } of PHYSICAL_PATTERNS) {
      regex.lastIndex = 0;
      for (const match of source.matchAll(regex)) {
        result[label]!.count += 1;
        if (result[label]!.samples.length < 5) {
          result[label]!.samples.push(`${file.replace(uiRoot, '')}:${match[0].trim()}`);
        }
      }
    }
  }
  return result;
}

describe('internationalization: physical direction utilities may only shrink', () => {
  it('keeps the measured inventory at or below its frozen budget', () => {
    const measured = measure();
    const grown: string[] = [];

    for (const { label } of PHYSICAL_PATTERNS) {
      const count = measured[label]!.count;
      const budget = PHYSICAL_BUDGET[label] ?? 0;
      if (count > budget) {
        grown.push(
          `${label}: ${count} > budget ${budget}\n    ${measured[label]!.samples.join('\n    ')}`,
        );
      }
    }

    assert.deepEqual(
      grown,
      [],
      `Physical direction utilities grew beyond their budget — use logical properties instead:\n${grown.join('\n')}`,
    );
  });

  it('keeps a budget entry for every measured pattern', () => {
    for (const { label } of PHYSICAL_PATTERNS) {
      assert.equal(
        typeof PHYSICAL_BUDGET[label],
        'number',
        `missing budget entry for "${label}" — add it with tomorrow's measured count`,
      );
    }
  });
});
