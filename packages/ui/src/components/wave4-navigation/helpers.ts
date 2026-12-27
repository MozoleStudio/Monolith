export type CollapsedBreadcrumbEntry<T extends { id: string }> =
  | { type: 'item'; item: T }
  | { type: 'ellipsis'; hiddenItems: T[] };

/**
 * Collapses long breadcrumb trails to keep the first item and trailing items visible,
 * placing skipped intermediate items into a single ellipsis entry.
 */
export function hasSlotContent(node: unknown): boolean {
  return node !== undefined && node !== null && typeof node !== 'boolean';
}

export function collapseBreadcrumbItems<T extends { id: string }>(
  items: T[],
  maxItems?: number,
): CollapsedBreadcrumbEntry<T>[] {
  if (maxItems === undefined || !Number.isFinite(maxItems)) {
    return items.map((item) => ({ type: 'item', item }));
  }

  const safeMax = Math.floor(maxItems);
  if (safeMax < 2 || items.length <= safeMax) {
    return items.map((item) => ({ type: 'item', item }));
  }

  if (safeMax === 2) {
    return [
      { type: 'ellipsis', hiddenItems: items.slice(0, -1) },
      { type: 'item', item: items[items.length - 1]! },
    ];
  }

  const tailCount = Math.max(1, safeMax - 2);
  const head = items[0]!;
  const hiddenItems = items.slice(1, items.length - tailCount);
  const tail = items.slice(items.length - tailCount);

  return [
    { type: 'item', item: head },
    { type: 'ellipsis', hiddenItems },
    ...tail.map((item) => ({ type: 'item' as const, item })),
  ];
}

export type PaginationToken = number | 'ellipsis-start' | 'ellipsis-end';

/**
 * Generates an ordered pagination sequence with boundary pages, siblings around
 * the active page, and ellipsis placeholders where ranges are skipped.
 */
export function getPaginationRange(
  totalPages: number,
  currentPage: number,
  siblingCount: number = 1,
  boundaryCount: number = 1,
): PaginationToken[] {
  const safeTotal = Number.isFinite(totalPages)
    ? Math.max(1, Math.floor(totalPages))
    : 1;
  const safeCurrent = Number.isFinite(currentPage)
    ? Math.min(Math.max(1, Math.floor(currentPage)), safeTotal)
    : 1;
  const safeSiblings = Number.isFinite(siblingCount)
    ? Math.max(0, Math.floor(siblingCount))
    : 1;
  const safeBoundary = Number.isFinite(boundaryCount)
    ? Math.max(0, Math.floor(boundaryCount))
    : 1;

  const totalNumbers = safeSiblings * 2 + safeBoundary * 2 + 3;
  if (safeTotal <= totalNumbers) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  const startPages = Array.from(
    { length: Math.min(safeBoundary, safeTotal) },
    (_, i) => i + 1,
  );
  const endPages = Array.from(
    { length: Math.min(safeBoundary, safeTotal) },
    (_, i) => safeTotal - Math.min(safeBoundary, safeTotal) + 1 + i,
  );

  const siblingsStart = Math.max(
    Math.min(
      safeCurrent - safeSiblings,
      safeTotal - safeBoundary - safeSiblings * 2 - 1,
    ),
    safeBoundary + 2,
  );

  const siblingsEnd = Math.min(
    Math.max(
      safeCurrent + safeSiblings,
      safeBoundary + safeSiblings * 2 + 2,
    ),
    safeTotal - safeBoundary - 1,
  );

  const tokens: PaginationToken[] = [...startPages];

  if (siblingsStart > safeBoundary + 2) {
    tokens.push('ellipsis-start');
  } else if (safeBoundary + 1 < safeTotal - safeBoundary) {
    tokens.push(safeBoundary + 1);
  }

  for (let p = siblingsStart; p <= siblingsEnd; p++) {
    tokens.push(p);
  }

  if (siblingsEnd < safeTotal - safeBoundary - 1) {
    tokens.push('ellipsis-end');
  } else if (safeTotal - safeBoundary > safeBoundary) {
    tokens.push(safeTotal - safeBoundary);
  }

  tokens.push(...endPages);
  return tokens;
}
