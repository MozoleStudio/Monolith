import type { ClassValue } from 'clsx';
import { cn } from './cn.ts';

/**
 * Coarse-pointer hit area.
 *
 * `docs/04-human/pointing-and-motor-control.md` sets the anatomical hand floor at `9.6 mm`;
 * `docs/07-bindings/web-and-react.md` maps it to `>= 44 px` on touch. The generated
 * `.monolith-hit-area` rule completes that box with a `::before` layer under
 * `@media (pointer: coarse)` only, so the visual box never moves and a precision pointer keeps
 * its tighter targets. Because `getBoundingClientRect()` cannot see a pseudo-element, the audit
 * in `scripts/audit-touch-targets.ts` measures the real reach with `elementFromPoint()`.
 */
export const HIT_AREA_CLASS = 'monolith-hit-area';

/**
 * Appends the hit-area class after the caller's classes, so `cn()` conflict resolution keeps the
 * caller's last-wins behaviour while the semantic Monolith class passes through untouched.
 */
export function withHitArea(...inputs: ClassValue[]): string {
  return cn(...inputs, HIT_AREA_CLASS);
}
