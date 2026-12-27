'use client';

import { useEffect, useState } from 'react';

/**
 * Doherty hysteresis helper for loading indicators.
 * When `delayMs > 0`, defers rendering until the delay elapses so sub-threshold
 * waits do not flash transient loading chrome.
 */
export function useDelayedVisibility(delayMs: number = 0): boolean {
  const normalizedDelay =
    Number.isFinite(delayMs) && delayMs > 0 ? Math.floor(delayMs) : 0;
  const [completedDelay, setCompletedDelay] = useState<number | null>(null);

  useEffect(() => {
    if (normalizedDelay === 0) {
      return;
    }
    const timer = setTimeout(() => {
      setCompletedDelay(normalizedDelay);
    }, normalizedDelay);
    return () => {
      clearTimeout(timer);
      setCompletedDelay(null);
    };
  }, [normalizedDelay]);

  return normalizedDelay === 0 ? true : completedDelay === normalizedDelay;
}
