import type { CSSProperties } from 'react';
import { M, N, INV_CUBIC_QUANTUM } from '@mozole/monolith-core';

/** Unitless CSS size so the same inverse laws work with live container values. */
export function flowingTextStyle(sizePx: string): CSSProperties {
  return {
    ['--fs-px' as string]: sizePx,
    fontSize: 'calc(var(--fs-px) * var(--type-unit, 1px))',
    lineHeight: `calc(1 + ${M / 2 ** N} / var(--fs-px))`,
    letterSpacing: `calc((${M / 4} / var(--fs-px) - 1) * ${INV_CUBIC_QUANTUM}em)`,
  };
}

// At t = 0 density sets the type scale; size only changes control geometry.
export const controlType = {
  editorial: {
    primary: 'text-[length:calc(15*var(--type-unit,1px))]',
    primaryPx: '15',
    secondary: 'text-[length:calc(12.59*var(--type-unit,1px))]',
    secondaryPx: '12.59',
  },
  dense: {
    primary: 'text-[length:calc(12.59*var(--type-unit,1px))]',
    primaryPx: '12.59',
    secondary: 'text-[length:calc(12*var(--type-unit,1px))]',
    secondaryPx: '12',
  },
} as const;

/**
 * A documented control size pinned to one density, for control surfaces that hold a
 * fixed type size instead of reading their own density. Every value is the same class
 * string as its `controlType` entry, so binding a literal to it cannot move a pixel:
 * `pinnedControl.denseSecondary === controlType.dense.secondary`.
 */
export const pinnedControl = {
  editorialPrimary: controlType.editorial.primary,
  editorialSecondary: controlType.editorial.secondary,
  densePrimary: controlType.dense.primary,
  denseSecondary: controlType.dense.secondary,
} as const;
