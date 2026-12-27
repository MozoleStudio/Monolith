import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GlassSurface, MonolithProvider } from '../src/index.ts';

/**
 * `materials-and-elevation.md` requires the specular rim on both glass tiers regardless of the
 * elevation they carry. The rim lives in a composite `box-shadow`, so a value that cannot sit in a
 * shadow list (`none`) does not merely drop the elevation — it invalidates the declaration and the
 * rims disappear with it. The audit caught exactly that at `elevation={0}`.
 */

const uiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokensCss = resolve(uiRoot, '../../packages/core/tokens/monolith.css');

function render(node: React.ReactElement): string {
  const Provider = MonolithProvider as unknown as React.ComponentType<Record<string, unknown>>;
  return renderToStaticMarkup(
    React.createElement(Provider, { theme: 'dark', density: 'editorial' }, node),
  );
}

function styleOf(html: string): string {
  const match = /<div[^>]*data-slot="glass-surface"[^>]*style="([^"]*)"/.exec(html);
  return match?.[1] ?? '';
}

describe('glass rim survives every elevation', () => {
  it('never declares a value that cannot sit inside a shadow list', () => {
    for (const elevation of [0, 1, 2, 3, 4] as const) {
      const style = styleOf(render(React.createElement(GlassSurface, { elevation }, 'glass')));
      assert.match(style, /--glass-elevation:/, `elevation ${elevation} must publish the elevation var`);
      assert.equal(
        /--glass-elevation:\s*none/.test(style),
        false,
        `elevation ${elevation} must not declare \`none\`: it invalidates the composite box-shadow`,
      );
    }
  });

  it('keeps the transparent shadow at elevation 0 so the rims still paint', () => {
    const style = styleOf(render(React.createElement(GlassSurface, { elevation: 0 }, 'glass')));
    assert.match(
      style,
      /--glass-elevation:\s*0 0 (#0000|transparent)/,
      `elevation 0 must publish a transparent shadow, got: ${style}`,
    );
  });

  it('composes the rims with the elevation in the glass rules', () => {
    const css = readFileSync(tokensCss, 'utf8');
    const rimComposites = css.match(
      /inset 0 1px 1px var\(--glass-specular-top\),[\s\S]{0,120}?var\(--glass-elevation, var\(--shadow-2\)\)/g,
    );
    assert.ok(
      (rimComposites?.length ?? 0) >= 2,
      'both glass tiers must compose their specular rims with the elevation variable',
    );
  });
});
