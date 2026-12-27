import type { CSSProperties } from 'react';
import { cardPadding } from '@mozole/monolith-core';

/**
 * Corner-law interior padding ([Geometry and Continuity](../../../../docs/02-mathematics/geometry-and-continuity.md)).
 *
 * The inset between content and the wall of a rounded shell is never chosen from the spacing
 * ladder; it is the concentric solution of that shell's own radius R, so the free space on the
 * 45° diagonal equals the free space on the straight walls. Gaps, margins and section rhythm stay
 * on the ladder — only the interior inset moves here.
 *
 * - `inline`  single-line content (labels, rows, chips): P = R, the card-family `P_lg` solution,
 *             and the same value `getControlPaddingX` already publishes for text inputs.
 * - `block`   rectangular content blocks (prose, media, forms, table sections): P = ceil(R / gamma),
 *             the card-family `P_md` solution used by Dialog, Popover and AlertDialog.
 */
export type InteriorPaddingMode = 'inline' | 'block';

/** Horizontal corner-law inset for a shell whose radius is R, rounded to whole pixels. */
export function inlineInteriorPadding(radius: number): number {
  return Math.max(1, Math.round(cardPadding(radius).lg));
}

/** Full corner-law inset for a shell holding rectangular blocks. */
export function blockInteriorPadding(radius: number): number {
  return Math.max(1, Math.ceil(cardPadding(radius).md));
}

/**
 * Style fragment for a rounded shell's interior padding. Spread it into the element style after
 * `--r` so a caller-supplied `style` can still override it.
 */
export function interiorPaddingStyle(
  radius: number,
  mode: InteriorPaddingMode = 'inline',
): CSSProperties {
  if (mode === 'block') {
    const block = blockInteriorPadding(radius);
    return { padding: block };
  }
  const inline = inlineInteriorPadding(radius);
  return { paddingLeft: inline, paddingRight: inline };
}

/**
 * Corner-law inset for an inner wrapper of a shell that pads itself through its children
 * (disclosure bodies, sectioned lists): `x = R` matches every single-line row, `y = ceil(R / gamma)`
 * matches the block family so horizontal and diagonal clearances stay equal.
 */
export function interiorPaddingStyleXY(radius: number): CSSProperties {
  return {
    paddingLeft: inlineInteriorPadding(radius),
    paddingRight: inlineInteriorPadding(radius),
    paddingTop: blockInteriorPadding(radius),
    paddingBottom: blockInteriorPadding(radius),
  };
}

/**
 * Inline-start padding of a row that carries a leading indicator (check, radio dot, icon): the
 * indicator's own inset, its 16 px box, and the same air again before the text, so the indicator
 * and the label never touch in either density.
 */
export const INDICATOR_COLUMN_INSET = 'calc(var(--space-snug) + 1rem + var(--space-snug))';
