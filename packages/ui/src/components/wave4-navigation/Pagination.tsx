import { useCallback, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreHorizontal,
} from 'lucide-react';
import { CONTROL_HEIGHTS, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { controlType } from '../../utils/typography.ts';
import { useConcentricRadius, useMonolith } from '../../context/MonolithProvider.tsx';
import { getPaginationRange } from './helpers.ts';
import type { PaginationToken } from './helpers.ts';

export { getPaginationRange };
export type { PaginationToken };

function findPaginationHost(navEl: HTMLElement): HTMLElement | null {
  let host = navEl.parentElement;
  while (host) {
    const display = getComputedStyle(host).display;
    if (display !== 'contents' && display !== 'inline') {
      return host;
    }
    host = host.parentElement;
  }
  return null;
}

function measurePaginationWidth(navEl: HTMLElement, host: HTMLElement | null): number {
  const hostWidth = (() => {
    if (!host) return document.documentElement.clientWidth;
    const cs = getComputedStyle(host);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    return Math.max(0, host.clientWidth - padX);
  })();
  const maxWidthRaw = getComputedStyle(navEl).maxWidth;
  if (maxWidthRaw.endsWith('px')) {
    const mw = parseFloat(maxWidthRaw);
    if (Number.isFinite(mw) && mw > 0) return Math.min(hostWidth, mw);
  }
  return hostWidth;
}

function getCompactWindowTokens(totalPages: number, currentPage: number): PaginationToken[] {
  if (totalPages <= 3) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  if (currentPage <= 2) {
    return [1, 2, 'ellipsis-end', totalPages];
  }
  if (currentPage >= totalPages - 1) {
    return [1, 'ellipsis-start', totalPages - 1, totalPages];
  }
  return [1, 'ellipsis-start', currentPage, 'ellipsis-end', totalPages];
}

export interface PaginationProps
  extends Omit<HTMLAttributes<HTMLElement>, 'onChange'> {
  totalPages: number;
  page?: number;
  defaultPage?: number;
  onPageChange?: (page: number) => void;
  siblingCount?: number;
  boundaryCount?: number;
  showFirstLast?: boolean;
  disabled?: boolean;
}

export function Pagination({
  totalPages,
  page: controlledPage,
  defaultPage = 1,
  onPageChange,
  siblingCount = 1,
  boundaryCount = 1,
  showFirstLast = false,
  disabled = false,
  className,
  style,
  ...props
}: PaginationProps) {
  const { density } = useMonolith();
  const isEditorial = density === 'editorial';

  const safeTotal = Number.isFinite(totalPages)
    ? Math.max(1, Math.floor(totalPages))
    : 1;
  const safeDefaultPage = Number.isFinite(defaultPage)
    ? Math.min(Math.max(1, Math.floor(defaultPage)), safeTotal)
    : 1;
  const [uncontrolledPage, setUncontrolledPage] = useState(safeDefaultPage);
  const isControlled = controlledPage !== undefined;
  const rawCurrent = isControlled ? controlledPage : uncontrolledPage;
  const currentPage = Number.isFinite(rawCurrent)
    ? Math.min(Math.max(1, Math.floor(rawCurrent)), safeTotal)
    : 1;

  const selectPage = useCallback(
    (next: number) => {
      const clamped = Math.min(Math.max(1, next), safeTotal);
      if (clamped === currentPage || disabled) return;
      if (!isControlled) {
        setUncontrolledPage(clamped);
      }
      onPageChange?.(clamped);
    },
    [currentPage, disabled, isControlled, onPageChange, safeTotal],
  );

  const navRef = useRef<HTMLElement | null>(null);
  const ulRef = useRef<HTMLUListElement | null>(null);
  const [layoutMetrics, setLayoutMetrics] = useState<{
    isCoarse: boolean;
    availableWidth: number | null;
    typeBasePx: number;
    gapPx: number | null;
  }>({
    isCoarse: false,
    availableWidth: null,
    typeBasePx: isEditorial ? 15 : 12.59,
    gapPx: null,
  });

  const navMaxWidth = style?.maxWidth;

  useIsoLayoutEffect(() => {
    const navEl = navRef.current;
    if (!navEl || typeof window === 'undefined') return;
    const mql =
      typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: coarse)') : null;
    const host = findPaginationHost(navEl);

    const sync = () => {
      const coarse = Boolean(mql?.matches);
      const width = measurePaginationWidth(navEl, host);
      const fontPx = parseFloat(getComputedStyle(navEl).fontSize);
      const typeBasePx =
        Number.isFinite(fontPx) && fontPx > 0 ? fontPx : isEditorial ? 15 : 12.59;
      const ulEl = ulRef.current;
      const computedGap = ulEl ? parseFloat(getComputedStyle(ulEl).columnGap) : Number.NaN;
      const gapPx = Number.isFinite(computedGap) && computedGap >= 0 ? computedGap : null;
      setLayoutMetrics((prev) =>
        prev.isCoarse === coarse &&
        prev.availableWidth !== null &&
        Math.abs(prev.availableWidth - width) < 0.5 &&
        Math.abs(prev.typeBasePx - typeBasePx) < 0.1 &&
        Math.abs((prev.gapPx ?? -1) - (gapPx ?? -1)) < 0.25
          ? prev
          : { isCoarse: coarse, availableWidth: width, typeBasePx, gapPx },
      );
    };

    sync();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(sync);
      ro.observe(navEl);
      if (host) ro.observe(host);
      ro.observe(document.documentElement);
    }
    if (mql) {
      if (typeof mql.addEventListener === 'function') mql.addEventListener('change', sync);
      else mql.addListener(sync);
    }
    return () => {
      ro?.disconnect();
      if (mql) {
        if (typeof mql.removeEventListener === 'function') mql.removeEventListener('change', sync);
        else mql.removeListener(sync);
      }
    };
  }, [isEditorial, className, navMaxWidth]);

  const baseControlSize = isEditorial
    ? CONTROL_HEIGHTS.editorial.sm
    : CONTROL_HEIGHTS.dense.md;
  const compactEllipsisSize = isEditorial
    ? CONTROL_HEIGHTS.editorial.xs
    : CONTROL_HEIGHTS.dense.xs;
  const defaultTokens = getPaginationRange(
    safeTotal,
    currentPage,
    siblingCount,
    boundaryCount,
  );

  const maxDigits = String(safeTotal).length;
  const compactInlinePad = Math.max(2, Math.round(layoutMetrics.typeBasePx * 0.25));
  const digitAdvance = layoutMetrics.typeBasePx * 0.65;
  const getPageButtonWidth = (btnSize: number) =>
    Math.max(btnSize, Math.ceil(maxDigits * digitAdvance + compactInlinePad * 2 + 2));

  const hairlinePx = layoutMetrics.typeBasePx * 0.125;
  const baseGapPx = isEditorial
    ? layoutMetrics.typeBasePx * 0.375
    : layoutMetrics.typeBasePx * 0.25;
  const fallbackGapPx = layoutMetrics.isCoarse
    ? Math.max(layoutMetrics.typeBasePx * 0.375, TOUCH_MIN_PX - baseControlSize + hairlinePx)
    : baseGapPx;
  const activeGapPx = layoutMetrics.gapPx ?? fallbackGapPx;

  const computeTokensWidth = (
    btnSize: number,
    ellSize: number,
    toks: PaginationToken[],
    gap: number,
  ) => {
    const numWidth = getPageButtonWidth(btnSize);
    let itemsW = 0;
    for (const t of toks) {
      itemsW += typeof t === 'number' ? numWidth : ellSize;
    }
    return itemsW + Math.max(0, toks.length - 1) * gap;
  };

  const estimateRowWidth = (
    btnSize: number,
    ellSize: number,
    toks: PaginationToken[],
    withShortcuts: boolean,
  ) => {
    const gap = layoutMetrics.isCoarse
      ? Math.max(layoutMetrics.typeBasePx * 0.375, TOUCH_MIN_PX - btnSize + hairlinePx)
      : baseGapPx;
    const middleW = computeTokensWidth(btnSize, ellSize, toks, gap);
    const outerOverhang = layoutMetrics.isCoarse ? Math.max(0, TOUCH_MIN_PX - btnSize) : 0;
    const navCount = withShortcuts ? 4 : 2;
    const gapCount = withShortcuts ? 4 : 2;
    return navCount * btnSize + middleW + gapCount * gap + outerOverhang;
  };

  // Worst-case token counts across page 1..totalPages keep button size and outer anchors constant through page turns.
  const worstCasePages = [1, Math.ceil(safeTotal / 2), safeTotal];
  const defaultWorstCaseTokens = worstCasePages.map((p) =>
    getPaginationRange(safeTotal, p, siblingCount, boundaryCount),
  );
  const worstCaseDefaultWidth = Math.max(
    ...defaultWorstCaseTokens.map((toks) =>
      estimateRowWidth(baseControlSize, baseControlSize, toks, showFirstLast),
    ),
  );

  const needsCompact =
    layoutMetrics.availableWidth !== null &&
    layoutMetrics.availableWidth > 0 &&
    worstCaseDefaultWidth > layoutMetrics.availableWidth + 0.5;

  let controlSize = baseControlSize;
  let ellipsisSize = baseControlSize;
  let tokens = defaultTokens;
  let worstCaseMiddleTokens = defaultWorstCaseTokens;
  let showShortcutButtons = showFirstLast;

  if (needsCompact && layoutMetrics.availableWidth !== null) {
    ellipsisSize = compactEllipsisSize;
    if (layoutMetrics.isCoarse) {
      tokens = getCompactWindowTokens(safeTotal, currentPage);
      worstCaseMiddleTokens = worstCasePages.map((p) => getCompactWindowTokens(safeTotal, p));
      if (
        showShortcutButtons &&
        worstCaseMiddleTokens.some(
          (toks) =>
            estimateRowWidth(controlSize, ellipsisSize, toks, true) >
            layoutMetrics.availableWidth! + 0.5,
        )
      ) {
        showShortcutButtons = false;
      }
    } else {
      const zeroSiblingCandidates = worstCasePages.map((p) =>
        getPaginationRange(safeTotal, p, 0, Math.min(boundaryCount, 1)),
      );
      const fineSizeLadder = isEditorial
        ? [
            CONTROL_HEIGHTS.editorial.sm,
            CONTROL_HEIGHTS.editorial.row,
            CONTROL_HEIGHTS.editorial.chip,
          ]
        : [CONTROL_HEIGHTS.dense.md, CONTROL_HEIGHTS.dense.sm];

      const chosenSize = fineSizeLadder.find((sz) =>
        zeroSiblingCandidates.every(
          (cand) =>
            estimateRowWidth(sz, compactEllipsisSize, cand, showFirstLast) <=
            layoutMetrics.availableWidth! + 0.5,
        ),
      );
      if (chosenSize !== undefined) {
        controlSize = chosenSize;
        tokens = getPaginationRange(safeTotal, currentPage, 0, Math.min(boundaryCount, 1));
        worstCaseMiddleTokens = zeroSiblingCandidates;
      } else {
        controlSize = fineSizeLadder[fineSizeLadder.length - 1]!;
        tokens = getCompactWindowTokens(safeTotal, currentPage);
        worstCaseMiddleTokens = worstCasePages.map((p) => getCompactWindowTokens(safeTotal, p));
        if (
          showShortcutButtons &&
          worstCaseMiddleTokens.some(
            (toks) =>
              estimateRowWidth(controlSize, ellipsisSize, toks, true) >
              layoutMetrics.availableWidth! + 0.5,
          )
        ) {
          showShortcutButtons = false;
        }
      }
    }
  }

  const pageButtonWidth = getPageButtonWidth(controlSize);
  const middleTrackWidth = Math.ceil(
    Math.max(
      ...worstCaseMiddleTokens.map((toks) =>
        computeTokensWidth(controlSize, ellipsisSize, toks, activeGapPx),
      ),
    ),
  );

  const radius = useConcentricRadius(controlSize, 0);
  const iconSize = isEditorial ? 15 : 12;

  const buttonBase = withHitArea(
    'monolith-shape monolith-focusable inline-flex items-center justify-center font-medium tabular-nums select-none leading-none min-h-[max(var(--pg-h),calc(1.25em+var(--space-hairline)*2))]',
    'transition-[background-color,color,border-color,opacity] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
    controlType[density].primary,
    'disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity,0.35)] disabled:shadow-none',
  );

  const buttonStyle = {
    '--r': `${radius.toFixed(2)}px`,
    '--pg-h': `${controlSize}px`,
    minWidth: `${controlSize}px`,
  } as CSSProperties;

  const pageButtonStyle = {
    ...buttonStyle,
    width: `${pageButtonWidth}px`,
    paddingInline: `${compactInlinePad}px`,
  } as CSSProperties;

  const listGapClass = isEditorial
    ? 'gap-[var(--space-micro)] pointer-coarse:gap-[max(var(--space-micro),calc(var(--touch-min)_-_var(--ctrl-sm)_+_var(--space-hairline)))]'
    : 'gap-[var(--space-inline)] pointer-coarse:gap-[max(var(--space-micro),calc(var(--touch-min)_-_var(--ctrl-md)_+_var(--space-hairline)))]';

  const isFirst = currentPage <= 1;
  const isLast = currentPage >= safeTotal;
  const outerHitOverhang = layoutMetrics.isCoarse
    ? Math.max(0, TOUCH_MIN_PX - controlSize)
    : 0;
  const navPadX = outerHitOverhang > 0 ? outerHitOverhang / 2 : 0;

  return (
    <nav
      ref={navRef}
      data-slot="pagination"
      aria-label="Pagination"
      {...props}
      className={cn('inline-flex max-w-full items-center', className)}
      style={{
        ...(navPadX > 0 ? { paddingInline: `${navPadX}px` } : {}),
        ...style,
      }}
    >
      <ul
        ref={ulRef}
        className={cn(
          'm-0 flex min-w-0 list-none items-center p-0',
          needsCompact ? 'flex-nowrap' : 'flex-wrap',
          listGapClass,
        )}
      >
        {showShortcutButtons && (
          <li>
            <button
              type="button"
              aria-label="First page"
              disabled={disabled || isFirst}
              onClick={() => selectPage(1)}
              className={cn(
                buttonBase,
                'border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-secondary)] enabled:hover:border-[var(--border-hover)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)]',
              )}
              style={buttonStyle}
            >
              <ChevronsLeft size={iconSize} aria-hidden="true" className="rtl:-scale-x-100" />
            </button>
          </li>
        )}

        <li>
          <button
            type="button"
            aria-label="Previous page"
            disabled={disabled || isFirst}
            onClick={() => selectPage(currentPage - 1)}
            className={cn(
              buttonBase,
              'border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-secondary)] enabled:hover:border-[var(--border-hover)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)]',
            )}
            style={buttonStyle}
          >
            <ChevronLeft size={iconSize} aria-hidden="true" className="rtl:-scale-x-100" />
          </button>
        </li>

        <li
          className={cn(
            'flex min-w-0 max-w-full items-center justify-center',
            layoutMetrics.availableWidth !== null && 'shrink-0',
          )}
          style={
            layoutMetrics.availableWidth !== null
              ? { width: `${middleTrackWidth}px`, maxWidth: '100%' }
              : undefined
          }
        >
          <ul
            className={cn(
              'm-0 flex list-none items-center justify-center p-0',
              needsCompact ? 'flex-nowrap' : 'flex-wrap',
              listGapClass,
            )}
          >
            {tokens.map((token) => {
              if (token === 'ellipsis-start' || token === 'ellipsis-end') {
                return (
                  <li key={token} aria-hidden="true">
                    <span
                      className="inline-flex items-center justify-center text-[var(--ink-muted)]"
                      style={{
                        minWidth: `${ellipsisSize}px`,
                        height: `${controlSize}px`,
                      }}
                    >
                      <MoreHorizontal size={iconSize} />
                    </span>
                  </li>
                );
              }

              const active = token === currentPage;
              return (
                <li key={token}>
                  <button
                    type="button"
                    aria-label={`Page ${token}`}
                    aria-current={active ? 'page' : undefined}
                    disabled={disabled}
                    onClick={() => selectPage(token)}
                    className={cn(
                      buttonBase,
                      active
                        ? 'border border-transparent bg-[var(--accent)] text-[var(--on-accent)] shadow-[var(--shadow-1)] enabled:hover:bg-[var(--accent-hover)] enabled:active:bg-[var(--accent-active)]'
                        : 'border border-transparent bg-transparent text-[var(--ink-secondary)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)]',
                    )}
                    style={pageButtonStyle}
                  >
                    {token}
                  </button>
                </li>
              );
            })}
          </ul>
        </li>

        <li>
          <button
            type="button"
            aria-label="Next page"
            disabled={disabled || isLast}
            onClick={() => selectPage(currentPage + 1)}
            className={cn(
              buttonBase,
              'border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-secondary)] enabled:hover:border-[var(--border-hover)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)]',
            )}
            style={buttonStyle}
          >
            <ChevronRight size={iconSize} aria-hidden="true" className="rtl:-scale-x-100" />
          </button>
        </li>

        {showShortcutButtons && (
          <li>
            <button
              type="button"
              aria-label="Last page"
              disabled={disabled || isLast}
              onClick={() => selectPage(safeTotal)}
              className={cn(
                buttonBase,
                'border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-secondary)] enabled:hover:border-[var(--border-hover)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)]',
              )}
              style={buttonStyle}
            >
              <ChevronsRight size={iconSize} aria-hidden="true" className="rtl:-scale-x-100" />
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}
