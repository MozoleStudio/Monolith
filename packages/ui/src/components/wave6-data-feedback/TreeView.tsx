import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';
import {
  MOTION_DURATIONS,
  ROW_HEIGHTS,
  cardPadding,
  concentricShellPadding,
  cornerRadius,
  innerCornerRadius,
  panelShellPadding,
} from '@mozole/monolith-core';
import {
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { flattenVisibleTree } from './helpers.ts';
import type { FlatTreeNode, TreeNodeData } from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export type TreeViewVariant = 'card' | 'embedded';

export interface TreeItem extends TreeNodeData {
  icon?: ReactNode;
  meta?: ReactNode;
  children?: readonly TreeItem[];
}

export interface TreeViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> {
  items: readonly TreeItem[];
  /** Visual container mode: 'card' (framed panel) or 'embedded' (borderless rail inside Sidebar). */
  variant?: TreeViewVariant;
  defaultExpandedIds?: readonly string[];
  expandedIds?: ReadonlySet<string>;
  onExpandedIdsChange?: (ids: Set<string>) => void;
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelect?: (item: TreeItem, event?: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => void;
  /** When true (default), clicking a parent row outside the chevron button also toggles expansion. */
  expandOnRowClick?: boolean;
  /** Unmounts collapsed descendants from the DOM instead of hiding them for height animation. */
  unmountCollapsed?: boolean;
  ariaLabel?: string;
  className?: string;
  style?: CSSProperties;
}

interface MarqueeState {
  phase: 'idle' | 'active' | 'resetting';
  shiftPx: number;
  durationMs: number;
}

const IDLE_MARQUEE: MarqueeState = { phase: 'idle', shiftPx: 0, durationMs: 0 };

interface TreeRowItemProps {
  entry: FlatTreeNode<TreeItem>;
  isVisible: boolean;
  isExpanded: boolean;
  isSelected: boolean;
  isTabStop: boolean;
  isDense: boolean;
  itemRadius: number;
  prefersReducedMotion: boolean;
  setRowRef: (id: string, el: HTMLDivElement | null) => void;
  onFocusRow: (id: string) => void;
  onBlurRow: (id: string) => void;
  onKeyDownRow: (e: KeyboardEvent<HTMLDivElement>, id: string) => void;
  onClickRow: (node: TreeItem, hasChildren: boolean, event: MouseEvent<HTMLDivElement>) => void;
}

// Rows render on their own state (overflow, marquee) and on the props that name their row; a
// focus or selection move leaves every other row's props referentially stable, so the memo
// skips them. Expansion still re-renders: flattenVisibleTree mints fresh entries per toggle.
const TreeRowItem = memo(function TreeRowItem({
  entry,
  isVisible,
  isExpanded,
  isSelected,
  isTabStop,
  isDense,
  itemRadius,
  prefersReducedMotion,
  setRowRef,
  onFocusRow,
  onBlurRow,
  onKeyDownRow,
  onClickRow,
}: TreeRowItemProps) {
  const { node, depth, hasChildren, setSize, posInSet } = entry;
  const indentPx = depth * (isDense ? 14 : 18) + (isDense ? 8 : 12);
  const stringLabel = typeof node.label === 'string' ? node.label : null;

  const localRowRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLSpanElement | null>(null);
  const textRef = useRef<HTMLSpanElement | null>(null);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoveredRef = useRef(false);
  const focusedRef = useRef(false);

  const [overflowPx, setOverflowPx] = useState(0);
  const [marquee, setMarquee] = useState<MarqueeState>(IDLE_MARQUEE);
  const [prevMarqueeEnv, setPrevMarqueeEnv] = useState({ isVisible, prefersReducedMotion });

  if (
    prevMarqueeEnv.isVisible !== isVisible ||
    prevMarqueeEnv.prefersReducedMotion !== prefersReducedMotion
  ) {
    setPrevMarqueeEnv({ isVisible, prefersReducedMotion });
    if ((!isVisible || prefersReducedMotion) && marquee.phase !== 'idle') {
      setMarquee(IDLE_MARQUEE);
    }
  }

  const clearTimers = useCallback(() => {
    if (dwellTimerRef.current !== null) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const measureOverflow = useCallback((): number => {
    if (!stringLabel) return 0;
    const viewport = viewportRef.current;
    const text = textRef.current;
    if (!viewport || !text) return 0;
    const delta = Math.ceil(text.scrollWidth - viewport.clientWidth);
    const next = delta > 1 ? delta : 0;
    setOverflowPx((prev) => (prev === next ? prev : next));
    return next;
  }, [stringLabel]);

  const scheduleMeasure = useRafSchedule(measureOverflow);

  useEffect(() => {
    if (!stringLabel || !isVisible) return;
    const viewport = viewportRef.current;
    if (!viewport) return;

    scheduleMeasure();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureOverflow()) : null;
    ro?.observe(viewport);

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measureOverflow();
      });
    }

    return () => {
      cancelled = true;
      scheduleMeasure.cancel();
      ro?.disconnect();
    };
  }, [stringLabel, isVisible, isDense, measureOverflow, scheduleMeasure]);

  useEffect(() => {
    if (prefersReducedMotion || !isVisible) {
      clearTimers();
      if (!isVisible) {
        hoveredRef.current = false;
        focusedRef.current = false;
      }
    }
  }, [prefersReducedMotion, isVisible, clearTimers]);

  useEffect(() => clearTimers, [clearTimers]);

  const scheduleMarquee = useCallback(() => {
    if (prefersReducedMotion || !stringLabel || !isVisible) return;
    const currentOverflow = measureOverflow();
    if (currentOverflow <= 1) return;
    clearTimers();
    dwellTimerRef.current = setTimeout(() => {
      dwellTimerRef.current = null;
      if (prefersReducedMotion || (!hoveredRef.current && !focusedRef.current)) return;
      const freshOverflow = measureOverflow();
      if (freshOverflow <= 1) return;
      const rowEl = localRowRef.current;
      const isRtl =
        rowEl !== null &&
        typeof getComputedStyle === 'function' &&
        getComputedStyle(rowEl).direction === 'rtl';
      const shiftPx = isRtl ? freshOverflow : -freshOverflow;
      const durationMs = Math.max(900, Math.round(freshOverflow * 16));
      setMarquee({ phase: 'active', shiftPx, durationMs });
    }, MOTION_DURATIONS.md);
  }, [prefersReducedMotion, stringLabel, isVisible, measureOverflow, clearTimers]);

  const stopMarqueeIfInactive = useCallback(() => {
    if (hoveredRef.current || focusedRef.current) return;
    clearTimers();
    setMarquee((prev) => {
      if (prev.phase === 'idle') return prev;
      if (prefersReducedMotion) return IDLE_MARQUEE;
      return { phase: 'resetting', shiftPx: 0, durationMs: MOTION_DURATIONS.sm };
    });
    if (!prefersReducedMotion) {
      resetTimerRef.current = setTimeout(() => {
        resetTimerRef.current = null;
        if (!hoveredRef.current && !focusedRef.current) {
          setMarquee(IDLE_MARQUEE);
        }
      }, MOTION_DURATIONS.sm);
    }
  }, [clearTimers, prefersReducedMotion]);

  const bindRowRef = useCallback(
    (el: HTMLDivElement | null) => {
      localRowRef.current = el;
      setRowRef(node.id, el);
    },
    [node.id, setRowRef],
  );

  const effectiveOverflowPx = stringLabel && isVisible ? overflowPx : 0;
  const activeMarquee = prefersReducedMotion || !isVisible ? IDLE_MARQUEE : marquee;
  const animateTransform = activeMarquee.phase !== 'idle';

  return (
    <div
      ref={bindRowRef}
      role="treeitem"
      data-collapsed={isVisible ? undefined : ''}
      inert={isVisible ? undefined : true}
      aria-hidden={isVisible ? undefined : true}
      tabIndex={isTabStop ? 0 : -1}
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-selected={isSelected}
      data-active={isSelected ? '' : undefined}
      aria-disabled={node.disabled || undefined}
      aria-level={depth + 1}
      aria-setsize={setSize}
      aria-posinset={posInSet}
      onMouseEnter={() => {
        hoveredRef.current = true;
        scheduleMarquee();
      }}
      onMouseLeave={() => {
        hoveredRef.current = false;
        stopMarqueeIfInactive();
      }}
      onFocus={() => {
        focusedRef.current = true;
        onFocusRow(node.id);
        scheduleMarquee();
      }}
      onBlur={() => {
        focusedRef.current = false;
        onBlurRow(node.id);
        stopMarqueeIfInactive();
      }}
      onKeyDown={(e) => onKeyDownRow(e, node.id)}
      onClick={(e) => onClickRow(node, hasChildren, e)}
      style={
        {
          paddingInlineStart: `${indentPx}px`,
          '--r': `${itemRadius.toFixed(2)}px`,
        } as CSSProperties
      }
      className={cn(
        'monolith-tree-row monolith-shape monolith-focus-directional mt-[var(--space-hairline)] flex select-none items-center gap-[var(--space-micro)] overflow-hidden pe-[var(--space-sibling)] outline-none first-of-type:mt-0 h-[max(var(--ctrl-row),calc(1.25em+var(--space-hairline)*2))] leading-tight pointer-coarse:min-h-[var(--touch-min)] data-[collapsed]:mt-0 data-[collapsed]:min-h-0 data-[collapsed]:h-0 data-[collapsed]:opacity-0',
        isDense ? controlType.dense.primary : controlType.editorial.primary,
        isSelected
          ? 'text-[var(--ink-primary)] font-medium'
          : 'hover:bg-[var(--surface-3)]/70',
        node.disabled
          ? 'cursor-not-allowed opacity-[var(--disabled-opacity)]'
          : 'cursor-pointer',
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-[var(--precision-min)] shrink-0 items-center justify-center text-[var(--ink-muted)] pointer-coarse:size-[var(--touch-min)]"
      >
        {hasChildren && (
          <span
            data-slot="tree-view-toggle"
            className={cn(
              'flex size-[var(--precision-min)] shrink-0 items-center justify-center pointer-coarse:size-[var(--touch-min)]',
              node.disabled ? 'cursor-not-allowed' : 'cursor-pointer',
            )}
          >
            <ChevronRight
              size={isDense ? 12 : 15}
              aria-hidden="true"
              className={cn(
                'transition-[rotate] duration-[var(--dur-md)] ease-[var(--ease-n3)]',
                isExpanded ? 'rotate-90 text-[var(--ink-primary)]' : 'rtl:-scale-x-100',
              )}
            />
          </span>
        )}
      </span>

      {node.icon && (
        <span className="flex shrink-0 items-center text-[var(--ink-secondary)]">
          {node.icon}
        </span>
      )}

      <span
        ref={viewportRef}
        title={stringLabel && effectiveOverflowPx > 1 ? stringLabel : undefined}
        className="min-w-0 flex-1 overflow-hidden"
        style={
          animateTransform
            ? {
                maskImage:
                  activeMarquee.shiftPx > 0
                    ? 'linear-gradient(to left, transparent 0px, currentColor 18px, currentColor 100%)'
                    : 'linear-gradient(to right, transparent 0px, currentColor 18px, currentColor 100%)',
                WebkitMaskImage:
                  activeMarquee.shiftPx > 0
                    ? 'linear-gradient(to left, transparent 0px, currentColor 18px, currentColor 100%)'
                    : 'linear-gradient(to right, transparent 0px, currentColor 18px, currentColor 100%)',
              }
            : undefined
        }
      >
        <span
          ref={textRef}
          data-tree-label-text=""
          className={cn(
            'block whitespace-nowrap',
            !animateTransform && 'truncate',
          )}
          style={
            animateTransform
              ? {
                  transform: `translate3d(${activeMarquee.shiftPx}px, 0, 0)`,
                  transition: `transform ${activeMarquee.durationMs}ms ${
                    activeMarquee.phase === 'active' ? 'linear' : 'var(--ease-n3)'
                  }`,
                  willChange: 'transform',
                }
              : undefined
          }
        >
          {node.label}
        </span>
      </span>

      {node.meta && (
        <span className={`shrink-0 font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
          {node.meta}
        </span>
      )}
    </div>
  );
});

export function TreeView({
  items,
  variant = 'card',
  defaultExpandedIds = [],
  expandedIds,
  onExpandedIdsChange,
  selectedId,
  defaultSelectedId = null,
  onSelect,
  expandOnRowClick = true,
  unmountCollapsed = false,
  ariaLabel = 'Tree navigation',
  className,
  style,
  ...rest
}: TreeViewProps) {
  const { density } = useMonolith();
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 200, 0);
  const prefersReducedMotion = useReducedMotion();
  const [bareShortSide, setBareShortSide] = useState<number | null>(null);
  const [treeNode, setTreeNode] = useState<HTMLDivElement | null>(null);
  const bindTreeRef = useCallback((el: HTMLDivElement | null) => {
    setTreeNode(el);
    measureRef(el);
  }, [measureRef]);
  const isDense = density === 'dense';
  const isEmbedded = variant === 'embedded';

  const [internalExpanded, setInternalExpanded] = useState<Set<string>>(
    () => new Set(defaultExpandedIds),
  );
  const [internalSelected, setInternalSelected] = useState<string | null>(defaultSelectedId);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const activeExpanded = expandedIds ?? internalExpanded;
  const activeSelected = selectedId !== undefined ? selectedId : internalSelected;

  const flatNodes = useMemo(
    () => flattenVisibleTree(items, activeExpanded),
    [items, activeExpanded],
  );

  // Every node stays mounted so both expand and collapse can animate their height; rows hidden
  // behind a collapsed ancestor are inert and aria-hidden but still in the DOM.
  const allIds = useMemo(() => {
    if (unmountCollapsed) return new Set<string>();
    const ids = new Set<string>();
    const walk = (nodes: readonly TreeNodeData[]) => {
      for (const node of nodes) {
        ids.add(node.id);
        if (node.children) walk(node.children);
      }
    };
    walk(items as readonly TreeNodeData[]);
    return ids;
  }, [items, unmountCollapsed]);

  const allNodes = useMemo(
    () => (unmountCollapsed ? flatNodes : flattenVisibleTree(items, allIds)),
    [unmountCollapsed, flatNodes, items, allIds],
  );
  const visibleIds = useMemo(
    () => new Set(flatNodes.map((entry) => entry.node.id)),
    [flatNodes],
  );
  const firstVisibleId = flatNodes[0]?.node.id ?? null;
  const visibleIndexById = useMemo(() => {
    const map = new Map<string, number>();
    flatNodes.forEach((entry, index) => map.set(entry.node.id, index));
    return map;
  }, [flatNodes]);

  const setRowRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) rowRefs.current.set(id, el);
    else rowRefs.current.delete(id);
  }, []);

  const updateExpanded = useCallback(
    (next: Set<string>) => {
      if (!expandedIds) {
        setInternalExpanded(next);
      }
      onExpandedIdsChange?.(next);
    },
    [expandedIds, onExpandedIdsChange],
  );

  const toggleExpand = useCallback(
    (id: string) => {
      const next = new Set(activeExpanded);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      updateExpanded(next);
    },
    [activeExpanded, updateExpanded],
  );

  const selectItem = useCallback(
    (item: TreeItem, event?: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => {
      if (item.disabled) return;
      if (selectedId === undefined) {
        setInternalSelected(item.id);
      }
      onSelect?.(item, event);
    },
    [selectedId, onSelect],
  );

  const focusById = useCallback((id: string) => {
    setFocusedId(id);
    rowRefs.current.get(id)?.focus();
  }, []);

  const handleKeyDownRow = useCallback(
    (e: KeyboardEvent<HTMLDivElement>, id: string) => {
      const index = visibleIndexById.get(id) ?? -1;
      if (index < 0) return;
      const current = flatNodes[index];
      if (!current) return;

      const isRtl =
        typeof getComputedStyle === 'function' &&
        getComputedStyle(e.currentTarget).direction === 'rtl';
      const expandKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const collapseKey = isRtl ? 'ArrowRight' : 'ArrowLeft';

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const next = flatNodes[index + 1];
        if (next) focusById(next.node.id);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        const prev = flatNodes[index - 1];
        if (prev) focusById(prev.node.id);
      } else if (e.key === 'Home') {
        e.preventDefault();
        const first = flatNodes[0];
        if (first) focusById(first.node.id);
      } else if (e.key === 'End') {
        e.preventDefault();
        const last = flatNodes[flatNodes.length - 1];
        if (last) focusById(last.node.id);
      } else if (e.key === expandKey) {
        e.preventDefault();
        if (current.hasChildren && !current.node.disabled) {
          if (!current.isExpanded) {
            toggleExpand(current.node.id);
          } else {
            const next = flatNodes[index + 1];
            if (next && next.parentId === current.node.id) {
              focusById(next.node.id);
            }
          }
        }
      } else if (e.key === collapseKey) {
        e.preventDefault();
        if (current.hasChildren && current.isExpanded && !current.node.disabled) {
          toggleExpand(current.node.id);
        } else if (current.parentId) {
          focusById(current.parentId);
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectItem(current.node, e);
      }
    },
    [visibleIndexById, flatNodes, focusById, toggleExpand, selectItem],
  );

  const handleFocusRow = useCallback((id: string) => {
    setFocusedId(id);
  }, []);

  const handleBlurRow = useCallback((id: string) => {
    setFocusedId((prev) => (prev === id ? null : prev));
  }, []);

  const handleClickRow = useCallback(
    (node: TreeItem, hasChildren: boolean, event: MouseEvent<HTMLDivElement>) => {
      setFocusedId(node.id);
      if (node.disabled) return;
      const clickedToggle = Boolean(
        (event.target as HTMLElement | null)?.closest('[data-slot="tree-view-toggle"]'),
      );
      if (clickedToggle) {
        if (hasChildren) toggleExpand(node.id);
        return;
      }
      if (hasChildren && expandOnRowClick) toggleExpand(node.id);
      selectItem(node, event);
    },
    [toggleExpand, selectItem, expandOnRowClick],
  );

  const readBare = () => {
    if (!treeNode) return;
    const cs = getComputedStyle(treeNode);
    const padX =
      (Number.parseFloat(cs.paddingLeft) || 0) +
      (Number.parseFloat(cs.paddingRight) || 0) +
      (Number.parseFloat(cs.borderLeftWidth) || 0) +
      (Number.parseFloat(cs.borderRightWidth) || 0);
    const padY =
      (Number.parseFloat(cs.paddingTop) || 0) +
      (Number.parseFloat(cs.paddingBottom) || 0) +
      (Number.parseFloat(cs.borderTopWidth) || 0) +
      (Number.parseFloat(cs.borderBottomWidth) || 0);
    let childDelta = 0;
    if (typeof treeNode.getAnimations === 'function' && typeof CSSTransition !== 'undefined') {
      for (const anim of treeNode.getAnimations({ subtree: true })) {
        if (!(anim instanceof CSSTransition) || anim.transitionProperty !== 'height') continue;
        const effect = anim.effect as KeyframeEffect | null;
        const target = effect?.target as HTMLElement | null | undefined;
        if (!effect || !target || target === treeNode) continue;
        const frames = effect.getKeyframes();
        const end = Number.parseFloat(String(frames[frames.length - 1]?.height ?? ''));
        if (Number.isFinite(end)) childDelta += end - target.getBoundingClientRect().height;
      }
    }
    const w = treeNode.offsetWidth - padX;
    const h = treeNode.offsetHeight - padY + childDelta;
    if (!(w > 0 && h > 0)) return;
    const next = Math.min(w, h);
    setBareShortSide((prev) => (prev !== null && Math.abs(prev - next) < 1 ? prev : next));
  };

  useResizeSubscription(readBare, {
    targets: [treeNode],
    immediate: false,
    effect: 'passive',
    enabled: !isEmbedded,
    deps: [treeNode],
  });

  const itemHeight = ROW_HEIGHTS[density];
  const ownItemRadius = cornerRadius(itemHeight, 0, density);
  // Card shells evaluate panelShellPadding; checking the tight-pad candidate short side prevents
  // discontinuous height ping-pong right on the spacious/tight boundary for short 2-row trees.
  // The shell inset must not be decided from a size that already contains the inset: a tree whose
  // height sits near the boundary would flip between the two insets, each flip moving the height
  // across the boundary again. The decision therefore reads the content height with the inset
  // taken out (the last applied inset is remembered), which the inset cannot change.
  // Decide spacious vs tight from the unpadded content size so adding or removing shell padding
  // can never push the tree back across the boundary.
  const bareRadius = cornerRadius(bareShortSide ?? shortSide, 0, density);
  const spaciousPad = Math.ceil(cardPadding(radius).md);
  const tightPad = concentricShellPadding(radius, ownItemRadius, 1);
  const isSpacious = !isEmbedded && panelShellPadding(bareRadius, ownItemRadius, 1).spacious;
  const shellPad = isEmbedded ? 0 : isSpacious ? spaciousPad : tightPad;
  const nestedItemR = isEmbedded ? 0 : innerCornerRadius(shortSide, shellPad, density, 1);
  const itemRadius =
    isEmbedded || isSpacious
      ? ownItemRadius
      : nestedItemR > 0
        ? Math.min(ownItemRadius, nestedItemR)
        : ownItemRadius;

  return (
    <div
      data-slot="tree-view"
      {...rest}
      data-variant={variant}
      ref={bindTreeRef}
      role="tree"
      aria-label={rest['aria-label'] ?? ariaLabel}
      className={cn(
        'flex flex-col text-[var(--ink-primary)]',
        isEmbedded
          ? 'bg-transparent'
          : 'monolith-shape overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)] transition-[border-radius,padding] duration-[var(--dur-md)] ease-[var(--ease-n3)]',
        className,
      )}
      style={
        (isEmbedded
          ? { padding: 0, ...style }
          : {
              '--r': `${radius.toFixed(2)}px`,
              padding: `${shellPad}px`,
              ...style,
            }) as CSSProperties
      }
    >
      {(unmountCollapsed ? flatNodes : allNodes).map((entry) => {
        const isVisible = unmountCollapsed ? true : visibleIds.has(entry.node.id);
        const isExpanded = entry.hasChildren && activeExpanded.has(entry.node.id);
        const isSelected = activeSelected === entry.node.id;
        const activeTabId =
          focusedId !== null && visibleIds.has(focusedId) ? focusedId : firstVisibleId;
        const isTabStop = isVisible && entry.node.id === activeTabId;

        return (
          <TreeRowItem
            key={entry.node.id}
            entry={entry}
            isVisible={isVisible}
            isExpanded={isExpanded}
            isSelected={isSelected}
            isTabStop={isTabStop}
            isDense={isDense}
            itemRadius={itemRadius}
            prefersReducedMotion={prefersReducedMotion}
            setRowRef={setRowRef}
            onFocusRow={handleFocusRow}
            onBlurRow={handleBlurRow}
            onKeyDownRow={handleKeyDownRow}
            onClickRow={handleClickRow}
          />
        );
      })}
    </div>
  );
}
