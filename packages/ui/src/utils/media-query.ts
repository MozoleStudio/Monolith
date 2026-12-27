'use client';

import { useCallback, useSyncExternalStore } from 'react';

function subscribe(query: string, onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const list = window.matchMedia(query);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
}

function getSnapshot(query: string, fallback: boolean): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return fallback;
  }
  return window.matchMedia(query).matches;
}

/**
 * A live media query, for the few decisions CSS cannot make on its own — such as changing a
 * surface's *kind* (a fixed rail becomes an overlay panel) rather than only its size. The query is
 * re-subscribed when it changes, so a caller that derives the query from a prop stays correct.
 */
export function useMediaQuery(query: string, fallback = false): boolean {
  const subscribeToQuery = useCallback(
    (onChange: () => void) => subscribe(query, onChange),
    [query],
  );
  const readSnapshot = useCallback(() => getSnapshot(query, fallback), [query, fallback]);
  const readServerSnapshot = useCallback(() => fallback, [fallback]);

  return useSyncExternalStore(subscribeToQuery, readSnapshot, readServerSnapshot);
}
