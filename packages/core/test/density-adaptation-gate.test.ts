import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BODY_GROWTH_RATIO,
  FOURTH_ROOT_GAMMA,
  M,
  N,
  SQRT_GAMMA,
  profileCap,
} from '../src/constants.ts';
import type { Density } from '../src/constants.ts';
import { MIN_LABEL_PX, VIEWPORT_MAX, VIEWPORT_MIN, bodySize, fluidProgress, scaleRatio } from '../src/scale.ts';
import { CONTROL_HEIGHTS, LAYOUT_LIMITS } from '../src/scale.ts';
import { generateMonolithCss } from '../src/generate-tokens.ts';

/**
 * Gate for `docs/01-axioms/adaptation-and-density.md`.
 *
 * The document is *opened from disk* and its own cells are the expectation: the eight printed
 * `t(W)` table rows, the two closed forms in §"Closed-Form Body and Ratio Laws", and every cell of
 * the "Complete Profile Comparison" table. Each printed number is compared with the number
 * `fluidProgress`, `bodySize`, `scaleRatio` and `profileCap` return, and then with the value the
 * generated stylesheet publishes, so the gate measures consumption and not only a symbol.
 *
 * Tolerances are written next to each assertion and never widened silently:
 *  · a cell printed with d decimals carries a rounding error of at most 0.5 * 10^-d;
 *  · the stylesheet rounds `--gamma` to five decimals, so a formula evaluated from the published
 *    token may differ from the closed form by up to 1e-5 (relative), not more.
 *
 * The document prints no control-height row. `CONTROL_HEIGHTS.dense` is therefore checked against
 * the emitted `--ctrl-*` tokens only, and the report says so instead of inventing a comparison.
 */

const testDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(testDir, '..', '..', '..');
const specification = readFileSync(join(repoRoot, 'docs/01-axioms/adaptation-and-density.md'), 'utf8');
const stylesheet = generateMonolithCss();

/** Rounding slack of a cell printed with `decimals` digits: half of the last printed digit. */
function printedRounding(decimals: number): number {
  return 0.5 * Math.pow(10, -decimals);
}

function assertPrinted(actual: number, printed: number, decimals: number, label: string): void {
  const tolerance = printedRounding(decimals);
  const delta = Math.abs(actual - printed);
  assert.ok(
    delta <= tolerance,
    `${label}: code ${actual} vs printed ${printed} — |Δ| ${delta} exceeds the ${tolerance} rounding slack of a ${decimals}-decimal cell`,
  );
}

/* ------------------------------------------------------------------------------------------
   Stylesheet reading: the generated CSS is the consuming artifact, so its published formulas
   are parsed and evaluated rather than merely searched for.
   ------------------------------------------------------------------------------------------ */

/** Text between `selector {` and its matching `}`, with CSS comments removed. */
function cssBlock(css: string, selector: string): string {
  const head = `${selector} {`;
  const start = css.indexOf(head);
  assert.notEqual(start, -1, `the generated stylesheet publishes a \`${selector}\` block`);
  let depth = 0;
  for (let i = start + head.length - 1; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        return css.slice(start + head.length, i).replace(/\/\*[\s\S]*?\*\//g, '');
      }
    }
  }
  throw new Error(`unterminated \`${selector}\` block`);
}

function declarations(block: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    found.set(match[1], match[2].trim());
  }
  return found;
}

const rootDeclarations = declarations(cssBlock(stylesheet, ':root'));
const densityDeclarations: Record<Density, Map<string, string>> = {
  editorial: declarations(cssBlock(stylesheet, '[data-density="editorial"]')),
  dense: declarations(cssBlock(stylesheet, '[data-density="dense"]')),
};

const CSS_UNITS = new Set(['px', 'ch', 'em', 'rem', 'ms', 's', 'deg', '%']);

function tokenizeExpression(expression: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < expression.length) {
    const char = expression[i];
    if (/\s/.test(char)) {
      i += 1;
      continue;
    }
    if (expression.startsWith('--', i)) {
      let j = i + 2;
      while (j < expression.length && /[a-z0-9-]/i.test(expression[j])) j += 1;
      tokens.push(expression.slice(i, j));
      i = j;
      continue;
    }
    if (/[0-9.]/.test(char)) {
      let j = i;
      while (j < expression.length && /[0-9.]/.test(expression[j])) j += 1;
      const rawNum = expression.slice(i, j);
      let k = j;
      while (k < expression.length && /[a-z%]/i.test(expression[k])) k += 1;
      const unit = expression.slice(j, k);
      if (unit !== '' && !CSS_UNITS.has(unit)) {
        throw new Error(`unhandled CSS unit \`${unit}\` in \`${expression}\``);
      }
      tokens.push(unit === 'rem' ? String(Number(rawNum) * 16) : rawNum);
      i = k;
      continue;
    }
    if (/[a-z]/i.test(char)) {
      let j = i;
      while (j < expression.length && /[a-z0-9-]/i.test(expression[j])) j += 1;
      tokens.push(expression.slice(i, j));
      i = j;
      continue;
    }
    if ('+-*/(),'.includes(char)) {
      tokens.push(char);
      i += 1;
      continue;
    }
    throw new Error(`unhandled character \`${char}\` in \`${expression}\``);
  }
  return tokens;
}

/**
 * Evaluates the subset of CSS math the stylesheet uses (`calc`, `var` with fallback, `pow`, `min`,
 * `max`, `clamp`) so a published formula can be compared with the JavaScript law. Length units are
 * dropped because every value in this document is a plain number of `u` (= px).
 */
function evaluateCssMath(expression: string, scope: Map<string, string>, depth = 0): number {
  assert.ok(depth < 16, `custom-property resolution of \`${expression}\` terminated`);
  const tokens = tokenizeExpression(expression);
  let position = 0;

  const resolveName = (name: string, fallback: string | undefined): number => {
    const declared = scope.get(name) ?? rootDeclarations.get(name);
    if (declared === undefined) {
      if (fallback === undefined) throw new Error(`\`${name}\` is not published by the stylesheet`);
      return evaluateCssMath(fallback, scope, depth + 1);
    }
    return evaluateCssMath(declared, scope, depth + 1);
  };

  const parseExpression = (): number => {
    let value = parseTerm();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position];
      position += 1;
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  };

  const parseTerm = (): number => {
    let value = parseUnary();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position];
      position += 1;
      const right = parseUnary();
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  };

  const parseUnary = (): number => {
    if (tokens[position] === '-') {
      position += 1;
      return -parseUnary();
    }
    if (tokens[position] === '+') {
      position += 1;
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const token = tokens[position];
    if (token === '(') {
      position += 1;
      const value = parseExpression();
      assert.equal(tokens[position], ')', `unbalanced parenthesis in \`${expression}\``);
      position += 1;
      return value;
    }
    const numeric = Number(token);
    if (token !== '' && !Number.isNaN(numeric)) {
      position += 1;
      return numeric;
    }
    position += 1;
    assert.equal(tokens[position], '(', `\`${token}\` is not a function call in \`${expression}\``);
    position += 1;
    if (token === 'var') {
      const name = tokens[position];
      assert.match(name, /^--[a-z0-9-]+$/, `\`${expression}\` uses an invalid custom property name`);
      position += 1;
      let fallback: string | undefined;
      if (tokens[position] === ',') {
        position += 1;
        const collected: string[] = [];
        let nesting = 0;
        while (position < tokens.length && !(tokens[position] === ')' && nesting === 0)) {
          if (tokens[position] === '(') nesting += 1;
          if (tokens[position] === ')') nesting -= 1;
          collected.push(tokens[position]);
          position += 1;
        }
        fallback = collected.join(' ');
      }
      assert.equal(tokens[position], ')', `unterminated \`var(${name})\``);
      position += 1;
      return resolveName(name, fallback);
    }
    const args: number[] = [];
    if (tokens[position] !== ')') {
      args.push(parseExpression());
      while (tokens[position] === ',') {
        position += 1;
        args.push(parseExpression());
      }
    }
    assert.equal(tokens[position], ')', `unterminated \`${token}(\`)`);
    position += 1;
    if (token === 'calc') return args[0];
    if (token === 'pow') return Math.pow(args[0], args[1]);
    if (token === 'min') return Math.min(...args);
    if (token === 'max') return Math.max(...args);
    if (token === 'clamp') return Math.min(Math.max(args[0], args[1]), args[2]);
    throw new Error(`unhandled CSS function \`${token}\``);
  };

  const value = parseExpression();
  assert.equal(position, tokens.length, `\`${expression}\` was only partially evaluated`);
  return value;
}

/** Evaluates a published custom property under a density profile at progress `t`. */
function evalToken(property: string, density: Density, t: number): number {
  const scope = new Map(densityDeclarations[density]);
  scope.set('--fluid-t', String(t));
  const declared = scope.get(property) ?? rootDeclarations.get(property);
  assert.ok(declared, `the stylesheet publishes \`${property}\` for ${density}`);
  return evaluateCssMath(declared, scope);
}

/** The table row whose first cell names `key`; prose that merely mentions the words is not a row. */
function tableRow(key: string): string {
  const line = specification
    .split('\n')
    .find((candidate) => candidate.trimStart().startsWith('|') && candidate.includes(key));
  assert.ok(line, `the document prints a \`${key}\` row`);
  return line;
}

/* ------------------------------------------------------------------------------------------ */

interface ProgressRow {
  width: number;
  ratioM: number;
  printed: string;
}

const progressRows: ProgressRow[] = specification
  .split('\n')
  .map((line) => line.match(/^\|\s*`(\d+) u`\s*\|\s*\$(\d+)M\$\s*\|\s*`([\d.]+)`\s*\|/))
  .filter((match): match is RegExpMatchArray => match !== null)
  .map((match) => ({ width: Number(match[1]), ratioM: Number(match[2]), printed: match[3] }));

test('[DENSITY-01] the printed t(W) table is reproduced by fluidProgress at every printed width', () => {
  assert.equal(progressRows.length, 8, 'the document prints eight container-width rows');
  assert.equal(VIEWPORT_MIN, M * 6, 'W_min is the printed 6M = 360 u');
  assert.equal(VIEWPORT_MAX, M * 24, 'W_max is the printed 24M = 1440 u');

  let previousT = -Infinity;
  for (const row of progressRows) {
    assert.equal(row.width, row.ratioM * M, `the printed ${row.ratioM}M cell is ${row.ratioM} * M = ${row.width} u`);
    const printedT = Number(row.printed);
    assert.equal(row.printed.split('.')[1].length, 4, `the ${row.width} u cell is printed with four decimals`);
    assertPrinted(fluidProgress(row.width), printedT, 4, `t(${row.width})`);
    assert.ok(fluidProgress(row.width) > previousT, `t(W) rises monotonically through ${row.width} u`);
    previousT = fluidProgress(row.width);
  }

  assert.equal(fluidProgress(progressRows[0].width), 0, 'the 6M floor lands exactly on t = 0');
  assert.equal(fluidProgress(progressRows[progressRows.length - 1].width), 1, 'the 24M ceiling lands exactly on t = 1');
  assert.equal(fluidProgress(0), 0, 'widths below the floor clamp to t = 0');
  assert.equal(fluidProgress(4000), 1, 'widths above the ceiling clamp to t = 1');
});

test('the closed-form B(t) and r(t) laws printed in the document are the laws bodySize and scaleRatio implement', () => {
  // Both laws are read from the document before they are used as the expectation.
  assert.match(
    specification,
    /B\(t\) = B\(0\)\\left\(1 \+ 2\^\{-n\} t\\right\)/,
    'the document prints B(t) = B(0)(1 + 2^-n t)',
  );
  assert.match(
    specification,
    /r\(t\) = r\(0\)\\cdot\\left\[\\frac\{r\(1\)\}\{r\(0\)\}\\right\]\^\{t\}/,
    'the document prints r(t) = r(0)·[r(1)/r(0)]^t',
  );
  const printedGrowth = Number(tableRow('Wide body size').match(/Identical \$2\^\{-n\} = ([\d.]+)\\%\$/)?.[1]);
  assertPrinted(BODY_GROWTH_RATIO * 100, printedGrowth, 1, 'the printed 2^-n growth margin');
  assert.equal(BODY_GROWTH_RATIO, Math.pow(2, -N), 'BODY_GROWTH_RATIO is exactly 2^-n');

  const grid = [0, 0.05, 0.17, 0.33, 0.4425, 0.5, 0.6081, 0.75, 0.8407, 0.93, 1];
  for (const density of ['editorial', 'dense'] as const) {
    const b0 = bodySize(0, density);
    const r0 = scaleRatio(0, density);
    const r1 = scaleRatio(1, density);
    for (const t of grid) {
      const closedFormBody = b0 * (1 + BODY_GROWTH_RATIO * t);
      const closedFormRatio = r0 * Math.pow(r1 / r0, t);
      assert.ok(
        Math.abs(bodySize(t, density) - closedFormBody) <= 1e-12,
        `${density} B(${t}) = ${bodySize(t, density)} is the closed form ${closedFormBody}`,
      );
      assert.ok(
        Math.abs(scaleRatio(t, density) - closedFormRatio) <= 1e-12,
        `${density} r(${t}) = ${scaleRatio(t, density)} is the closed form ${closedFormRatio}`,
      );
    }
  }
});

test('every printed cell of the profile comparison table resolves from M, n and gamma', () => {
  const corner = tableRow('Corner radius cap');
  assertPrinted(profileCap('editorial'), Number(corner.match(/\$M = (\d+)\\text\{ u\}\$/)?.[1]), 0, 'Editorial M_p');
  assertPrinted(profileCap('dense'), Number(corner.match(/\$M \/ n = (\d+)\\text\{ u\}\$/)?.[1]), 0, 'Dense M_p');

  const base = tableRow('Base body size');
  assertPrinted(bodySize(0, 'editorial'), Number(base.match(/\$M \/ 4 = ([\d.]+)\\text\{ u\}\$/)?.[1]), 2, 'Editorial B(0)');
  assertPrinted(
    bodySize(0, 'dense'),
    Number(base.match(/\\sqrt\{\\gamma\} = ([\d.]+)\\text\{ u\}\$/)?.[1]),
    2,
    'Dense B(0)',
  );
  assert.equal(bodySize(0, 'editorial'), M / 4, 'Editorial B(0) is exactly M/4');

  const wide = tableRow('Wide body size');
  assertPrinted(bodySize(1, 'editorial'), Number(wide.match(/2\^\{-n\}\) = ([\d.]+)\\text\{ u\}\$/)?.[1]), 2, 'Editorial B(1)');
  assertPrinted(
    bodySize(1, 'dense'),
    Number(wide.match(/\\sqrt\{\\gamma\} = ([\d.]+)\\text\{ u\}\$/)?.[1]),
    2,
    'Dense B(1)',
  );

  const ratio = tableRow('Scale ratio');
  const ratioCells = [...ratio.matchAll(/`([\d.]+)`/g)].map((match) => Number(match[1]));
  assert.equal(ratioCells.length, 4, 'the scale-ratio row prints four ladder endpoints');
  assertPrinted(scaleRatio(0, 'editorial'), ratioCells[0], 3, 'Editorial r(0)');
  assertPrinted(scaleRatio(1, 'editorial'), ratioCells[1], 3, 'Editorial r(1)');
  assertPrinted(scaleRatio(0, 'dense'), ratioCells[2], 3, 'Dense r(0)');
  assertPrinted(scaleRatio(1, 'dense'), ratioCells[3], 3, 'Dense r(1)');

  const negative = tableRow('Negative-step divisor');
  const negativeCells = [...negative.matchAll(/`([\d.]+)`/g)].map((match) => Number(match[1]));
  assertPrinted(SQRT_GAMMA, negativeCells[0], 3, 'Editorial r_neg');
  assertPrinted(FOURTH_ROOT_GAMMA, negativeCells[1], 3, 'Dense r_neg');

  const floor = tableRow('Legibility floor');
  const floorCells = [...floor.matchAll(/\$M \/ 5 = ([\d.]+)\\text\{ u\}\$/g)].map((match) => Number(match[1]));
  assert.equal(floorCells.length, 2, 'both profiles print the same M/5 floor');
  assert.equal(MIN_LABEL_PX, M / 5, 'MIN_LABEL_PX is exactly the printed M/5 floor');
  for (const printed of floorCells) assertPrinted(MIN_LABEL_PX, printed, 2, 'the M/5 legibility floor');

  const cap = tableRow('Section vertical cap');
  assert.equal(Number(cap.match(/\(M \/ 12\) \\cdot L = (\d+) L/)?.[1]), M / 12, 'the printed (M/12)·L coefficient is M/12');
  assertPrinted(M / 12, Number(cap.match(/\(M \/ 12\) \\cdot L = (\d+) L/)?.[1]), 0, 'Editorial section cap coefficient');
  assertPrinted(N, Number(cap.match(/\$n \\cdot L = (\d+) L\$/)?.[1]), 0, 'Dense section cap coefficient');

  const cardMin = tableRow('Minimum card width');
  const cardCells = [...cardMin.matchAll(/\$(\d+)\\text\{ ch\}\$/g)].map((match) => Number(match[1]));
  assert.equal(cardCells.length, 2, 'the cardMin row prints both profile widths in ch');
  assert.equal(LAYOUT_LIMITS.editorialCardMinCh, cardCells[0], 'LAYOUT_LIMITS.editorialCardMinCh is the printed 26 ch');
  assert.equal(LAYOUT_LIMITS.denseCardMinCh, cardCells[1], 'LAYOUT_LIMITS.denseCardMinCh is the printed 22 ch');
});

test('the dense profile is exactly one modular step below editorial at every t', () => {
  const oneStep = tableRow('Base body size');
  assert.match(oneStep, /Modular shift \$-1\$ step/, 'the document derives Dense as a minus-one modular step');

  const grid = [0, 0.1, 0.25, 0.5, 0.6081, 0.75, 1];
  for (const t of grid) {
    assert.ok(
      Math.abs(bodySize(t, 'dense') - bodySize(t, 'editorial') / SQRT_GAMMA) <= 1e-12,
      `B_dense(${t}) is B_editorial(${t})/sqrt(gamma)`,
    );
    assert.ok(
      Math.abs(scaleRatio(t, 'dense') - Math.sqrt(scaleRatio(t, 'editorial'))) <= 1e-12,
      `r_dense(${t}) is sqrt(r_editorial(${t}))`,
    );
    assert.ok(bodySize(t, 'dense') > MIN_LABEL_PX, `Dense body size at t=${t} stays above the M/5 legibility floor`);
  }
  assert.equal(profileCap('dense'), M / N, 'the dense corner cap is M/n, not an independent constant');
});

test('[DENSITY-02] the generated stylesheet publishes both density profiles and their formulas evaluate to the printed laws', () => {
  const profileTokens = ['--mp', '--type-base-px', '--type-base', '--type-ratio', '--type-ratio-neg', '--grid-card-min', '--space-section'];
  for (const density of ['editorial', 'dense'] as const) {
    for (const property of profileTokens) {
      assert.ok(
        densityDeclarations[density].has(property),
        `[data-density="${density}"] publishes ${property}, the value a rendered region consumes`,
      );
    }
  }

  for (const density of ['editorial', 'dense'] as const) {
    const publishedMp = Number(densityDeclarations[density].get('--mp'));
    assert.equal(publishedMp, profileCap(density), `[data-density="${density}"] --mp is the printed corner cap`);
    const publishedCardMin = densityDeclarations[density].get('--grid-card-min');
    const expectedCardMin = density === 'editorial' ? LAYOUT_LIMITS.editorialCardMinCh : LAYOUT_LIMITS.denseCardMinCh;
    assert.equal(publishedCardMin, `${expectedCardMin}ch`, `[data-density="${density}"] --grid-card-min is the printed ch cell`);
    const publishedRatioNeg = densityDeclarations[density].get('--type-ratio-neg');
    assert.equal(
      publishedRatioNeg,
      density === 'editorial' ? 'var(--sqrt-gamma)' : 'var(--fourth-root-gamma)',
      `[data-density="${density}"] --type-ratio-neg is the printed r_neg cell`,
    );
    // The emitted control heights are checked against the code table; this document prints no
    // control-height row, so no printed cell exists to compare them with.
    for (const size of ['xs', 'chip', 'row', 'sm', 'md', 'lg'] as const) {
      assert.equal(
        densityDeclarations[density].get(`--ctrl-${size}`),
        `${CONTROL_HEIGHTS[density][size]}px`,
        `[data-density="${density}"] --ctrl-${size} publishes CONTROL_HEIGHTS.${density}.${size}`,
      );
    }
  }

  // Published formulas, evaluated at the same progress values the printed table covers.
  const grid = [0, 0.4425, 0.6081, 1];
  for (const density of ['editorial', 'dense'] as const) {
    for (const t of grid) {
      // `--sqrt-gamma` and `--fourth-root-gamma` are published with five decimals, so a formula
      // built on them carries at most 15 / 1.19153 * (0.5e-5 / 1.19153) ≈ 5.3e-5 absolute error.
      assert.ok(
        Math.abs(evalToken('--type-base-px', density, t) - bodySize(t, density)) <= 1e-4,
        `[data-density="${density}"] --type-base-px at t=${t} is B(t) = ${bodySize(t, density)} within the 1e-4 five-decimal sqrt(gamma) rounding`,
      );
      // The stylesheet rounds gamma to five decimals, so the published ratio carries that rounding.
      const publishedRatio = evalToken('--type-ratio', density, t);
      const relative = Math.abs(publishedRatio - scaleRatio(t, density)) / scaleRatio(t, density);
      assert.ok(
        relative <= 1e-5,
        `[data-density="${density}"] --type-ratio at t=${t} is r(t) = ${scaleRatio(t, density)} within the 1e-5 gamma rounding`,
      );
    }
  }

  const capRow = tableRow('Section vertical cap');
  const expectedCap: Record<Density, number> = {
    editorial: Number(capRow.match(/\(M \/ 12\) \\cdot L = (\d+) L/)?.[1]),
    dense: Number(capRow.match(/\$n \\cdot L = (\d+) L\$/)?.[1]),
  };
  for (const density of ['editorial', 'dense'] as const) {
    const declared = densityDeclarations[density].get('--space-section');
    assert.ok(declared, `[data-density="${density}"] publishes --space-section`);
    const publishedCap = Number(declared.match(/calc\((\d+) \* var\(--rhythm\)\)/)?.[1]);
    assert.equal(
      publishedCap,
      expectedCap[density],
      `[data-density="${density}"] --space-section caps at the printed ${expectedCap[density]} L`,
    );
    const t = 0.6081;
    const evaluated = evalToken('--space-section', density, t);
    const sectionY = evalToken('--section-y', density, t);
    assert.ok(
      Math.abs(evaluated - Math.min(sectionY, publishedCap * evalToken('--rhythm', density, t))) <= 1e-9,
      `[data-density="${density}"] --space-section at t=${t} resolves to min(section, ${publishedCap} * rhythm)`,
    );
  }

  // The growth margin the document names is published as its own token, not re-typed in CSS.
  assert.equal(rootDeclarations.get('--body-growth-ratio'), String(BODY_GROWTH_RATIO), ':root publishes --body-growth-ratio = 2^-n');
  assert.equal(bodySize(1, 'dense') / bodySize(0, 'dense'), 1 + BODY_GROWTH_RATIO, 'Dense B(1)/B(0) is exactly 1 + 2^-n = 1.125');
});
