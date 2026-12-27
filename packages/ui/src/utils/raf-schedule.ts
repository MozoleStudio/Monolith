'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useIsoLayoutEffect } from './iso-layout-effect.ts';

/**
 * A stable frame scheduler. Calling it requests one animation frame; calls made while a frame is
 * already pending are dropped, not queued. `cancel` drops the pending frame, if any.
 */
export interface RafSchedule {
  (): void;
  cancel: () => void;
}

/**
 * Returns a stable `RafSchedule` that runs `callback` on the next animation frame.
 *
 * The returned function never changes identity, so it can be attached as an event listener and
 * removed by reference. While a frame is pending, further calls are dropped: the pending frame
 * reads the latest state when it fires, so nothing is lost by dropping a request. The callback is
 * kept in a ref for the same reason — a fresh callback identity each render neither disturbs a
 * pending frame nor leaves it running a stale closure; the frame always runs the latest callback.
 * Because the frame slot is cleared before the callback runs, a callback that calls `schedule`
 * again re-arms the next frame instead of being dropped.
 *
 * A pending frame is cancelled on unmount. `schedule.cancel()` cancels it earlier, which effect
 * cleanups need when the effect that called `schedule` re-runs before the frame fires; the
 * cleanup may return `schedule.cancel` directly, it binds no `this`. Calling `schedule` or
 * `cancel` on the server is a no-op.
 *
 * The `'use client'` prologue is explicit because `scripts/build-pkg.mjs` leaves `utils/`
 * untagged, and this module calls React hooks.
 */
export function useRafSchedule(callback: () => void): RafSchedule {
  const callbackRef = useRef(callback);
  useIsoLayoutEffect(() => {
    callbackRef.current = callback;
  });

  const frameRef = useRef<number | null>(null);

  const schedule = useMemo<RafSchedule>(
    () =>
      Object.assign(
        () => {
          if (typeof window === 'undefined' || frameRef.current !== null) return;
          frameRef.current = window.requestAnimationFrame(() => {
            frameRef.current = null;
            callbackRef.current();
          });
        },
        {
          cancel: () => {
            if (typeof window === 'undefined' || frameRef.current === null) return;
            window.cancelAnimationFrame(frameRef.current);
            frameRef.current = null;
          },
        },
      ),
    [],
  );

  useEffect(() => {
    return () => schedule.cancel();
  }, [schedule]);

  return schedule;
}
