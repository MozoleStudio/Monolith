import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { cornerRadius, innerCornerRadius, resolveAccentTokens } from '@mozole/monolith-core';
import {
  Button,
  Calendar,
  Card,
  Combobox,
  ConcentricProvider,
  ConcentricReset,
  GlassSurface,
  MeasuredShape,
  MonolithProvider,
  useConcentricRadius,
} from '../src/index.ts';
import { FrostedPrimaryBoundary } from '../src/context/MonolithProvider.tsx';

function extractAttr(html: string, attr: string): string | null {
  const m = html.match(new RegExp(`${attr}="([^"]+)"`));
  return m?.[1] ?? null;
}

function el<P extends object>(
  Comp: React.ComponentType<P>,
  props: (Omit<P, 'children'> & React.Attributes) | null,
  ...children: React.ReactNode[]
): React.ReactElement {
  return React.createElement(Comp as React.ComponentType<Record<string, unknown>>, props as Record<string, unknown> | null, ...children);
}

describe('MonolithProvider runtime & SSR contracts', () => {
  it('mounts singleton #monolith-meniscus-refract SVG filter once even with nested providers', () => {
    const html = renderToStaticMarkup(
      el(
        MonolithProvider,
        { theme: 'light', density: 'dense' },
        el(
          MonolithProvider,
          { theme: 'dark', density: 'editorial' },
          React.createElement('span', null, 'inner'),
        ),
      ),
    );

    const filterMatches = html.match(/id="monolith-meniscus-refract"/g) ?? [];
    assert.equal(filterMatches.length, 1, 'Expected singleton SVG glass filter per tree');
    assert.ok(html.includes('data-theme="light"'));
    assert.ok(html.includes('data-density="dense"'));
  });

  it('computes and injects APCA-verified custom accent CSS variables', () => {
    const brand = '#facc15';
    const expected = resolveAccentTokens(brand);

    const darkHtml = renderToStaticMarkup(
      el(
        MonolithProvider,
        { theme: 'dark', accent: brand },
        React.createElement('div', null, 'content'),
      ),
    );
    assert.ok(darkHtml.includes(`--accent:${expected.baseHex}`));
    assert.ok(darkHtml.includes(`--on-accent:${expected.onAccent}`));
    assert.ok(darkHtml.includes(`--accent-focus:${expected.darkFocus}`));
    assert.ok(darkHtml.includes('--color-accent-100:'));
    assert.ok(darkHtml.includes('--color-accent-900:'));

    const lightHtml = renderToStaticMarkup(
      el(
        MonolithProvider,
        { theme: 'light', accent: brand },
        React.createElement('div', null, 'content'),
      ),
    );
    assert.ok(lightHtml.includes(`--accent-focus:${expected.lightFocus}`));
  });

  it('propagates reducedTransparency opt-in via data-reduced-transparency for browsers without native query support', () => {
    const defaultHtml = renderToStaticMarkup(
      el(MonolithProvider, { theme: 'dark' }, React.createElement('div', null, 'glass')),
    );
    assert.ok(!defaultHtml.includes('data-reduced-transparency="true"'));

    const optInHtml = renderToStaticMarkup(
      el(
        MonolithProvider,
        { theme: 'dark', reducedTransparency: true },
        el(MonolithProvider, { density: 'dense' }, React.createElement('span', null, 'nested')),
      ),
    );
    const matches = optInHtml.match(/data-reduced-transparency="true"/g) ?? [];
    assert.equal(matches.length, 2, 'Expected root and nested providers to inherit reducedTransparency');
  });
});

describe('ConcentricProvider, ConcentricReset, and standalone isolation', () => {
  function RadiusProbe({ shortSide = 80, standalone = false }: { shortSide?: number; standalone?: boolean }) {
    const r = useConcentricRadius(shortSide, 0, standalone ? { standalone: true } : undefined);
    return React.createElement('div', { 'data-probe-r': r.toFixed(2) });
  }

  it('accumulates nested border widths linearly and padding scaled by gamma', () => {
    const expectedSingle = innerCornerRadius(120, 6, 'editorial', 1);
    const expectedMulti = innerCornerRadius(120, 10, 'editorial', 2);

    const html = renderToStaticMarkup(
      el(
        MonolithProvider,
        { density: 'editorial' },
        el(
          ConcentricProvider,
          { outerShortSide: 120, accumulatedPadding: 6, borderWidth: 1 },
          React.createElement(RadiusProbe, { shortSide: 80 }),
          el(
            ConcentricProvider,
            { outerShortSide: 100, accumulatedPadding: 4, borderWidth: 1 },
            React.createElement(RadiusProbe, { shortSide: 80 }),
          ),
        ),
      ),
    );

    const values = [...html.matchAll(/data-probe-r="([^"]+)"/g)].map((m) => Number(m[1]));
    assert.equal(values.length, 2);
    assert.ok(Math.abs(values[0]! - expectedSingle) < 0.02);
    assert.ok(Math.abs(values[1]! - expectedMulti) < 0.02);
  });

  it('ConcentricReset and standalone break ancestor tight-shell inheritance', () => {
    const ownR = cornerRadius(80, 0, 'editorial');
    const html = renderToStaticMarkup(
      el(
        MonolithProvider,
        { density: 'editorial' },
        el(
          ConcentricProvider,
          { outerShortSide: 120, accumulatedPadding: 6, borderWidth: 1 },
          React.createElement(
            ConcentricReset,
            null,
            React.createElement(RadiusProbe, { shortSide: 80 }),
          ),
          React.createElement(RadiusProbe, { shortSide: 80, standalone: true }),
          React.createElement(MeasuredShape, { standalone: true, fallbackShortSide: 80 }),
        ),
      ),
    );

    const probeValues = [...html.matchAll(/data-probe-r="([^"]+)"/g)].map((m) => Number(m[1]));
    assert.ok(Math.abs(probeValues[0]! - ownR) < 0.02);
    assert.ok(Math.abs(probeValues[1]! - ownR) < 0.02);
    const shapeStyle = extractAttr(html.slice(html.indexOf('monolith-shape')), 'style') ?? '';
    assert.ok(shapeStyle.includes(`--r:${ownR.toFixed(2)}px`));
  });

  it('spacious Card resets concentric context so nested Button keeps its own radius', () => {
    const ownButtonR = cornerRadius(45, 0, 'editorial');
    const html = renderToStaticMarkup(
      el(
        MonolithProvider,
        { density: 'editorial' },
        React.createElement(
          Card,
          { padding: 'lg' },
          React.createElement(Button, null, 'Save'),
        ),
      ),
    );

    const buttonStart = html.indexOf('data-slot="button"');
    assert.ok(buttonStart > -1);
    const btnSnippet = html.slice(buttonStart);
    assert.ok(btnSnippet.includes(`--r:${ownButtonR.toFixed(2)}px`));
  });
});

describe('Single-active frosted glass rule in React context', () => {
  it('renders top-level frosted surfaces with .glass-meniscus-frosted and steps nested ones down to .monolith-surface-stepped', () => {
    // Standalone frosted GlassSurface uses .glass-meniscus-frosted; nested GlassSurface steps down
    const nestedGlassHtml = renderToStaticMarkup(
      React.createElement(
        MonolithProvider,
        null,
        React.createElement(
          GlassSurface,
          { variant: 'frosted', id: 'outer-glass' },
          React.createElement(
            GlassSurface,
            { variant: 'frosted', id: 'inner-glass' },
            'Nested panel',
          ),
        ),
      ),
    );
    const outerIdx = nestedGlassHtml.indexOf('id="outer-glass"');
    const innerIdx = nestedGlassHtml.indexOf('id="inner-glass"');
    const outerSlice = nestedGlassHtml.slice(Math.max(0, outerIdx - 240), outerIdx + 60);
    const innerSlice = nestedGlassHtml.slice(Math.max(0, innerIdx - 240), innerIdx + 60);
    assert.ok(outerSlice.includes('glass-meniscus-frosted'));
    assert.ok(!outerSlice.includes('monolith-surface-stepped'));
    assert.ok(innerSlice.includes('monolith-surface-stepped'));
    assert.ok(!innerSlice.includes('glass-meniscus-frosted'));

    // FrostedPrimaryBoundary steps down nested frosted Calendar
    const nestedInsidePrimaryHtml = renderToStaticMarkup(
      React.createElement(
        MonolithProvider,
        null,
        React.createElement(
          FrostedPrimaryBoundary,
          null,
          React.createElement(Calendar, { surface: 'frosted' }),
        ),
      ),
    );
    assert.ok(nestedInsidePrimaryHtml.includes('monolith-surface-stepped'));
    assert.ok(!nestedInsidePrimaryHtml.includes('glass-meniscus-frosted'));

    // Standalone Calendar defaults to solid --surface-2 without frosted classes
    const solidCalendarHtml = renderToStaticMarkup(
      React.createElement(MonolithProvider, null, React.createElement(Calendar, null)),
    );
    assert.ok(!solidCalendarHtml.includes('glass-meniscus-frosted'));
    assert.ok(!solidCalendarHtml.includes('monolith-surface-stepped'));
    assert.ok(solidCalendarHtml.includes('bg-[var(--surface-2)]'));
  });

  it('renders closed Combobox trigger cleanly in SSR (open listbox is client-portaled)', () => {
    const opts = [{ value: 'a', label: 'Alpha' }];
    // Combobox has no open/defaultOpen prop and gates its createPortal listbox on
    // `open && typeof document !== 'undefined'`, so SSR only renders the trigger shell.
    // Popup frosted/step-down classes are not yet covered by browser tests either.
    const html = renderToStaticMarkup(
      React.createElement(
        MonolithProvider,
        null,
        React.createElement(Combobox, { options: opts, ariaLabel: 'Choices' }),
      ),
    );
    assert.ok(html.includes('data-slot="combobox"'));
  });
});
