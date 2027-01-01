import { useSyncExternalStore } from 'react';

const DEFAULT_ROOT_FONT_PX = 16;
const listeners = new Set<() => void>();
let cachedScale = 1;
let teardown: (() => void) | null = null;

function readRootFontScale(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 1;
  }
  const px = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  const next = Number.isFinite(px) && px > 0 ? Math.max(1, px / DEFAULT_ROOT_FONT_PX) : 1;
  if (Math.abs(cachedScale - next) < 0.01) {
    return cachedScale;
  }
  cachedScale = next;
  return cachedScale;
}

function subscribe(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  listeners.add(listener);
  if (listeners.size === 1) {
    readRootFontScale();
    const notify = () => {
      const prev = cachedScale;
      const next = readRootFontScale();
      if (next !== prev) {
        for (const fn of listeners) fn();
      }
    };
    window.addEventListener('resize', notify, { passive: true });
    const mutationObserver =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(notify) : null;
    mutationObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class'],
    });
    // A 1rem sentinel observed by ResizeObserver detects stylesheet, media-query, and browser
    // default font-size changes that neither mutate html attributes nor trigger window resize.
    let probe: HTMLSpanElement | null = null;
    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && document.body) {
      probe = document.createElement('span');
      probe.setAttribute('aria-hidden', 'true');
      probe.setAttribute('data-monolith-rem-probe', '');
      probe.style.cssText =
        'position:fixed;top:0;left:0;width:1rem;height:1rem;visibility:hidden;pointer-events:none;contain:strict;';
      document.body.appendChild(probe);
      resizeObserver = new ResizeObserver(notify);
      resizeObserver.observe(probe);
    }
    teardown = () => {
      window.removeEventListener('resize', notify);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      probe?.remove();
      teardown = null;
    };
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && teardown) {
      teardown();
    }
  };
}

function getSnapshot(): number {
  return readRootFontScale();
}

function getServerSnapshot(): number {
  return 1;
}

/**
 * Tracks the live root-font magnification ratio (`rootFontSizePx / 16`, floored at `1`) so SVG
 * visualizations scale margins, tick spacing, and legend rows alongside `--type-unit`.
 */
export function useRootFontScale(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
