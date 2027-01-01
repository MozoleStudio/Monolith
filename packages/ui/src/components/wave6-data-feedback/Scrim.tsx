import type { CSSProperties } from 'react';
import type { Rgb } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { buildScrimGradient } from './helpers.ts';
import type { ScrimDirection } from './helpers.ts';

export type { ScrimDirection };

export interface ScrimProps {
  direction?: ScrimDirection;
  colorRgb?: Rgb;
  className?: string;
  style?: CSSProperties;
}

export function Scrim({
  direction = 'bottom',
  colorRgb,
  className,
  style,
}: ScrimProps) {
  const { theme } = useMonolith();
  // An edge fade is a directional gradient, never the modal backdrop. `--scrim-c2` is the
  // radial C² veil behind dialogs (`overlays-and-depth.md`); borrowing it here rotated a
  // vignette into a half-height strip. Modal scrims stay in `mergeBackdropStyle`.
  const background = buildScrimGradient(direction, theme, colorRgb);

  return (
    <div
      data-slot="scrim"
      aria-hidden="true"
      data-direction={direction}
      className={cn('pointer-events-none absolute -inset-px', className)}
      style={{ background, ...style }}
    />
  );
}
