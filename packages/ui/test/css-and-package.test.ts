import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { generateMonolithCss } from '../../core/src/generate-tokens.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const coreTokensCssPath = resolve(repoRoot, 'packages/core/tokens/monolith.css');

function walkTsx(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsx(full, acc);
    } else if (entry.name.endsWith('.tsx')) {
      acc.push(full);
    }
  }
  return acc;
}

describe('CSS Token Generator & Compiled Stylesheet Contracts', () => {
  it('generateMonolithCss imports without side effects and matches packages/core/tokens/monolith.css', () => {
    const onDisk = readFileSync(coreTokensCssPath, 'utf8');
    const generated = generateMonolithCss();
    assert.equal(generated, onDisk);
  });

  it('monolith.css defines Z-index, motion, density control heights, and fallback contracts', () => {
    const css = readFileSync(coreTokensCssPath, 'utf8');

    for (const token of [
      '--z-sticky: 10;',
      '--z-header: 20;',
      '--z-drawer: 30;',
      '--z-modal: 40;',
      '--z-toast: 50;',
      '--dur-micro: 100ms;',
      '--dur-sm: 160ms;',
      '--dur-md: 250ms;',
      '--dur-lg: 325ms;',
      '--corner-scale: calc(1 / var(--gamma));',
    ]) {
      assert.ok(css.includes(token), `Expected monolith.css to contain ${token}`);
    }

    const editorialMatch = css.match(/\[data-density="editorial"\]\s*\{([\s\S]*?)\n\}/);
    assert.ok(editorialMatch, 'Missing [data-density="editorial"] block');
    for (const token of [
      '--ctrl-xs: 20px;',
      '--ctrl-chip: 30px;',
      '--ctrl-row: 36px;',
      '--ctrl-sm: 40px;',
      '--ctrl-md: 45px;',
      '--ctrl-lg: 48px;',
    ]) {
      assert.ok(editorialMatch[1].includes(token), `[data-density="editorial"] missing ${token}`);
    }

    const denseMatch = css.match(/\[data-density="dense"\]\s*\{([\s\S]*?)\n\}/);
    assert.ok(denseMatch, 'Missing [data-density="dense"] block');
    for (const token of [
      '--ctrl-xs: 20px;',
      '--ctrl-chip: 24px;',
      '--ctrl-row: 24px;',
      '--ctrl-sm: 24px;',
      '--ctrl-md: 30px;',
      '--ctrl-lg: 36px;',
    ]) {
      assert.ok(denseMatch[1].includes(token), `[data-density="dense"] missing ${token}`);
    }

    // Chromium 139+ feature gate & refraction chains
    assert.ok(css.includes('@supports (corner-shape: superellipse(1.585))'));
    assert.ok(css.includes('--corner-scale: 1;'));
    assert.ok(css.includes('corner-shape: superellipse(1.585);'));
    assert.ok(css.includes('url(#monolith-meniscus-refract)'));

    // Reduced motion must collapse to 0.01ms (never 0s so Base UI transitionend still fires)
    const reducedMotionMatch = css.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/);
    assert.ok(reducedMotionMatch, 'Missing prefers-reduced-motion block');
    assert.ok(reducedMotionMatch[0].includes('--dur-micro: 0.01ms;'));
    assert.ok(reducedMotionMatch[0].includes('--dur-sm: 0.01ms;'));
    assert.ok(reducedMotionMatch[0].includes('--dur-md: 0.01ms;'));
    assert.ok(reducedMotionMatch[0].includes('--dur-lg: 0.01ms;'));
    assert.ok(!reducedMotionMatch[0].includes(': 0s;'));
    assert.ok(reducedMotionMatch[0].includes('scroll-behavior: auto !important;'));

    // Reduced transparency fallback -> solid --surface-2 with backdrop-filter: none
    const reducedTransparencyMatch = css.match(
      /@media\s*\(prefers-reduced-transparency:\s*reduce\)\s*\{[\s\S]*?\n\}/,
    );
    assert.ok(reducedTransparencyMatch, 'Missing prefers-reduced-transparency block');
    assert.ok(reducedTransparencyMatch[0].includes('background-color: var(--surface-2);'));
    assert.ok(reducedTransparencyMatch[0].includes('backdrop-filter: none;'));

    // Stepped-down solid overlay surface (single-active frosted glass rule)
    assert.ok(css.includes('.monolith-surface-stepped'));
    const steppedMatch = css.match(/\.monolith-surface-stepped\s*\{[\s\S]*?\n {2}\}/);
    assert.ok(steppedMatch);
    assert.ok(steppedMatch[0].includes('background-color: var(--surface-3);'));
    assert.ok(steppedMatch[0].includes('backdrop-filter: none;'));
  });

  it('enforces .monolith-focus-directional CSS specificity ordering', () => {
    const css = readFileSync(coreTokensCssPath, 'utf8');
    const baseHighlightIdx = css.indexOf(
      '.monolith-focus-directional:where(:not([data-focus-side])):where([data-highlighted], [data-active])::after',
    );
    const focusVisibleIdx = css.indexOf('.monolith-focus-directional:focus-visible::after');
    const destructiveFocusIdx = css.indexOf(
      '.monolith-focus-directional[data-destructive]:focus-visible::after',
    );

    assert.ok(baseHighlightIdx > -1, 'Missing :where(...) directional active/highlight selector');
    assert.ok(focusVisibleIdx > baseHighlightIdx, ':focus-visible::after must follow base highlight');
    assert.ok(
      destructiveFocusIdx > focusVisibleIdx,
      '[data-destructive]:focus-visible::after must follow :focus-visible::after',
    );

    // Zero-Ramp Focus Law (states-and-affordances.md): the keyboard contour appears instantly.
    const ruleAt = (index: number) => css.slice(index, css.indexOf('}', index));
    for (const [label, index] of [
      ['focus-visible', focusVisibleIdx],
      ['destructive focus-visible', destructiveFocusIdx],
    ] as const) {
      assert.ok(
        /transition:\s*none/.test(ruleAt(index)),
        `${label}::after must declare transition: none; the focus contour may not fade in`,
      );
    }
  });

  it('styles.css includes full Tailwind import and styles-no-preflight.css covers all directional shapes without global reset', () => {
    const stylesSrc = readFileSync(resolve(uiRoot, 'src/styles.css'), 'utf8');
    const noPreflightSrc = readFileSync(resolve(uiRoot, 'src/styles-no-preflight.css'), 'utf8');

    assert.ok(stylesSrc.includes('@import "tailwindcss";'));
    assert.ok(stylesSrc.includes('@import "@mozole/monolith-core/tokens.css";'));

    assert.ok(!noPreflightSrc.includes('@import "tailwindcss";'));
    assert.ok(noPreflightSrc.includes('@import "tailwindcss/theme.css" layer(theme);'));
    assert.ok(noPreflightSrc.includes('@import "tailwindcss/utilities.css" layer(utilities);'));
    for (const cls of [
      '.monolith-shape,',
      '.monolith-shape-l,',
      '.monolith-shape-r,',
      '.monolith-shape-t,',
      '.monolith-shape-b,',
    ]) {
      assert.ok(noPreflightSrc.includes(cls), `styles-no-preflight.css missing ${cls}`);
    }
  });
});

describe('Tailwind v4 Cascade & Chromium Compositor Static Invariants', () => {
  const componentFiles = walkTsx(resolve(uiRoot, 'src/components'));

  it('never places utility shadow-* on glass-meniscus / frosted elements or bg-* highlight overrides on directional focus items', () => {
    for (const filePath of componentFiles) {
      const sourceText = readFileSync(filePath, 'utf8');
      const sf = ts.createSourceFile(filePath, sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);

      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'cn') {
          const rawArgs = node.arguments.map((a) => a.getText(sf)).join(' ');
          if (
            (rawArgs.includes('glass-meniscus') || rawArgs.includes('surfaceClass')) &&
            !rawArgs.includes('surfaceClasses')
          ) {
            assert.equal(
              /(?<!\[--glass-elevation:var\(--)shadow-(?:\[|xs|sm|md|lg|xl|2xl)/.test(rawArgs),
              false,
              `${filePath}: glass element must set [--glass-elevation:...], not shadow-* utility (${rawArgs})`,
            );
            assert.equal(
              /\bopacity-0\b|data-\[starting-style\]:opacity-0/.test(rawArgs),
              false,
              `${filePath}: frosted/glass surface must enter at opacity: 1 (no opacity-0 starting style)`,
            );
          }

          if (rawArgs.includes('monolith-focus-directional')) {
            assert.equal(
              /data-\[highlighted\]:bg-/.test(rawArgs),
              false,
              `${filePath}: monolith-focus-directional must not attach data-[highlighted]:bg-* utility overrides`,
            );
          }
        }
        ts.forEachChild(node, visit);
      };

      visit(sf);
    }
  });
});

describe('Package Exports & Build Entry Points', () => {
  it('declares public entry points, MIT license, and dual-package linkage in both packages', () => {
    const corePkg = JSON.parse(readFileSync(resolve(repoRoot, 'packages/core/package.json'), 'utf8')) as {
      name: string;
      private?: boolean;
      license: string;
      exports: Record<string, unknown>;
    };
    assert.equal(corePkg.name, '@mozole/monolith-core');
    assert.notEqual(corePkg.private, true, '@mozole/monolith-core must be a publishable package');
    assert.equal(corePkg.license, 'MIT');
    for (const key of ['.', './tokens.css']) {
      assert.ok(key in corePkg.exports, `Missing @mozole/monolith-core export ${key}`);
    }

    const uiPkg = JSON.parse(readFileSync(resolve(uiRoot, 'package.json'), 'utf8')) as {
      name: string;
      license: string;
      dependencies: Record<string, string>;
      exports: Record<string, unknown>;
    };
    assert.equal(uiPkg.name, '@mozole/monolith');
    assert.equal(uiPkg.license, 'MIT');
    assert.ok('@mozole/monolith-core' in uiPkg.dependencies, '@mozole/monolith must depend on @mozole/monolith-core');
    for (const key of ['.', './core', './styles.css', './styles-no-preflight.css', './tokens.css']) {
      assert.ok(key in uiPkg.exports, `Missing @mozole/monolith export ${key}`);
    }
  });

  it('validates compiled dist outputs and RSC/client boundaries when dist/ is present', (t) => {
    const distDir = resolve(uiRoot, 'dist');
    const coreDistEntry = resolve(repoRoot, 'packages/core/dist/src/index.js');
    if (!existsSync(resolve(distDir, 'index.js'))) {
      t.skip('dist/index.js not built; run pnpm build');
      return;
    }

    assert.equal(existsSync(coreDistEntry), true, 'Missing packages/core/dist/src/index.js');
    const expectedOutputs = [
      'index.js',
      'core.js',
      'styles.css',
      'styles-no-preflight.css',
      'tokens.css',
    ];
    for (const rel of expectedOutputs) {
      assert.equal(existsSync(resolve(distDir, rel)), true, `Missing dist output: ${rel}`);
    }

    const uiEntry = readFileSync(resolve(distDir, 'index.js'), 'utf8');
    const uiCoreEntry = readFileSync(resolve(distDir, 'core.js'), 'utf8');
    const coreEntry = readFileSync(coreDistEntry, 'utf8');
    assert.ok(uiEntry.startsWith("'use client';"), 'dist/index.js must start with use client');
    assert.ok(!uiCoreEntry.includes('use client'), 'dist/core.js must stay server/Edge safe');
    assert.ok(uiCoreEntry.includes('@mozole/monolith-core'), 'dist/core.js must re-export @mozole/monolith-core');
    assert.ok(!coreEntry.includes('use client'), 'packages/core/dist/src/index.js must stay server/Edge safe');
    assert.ok(!uiEntry.includes('@monolith/core'), 'dist/index.js must not contain legacy @monolith/core specifiers');

    const distTokens = readFileSync(resolve(distDir, 'tokens.css'), 'utf8');
    const sourceTokens = readFileSync(coreTokensCssPath, 'utf8');
    assert.equal(distTokens, sourceTokens);

    const distStyles = readFileSync(resolve(distDir, 'styles.css'), 'utf8');
    const distNoPreflight = readFileSync(resolve(distDir, 'styles-no-preflight.css'), 'utf8');
    assert.ok(distStyles.includes('.monolith-shape'));
    assert.ok(distNoPreflight.includes('.monolith-shape'));
    assert.ok(distNoPreflight.includes('.monolith-shape-t'));
    assert.ok(distNoPreflight.includes('.monolith-shape-b'));
    assert.ok(distStyles.length > distNoPreflight.length, 'styles.css must contain preflight overhead absent from styles-no-preflight.css');
  });
});

describe('Layout Law, Container Query & No-Literal-Utility Contracts', () => {
  it('re-declares layout spacing, --ctrl-row, and --grid-card-min inside Dense and emits .monolith-container 100cqw rules', () => {
    const css = readFileSync(coreTokensCssPath, 'utf8');
    const denseMatch = css.match(/\[data-density="dense"\]\s*\{([\s\S]*?)\n\}/);
    assert.ok(denseMatch, 'monolith.css must contain an explicit [data-density="dense"] block');
    const denseBlock = denseMatch[1];

    for (const token of [
      '--rhythm:',
      '--grid-gap:',
      '--gutter-x:',
      '--section-y:',
      '--space-section:',
      '--space-hairline:',
      '--space-inline:',
      '--space-micro:',
      '--space-tight:',
      '--space-snug:',
      '--space-sibling:',
      '--space-loose:',
      '--space-block:',
      '--space-gutter:',
      '--space-level-1:',
      '--space-level-2:',
      '--space-level-3:',
      '--space-level-4:',
      '--ctrl-row:',
      '--grid-card-min:',
      '--panel-list-max:',
    ]) {
      assert.ok(denseBlock.includes(token), `[data-density="dense"] missing ${token}`);
    }

    for (const contract of [
      '--measure-min: 60ch;',
      '--measure-max: 72ch;',
      '--region-max: 132ch;',
      '--touch-min: 44px;',
      '.monolith-container',
      'container-type: inline-size;',
      '100cqw',
      '.monolith-touch-target',
    ]) {
      assert.ok(css.includes(contract), `monolith.css missing layout contract "${contract}"`);
    }
  });

  it('[BIND-02] forbids literal Tailwind numeric spacing and arbitrary pixel widths across component sources', () => {
    const allFiles = walkTsx(resolve(uiRoot, 'src/components'));

    const bannedPatterns: Array<{ label: string; regex: RegExp }> = [
      { label: 'literal radius or stack rank', regex: /(?<![\w-])(?:rounded(?:-[a-z]+)?|z)-\[-?[\d.]+(?:px|rem|em|%)?\]/ },
      { label: 'literal inline radius or stack rank', regex: /\b(?:borderRadius|zIndex):\s*['"]?-?[1-9][\d.]*(?:px|rem)?['"]?(?=\s*[,}])/ },
      {
        label: 'literal numeric spacing utility (gap-N/space-*-N/p*-N/m*-N)',
        regex: /(?<![:\w-])(?:gap(?:-[xy])?|space-[xy]|p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-[1-9][0-9]*(?:\.[0-9]+)?(?![%\w-])/,
      },
      {
        label: 'arbitrary pixel or Tailwind named layout width (w-44/64/72/80, max-w-xs..6xl, [>=10px])',
        regex: /(?<![\w-])(?:w|min-w|max-w)-(?:44|48|52|56|64|72|80|xs|sm|md|lg|xl|2xl|3xl|4xl|5xl|6xl|\[[1-9][0-9]+px\])(?![\w-])/,
      },
      {
        label: 'arbitrary pixel max-height utility (max-h-[>=10px])',
        regex: /(?<![\w-])max-h-\[[1-9][0-9]+px\]/,
      },
    ];

    const violations: string[] = [];
    for (const filePath of allFiles) {
      const sourceText = readFileSync(filePath, 'utf8');
      const lines = sourceText.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]!;
        for (const { label, regex } of bannedPatterns) {
          const match = regex.exec(line);
          if (match) {
            violations.push(`${filePath}:${i + 1} [${label}] matched "${match[0]}"`);
          }
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `Found banned literal layout utilities:\n${violations.join('\n')}`,
    );
  });

  it('[BIND-01] rejects literal type, leading and side-spacing utilities', () => {
    const contract = readFileSync(
      resolve(repoRoot, 'docs/07-bindings/binding-contract.md'),
      'utf8',
    );
    assert.ok(
      contract.includes('**Static Zero-Literal Gate:**'),
      'binding-contract.md must keep the static zero-literal gate in its mandatory suite',
    );
    assert.ok(
      contract.includes(
        'Rejects raw literal spacing, arbitrary corner radii, hardcoded pixel panel widths, and arbitrary z-index values in component source trees.',
      ),
      'binding-contract.md must keep the clause this gate enforces',
    );

    const allFiles = walkTsx(resolve(uiRoot, 'src/components'));

    const families: Array<{ label: string; regex: RegExp }> = [
      { label: 'literal type size', regex: /(?<![\w-])text-\[[0-9.]+px\]/g },
      { label: 'literal leading', regex: /(?<![\w-])leading-\[[0-9.]+(?:px|rem|em)?\]/g },
      {
        label: 'arbitrary pixel margin/padding',
        regex: /(?<![\w-])(?:m[trblxyse]?|p[trblxyse]?|gap(?:-[xy])?)-\[[0-9.]+px\]/g,
      },
    ];

    const offenders: string[] = [];
    for (const filePath of allFiles) {
      const relative = filePath.slice(repoRoot.length + 1);
      readFileSync(filePath, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          for (const { label, regex } of families) {
            for (const match of line.matchAll(regex)) {
              const token = match[0];
              offenders.push(`${relative}:${index + 1} [${label}] ${token}`);
            }
          }
        });
    }

    assert.equal(offenders.length, 0, `${offenders.length} literal utilities:\n${offenders.join('\n')}`);
  });
});
