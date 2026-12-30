import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONTROL_HEIGHTS,
  GAMMA,
  LAYOUT_LIMITS,
  M,
  MIN_LABEL_PX,
  ROOT_COLORS,
  apcaContrast,
  bentoShellPadding,
  cardPadding,
  cornerRadius,
  hexToRgb,
  maxSrgbChroma,
  oklchToHex,
  rgbToOklch,
  rubberBand,
} from '@mozole/monolith-core';
import {
  buildIntrinsicGridTemplate,
  getHeadingMetrics,
  getTextMetrics,
  resolveBadgeHeight,
  resolveCardPadding,
  resolveControlHeight,
  resolveLayoutSpacingCss,
} from '../src/components/wave1-surfaces-actions/_internal.ts';
import {
  filterComboboxOptions,
  getControlFontSize,
  getControlHeight,
  getControlPaddingX,
  withRadiusStyle,
} from '../src/components/wave2-core-forms/form-utils.ts';
import {
  addDays,
  addMonths,
  applyOtpPaste,
  canAddTag,
  clampOklchToSrgb,
  evaluateApca,
  formatDateDisplay,
  formatDateRangeDisplay,
  formatFileSize,
  formatMonthYear,
  getMonthGrid,
  getWeekdayLabels,
  isDateDisabled,
  isDateInRange,
  isSameDay,
  isValidHex,
  matchesAccept,
  normalizeHex,
  normalizeTag,
  sanitizeOtpInput,
  validateFiles,
} from '../src/components/wave3-advanced-forms/helpers.ts';
import {
  collapseBreadcrumbItems,
  getPaginationRange,
} from '../src/components/wave4-navigation/helpers.ts';
import {
  computeDrawerDragOffset,
  filterCommandItems,
  groupCommandItems,
  mergeBackdropStyle,
  mergeRadiusStyle,
  nextEnabledIndex,
} from '../src/components/wave5-overlays/helpers.ts';
import {
  buildScrimGradient,
  clampPanelSizes,
  filterTableRows,
  flattenVisibleTree,
  getInitials,
  getToastStaggerDelayMs,
  resolveCarouselIndex,
  sortTableRows,
} from '../src/components/wave6-data-feedback/helpers.ts';

describe('Wave 1 helpers — layout, control heights, and typography metrics', () => {
  it('maps control & badge heights cleanly to CONTROL_HEIGHTS', () => {
    for (const size of ['xs', 'sm', 'md', 'lg'] as const) {
      assert.equal(resolveControlHeight(size, 'editorial'), CONTROL_HEIGHTS.editorial[size]);
      assert.equal(resolveControlHeight(size, 'dense'), CONTROL_HEIGHTS.dense[size]);
    }
    assert.equal(resolveBadgeHeight('chip', 'editorial'), 30);
    assert.equal(resolveBadgeHeight('xs', 'editorial'), 20);
    assert.equal(resolveBadgeHeight('chip', 'dense'), 24);
    assert.equal(resolveBadgeHeight('xs', 'dense'), 20);
  });

  it('derives card padding and 4-column intrinsic grids from core constants', () => {
    const r = cornerRadius(240, 0, 'editorial');
    assert.equal(resolveCardPadding('none', r), 0);
    assert.equal(resolveCardPadding('shell', r), Math.round(bentoShellPadding(r) * 100) / 100);
    assert.equal(resolveCardPadding('md', r), 29);
    assert.equal(resolveCardPadding('md', cornerRadius(120, 0, 'dense')), 11);
    assert.equal(resolveCardPadding('md', GAMMA * 10), 10);
    assert.equal(resolveCardPadding('lg', r), Math.round(cardPadding(r).lg * 100) / 100);

    const editorialTpl = buildIntrinsicGridTemplate('editorial', LAYOUT_LIMITS.maxGridColumns);
    assert.ok(editorialTpl.includes('var(--grid-card-min)'));
    assert.ok(editorialTpl.includes('var(--grid-gap)'));
    assert.ok(editorialTpl.includes(`/ ${LAYOUT_LIMITS.maxGridColumns})`));
    const denseTpl = buildIntrinsicGridTemplate('dense', 8, '28ch');
    assert.ok(denseTpl.includes('28ch'));
    assert.ok(denseTpl.includes(`/ ${LAYOUT_LIMITS.maxGridColumns})`));
    assert.equal(LAYOUT_LIMITS.editorialCardMinCh, 26);
    assert.equal(LAYOUT_LIMITS.denseCardMinCh, 22);
    assert.equal(LAYOUT_LIMITS.measureMinCh, 60);
    assert.equal(LAYOUT_LIMITS.measureMaxCh, 72);
  });

  it('clamps compact Levels 2-4 (including fine-tune steps) strictly above the preceding canonical level', () => {
    assert.equal(
      resolveLayoutSpacingCss({ step: 'tight', intensity: 'compact' }),
      'max(calc(var(--space-micro) + var(--space-hairline)), calc(var(--space-tight) * 0.75))',
    );
    assert.equal(
      resolveLayoutSpacingCss({ step: 'loose', intensity: 'compact' }),
      'max(calc(var(--space-sibling) + var(--space-hairline)), calc(var(--space-loose) * 0.75))',
    );
    assert.equal(
      resolveLayoutSpacingCss({ level: 4, intensity: 'compact' }),
      'max(calc(var(--space-block) + var(--space-hairline)), calc(var(--space-level-4) * 0.75))',
    );
    assert.equal(
      resolveLayoutSpacingCss({ step: 'micro', intensity: 'compact' }),
      'calc(var(--space-micro) * 0.75)',
    );
    assert.equal(
      resolveLayoutSpacingCss({ step: 'loose', intensity: 'regular' }),
      'var(--space-loose)',
    );
    assert.equal(
      resolveLayoutSpacingCss({ step: 'hairline', intensity: 'compact' }),
      'max(var(--space-hairline), calc(var(--space-hairline) * 0.75))',
      'compact must clamp the hairline step at the hairline minimum',
    );
    assert.equal(
      resolveLayoutSpacingCss({ step: 'section', intensity: 'roomy' }),
      'min(calc(var(--space-section) * 1.25), var(--section-cap))',
      'roomy must enforce the profile section cap after multiplying',
    );
    assert.equal(
      resolveLayoutSpacingCss({ level: 4, intensity: 'roomy' }),
      'min(calc(var(--space-level-4) * 1.25), var(--section-cap))',
      'level 4 roomy must enforce the section cap too',
    );
  });

  it('enforces heading growth, inverse continuity, and 12px MIN_LABEL_PX floor', () => {
    const steps = [1, 2, 3, 4, 5, 6] as const;
    const editorial = steps.map((k) => getHeadingMetrics(k, 'editorial', 1440));
    for (let i = 1; i < editorial.length; i++) {
      assert.ok(editorial[i]!.fontSizePx > editorial[i - 1]!.fontSizePx);
      assert.ok(editorial[i]!.lineHeight < editorial[i - 1]!.lineHeight);
      assert.ok(editorial[i]!.letterSpacingEm < editorial[i - 1]!.letterSpacingEm);
    }
    assert.ok(Math.abs(editorial[1]!.fontSizePx / editorial[0]!.fontSizePx - GAMMA) < 1e-4);

    assert.ok(getTextMetrics('label', 'dense', 360).fontSizePx >= MIN_LABEL_PX);
    assert.ok(Math.abs(getTextMetrics('body', 'editorial', 1440).fontSizePx - 16.875) < 1e-3);
  });
});

describe('Wave 2 helpers — viewport-independent form sizing & Combobox filter', () => {
  it('binds control heights and t=0 viewport-independent font sizes', () => {
    for (const size of ['xs', 'md', 'lg'] as const) {
      assert.equal(getControlHeight(size, 'editorial'), CONTROL_HEIGHTS.editorial[size]);
      assert.equal(getControlHeight(size, 'dense'), CONTROL_HEIGHTS.dense[size]);
      assert.equal(getControlFontSize(size, 'editorial'), 'text-[length:calc(15*var(--type-unit,1px))]');
      assert.equal(getControlFontSize(size, 'dense'), 'text-[length:calc(12.59*var(--type-unit,1px))]');
    }
    assert.ok(getControlPaddingX('md', 'dense') < getControlPaddingX('md', 'editorial'));

    const merged = withRadiusStyle(12.345, { height: '45px' });
    assert.equal(merged['--r'], '12.35px');
    assert.equal(merged.height, '45px');
  });

  it('filters Combobox options by label and description case-insensitively', () => {
    const options = [
      { value: 'tr', label: 'Turkey', description: 'Ankara' },
      { value: 'de', label: 'Germany', description: 'Berlin' },
      { value: 'jp', label: 'Japan', description: 'Tokyo' },
    ];
    assert.equal(filterComboboxOptions(options, '   ').length, 3);
    assert.equal(filterComboboxOptions(options, 'ger')[0]?.value, 'de');
    assert.equal(filterComboboxOptions(options, 'TOKYO')[0]?.value, 'jp');
    assert.deepEqual(filterComboboxOptions(options, 'mars'), []);
  });
});

describe('Wave 3 helpers — InputOTP, TagInput, FileDropzone, ColorPicker, Calendar', () => {
  it('handles OTP sanitization/paste and TagInput rules', () => {
    assert.equal(sanitizeOtpInput('12-34 5678', 'numeric', 6), '123456');
    assert.equal(sanitizeOtpInput('a1-B2_c3', 'alphanumeric', 6), 'a1B2c3');
    const paste = applyOtpPaste('12', 2, '34', 6, 'numeric');
    assert.equal(paste.nextValue, '1234');
    assert.equal(paste.nextFocusIndex, 4);

    assert.equal(normalizeTag('  design   system  '), 'design system');
    assert.equal(canAddTag(['React', 'CSS'], 'react'), false);
    assert.equal(canAddTag(['React', 'CSS'], 'react', { allowDuplicates: true }), true);
    assert.equal(canAddTag(['React', 'CSS'], 'TypeScript', { maxTags: 2 }), false);
    assert.equal(canAddTag(['React', 'CSS'], 'TypeScript', { maxTags: 3 }), true);
  });

  it('validates files, normalizes colors, and constructs localized 6x7 calendars', () => {
    assert.equal(formatFileSize(1536), '1.50 KB');
    assert.equal(matchesAccept({ name: 'photo.png', size: 100, type: 'image/png' }, 'image/*,.pdf'), true);
    assert.equal(matchesAccept({ name: 'archive.zip', size: 100, type: 'application/zip' }, 'image/*,.pdf'), false);
    const validated = validateFiles(
      [
        { name: 'ok.png', size: 1024, type: 'image/png' },
        { name: 'big.png', size: 10_000, type: 'image/png' },
        { name: 'bad.txt', size: 500, type: 'text/plain' },
      ],
      { accept: 'image/*', maxSizeBytes: 5000, maxFiles: 2 },
    );
    assert.deepEqual(validated.acceptedIndices, [0]);
    assert.equal(validated.errors.length, 2);

    assert.equal(isValidHex('#9046cf'), true);
    assert.equal(normalizeHex('#ABC'), '#aabbcc');
    const accentOklch = rgbToOklch(hexToRgb(ROOT_COLORS.accent));
    const clamped = clampOklchToSrgb({ l: accentOklch.l, c: 0.9, h: accentOklch.h });
    assert.ok(clamped.c <= maxSrgbChroma(accentOklch.l, accentOklch.h) + 1e-6);
    assert.match(oklchToHex(clamped), /^#[0-9a-f]{6}$/);
    assert.equal(evaluateApca(apcaContrast(ROOT_COLORS.light, ROOT_COLORS.dark)).passesPrimary, true);

    const grid = getMonthGrid(2026, 0, 1);
    assert.equal(grid.length, 42);
    assert.equal(grid[0]?.getDay(), 1);
    assert.equal(getWeekdayLabels('tr', 1)[0], 'Pzt');
    assert.equal(formatMonthYear(2026, 1, 'tr'), 'Şubat 2026');
    const start = new Date(2026, 4, 10);
    const mid = new Date(2026, 4, 15);
    const end = new Date(2026, 4, 20);
    assert.equal(isDateInRange(mid, start, end), true);
    assert.equal(isDateDisabled(new Date(2026, 4, 9), start, end), true);
    assert.equal(isSameDay(addDays(start, 5), mid), true);
    assert.equal(addMonths(new Date(2026, 0, 31), 1).getMonth(), 1);
    assert.equal(formatDateDisplay(start, 'tr'), '10 May 2026');
    assert.equal(formatDateRangeDisplay({ start, end }, 'tr'), '10 May 2026 — 20 May 2026');
  });
});

describe('Wave 4–6 helpers — navigation, overlays, and data widgets', () => {
  it('collapses breadcrumbs and computes pagination windows', () => {
    const trail = [
      { id: '1', label: 'Home' },
      { id: '2', label: 'Docs' },
      { id: '3', label: 'Components' },
      { id: '4', label: 'Breadcrumb' },
    ];
    const collapsed = collapseBreadcrumbItems(trail, 3);
    assert.equal(collapsed.length, 3);
    assert.equal(collapsed[1]?.type, 'ellipsis');

    assert.deepEqual(getPaginationRange(12, 6), [1, 'ellipsis-start', 5, 6, 7, 'ellipsis-end', 12]);
    assert.deepEqual(getPaginationRange(0, -3), [1]);
  });

  it('computes Drawer rubberBand resistance, CommandPalette navigation, and C2 backdrop styles', () => {
    assert.equal(computeDrawerDragOffset(100, 'right', 90).shouldDismiss, true);
    const overscroll = computeDrawerDragOffset(-120, 'right', 90);
    assert.equal(overscroll.shouldDismiss, false);
    assert.equal(Math.round(overscroll.offsetPx), Math.round(rubberBand(-120, 2 * M)));

    const items = [
      { id: '1', label: 'New Project', group: 'Workspace', keywords: ['init'] },
      { id: '2', label: 'Delete Workspace', group: 'Workspace', disabled: true },
      { id: '3', label: 'Density', group: 'View' },
    ];
    assert.deepEqual(filterCommandItems(items, 'init').map((i) => i.id), ['1']);
    assert.deepEqual(groupCommandItems(items, 'Other').map((g) => g.name), ['Workspace', 'View']);
    assert.equal(nextEnabledIndex(items, 0, 1), 2);
    assert.equal((mergeBackdropStyle(undefined) as Record<string, unknown>).backgroundImage, 'var(--scrim-c2)');
    assert.deepEqual(mergeBackdropStyle(undefined, 'var(--z-modal)', { radialScrim: false }), {
      backgroundColor: 'transparent',
      backgroundImage: 'none',
      zIndex: 'var(--z-modal)',
    });
    assert.equal(
      (mergeBackdropStyle(undefined, 'var(--z-modal)', { radialScrim: true }) as Record<string, unknown>).backgroundImage,
      'var(--scrim-c2)',
    );
    assert.equal((mergeRadiusStyle(16, { x: 1 }) as Record<string, unknown>)['--r'], '16.00px');
  });

  it('sorts/filters tables, flattens trees, clamps split panels, and builds 9-stop C2 scrims', () => {
    const rows = [
      { id: 'b', score: 20, name: 'Beta' },
      { id: 'a', score: 10, name: 'Alpha' },
    ];
    assert.deepEqual(sortTableRows(rows, { id: 'score', accessor: (r) => r.score }, 'asc').map((r) => r.id), ['a', 'b']);
    assert.deepEqual(filterTableRows(rows, 'alp', [(r) => r.name]).map((r) => r.id), ['a']);

    const tree = [{ id: 'root', label: 'Root', children: [{ id: 'c1', label: 'Child' }] }];
    assert.equal(flattenVisibleTree(tree, new Set()).length, 1);
    assert.equal(flattenVisibleTree(tree, new Set(['root'])).length, 2);

    assert.deepEqual(clampPanelSizes([50, 50], 0, 60, 15, 85), [85, 15]);
    const scrim = buildScrimGradient('top', 'dark');
    assert.equal(scrim.split('rgba(').length - 1, 9);
    assert.equal(getInitials('Ada Lovelace'), 'AL');
    assert.equal(resolveCarouselIndex(3, 1, 4, true), 0);
    assert.equal(getToastStaggerDelayMs(0), 0);
    assert.ok(getToastStaggerDelayMs(1) > 0 && getToastStaggerDelayMs(1) <= 60);
    assert.equal(getToastStaggerDelayMs(10), getToastStaggerDelayMs(5));
  });
});
