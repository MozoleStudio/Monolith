'use client';

import { useEffect, useLayoutEffect } from 'react';

/**
 * `useLayoutEffect` in the browser, `useEffect` during server rendering.
 *
 * Layout effects never run on the server, so a module that measures DOM in one would warn on
 * every SSR pass. The isomorphic pick keeps the pre-paint timing on the client and degrades to a
 * passive effect where no DOM exists. The choice is made once, at module load, in the environment
 * the bundle actually runs in.
 *
 * The `'use client'` prologue is explicit because `scripts/build-pkg.mjs` tags every packaged
 * module except those under `utils/`, and this module's export is a React hook.
 */
export const useIsoLayoutEffect: typeof useLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;
