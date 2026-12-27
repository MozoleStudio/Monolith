/**
 * Merges space-separated ARIA IDREF lists (e.g. `aria-describedby`),
 * deduplicating tokens while preserving declaration order.
 */
export function mergeAriaIds(
  ...values: Array<string | undefined | null>
): string | undefined {
  const tokens: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    for (const token of value.trim().split(/\s+/)) {
      if (token && !seen.has(token)) {
        seen.add(token);
        tokens.push(token);
      }
    }
  }
  return tokens.length > 0 ? tokens.join(' ') : undefined;
}
