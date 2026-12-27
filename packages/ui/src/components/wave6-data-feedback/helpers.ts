import {
  c2GradientStops,
  hexToRgb,
  MOTION_DURATIONS,
  ROOT_COLORS,
  staggerMs,
} from '@mozole/monolith-core';
import type { Rgb, ThemePolarity } from '@mozole/monolith-core';

export type SortDirection = 'asc' | 'desc' | null;

export interface SortableColumn<T> {
  id: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

export function sortTableRows<T>(
  rows: readonly T[],
  column: SortableColumn<T> | undefined,
  direction: SortDirection,
): T[] {
  if (!column || !direction) {
    return [...rows];
  }
  const factor = direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const av = column.accessor(a);
    const bv = column.accessor(b);
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'number' && typeof bv === 'number') {
      const aNaN = Number.isNaN(av);
      const bNaN = Number.isNaN(bv);
      if (aNaN && bNaN) return 0;
      if (aNaN) return 1;
      if (bNaN) return -1;
      return (av - bv) * factor;
    }
    if (typeof av === 'boolean' && typeof bv === 'boolean') {
      return (Number(av) - Number(bv)) * factor;
    }
    return String(av).localeCompare(String(bv)) * factor;
  });
}

export function filterTableRows<T>(
  rows: readonly T[],
  query: string,
  accessors: ReadonlyArray<(row: T) => string | number | boolean | null | undefined>,
): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [...rows];
  return rows.filter((row) =>
    accessors.some((accessor) => {
      const value = accessor(row);
      return value != null && String(value).toLowerCase().includes(normalized);
    }),
  );
}

export interface TreeNodeData {
  id: string;
  label: string;
  children?: readonly TreeNodeData[];
  disabled?: boolean;
}

export interface FlatTreeNode<T extends TreeNodeData = TreeNodeData> {
  node: T;
  depth: number;
  parentId: string | null;
  hasChildren: boolean;
  isExpanded: boolean;
  setSize: number;
  posInSet: number;
}

export function flattenVisibleTree<T extends TreeNodeData>(
  nodes: readonly T[],
  expandedIds: ReadonlySet<string>,
  depth: number = 0,
  parentId: string | null = null,
): FlatTreeNode<T>[] {
  const result: FlatTreeNode<T>[] = [];
  const setSize = nodes.length;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    const hasChildren = Boolean(node.children && node.children.length > 0);
    const isExpanded = hasChildren && expandedIds.has(node.id);
    result.push({
      node,
      depth,
      parentId,
      hasChildren,
      isExpanded,
      setSize,
      posInSet: i + 1,
    });
    if (isExpanded && node.children) {
      result.push(
        ...flattenVisibleTree(
          node.children as readonly T[],
          expandedIds,
          depth + 1,
          node.id,
        ),
      );
    }
  }
  return result;
}

export interface PanelSizeBounds {
  min?: number;
  max?: number;
}

export function clampPanelSizes(
  sizes: readonly number[],
  index: number,
  deltaPercent: number,
  minSize: number = 10,
  maxSize: number = 90,
  panelBounds?: ReadonlyArray<PanelSizeBounds | undefined>,
): number[] {
  if (index < 0 || index >= sizes.length - 1) return [...sizes];
  const next = [...sizes];
  const left = next[index] ?? 50;
  const right = next[index + 1] ?? 50;
  const combined = left + right;
  const leftMin = panelBounds?.[index]?.min ?? minSize;
  const leftMax = panelBounds?.[index]?.max ?? maxSize;
  const rightMin = panelBounds?.[index + 1]?.min ?? minSize;
  const rightMax = panelBounds?.[index + 1]?.max ?? maxSize;
  const minSum = leftMin + rightMin;
  const scaleMin = minSum > combined && minSum > 0 ? combined / minSum : 1;
  const effectiveLeftMin = Math.max(0, leftMin * scaleMin);
  const effectiveRightMin = Math.max(0, rightMin * scaleMin);
  const lowerBound = Math.max(effectiveLeftMin, combined - rightMax);
  const upperBound = Math.min(leftMax, combined - effectiveRightMin);
  const safeLower = Math.min(lowerBound, upperBound);
  const safeUpper = Math.max(lowerBound, upperBound);
  const newLeft = Math.min(Math.max(left + deltaPercent, safeLower), safeUpper);
  const newRight = combined - newLeft;
  next[index] = Number(newLeft.toFixed(3));
  next[index + 1] = Number(newRight.toFixed(3));
  return next;
}

export type ScrimDirection = 'top' | 'bottom' | 'left' | 'right';

const SCRIM_DIRECTION_CSS: Record<ScrimDirection, string> = {
  top: 'to top',
  bottom: 'to bottom',
  left: 'to left',
  right: 'to right',
};

export function buildScrimGradient(
  direction: ScrimDirection = 'bottom',
  theme: ThemePolarity = 'dark',
  customRgb?: Rgb,
): string {
  const rgb =
    customRgb ??
    hexToRgb(theme === 'dark' ? ROOT_COLORS.dark : ROOT_COLORS.light);
  const stops = c2GradientStops(8)
    .map(
      (stop) =>
        `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${stop.opacity.toFixed(3)}) ${stop.positionPercent}%`,
    )
    .join(', ');
  return `linear-gradient(${SCRIM_DIRECTION_CSS[direction]}, ${stops})`;
}

export function getInitials(name: string, maxLength: number = 2): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) {
    return (parts[0] ?? '').slice(0, maxLength).toUpperCase();
  }
  return parts
    .slice(0, maxLength)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();
}

export function resolveCarouselIndex(
  current: number,
  delta: number,
  total: number,
  loop: boolean = false,
): number {
  if (total <= 0) return 0;
  const raw = current + delta;
  if (loop) {
    return ((raw % total) + total) % total;
  }
  return Math.min(Math.max(raw, 0), total - 1);
}

export function getToastStaggerDelayMs(index: number): number {
  const clampedIndex = Math.max(0, Math.min(index, 2));
  return clampedIndex * staggerMs(MOTION_DURATIONS.md);
}
