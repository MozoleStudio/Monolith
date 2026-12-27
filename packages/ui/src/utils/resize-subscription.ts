'use client';

import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useIsoLayoutEffect } from './iso-layout-effect.ts';

/** An element to observe, given as a ref (read when the subscription starts) or directly. */
type ResizeTarget = RefObject<Element | null> | Element | null;

export interface ResizeSubscriptionOptions {
  /**
   * Elements to observe. Ref currents are read once when the subscription (re)starts and null
   * entries are skipped; changing this array does not by itself rebuild the subscription — pass
   * a dep for that.
   */
  targets: ReadonlyArray<ResizeTarget>;
  /** Also invoke the callback on window resize, through a passive listener. Default false. */
  windowResize?: boolean;
  /** Invoke the callback synchronously once when the subscription starts. Default true. */
  immediate?: boolean;
  /** When false, no subscription is held and any existing one is torn down. Default true. */
  enabled?: boolean;
  /** Which effect kind holds the subscription. Default 'layout'. */
  effect?: 'layout' | 'passive';
  /**
   * Extra deps that tear down and rebuild the subscription. `enabled`, `effect`, `windowResize`
   * and `immediate` are already tracked; `targets` and the callback are not. Keep the array
   * length stable across renders, and pass only referentially stable primitives or refs —
   * fresh object/array literals per render would trigger repeated render-phase state updates.
   */
  deps?: ReadonlyArray<unknown>;
}

function resolveTarget(target: ResizeTarget): Element | null {
  if (target === null) return null;
  return 'current' in target ? target.current : target;
}

/**
 * Starts one subscription and returns its teardown, or undefined when there is nothing to
 * subscribe to: no window, or every target resolved to null.
 */
function startResizeSubscription(
  notify: () => void,
  targets: ReadonlyArray<ResizeTarget>,
  windowResize: boolean,
  immediate: boolean,
): (() => void) | undefined {
  if (typeof window === 'undefined') return undefined;

  const elements: Element[] = [];
  for (const target of targets) {
    const element = resolveTarget(target);
    if (element !== null) elements.push(element);
  }
  if (elements.length === 0) return undefined;

  if (immediate) notify();
  if (windowResize) {
    window.addEventListener('resize', notify, { passive: true });
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(() => notify());
    for (const element of elements) {
      observer.observe(element);
    }
  }

  return () => {
    if (windowResize) {
      window.removeEventListener('resize', notify);
    }
    observer?.disconnect();
  };
}

/**
 * Invokes `callback` when any of `targets` changes size, and optionally on window resize.
 *
 * One subscription is held per hook call: a single ResizeObserver over every resolved target
 * (when the browser provides ResizeObserver), plus a passive window resize listener when
 * `windowResize` is set. The callback is kept in a ref, so a fresh callback identity each render
 * never tears the subscription down — the latest callback is always the one invoked. The
 * subscription itself is rebuilt only when `enabled`, `effect`, `windowResize`, `immediate` or
 * one of `deps` changes.
 *
 * Timing contract. With `immediate` (the default) the callback runs synchronously once when the
 * subscription starts, before any observer notification; the ResizeObserver then delivers its own
 * initial notification on the next layout, exactly as a directly constructed observer would.
 * `effect: 'passive'` moves the whole subscription into a passive effect, for call sites whose
 * measurement originally ran after paint.
 *
 * The subscription starts only when at least one target resolves to an element; a window resize
 * listener alone does not start one. Targets are read at subscription start, so a ref current
 * that changes afterwards is not re-observed until a dep rebuilds the subscription. Guards
 * degrade without failing: no `window` means no subscription at all, and no `ResizeObserver`
 * means the immediate call and the window listener (if any) still run.
 *
 * Domain reactions stay in the caller: state resets when a guard flips, and extra triggers such
 * as scroll listeners, matchMedia or `document.fonts.ready`, are not part of this hook.
 *
 * The `'use client'` prologue is explicit because `scripts/build-pkg.mjs` leaves `utils/`
 * untagged, and this module calls React hooks.
 */
const EMPTY_DEPS: ReadonlyArray<unknown> = [];

function shallowEqualDeps(a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}

export function useResizeSubscription(
  callback: () => void,
  options: ResizeSubscriptionOptions,
): void {
  const {
    targets,
    windowResize = false,
    immediate = true,
    enabled = true,
    effect = 'layout',
    deps = EMPTY_DEPS,
  } = options;

  const [trackedDeps, setTrackedDeps] = useState<{ deps: ReadonlyArray<unknown>; version: number }>(
    () => ({ deps, version: 0 }),
  );
  let depsVersion = trackedDeps.version;
  if (enabled && !shallowEqualDeps(deps, trackedDeps.deps)) {
    depsVersion = trackedDeps.version + 1;
    setTrackedDeps({ deps, version: depsVersion });
  }

  const callbackRef = useRef(callback);
  const targetsRef = useRef(targets);
  useIsoLayoutEffect(() => {
    callbackRef.current = callback;
    targetsRef.current = targets;
  });

  useIsoLayoutEffect(() => {
    if (!enabled || effect !== 'layout') return;
    return startResizeSubscription(
      () => callbackRef.current(),
      targetsRef.current,
      windowResize,
      immediate,
    );
  }, [enabled, effect, windowResize, immediate, depsVersion]);

  useEffect(() => {
    if (!enabled || effect !== 'passive') return;
    return startResizeSubscription(
      () => callbackRef.current(),
      targetsRef.current,
      windowResize,
      immediate,
    );
  }, [enabled, effect, windowResize, immediate, depsVersion]);
}
