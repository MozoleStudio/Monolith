'use client';

import { useSyncExternalStore } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function getSnapshot(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * `prefers-reduced-motion: reduce`, live, for gesture code that has to drop positional movement
 * outright rather than shorten the duration carrying it. Collapsing `--dur-*` alone still lets a
 * drag translate a surface by its rubber-band deflection, which the Motion Hygiene invariant in
 * `docs/03-physics/motion-and-kinematics.md` and the Reduced Motion row of
 * `docs/04-human/universal-accessibility.md` both forbid.
 *
 * Declarative displacements (entry offsets, hover/press zoom scales) stay in the stylesheet as
 * `motion-reduce:` variants; this hook is only for movement decided in JavaScript.
 *
 * The `'use client'` prologue is explicit because `scripts/build-pkg.mjs` tags every packaged
 * module except those under `utils/`, and this one calls a React hook.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
