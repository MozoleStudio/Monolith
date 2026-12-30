import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Card, Heading, Region, Section, Text } from '../src/index.ts';

/**
 * Consumption gates.
 *
 * Every other suite in this package proves that a *resolver* returns the documented number. That
 * is not the same claim as "the component obeys the document": twice in this repository's history
 * the resolver was correct while the consumer drifted — a `0.95 + 9 / s` line-height in `Text` and
 * `Heading`, a rounded card inset instead of `⌈R / γ⌉`, an intensity guard that was simply absent.
 *
 * These gates read the number out of the document, then measure the style the component actually
 * renders. A component that stops consuming its law turns red even while the law stays correct,
 * and a document that changes its printed numbers turns red as well.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const docsRoot = resolve(testDir, '../../../docs');

function readDoc(relativePath: string): string {
  return readFileSync(resolve(docsRoot, relativePath), 'utf8');
}

/* -------------------------------------------------------------------------- */
/* Markdown table reading                                                     */
/* -------------------------------------------------------------------------- */

interface DocTable {
  header: string[];
  rows: string[][];
}

/** Splits a Markdown table row on unescaped pipes and trims every cell. */
function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    const char = trimmed[i];
    if (char === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
    } else if (char === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseTables(markdown: string): DocTable[] {
  const lines = markdown.split('\n');
  const tables: DocTable[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line.trim().startsWith('|')) continue;
    const separator = lines[i + 1] ?? '';
    if (!/^\s*\|[\s:|-]+\|\s*$/.test(separator)) continue;

    const header = splitRow(line);
    const rows: string[][] = [];
    let j = i + 2;
    while (j < lines.length && lines[j]!.trim().startsWith('|')) {
      rows.push(splitRow(lines[j]!));
      j++;
    }
    tables.push({ header, rows });
    i = j - 1;
  }
  return tables;
}

function findTable(markdown: string, headerPrefix: string): DocTable {
  const table = parseTables(markdown).find((candidate) =>
    (candidate.header[0] ?? '').startsWith(headerPrefix),
  );
  assert.ok(table, `Missing the table whose first header is "${headerPrefix}…"`);
  return table;
}

/** First numeric literal of a cell such as `` `12.00 u` `` or `**Dense `360 u`**`. */
function cellNumber(cell: string): number {
  const cleaned = cell.replace(/\*\*/g, '').replace(/`/g, '').replace(/\*/g, '');
  const match = cleaned.match(/-?\d+(?:\.\d+)?/);
  assert.ok(match, `Cell "${cell}" does not contain a number`);
  return Number(match[0]);
}

function closeTo(actual: number, expected: number, tolerance: number, what: string): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${what}: expected ${expected} ± ${tolerance}, got ${actual}`,
  );
}

/* -------------------------------------------------------------------------- */
/* Rendered style reading                                                     */
/* -------------------------------------------------------------------------- */

function render(element: React.ReactElement): string {
  return renderToStaticMarkup(element);
}

function declarations(markup: string): string {
  const match = markup.match(/style="([^"]*)"/);
  assert.ok(match, `Rendered markup carries no style attribute:\n${markup}`);
  return match[1]!;
}

/** Reads one inline declaration out of a rendered element. */
function declaration(markup: string, property: string): string {
  const style = declarations(markup);
  const match = style.match(new RegExp(`(?:^|;)${property}:([^;]+)`));
  assert.ok(match, `Rendered markup declares no ${property}:\n${style}`);
  return match[1]!.trim();
}

const FLOWING_LINE_HEIGHT = /^calc\(1 \+ ([\d.]+) \/ var\(--fs-px\)\)$/;
const FLOWING_TRACKING = /^calc\(\(([\d.]+) \/ var\(--fs-px\) - 1\) \* ([\d.]+)em\)$/;

/* -------------------------------------------------------------------------- */
/* 1 · Typography: line-height and tracking, as the document prints them      */
/* -------------------------------------------------------------------------- */

describe('typography-and-reading: components emit the documented line-height and tracking', () => {
  const markdown = readDoc('02-mathematics/typography-and-reading.md');
  const table = findTable(markdown, 'Font Size');

  interface TypeRow {
    size: number;
    lineHeight: number;
    lineBox: number;
    tracking: number;
  }

  const rows: TypeRow[] = table.rows.map((row) => ({
    size: cellNumber(row[0]!),
    lineHeight: cellNumber(row[1]!),
    lineBox: cellNumber(row[2]!),
    tracking: cellNumber(row[3]!),
  }));

  // The document prints the return-sweep channel as M / 2^n = 7.5 u; the table row at s = 15 is
  // the exact fixed point (lineHeight 1.500) and the row whose tracking is zero.
  const referenceRow = rows.find((row) => row.tracking === 0);
  assert.ok(referenceRow, 'The typographic table must print the zero-tracking body reference');
  const bodyReference = referenceRow.size;
  const returnSweep = (referenceRow.lineHeight - 1) * referenceRow.size;

  // Δ0 = 1 / (n · 2^n) = 1 / 24, recovered from the table so that the gate never hardcodes it.
  const quanta = rows
    .filter((row) => row.size !== bodyReference)
    .map((row) => row.tracking / (bodyReference / row.size - 1));
  const trackingQuantum = quanta.reduce((sum, value) => sum + value, 0) / quanta.length;

  it('the document states the closed forms this gate measures', () => {
    assert.ok(
      markdown.includes('1 + \\frac{7.5}{s}'),
      'typography-and-reading.md must print lineHeight(s) = 1 + 7.5 / s',
    );
    assert.ok(
      markdown.includes('\\frac{1}{24}'),
      'typography-and-reading.md must print the tracking quantum Δ0 = 1 / 24',
    );
    closeTo(returnSweep, 7.5, 1e-9, 'return-sweep channel M / 2^n read from the table');
    closeTo(trackingQuantum, 1 / 24, 2e-4, 'tracking quantum Δ0 read from the table');
    assert.equal(rows.length, 10, 'The computed typographic table prints ten sizes');
  });

  it('[TYPE-02] Text and Heading emit 1 + 7.5/s and Δ0·(15/s − 1) for every printed size', () => {
    const consumers: Array<[string, React.ReactElement]> = [
      ['Text body', React.createElement(Text, null, 'x')],
      ['Text label', React.createElement(Text, { variant: 'label' }, 'x')],
      ...([1, 2, 3, 4, 5, 6] as const).map(
        (step): [string, React.ReactElement] => [
          `Heading step ${step}`,
          React.createElement(Heading, { step }, 'x'),
        ],
      ),
    ];

    for (const [label, element] of consumers) {
      const markup = render(element);

      const lineHeightExpression = declaration(markup, 'line-height');
      const lineHeightMatch = lineHeightExpression.match(FLOWING_LINE_HEIGHT);
      assert.ok(
        lineHeightMatch,
        `${label} must emit calc(1 + M/2^n / var(--fs-px)); got "${lineHeightExpression}"`,
      );
      const channel = Number(lineHeightMatch[1]);
      closeTo(
        channel,
        returnSweep,
        1e-9,
        `${label}: line-height numerator must be the documented M/2^n`,
      );

      const trackingExpression = declaration(markup, 'letter-spacing');
      const trackingMatch = trackingExpression.match(FLOWING_TRACKING);
      assert.ok(
        trackingMatch,
        `${label} must emit calc((B0 / var(--fs-px) - 1) * Δ0em); got "${trackingExpression}"`,
      );
      const emittedBody = Number(trackingMatch[1]);
      const emittedQuantum = Number(trackingMatch[2]);
      closeTo(emittedBody, bodyReference, 1e-9, `${label}: tracking must centre at B0`);
      closeTo(emittedQuantum, trackingQuantum, 1e-4, `${label}: tracking quantum must be Δ0`);

      for (const row of rows) {
        closeTo(
          1 + channel / row.size,
          row.lineHeight,
          5e-4,
          `${label}: lineHeight(${row.size})`,
        );
        closeTo(
          row.size * (1 + channel / row.size),
          row.lineBox,
          5e-3,
          `${label}: lineBox(${row.size})`,
        );
        closeTo(
          emittedQuantum * (emittedBody / row.size - 1),
          row.tracking,
          5e-5,
          `${label}: tracking(${row.size})`,
        );
      }
    }
  });

  it('the resolved (viewport-locked) path keeps the same inverse laws', () => {
    for (const [label, element] of [
      ['Text body @1440', React.createElement(Text, { viewportWidth: 1440 }, 'x')],
      ['Heading step 6 @1440', React.createElement(Heading, { step: 6, viewportWidth: 1440 }, 'x')],
    ] as Array<[string, React.ReactElement]>) {
      const markup = render(element);
      const size = Number(declaration(markup, 'font-size').replace('px', ''));
      const lineHeight = Number(declaration(markup, 'line-height'));
      const tracking = Number(declaration(markup, 'letter-spacing').replace('em', ''));

      closeTo(lineHeight, 1 + returnSweep / size, 1e-3, `${label}: line-height at ${size}px`);
      closeTo(
        tracking,
        trackingQuantum * (bodyReference / size - 1),
        1e-4,
        `${label}: tracking at ${size}px`,
      );
    }
  });
});

/* -------------------------------------------------------------------------- */
/* 2 · Geometry: the card padding ceiling ⌈R / γ⌉                            */
/* -------------------------------------------------------------------------- */

describe('geometry-and-continuity: Card emits the documented corner-derived padding', () => {
  const markdown = readDoc('02-mathematics/geometry-and-continuity.md');
  const table = findTable(markdown, 'Short Side');

  interface RadiusRow {
    shortSide: number;
    radius: number;
    panelPad: number;
  }

  // Editorial columns of the printed radius table: `S0 | R | C(R) | R/γ` (then the Dense triple).
  const rows: RadiusRow[] = table.rows.map((row) => ({
    shortSide: cellNumber(row[0]!),
    radius: cellNumber(row[1]!),
    panelPad: cellNumber(row[3]!),
  }));

  const gamma = Number(markdown.match(/\\gamma\(3\)[\s\S]{0,80}?\\approx ([\d.]+)/)?.[1]);

  it('the document prints P_md = ⌈R / γ⌉ and P_lg = R', () => {
    assert.ok(
      markdown.includes('P_{\\text{md}} = \\lceil R / \\gamma \\rceil'),
      'geometry-and-continuity.md must state the card padding ceiling',
    );
    assert.ok(markdown.includes('P_{\\text{lg}} = R'), 'the document must state P_lg = R');
    closeTo(gamma, 1.41975, 1e-5, 'γ(3) read from the document');
    assert.equal(rows.length, 10, 'The radius table prints ten short sides');
  });

  it('[GEO-02] Card md is the ceiling of the printed R/γ and Card lg is the printed R', () => {
    const hasPopupPadClass = (html: string): boolean => {
      const match = /class="([^"]*)"/.exec(html);
      return Boolean(match && new Set(match[1]!.split(/\s+/)).has('monolith-popup-pad'));
    };
    for (const row of rows) {
      const markup = render(React.createElement(Card, { padding: 'md', shortSide: row.shortSide }));
      assert.equal(
        hasPopupPadClass(markup),
        true,
        `Card md at S0 = ${row.shortSide} must apply the monolith-popup-pad class`,
      );
      const padding = Number(declaration(markup, '--monolith-popup-pad').replace('px', ''));
      const radius = Number(declaration(markup, '--r').replace('px', ''));

      closeTo(radius, row.radius, 5e-3, `Card --r for S0 = ${row.shortSide}`);
      closeTo(row.panelPad, row.radius / gamma, 0.01, `printed R/γ at S0 = ${row.shortSide}`);

      // The document prints R/γ to two decimals; the law is the ceiling of the exact ratio.
      const ceiling = Math.ceil(radius / gamma - 1e-9);
      assert.equal(
        padding,
        ceiling,
        `Card md at S0 = ${row.shortSide} must be ⌈R/γ⌉ = ${ceiling}, got ${padding}`,
      );

      const largeMarkup = render(React.createElement(Card, { padding: 'lg', shortSide: row.shortSide }));
      assert.equal(
        hasPopupPadClass(largeMarkup),
        true,
        `Card lg at S0 = ${row.shortSide} must apply the monolith-popup-pad class`,
      );
      const large = Number(declaration(largeMarkup, '--monolith-popup-pad').replace('px', ''));
      closeTo(large, row.radius, 5e-3, `Card lg at S0 = ${row.shortSide} must equal R`);
    }
  });
});

/* -------------------------------------------------------------------------- */
/* 3 · Rhythm: the intensity monotonicity guard                               */
/* -------------------------------------------------------------------------- */

interface LayoutStepValues {
  hairline: number;
  block: number;
  gutter: number;
  section: number;
}

type ParsedSpacing =
  | { kind: 'plain'; token: string; factor: number | null }
  | { kind: 'guarded'; cushionToken: string; baseToken: string; token: string; factor: number };

const GUARDED_SPACING =
  /^max\(calc\(var\((--[\w-]+)\) \+ var\((--[\w-]+)\)\), calc\(var\((--[\w-]+)\) \* ([\d.]+)\)\)$/;
const SCALED_SPACING = /^calc\(var\((--[\w-]+)\) \* ([\d.]+)\)$/;
const PLAIN_SPACING = /^var\((--[\w-]+)\)$/;

function parseSpacing(markup: string): ParsedSpacing {
  const gap = declaration(markup, 'gap');

  const guarded = gap.match(GUARDED_SPACING);
  if (guarded) {
    return {
      kind: 'guarded',
      baseToken: guarded[1]!,
      cushionToken: guarded[2]!,
      token: guarded[3]!,
      factor: Number(guarded[4]),
    };
  }

  const scaled = gap.match(SCALED_SPACING);
  if (scaled) return { kind: 'plain', token: scaled[1]!, factor: Number(scaled[2]) };

  const plain = gap.match(PLAIN_SPACING);
  if (plain) return { kind: 'plain', token: plain[1]!, factor: null };

  assert.fail(`Unrecognised spacing expression emitted by the component: "${gap}"`);
}

describe('rhythm-and-spacing: the intensity guard keeps compact Level 4 above block', () => {
  const markdown = readDoc('02-mathematics/rhythm-and-spacing.md');
  const table = findTable(markdown, 'Profile & Width');

  const row = table.rows.find(
    (candidate) => candidate[0]!.includes('Dense') && candidate[0]!.includes('360'),
  );
  assert.ok(row, 'The computed spacing table must print the Dense 360 u row');

  // Profile & Width | hairline | inline | micro | tight | snug | sibling | loose | block | gutter | section
  const steps: LayoutStepValues = {
    hairline: cellNumber(row[1]!),
    block: cellNumber(row[8]!),
    gutter: cellNumber(row[9]!),
    section: cellNumber(row[10]!),
  };

  // `compact`: 0.75× (`3/4`), `roomy`: 1.25× (`5/4`), read from the document itself.
  const compactFactor = Number(markdown.match(/`compact`:\*\* \$([\d.]+)\\times\$/)?.[1]);
  const roomyFactor = Number(markdown.match(/`roomy`:\*\* \$([\d.]+)\\times\$/)?.[1]);

  /** Value of an emitted spacing token, resolved through the document's own vocabulary. */
  function docValue(token: string): number {
    switch (token) {
      case '--space-block':
      case '--space-level-3':
        return steps.block;
      case '--space-hairline':
        return steps.hairline;
      case '--space-section':
      case '--space-level-4':
        return steps.section;
      case '--space-gutter':
        return steps.gutter;
      default:
        assert.fail(`The document does not price "${token}" in its computed spacing table`);
    }
  }

  it('the document states the multipliers and the Level 4 clamp', () => {
    closeTo(compactFactor, 0.75, 1e-9, 'compact multiplier');
    closeTo(roomyFactor, 1.25, 1e-9, 'roomy multiplier');
    assert.ok(
      markdown.includes('MUST clamp strictly above `block`'),
      'rhythm-and-spacing.md must state the Level 4 monotonicity guard',
    );
    // The document's own premise: the unguarded compact value falls below block in Dense at 360 u.
    assert.ok(
      compactFactor * steps.section < steps.block,
      'the printed Dense 360 u numbers must make the guard load-bearing',
    );
  });

  it('[SPACE-04] compact Level 4 and gutter clamp strictly above block, at the printed Dense numbers', () => {
    const consumers: Array<[string, React.ReactElement]> = [
      ['Section level 4', React.createElement(Section, { level: 4, intensity: 'compact' }, 'x')],
      ['Section step section', React.createElement(Section, { step: 'section', intensity: 'compact' }, 'x')],
      ['Section step gutter', React.createElement(Section, { step: 'gutter', intensity: 'compact' }, 'x')],
      ['Region level 4', React.createElement(Region, { level: 4, intensity: 'compact' }, 'x')],
    ];

    for (const [label, element] of consumers) {
      const parsed = parseSpacing(render(element));
      assert.ok(parsed.kind === 'guarded', `${label} must emit the monotonicity clamp`);

      const { baseToken, cushionToken, token, factor } = parsed;
      assert.equal(baseToken, '--space-block', `${label} must clamp against the block step`);
      closeTo(factor, compactFactor, 1e-9, `${label}: intensity multiplier`);

      const cushion = docValue(cushionToken);
      assert.ok(cushion > 0, `${label}: the clamp cushion must be a priced positive step`);

      const produced = Math.max(docValue(baseToken) + cushion, factor * docValue(token));
      assert.ok(
        produced > steps.block,
        `${label}: compact spacing ${produced} must stay strictly above block ${steps.block}`,
      );
      closeTo(
        produced,
        Math.max(steps.block + steps.hairline, compactFactor * docValue(token)),
        1e-9,
        `${label}: clamped value`,
      );
    }
  });

  it('compact stays unclamped on Level 1, guards Levels 2–4 above the preceding canonical level, and roomy scales without a clamp', () => {
    closeTo(compactFactor, 0.75, 1e-9, 'compact multiplier');

    const level1 = parseSpacing(render(React.createElement(Section, { level: 1, intensity: 'compact' }, 'x')));
    assert.equal(level1.kind, 'plain', 'compact level 1 has no lower level and must not clamp');
    assert.equal(level1.factor, compactFactor, 'compact level 1 must scale by 0.75');

    const guardedLevels: Array<[2 | 3, string]> = [
      [2, '--space-micro'],
      [3, '--space-sibling'],
    ];
    for (const [level, expectedBase] of guardedLevels) {
      const parsed = parseSpacing(render(React.createElement(Section, { level, intensity: 'compact' }, 'x')));
      assert.equal(parsed.kind, 'guarded', `compact level ${level} must guard against ${expectedBase}`);
      assert.equal(parsed.baseToken, expectedBase);
      assert.equal(parsed.cushionToken, '--space-hairline');
      assert.equal(parsed.factor, compactFactor, `compact level ${level} must scale by 0.75`);
    }

    const compactTight = parseSpacing(render(React.createElement(Section, { step: 'tight', intensity: 'compact' }, 'x')));
    assert.equal(compactTight.kind, 'guarded', 'compact tight must guard strictly above micro');
    assert.equal(compactTight.baseToken, '--space-micro');

    const compactLoose = parseSpacing(render(React.createElement(Section, { step: 'loose', intensity: 'compact' }, 'x')));
    assert.equal(compactLoose.kind, 'guarded', 'compact loose must guard strictly above sibling');
    assert.equal(compactLoose.baseToken, '--space-sibling');

    const roomy = parseSpacing(render(React.createElement(Section, { step: 'block', intensity: 'roomy' }, 'x')));
    assert.equal(roomy.kind, 'plain', 'roomy must not clamp a minor step');
    assert.equal(roomy.factor, roomyFactor, 'roomy must scale by 1.25');

    const regular = parseSpacing(render(React.createElement(Section, { level: 4 }, 'x')));
    assert.equal(regular.kind, 'plain', 'regular intensity must pass the token through');
    assert.equal(regular.factor, null, 'regular intensity must not scale the token');
  });
});
