import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Check, Minus, Search } from 'lucide-react';
import { CONTROL_HEIGHTS, concentricShellPadding, cornerClearance, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import {
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { HIT_AREA_CLASS, withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { zLayer } from '../wave5-overlays/helpers.ts';
import { filterTableRows, sortTableRows } from './helpers.ts';
import type { SortDirection } from './helpers.ts';
import { SCROLLBAR_MIN_EDGE, SCROLLBAR_TRACK_PX, ScrollArea } from './ScrollArea.tsx';
import { Pagination } from '../wave4-navigation/Pagination.tsx';
import { controlType } from '../../utils/typography.ts';

export type DataTableAlign = 'left' | 'center' | 'right';

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  accessor: (row: T) => string | number | boolean | null | undefined;
  cell?: (row: T) => ReactNode;
  sortable?: boolean;
  align?: DataTableAlign;
  width?: string;
}

export interface DataTableSort {
  columnId: string;
  direction: 'asc' | 'desc';
}

export interface DataTablePagination {
  page: number;
  pageSize: number;
  totalItems?: number;
  onPageChange: (page: number) => void;
  manualPagination?: boolean;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  data: readonly T[];
  getRowId: (row: T, index: number) => string;
  searchable?: boolean;
  searchPlaceholder?: string;
  selectable?: boolean;
  /** The header pins by default: the document asks for a sticky, opaque Surface 2 header. */
  stickyHeader?: boolean;
  /** Optional vertical height bound enabling internal vertical scrolling with a custom scrollbar. */
  maxHeight?: number | string;
  /** Controlled active sort state. */
  sort?: DataTableSort | null;
  /** Callback invoked when the user cycles column sorting. */
  onSortChange?: (sort: DataTableSort | null) => void;
  /** Disables client-side sorting while preserving aria-sort and header indicators. */
  manualSorting?: boolean;
  /** Optional pagination configuration rendered in a subtle footer bar. */
  pagination?: DataTablePagination;
  /** Enables row windowing for large datasets inside a vertical scroll viewport. */
  virtualize?: boolean;
  /** Estimated row height in px used when virtualize is enabled. */
  estimateRowHeight?: number;
  /** Number of extra rows mounted above and below the viewport when virtualize is enabled. */
  overscan?: number;
  selectedRowIds?: ReadonlySet<string>;
  onSelectedRowIdsChange?: (ids: Set<string>) => void;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
  caption?: ReactNode;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  className?: string;
  style?: CSSProperties;
}

/** `border-spacing-y-1` keeps 4 px of air between rows; the roving page math adds it to the row. */
const ROW_GAP_PX = 4;
/** Page size assumed before the table has been laid out (server render, hidden panels). */
const FALLBACK_PAGE_ROWS = 10;
// Selected and keyboard-focused rows share the documented 2^-n = 12.5% accent tint over Surface 3.
/** A formatted quantity, not an identifier: a number with a unit, or a currency amount. */
const FORMATTED_QUANTITY =
  /^[-+]?\d+(?:[.,]\d+)?\s?(?:px|pt|dp|u|rem|em|ch|mm|s|ms|%|\u00d7)$|^[-+]?[$\u20ac\u00a3\u00a5]\s?\d[\d.,]*$/;

const ROW_TINT =
  '[&>td]:bg-[color-mix(in_oklab,var(--accent)_12.5%,var(--surface-3))] [--surface-ring:color-mix(in_oklab,var(--accent)_12.5%,var(--surface-3))]';
const ROW_TINT_FOCUS =
  'focus-visible:[&>td]:bg-[color-mix(in_oklab,var(--accent)_12.5%,var(--surface-3))]';

const alignClassFor = (align: DataTableAlign) =>
  align === 'right' ? 'text-right tabular-nums' : align === 'center' ? 'text-center' : 'text-start';

const INTERACTIVE_CELL_SELECTOR =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="menuitem"], [contenteditable="true"], [data-row-select-label="true"]';

interface RoveKeyArgs {
  key: string;
  index: number;
  count: number;
  pageSize: number;
}

/**
 * Resolves the row a roving key press moves focus to, or null when the key is not a roving key.
 * Handled keys clamp at both bounds instead of wrapping, so the arrow keys never throw focus off
 * the table or hand the keystroke back to the page scroll.
 */
export function resolveRoveIndex({ key, index, count, pageSize }: RoveKeyArgs): number | null {
  if (count <= 0) return null;
  const last = count - 1;
  const current = Math.min(Math.max(index, 0), last);
  const page = Math.max(1, Math.floor(pageSize));
  switch (key) {
    case 'ArrowDown':
      return Math.min(last, current + 1);
    case 'ArrowUp':
      return Math.max(0, current - 1);
    case 'Home':
      return 0;
    case 'End':
      return last;
    case 'PageDown':
      return Math.min(last, current + page);
    case 'PageUp':
      return Math.max(0, current - page);
    default:
      return null;
  }
}

export function DataTable<T>({
  columns,
  data,
  getRowId,
  searchable = false,
  searchPlaceholder = 'Filter rows...',
  selectable = false,
  stickyHeader = true,
  maxHeight,
  sort,
  onSortChange,
  manualSorting = false,
  pagination,
  virtualize = false,
  estimateRowHeight,
  overscan = 6,
  selectedRowIds,
  onSelectedRowIdsChange,
  onRowClick,
  emptyMessage = 'No matching records.',
  caption,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  className,
  style,
}: DataTableProps<T>) {
  const { density } = useMonolith();
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 240, 0);
  const inputRadius = cornerRadius(
    density === 'dense' ? CONTROL_HEIGHTS.dense.md : CONTROL_HEIGHTS.editorial.sm,
    0,
    density,
  );

  const [query, setQuery] = useState('');
  const [internalSort, setInternalSort] = useState<DataTableSort | null>(null);
  const [internalSelected, setInternalSelected] = useState<Set<string>>(() => new Set());
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);
  const [tabStopRowId, setTabStopRowId] = useState<string | null>(null);
  const [selectionAnnouncement, setSelectionAnnouncement] = useState('');
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof maxHeight === 'number' ? maxHeight : 360,
  );
  const selectAllRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const theadRef = useRef<HTMLTableSectionElement>(null);
  const stickyOffsetRef = useRef(0);
  const rowRefs = useRef(new Map<string, HTMLTableRowElement>());
  const focusRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (focusRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(focusRafRef.current);
      }
    };
  }, []);

  // Windowing reads the latest scrollTop when the frame runs, so scroll events that arrive while
  // a frame is pending coalesce into one state update instead of one render per event.
  const scheduleScrollSync = useRafSchedule(() => {
    const viewport = scrollRef.current;
    if (viewport) setScrollTop(viewport.scrollTop);
  });

  // The sticky sync lives in the effect below; the scheduled frame always runs the latest copy.
  const stickySyncRef = useRef<() => void>(() => {});
  const scheduleStickySync = useRafSchedule(() => stickySyncRef.current());


  const isSortControlled = sort !== undefined;
  const activeSort = isSortControlled ? sort : internalSort;
  const sortColId = activeSort?.columnId ?? null;
  const sortDir: SortDirection = activeSort?.direction ?? null;

  const activeSelected = selectedRowIds ?? internalSelected;

  const updateSelected = (next: Set<string>) => {
    if (!selectedRowIds) {
      setInternalSelected(next);
    }
    onSelectedRowIdsChange?.(next);
  };

  const processedRows = useMemo(() => {
    const accessors = columns.map((col) => col.accessor);
    const filtered = searchable ? filterTableRows(data, query, accessors) : [...data];
    if (manualSorting) return filtered;
    const activeColumn = columns.find((col) => col.id === sortColId);
    return sortTableRows(filtered, activeColumn, sortDir);
  }, [columns, data, manualSorting, query, searchable, sortColId, sortDir]);

  const safePageSize = pagination ? Math.max(1, Math.floor(pagination.pageSize)) : 1;
  const totalPages = pagination
    ? Math.max(1, Math.ceil((pagination.totalItems ?? processedRows.length) / safePageSize))
    : 1;
  const currentPage = pagination
    ? Math.min(Math.max(1, Math.floor(pagination.page)), totalPages)
    : 1;

  const pageRows = useMemo(() => {
    if (!pagination || pagination.manualPagination) return processedRows;
    const start = (currentPage - 1) * safePageSize;
    return processedRows.slice(start, start + safePageSize);
  }, [currentPage, pagination, processedRows, safePageSize]);

  // docs/06-patterns/data-media-and-content.md aligns every numeric quantity right and pairs it
  // with tabular figures. A column is numeric when its accessor only ever returns numbers and the
  // caller did not pin an alignment of its own; text and categorical columns stay left.
  const numericColumnIds = useMemo(() => {
    const ids = new Set<string>();
    for (const col of columns) {
      if (col.align) continue;
      let sawNumber = false;
      let allNumeric = true;
      for (const row of data) {
        const value = col.accessor(row);
        if (value == null) continue;
        // A quantity often arrives already formatted ("60px", "12.59 u", "45 %", "$1,200"); reading
        // only `typeof number` left those columns on the start edge beside their numeric neighbours.
        // A bare digit string stays text, because that is what an identifier looks like.
        if (typeof value !== 'number' && !(typeof value === 'string' && FORMATTED_QUANTITY.test(value.trim()))) {
          allNumeric = false;
          break;
        }
        sawNumber = true;
      }
      if (allNumeric && sawNumber) ids.add(col.id);
    }
    return ids;
  }, [columns, data]);

  const alignFor = (col: DataTableColumn<T>): DataTableAlign =>
    col.align ?? (numericColumnIds.has(col.id) ? 'right' : 'left');

  const toggleSort = (colId: string) => {
    let next: DataTableSort | null;
    if (sortColId !== colId) {
      next = { columnId: colId, direction: 'asc' };
    } else if (sortDir === 'asc') {
      next = { columnId: colId, direction: 'desc' };
    } else {
      next = null;
    }
    if (!isSortControlled) {
      setInternalSort(next);
    }
    onSortChange?.(next);
  };

  const allVisibleIds = useMemo(
    () => pageRows.map((row, idx) => getRowId(row, idx)),
    [pageRows, getRowId],
  );

  const selectedVisibleCount = allVisibleIds.filter((id) =>
    activeSelected.has(id),
  ).length;
  const allSelected =
    allVisibleIds.length > 0 && selectedVisibleCount === allVisibleIds.length;
  const someSelected =
    selectedVisibleCount > 0 && selectedVisibleCount < allVisibleIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const usePageSticky = stickyHeader && maxHeight === undefined && !hasHorizontalOverflow && !virtualize;
  const useHorizontalPageSticky =
    stickyHeader && maxHeight === undefined && hasHorizontalOverflow && !virtualize;

  useIsoLayoutEffect(() => {
    const viewport = scrollRef.current;
    const table = tableRef.current;
    if (!viewport) return;
    const syncOverflow = () => {
      const viewportOverflow = viewport.scrollWidth > viewport.clientWidth + 1;
      const tableOverflow = table
        ? table.scrollWidth > viewport.clientWidth + 1
        : false;
      const overflowing = viewportOverflow || tableOverflow;
      setHasHorizontalOverflow((prev) => (prev === overflowing ? prev : overflowing));
    };
    syncOverflow();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncOverflow);
    ro.observe(viewport);
    if (table) {
      ro.observe(table);
    } else if (viewport.firstElementChild) {
      ro.observe(viewport.firstElementChild);
    }
    return () => ro.disconnect();
  }, [columns, pageRows.length, density, selectable, usePageSticky]);

  useIsoLayoutEffect(() => {
    const thead = theadRef.current;
    const table = tableRef.current;
    if (!useHorizontalPageSticky || !thead || !table) {
      if (thead) thead.style.transform = '';
      stickyOffsetRef.current = 0;
      stickySyncRef.current = () => {};
      return;
    }
    const getClipTop = () => {
      let clipTop = 0;
      for (let node = scrollRef.current?.parentElement ?? null; node; node = node.parentElement) {
        const cs = getComputedStyle(node);
        if (cs.overflowY === 'auto' || cs.overflowY === 'scroll' || cs.overflowY === 'overlay') {
          const rect = node.getBoundingClientRect();
          const borderTop = Number.parseFloat(cs.borderTopWidth) || 0;
          clipTop = Math.max(clipTop, rect.top + borderTop);
        }
      }
      return clipTop;
    };
    const syncStickyHeader = () => {
      const theadRect = thead.getBoundingClientRect();
      const tableRect = table.getBoundingClientRect();
      const naturalTop = theadRect.top - stickyOffsetRef.current;
      const clipTop = getClipTop();
      const maxShift = Math.max(0, tableRect.bottom - naturalTop - theadRect.height - ROW_GAP_PX);
      const nextOffset = Math.max(0, Math.min(clipTop - naturalTop, maxShift));
      if (Math.abs(nextOffset - stickyOffsetRef.current) > 0.25) {
        stickyOffsetRef.current = nextOffset;
        thead.style.transform = nextOffset > 0 ? `translateY(${nextOffset.toFixed(2)}px)` : '';
      }
    };
    stickySyncRef.current = syncStickyHeader;
    syncStickyHeader();
    // Scroll steps run before animation frame callbacks in the rendering update, so the scheduled
    // sync still lands in the same frame's paint while bursts of scroll events coalesce into one
    // rect read per frame. Resize and observer notifications stay synchronous.
    window.addEventListener('scroll', scheduleStickySync, { passive: true, capture: true });
    window.addEventListener('resize', syncStickyHeader, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncStickyHeader) : null;
    ro?.observe(table);
    ro?.observe(thead);
    return () => {
      window.removeEventListener('scroll', scheduleStickySync, true);
      window.removeEventListener('resize', syncStickyHeader);
      ro?.disconnect();
      scheduleStickySync.cancel();
      stickySyncRef.current = () => {};
      thead.style.transform = '';
      stickyOffsetRef.current = 0;
    };
  }, [useHorizontalPageSticky, pageRows.length, density, selectable, scheduleStickySync]);

  useIsoLayoutEffect(() => {
    if (!virtualize) return;
    const viewport = scrollRef.current;
    if (!viewport) return;
    const syncSize = () => {
      if (viewport.clientHeight > 0) {
        setViewportHeight(viewport.clientHeight);
      }
    };
    setScrollTop(viewport.scrollTop);
    syncSize();
    viewport.addEventListener('scroll', scheduleScrollSync, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    ro?.observe(viewport);
    return () => {
      viewport.removeEventListener('scroll', scheduleScrollSync);
      scheduleScrollSync.cancel();
      ro?.disconnect();
    };
  }, [virtualize, usePageSticky, scheduleScrollSync]);

  const toggleAll = () => {
    if (allSelected) {
      const next = new Set(activeSelected);
      for (const id of allVisibleIds) next.delete(id);
      updateSelected(next);
      setSelectionAnnouncement('All visible rows deselected');
    } else {
      const next = new Set(activeSelected);
      for (const id of allVisibleIds) next.add(id);
      updateSelected(next);
      setSelectionAnnouncement(`All ${allVisibleIds.length} visible rows selected`);
    }
  };

  const toggleRow = (id: string) => {
    const next = new Set(activeSelected);
    const willSelect = !next.has(id);
    if (willSelect) {
      next.add(id);
    } else {
      next.delete(id);
    }
    updateSelected(next);
    setSelectionAnnouncement(
      willSelect
        ? `Row ${id} selected, ${next.size} selected`
        : `Row ${id} deselected, ${next.size} selected`,
    );
  };

  const ensureRowVisible = (rowEl: HTMLTableRowElement | null) => {
    const viewport = scrollRef.current;
    if (!viewport || !rowEl || viewport.scrollWidth <= viewport.clientWidth) return;
    const vr = viewport.getBoundingClientRect();
    const rr = rowEl.getBoundingClientRect();
    const isRtl = getComputedStyle(rowEl).direction === 'rtl';
    if (isRtl) {
      if (rr.right > vr.right) {
        viewport.scrollLeft += rr.right - vr.right;
      }
    } else if (rr.left < vr.left) {
      viewport.scrollLeft -= vr.left - rr.left;
    }
  };

  const ensureSortButtonVisible = (buttonEl: HTMLButtonElement | null) => {
    const viewport = scrollRef.current;
    if (!viewport || !buttonEl || viewport.scrollWidth <= viewport.clientWidth) return;
    let isFocusVisible = false;
    try {
      isFocusVisible = buttonEl.matches(':focus-visible');
    } catch {
      return;
    }
    if (!isFocusVisible) return;
    const vr = viewport.getBoundingClientRect();
    const br = buttonEl.getBoundingClientRect();
    const isRtl = getComputedStyle(buttonEl).direction === 'rtl';
    if (br.width >= vr.width) {
      if (isRtl) {
        viewport.scrollLeft += br.right - vr.right;
      } else {
        viewport.scrollLeft -= vr.left - br.left;
      }
      return;
    }
    if (br.left < vr.left) {
      viewport.scrollLeft -= vr.left - br.left;
    } else if (br.right > vr.right) {
      viewport.scrollLeft += br.right - vr.right;
    }
  };

  const focusRowAt = (targetIndex: number) => {
    const nextId = allVisibleIds[targetIndex];
    if (!nextId) return;
    setFocusedRowId(nextId);
    setTabStopRowId(nextId);
    const existing = rowRefs.current.get(nextId);
    if (existing) {
      existing.focus();
    } else if (virtualize && scrollRef.current) {
      const targetStride = Math.max(
        1,
        (estimateRowHeight ?? (density === 'dense' ? CONTROL_HEIGHTS.dense.sm : 44)) + ROW_GAP_PX,
      );
      scrollRef.current.scrollTop = targetIndex * targetStride;
      // Sync the windowing state with the programmatic scroll instead of waiting for the
      // rAF-coalesced scroll handler, so the row exists when the focus frame below runs.
      setScrollTop(scrollRef.current.scrollTop);
      if (focusRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(focusRafRef.current);
      }
      focusRafRef.current = requestAnimationFrame(() => {
        focusRafRef.current = null;
        rowRefs.current.get(nextId)?.focus();
      });
    }
  };

  // A page is however many rows the viewport can actually show, so PageUp/PageDown move one
  // screenful of rows instead of a fixed guess.
  const visiblePageRows = (): number => {
    const viewport = scrollRef.current;
    if (!viewport) return FALLBACK_PAGE_ROWS;
    const rect = viewport.getBoundingClientRect();
    const visible = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
    return visible > 0 ? Math.floor(visible / (rowHeightPx + ROW_GAP_PX)) : FALLBACK_PAGE_ROWS;
  };

  const handleRowKeyDown = (e: KeyboardEvent<HTMLTableRowElement>, index: number, row: T, rowId: string) => {
    const target = e.target as HTMLElement;
    const fromRow = target === e.currentTarget;
    // The row checkbox is deliberately out of the Tab sequence; when a pointer parks focus on it,
    // keep the navigation keys working from there.
    const fromRowCheckbox = target.dataset.rowSelect === 'true';
    if (!fromRow && !fromRowCheckbox) return;

    if (e.key === ' ' && selectable) {
      // On the checkbox itself Space is native and already toggles this row once.
      if (!fromRow) return;
      e.preventDefault();
      toggleRow(rowId);
      return;
    }

    const nextIndex = resolveRoveIndex({
      key: e.key,
      index,
      count: pageRows.length,
      // Only the page keys need a layout read.
      pageSize: e.key === 'PageUp' || e.key === 'PageDown' ? visiblePageRows() : 1,
    });

    if (nextIndex === null) {
      // Enter commits the row the same way a click does: selection on a selectable table, plus the
      // caller's row action. Space stays the selection key on its own, as the widget contract says.
      if (e.key === 'Enter' && (selectable || onRowClick)) {
        e.preventDefault();
        if (selectable) toggleRow(rowId);
        onRowClick?.(row);
      }
      return;
    }

    e.preventDefault();
    focusRowAt(nextIndex);
  };

  const isDense = density === 'dense';
  const rowHeightPx = isDense ? CONTROL_HEIGHTS.dense.sm : CONTROL_HEIGHTS.editorial.lg;
  const rowRadius = cornerRadius(rowHeightPx, 0, density);
  const innerRefRadius = searchable ? Math.min(rowRadius, inputRadius) : rowRadius;
  const tableShellPad = concentricShellPadding(radius, innerRefRadius, 1);
  // Reserve 14px total bottom breathing (4px row gap + 10px pad) when horizontal overflow
  // mounts the 6px track in unbounded Dense shells; bounded maxHeight delegates the viewport
  // gutter to ScrollArea so row text never slides underneath the horizontal track.
  const bottomPad =
    maxHeight !== undefined
      ? tableShellPad
      : hasHorizontalOverflow && tableShellPad + ROW_GAP_PX < 14
        ? 10
        : tableShellPad;
  const maxRowInnerRadius = innerCornerRadius(shortSide, bottomPad + ROW_GAP_PX, density, 1);
  const effectiveRowRadius = Math.min(rowRadius, maxRowInnerRadius);
  const trackEdgeOffset = Math.max(
    SCROLLBAR_MIN_EDGE,
    maxHeight !== undefined
      ? SCROLLBAR_MIN_EDGE
      : Math.floor((bottomPad + ROW_GAP_PX - SCROLLBAR_TRACK_PX) / 2),
  );
  const scrollCornerInset = Math.max(Math.ceil(cornerClearance(radius)), tableShellPad);
  const nestedInputR = innerCornerRadius(shortSide, tableShellPad, density, 1);
  const searchInputRadius = nestedInputR > 0 ? Math.min(inputRadius, nestedInputR) : inputRadius;
  const rowHeightClass = cn(
    isDense ? 'h-[var(--ctrl-sm)] pointer-coarse:h-[var(--touch-min)]' : 'h-[var(--ctrl-lg)]',
    controlType[density].primary,
  );
  // The sort control's short side is the constant its corner radius solves, so its box never
  // outgrows the curve and the header row keeps the height the row law assigns.
  const sortButtonShortSide = CONTROL_HEIGHTS[density].xs;
  const sortButtonRadius = cornerRadius(sortButtonShortSide, 0, density);
  const checkboxSize = isDense ? 16 : 18;
  const checkboxRadius = cornerRadius(checkboxSize, 0, density);
  const checkboxStyle = {
    '--r': `${checkboxRadius.toFixed(2)}px`,
    width: `${checkboxSize}px`,
    height: `${checkboxSize}px`,
  } as CSSProperties;
  const checkboxInputClass = cn(
    'monolith-shape monolith-focusable m-0 block shrink-0 cursor-pointer appearance-none',
    'border border-[var(--border-strong)] bg-[var(--surface-2)]',
    'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
    'hover:border-[var(--border-hover)] hover:bg-[var(--surface-2-hover)]',
    'checked:border-[var(--accent)] checked:bg-[var(--accent)] checked:hover:border-[var(--accent-hover)] checked:hover:bg-[var(--accent-hover)]',
    'indeterminate:border-[var(--accent)] indeterminate:bg-[var(--accent)] indeterminate:hover:border-[var(--accent-hover)] indeterminate:hover:bg-[var(--accent-hover)]',
  );
  const cellPadClass = isDense ? 'px-[var(--space-sibling)] py-[var(--space-inline)]' : 'px-[var(--space-loose)] py-[var(--space-snug)]';

  const colSpan = columns.length + (selectable ? 1 : 0);
  const resolvedEstimateRowHeight =
    estimateRowHeight ?? (isDense ? CONTROL_HEIGHTS.dense.sm : 44);
  const virtualStride = Math.max(1, resolvedEstimateRowHeight + ROW_GAP_PX);
  const safeOverscan = Math.max(0, Math.floor(overscan));
  let startIndex = 0;
  let endIndex = pageRows.length;
  let topSpacerHeight = 0;
  let bottomSpacerHeight = 0;

  if (virtualize && pageRows.length > 0) {
    const firstVisible = Math.floor(scrollTop / virtualStride);
    const visibleCount = Math.max(1, Math.ceil(viewportHeight / virtualStride));
    startIndex = Math.max(0, Math.min(pageRows.length - 1, firstVisible - safeOverscan));
    endIndex = Math.min(pageRows.length, firstVisible + visibleCount + safeOverscan);
    topSpacerHeight = startIndex * virtualStride;
    bottomSpacerHeight = Math.max(0, pageRows.length - endIndex) * virtualStride;
  }

  const renderedRows = virtualize ? pageRows.slice(startIndex, endIndex) : pageRows;
  const mountedIds = virtualize ? allVisibleIds.slice(startIndex, endIndex) : allVisibleIds;
  const activeTabRowId =
    tabStopRowId && mountedIds.includes(tabStopRowId)
      ? tabStopRowId
      : mountedIds[0] ?? null;

  const viewportPaddingStyle: CSSProperties = {
    paddingLeft: `${tableShellPad}px`,
    paddingRight: `${tableShellPad}px`,
    paddingTop: searchable || maxHeight !== undefined ? undefined : `${tableShellPad}px`,
    paddingBottom: `${bottomPad}px`,
  };

  const tableContent = (
    <table
      ref={tableRef}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className="w-full border-separate border-spacing-y-1 text-start"
    >
      {caption != null && (
        <caption
          className={cn(
            'caption-top text-start font-medium text-[var(--ink-secondary)]',
            isDense ? 'pb-[var(--space-micro)]' : 'pb-[var(--space-tight)]',
            controlType[density].secondary,
          )}
        >
          {caption}
        </caption>
      )}
      <thead
        ref={theadRef}
        style={stickyHeader ? { zIndex: zLayer('sticky') } : undefined}
        className={cn(
          stickyHeader && 'sticky top-0 z-[var(--z-sticky)] bg-[var(--surface-2)]',
        )}
      >
        <tr
          className={cn(
            'h-[var(--ctrl-sm)] pointer-coarse:h-[var(--touch-min)] text-[var(--ink-secondary)]',
            controlType[density].secondary,
          )}
        >
          {selectable && (
            <th scope="col" className={cn('w-[1%] text-center align-middle pointer-coarse:min-w-[var(--touch-min)]', cellPadClass)}>
              {/* The checkbox box is the visual affordance; the label is the touch target, so the
                  coarse-pointer layer completes it to --touch-min without moving the box. */}
              <label className={cn(HIT_AREA_CLASS, 'relative mx-auto flex size-fit cursor-pointer items-center justify-center leading-none pointer-coarse:size-[var(--touch-min)]')}>
                <input
                  ref={selectAllRef}
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="Select all rows"
                  style={checkboxStyle}
                  className={checkboxInputClass}
                />
                {(allSelected || someSelected) && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center text-[var(--on-accent)]"
                  >
                    {someSelected ? (
                      <Minus size={12} strokeWidth={2.5} />
                    ) : (
                      <Check size={12} strokeWidth={2.5} />
                    )}
                  </span>
                )}
              </label>
            </th>
          )}
          {columns.map((col) => {
            const isSorted = sortColId === col.id && sortDir !== null;
            const align = alignFor(col);
            const alignClass = alignClassFor(align);

            return (
              <th
                key={col.id}
                scope="col"
                aria-sort={
                  col.sortable
                    ? isSorted
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                    : undefined
                }
                style={col.width ? { width: col.width } : undefined}
                className={cn(
                  'font-medium uppercase tracking-wider',
                  cellPadClass,
                  alignClass,
                )}
              >
                {col.sortable ? (
                  <button
                    type="button"
                    onClick={() => toggleSort(col.id)}
                    onFocus={(e) => ensureSortButtonVisible(e.currentTarget)}
                    style={
                      {
                        '--r': `${sortButtonRadius.toFixed(2)}px`,
                        height: `${sortButtonShortSide}px`,
                        ...interiorPaddingStyle(sortButtonRadius),
                      } as CSSProperties
                    }
                    className={withHitArea(
                      'monolith-shape monolith-focusable inline-flex items-center gap-[var(--space-micro)] text-[var(--ink-secondary)] transition-colors duration-[var(--dur-micro)] hover:text-[var(--ink-primary)]',
                      align === 'right' && 'flex-row-reverse',
                    )}
                  >
                    <span>{col.header}</span>
                    {isSorted && sortDir === 'asc' ? (
                      <ArrowUp size={isDense ? 12 : 15} className="text-[var(--accent-focus)]" aria-hidden="true" />
                    ) : isSorted && sortDir === 'desc' ? (
                      <ArrowDown size={isDense ? 12 : 15} className="text-[var(--accent-focus)]" aria-hidden="true" />
                    ) : (
                      <ArrowUpDown size={12} className="opacity-50" aria-hidden="true" />
                    )}
                  </button>
                ) : (
                  col.header
                )}
              </th>
            );
          })}
        </tr>
      </thead>

      {/* One tab stop for the whole body: its rows rove (0 / -1), and the container itself
          carries the stop only when there is no row to carry it. */}
      <tbody
        tabIndex={pageRows.length === 0 ? 0 : undefined}
        className={cn(
          pageRows.length === 0 &&
            'focus-visible:outline-solid focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-focus)]',
        )}
      >
        {pageRows.length === 0 ? (
          <tr>
            <td
              colSpan={colSpan}
              className={cn(
                'text-center text-[var(--ink-muted)]',
                isDense ? 'py-[var(--space-block)]' : 'py-[var(--space-gutter)]',
                controlType[density].primary,
              )}
            >
              {emptyMessage}
            </td>
          </tr>
        ) : (
          <>
            {virtualize && topSpacerHeight > 0 && (
              <tr aria-hidden="true">
                <td
                  colSpan={colSpan}
                  style={{ height: `${topSpacerHeight}px`, padding: 0, border: 0 }}
                />
              </tr>
            )}
            {renderedRows.map((row, localIndex) => {
              const index = startIndex + localIndex;
              const rowId = getRowId(row, index);
              const isSelected = activeSelected.has(rowId);
              const isFocused = focusedRowId === rowId;
              const isTabStop = rowId === activeTabRowId;

              return (
                <tr
                  key={rowId}
                  ref={(node) => {
                    if (node) rowRefs.current.set(rowId, node);
                    else rowRefs.current.delete(rowId);
                  }}
                  data-row-index={index}
                  tabIndex={isTabStop ? 0 : -1}
                  aria-selected={selectable ? isSelected : undefined}
                  data-selected={isSelected ? '' : undefined}
                  data-focused={isFocused ? '' : undefined}
                  onFocus={(e) => {
                    setFocusedRowId(rowId);
                    setTabStopRowId(rowId);
                    if (e.target === e.currentTarget) ensureRowVisible(e.currentTarget);
                  }}
                  onBlur={() => setFocusedRowId((prev) => (prev === rowId ? null : prev))}
                  onClick={(e) => {
                    // Ignore clicks originating inside interactive cell controls or the row
                    // checkbox label so row-level selection/navigation never hijacks them.
                    const targetEl = e.target as HTMLElement | null;
                    if (
                      targetEl &&
                      targetEl !== e.currentTarget &&
                      targetEl.closest(INTERACTIVE_CELL_SELECTOR)
                    ) {
                      return;
                    }
                    if (selectable) toggleRow(rowId);
                    onRowClick?.(row);
                  }}
                  onKeyDown={(e) => handleRowKeyDown(e, index, row, rowId)}
                  style={{ '--r': `${effectiveRowRadius.toFixed(2)}px` } as CSSProperties}
                  className={cn(
                    'group outline-none transition-colors duration-[var(--dur-micro)]',
                    isSelected ? ROW_TINT : 'hover:[&>td]:bg-[var(--surface-3)]/70',
                    'focus-visible:outline-solid focus-visible:outline-[length:var(--focus-ring-width)] focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-focus)]',
                    ROW_TINT_FOCUS,
                    onRowClick && 'cursor-pointer',
                    rowHeightClass,
                  )}
                >
                  {selectable && (
                    <td
                      className={cn('monolith-shape-l w-[1%] text-center align-middle pointer-coarse:min-w-[var(--touch-min)] cursor-pointer', cellPadClass)}
                    >
                      <label
                        data-row-select-label="true"
                        className={cn(HIT_AREA_CLASS, 'relative mx-auto flex size-fit cursor-pointer items-center justify-center leading-none pointer-coarse:size-[var(--touch-min)]')}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(rowId)}
                          tabIndex={-1}
                          data-row-select="true"
                          aria-label={`Select row ${rowId}`}
                          style={checkboxStyle}
                          className={checkboxInputClass}
                        />
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 flex items-center justify-center text-[var(--on-accent)]"
                          >
                            <Check size={12} strokeWidth={2.5} />
                          </span>
                        )}
                      </label>
                    </td>
                  )}
                  {columns.map((col, colIdx) => {
                    const alignClass = alignClassFor(alignFor(col));
                    const rawValue = col.accessor(row);
                    const renderedValue =
                      typeof rawValue === 'boolean'
                        ? String(rawValue)
                        : (rawValue ?? '—');
                    const isFirstCell = !selectable && colIdx === 0;
                    const isLastCell = colIdx === columns.length - 1;
                    return (
                      <td
                        key={col.id}
                        className={cn(
                          cellPadClass,
                          alignClass,
                          isFirstCell && 'monolith-shape-l',
                          isLastCell && 'monolith-shape-r',
                        )}
                      >
                        {col.cell ? col.cell(row) : isolateBidiChildren(renderedValue, `cell-${rowId}-${col.id}`)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {virtualize && bottomSpacerHeight > 0 && (
              <tr aria-hidden="true">
                <td
                  colSpan={colSpan}
                  style={{ height: `${bottomSpacerHeight}px`, padding: 0, border: 0 }}
                />
              </tr>
            )}
          </>
        )}
      </tbody>
    </table>
  );

  return (
    <div
      data-slot="data-table"
      ref={measureRef}
      className={cn(
        'monolith-shape overflow-clip border border-[var(--border-subtle)] bg-[var(--surface-2)] [--surface-ring:var(--surface-2)] text-[var(--ink-primary)]',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...style } as CSSProperties}
    >
      {selectable && (
        <span aria-live="polite" aria-atomic="true" className="sr-only">
          {selectionAnnouncement}
        </span>
      )}

      {searchable && (
        <div
          className="border-b border-[var(--border-subtle)]"
          style={{
            paddingLeft: `${tableShellPad}px`,
            paddingRight: `${tableShellPad}px`,
            paddingTop: `${tableShellPad}px`,
            paddingBottom: `${tableShellPad}px`,
          }}
        >
          <div className="relative flex items-center">
            <Search
              size={isDense ? 12 : 15}
              aria-hidden="true"
              className="pointer-events-none absolute start-[var(--space-sibling)] text-[var(--ink-muted)]"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className={cn(
                'monolith-shape monolith-focusable w-full border border-[var(--border-strong)] bg-[var(--surface-1)] ps-[var(--ctrl-row)] pe-[var(--space-sibling)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-[border-color] duration-[var(--dur-micro)] hover:border-[var(--border-hover)] focus-visible:border-[var(--accent-focus)] leading-none',
                isDense ? 'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]' : 'min-h-[var(--ctrl-sm)] pointer-coarse:min-h-[var(--touch-min)]',
                controlType[density].primary,
              )}
              style={{ '--r': `${searchInputRadius.toFixed(2)}px` } as CSSProperties}
            />
          </div>
        </div>
      )}

      {usePageSticky ? (
        <div ref={scrollRef} className="overflow-x-clip" style={viewportPaddingStyle}>
          {tableContent}
        </div>
      ) : (
        <ScrollArea
          flush
          orientation={maxHeight !== undefined ? 'both' : 'horizontal'}
          maxHeight={maxHeight}
          viewportRef={scrollRef}
          viewportTabIndex={-1}
          scrollbarVisibility="present"
          cornerInset={scrollCornerInset}
          trackEdgeOffset={trackEdgeOffset}
          reserveGutter={maxHeight !== undefined ? true : 'vertical'}
          viewportStyle={viewportPaddingStyle}
        >
          {tableContent}
        </ScrollArea>
      )}

      {pagination && (
        <div
          data-slot="data-table-pagination"
          className="flex items-center justify-end border-t border-[var(--border-subtle)]"
          style={{
            paddingLeft: `${tableShellPad}px`,
            paddingRight: `${tableShellPad}px`,
            paddingTop: `${tableShellPad}px`,
            paddingBottom: `${tableShellPad}px`,
          }}
        >
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onPageChange={pagination.onPageChange}
          />
        </div>
      )}
    </div>
  );
}
