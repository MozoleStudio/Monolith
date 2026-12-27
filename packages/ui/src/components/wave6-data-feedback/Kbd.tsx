import type { CSSProperties, ReactNode } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { controlType } from '../../utils/typography.ts';

export interface KbdProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function Kbd({ children, className, style }: KbdProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  // The keycap's short side is the same constant its corner radius solves, so the box never
  // outgrows the curve the corner law tuned for it.
  const shortSide = isDense ? 20 : 24;
  const radius = cornerRadius(shortSide, 0, density);

  return (
    <kbd
      data-slot="kbd"
      className={cn(
        'monolith-shape inline-flex select-none items-center justify-center border border-[var(--border-strong)] bg-[var(--surface-3)] font-mono font-medium text-[var(--ink-secondary)] shadow-[inset_0_-1px_0_var(--border-strong)]',
        isDense ? 'min-w-[var(--ctrl-xs)]' : 'min-w-[var(--ctrl-chip)]',
        controlType[density].secondary,
        'leading-none',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          height: `${shortSide}px`,
          ...interiorPaddingStyle(radius),
          ...style,
        } as CSSProperties
      }
    >
      {children}
    </kbd>
  );
}
