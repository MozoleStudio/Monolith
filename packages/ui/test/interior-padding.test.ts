import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { GAMMA, cornerRadius } from '@mozole/monolith-core';
import { Badge, Button, MonolithProvider } from '../src/index.ts';
import {
  blockInteriorPadding,
  inlineInteriorPadding,
  interiorPaddingStyle,
  interiorPaddingStyleXY,
} from '../src/components/interior-padding.ts';

/**
 * Consumption gate for the corner-law interior inset.
 *
 * `docs/02-mathematics/rhythm-and-spacing.md` and `geometry-and-continuity.md` both state, as a
 * MUST, that interior padding inside a rounded shell is the concentric solution of that shell's
 * radius and never a spacing-ladder step. The resolver can be right while a component drifts back
 * to `p-[var(--space-loose)]` — exactly what happened before this gate existed. So the assertions
 * below read the *rendered* style of shipped components, not just the helper.
 */

const RADII = [8.57, 10, 12, 15, 16.36, 17.14, 30, 40];

/** The tag that carries a given `data-slot`, so the SVG filter's own style is never read by mistake. */
function slotTag(html: string, slot: string): string {
  const match = new RegExp(`<[a-z]+[^>]*data-slot="${slot}"[^>]*>`).exec(html);
  return match?.[0] ?? '';
}

function styleAttribute(tag: string): string {
  const match = tag.match(/style="([^"]*)"/);
  return match?.[1] ?? '';
}

function declaration(tag: string, property: string): number | null {
  const found = new RegExp(`(?:^|;)\\s*${property}:\\s*(-?[0-9.]+)px`).exec(styleAttribute(tag));
  return found ? Number(found[1]) : null;
}

function render(node: React.ReactElement): string {
  // The provider takes literal unions; the suite casts props the same way the other SSR tests do.
  const Provider = MonolithProvider as unknown as React.ComponentType<Record<string, unknown>>;
  return renderToStaticMarkup(
    React.createElement(Provider, { theme: 'dark', density: 'editorial' }, node),
  );
}

describe('interior inset is the corner law, and it is a function of the radius', () => {
  it('solves the inline inset as P = R and the block inset as ceil(R / gamma)', () => {
    for (const radius of RADII) {
      assert.equal(inlineInteriorPadding(radius), Math.round(radius), `inline P at R=${radius}`);
      assert.equal(
        blockInteriorPadding(radius),
        Math.ceil(radius / GAMMA),
        `block P at R=${radius}`,
      );
    }
  });

  it('keeps the two families distinct and emits both axes for inner wrappers', () => {
    const inline = interiorPaddingStyle(16.36);
    const block = interiorPaddingStyle(16.36, 'block');
    const xy = interiorPaddingStyleXY(16.36);

    assert.equal(inline.paddingLeft, 16);
    assert.equal(inline.paddingRight, 16);
    assert.equal(inline.paddingTop, undefined, 'the inline family must not touch vertical padding');

    assert.equal(block.padding, Math.ceil(16.36 / GAMMA));
    assert.equal(xy.paddingLeft, 16);
    assert.equal(xy.paddingTop, Math.ceil(16.36 / GAMMA));
  });

  it('emits the inset from the rendered Badge, and it tracks the box height', () => {
    const xs = slotTag(render(React.createElement(Badge, { size: 'xs' }, 'xs')), 'badge');
    const chip = slotTag(render(React.createElement(Badge, { size: 'chip' }, 'chip')), 'badge');

    const xsPadding = declaration(xs, 'padding-left');
    const chipPadding = declaration(chip, 'padding-left');

    assert.equal(xsPadding, Math.round(cornerRadius(20, 0, 'editorial')), 'xs badge inset = round(R(20))');
    assert.equal(chipPadding, Math.round(cornerRadius(30, 0, 'editorial')), 'chip badge inset = round(R(30))');
    assert.notEqual(xsPadding, chipPadding, 'a taller shell must resolve a larger inset');
  });

  it('never falls back to a spacing-ladder token for the interior inset', () => {
    const sizes = ['xs', 'sm', 'md', 'lg'] as const;
    const rendered = [
      ...sizes.map((size) => slotTag(render(React.createElement(Button, { size }, size)), 'button')),
      slotTag(render(React.createElement(Badge, { size: 'chip' }, 'chip')), 'badge'),
    ];

    for (const tag of rendered) {
      const style = styleAttribute(tag);
      assert.equal(
        /--space-/.test(style),
        false,
        `interior padding resolved to a ladder step instead of the corner law: ${style}`,
      );
      assert.equal(
        /padding(?:-left|-right)?:\s*var\(/.test(style),
        false,
        `interior padding must be a resolved length, not a token reference: ${style}`,
      );
    }
  });
});
