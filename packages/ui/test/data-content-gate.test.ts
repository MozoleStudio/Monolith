import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { M, MOTION_DURATIONS, N, T_DOHERTY, cornerClearance } from '@mozole/monolith-core';
import { DataTable, type DataTableColumn } from '../src/components/wave6-data-feedback/DataTable.tsx';
import { TreeView, type TreeItem } from '../src/components/wave6-data-feedback/TreeView.tsx';
import { Accordion, AccordionItem, AccordionPanel, AccordionTrigger } from '../src/components/wave6-data-feedback/Accordion.tsx';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../..');
const doc = readFileSync(resolve(repoRoot, 'docs/06-patterns/data-media-and-content.md'), 'utf8');

function printed(pattern: RegExp, what: string): RegExpMatchArray {
  const match = doc.match(pattern);
  assert.ok(match, `data-media-and-content.md no longer prints ${what}`);
  return match;
}

interface Row {
  id: string;
  name: string;
  count: number;
}

const ROWS: Row[] = [
  { id: 'r1', name: 'Alpha', count: 1200 },
  { id: 'r2', name: 'Beta', count: 340 },
];

const COLUMNS: DataTableColumn<Row>[] = [
  { id: 'name', header: 'Name', accessor: (row) => row.name, sortable: true },
  { id: 'count', header: 'Count', accessor: (row) => row.count },
];

function classesOf(html: string): string {
  return [...html.matchAll(/class="([^"]*)"/g)].map((match) => match[1]!).join(' ');
}

test('the printed corner clearance is the geometry the scroll surface uses', () => {
  printed(/\\lceil C\(R\) \\rceil = \\lceil R\(1 - 2\^\{-1\/3\}\) \\rceil/, 'the corner clearance formula');
  assert.equal(N, 3, 'the printed clearance exponent is 2^(-1/3)');
  for (const radius of [12, 20, 36, 48]) {
    assert.equal(
      Math.ceil(cornerClearance(radius)),
      Math.ceil(radius * (1 - Math.pow(2, -1 / 3))),
      `clearance at R=${radius}`,
    );
  }
  const scrollArea = readFileSync(
    resolve(repoRoot, 'packages/ui/src/components/wave6-data-feedback/ScrollArea.tsx'),
    'utf8',
  );
  assert.ok(
    scrollArea.includes('Math.ceil(cornerClearance(radius))'),
    'ScrollArea must inset its track by the printed clearance',
  );
});

test('[DATA-01] the table keeps a sticky opaque header and a numeric column that reads as a number', () => {
  printed(/Opaque Headers[\s\S]{0,120}?Surface 2/, 'the sticky opaque header rule');
  const html = renderToStaticMarkup(
    React.createElement(DataTable<Row>, { columns: COLUMNS, data: ROWS, getRowId: (row: Row) => row.id }),
  );
  const header = html.slice(html.indexOf('<thead'), html.indexOf('</thead>'));
  const headerClasses = classesOf(header);
  const headerClassTokens = new Set(headerClasses.split(/\s+/).filter(Boolean));
  for (const cls of ['sticky', 'bg-[var(--surface-2)]', 'z-[var(--z-sticky)]']) {
    assert.ok(headerClassTokens.has(cls), `the header must carry ${cls}: ${headerClasses}`);
  }
  assert.ok(header.includes('scope="col"'), 'column headers carry an explicit scope');
  assert.match(header, /aria-sort="(none|ascending|descending)"/, 'a sortable header exposes its sort state');

  const numericCell = html.slice(html.lastIndexOf('<td'));
  const numericClasses = numericCell.match(/class="([^"]*)"/)?.[1] ?? '';
  assert.ok(numericClasses.includes('text-right'), `a numeric column keeps its right edge: ${numericClasses}`);
  assert.ok(numericClasses.includes('tabular-nums'), 'a numeric column pairs with tabular figures');
});

test('a collapsed tree row is inert and hidden from assistive technology', () => {
  printed(/collapsed ancestors MUST be marked non-focusable/, 'the collapsed-row inert rule');
  const items: TreeItem[] = [
    { id: 'packages', label: 'packages', children: [{ id: 'ui', label: 'ui' }] },
  ];
  const html = renderToStaticMarkup(React.createElement(TreeView, { items, ariaLabel: 'Files' }));
  const idx = html.indexOf('data-collapsed');
  assert.ok(idx >= 0, 'a collapsed tree row must render data-collapsed');
  const collapsed = html.slice(idx);
  assert.ok(collapsed.includes('inert'), 'a collapsed row is inert');
  assert.match(collapsed, /aria-hidden="true"/, 'a collapsed row is aria-hidden');
});

test('disclosures and hover share the printed cadence', () => {
  printed(/`dur-md = (\d+) ms`/, 'the disclosure duration');
  printed(/`dur-micro` \(`(\d+) ms`\)/, 'the hover duration');
  const disclosureMs = Number(printed(/`dur-md = (\d+) ms`/, 'the disclosure duration')[1]);
  const hoverMs = Number(printed(/`dur-micro` \(`(\d+) ms`\)/, 'the hover duration')[1]);
  assert.equal(MOTION_DURATIONS.md, disclosureMs);
  assert.equal(MOTION_DURATIONS.micro, hoverMs);

  const accordion = renderToStaticMarkup(
    React.createElement(Accordion, {
      defaultValue: ['one'],
      children: React.createElement(AccordionItem, {
        value: 'one',
        children: [
          React.createElement(AccordionTrigger, { key: 'trigger', children: 'Panel' }),
          React.createElement(AccordionPanel, { key: 'panel', children: 'Body' }),
        ],
      }),
    }),
  );
  const allClasses = classesOf(accordion);
  assert.ok(allClasses.includes('duration-[var(--dur-md)]'), 'the panel rides dur-md');
  assert.ok(allClasses.includes('ease-[var(--ease-n3)]'), 'the panel rides ease-n3');
  assert.ok(allClasses.includes('duration-[var(--dur-micro)]'), 'the trigger hover rides dur-micro');
});

test('the printed rubber band is the one the carousel applies', () => {
  const band = Number(printed(/rubber-band edge resistance \(\$D = 2M = (\d+)\\text\{ u\}\$\)/, 'the band reach')[1]);
  assert.equal(band, 2 * M);
  const carousel = readFileSync(
    resolve(repoRoot, 'packages/ui/src/components/wave6-data-feedback/Carousel.tsx'),
    'utf8',
  );
  assert.ok(carousel.includes('rubberBand(Math.abs(dx), 2 * M)'), 'the carousel reaches exactly 2M');
});

test('local pending and structural loading have distinct onsets', () => {
  const [, local, structural] = printed(/Local pending at `(\d+) ms`.*structural at `(\d+) s`/, 'loading onsets');
  assert.equal(Number(local), T_DOHERTY);
  assert.equal(Number(structural) * 1000, 1000);
});
