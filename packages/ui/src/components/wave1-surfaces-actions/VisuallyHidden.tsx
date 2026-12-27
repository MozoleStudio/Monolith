import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../utils/cn.ts';

export interface VisuallyHiddenProps extends HTMLAttributes<HTMLElement> {
  as?: 'span' | 'div';
  focusable?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function VisuallyHidden({
  as = 'span',
  focusable = false,
  className,
  ref,
  children,
  ...rest
}: VisuallyHiddenProps) {
  const classes = cn(
    'sr-only',
    focusable && 'focus:not-sr-only focus-within:not-sr-only',
    className,
  );

  if (as === 'div') {
    return (
      <div
        data-slot="visually-hidden"
        ref={ref as Ref<HTMLDivElement>}
        className={classes}
        {...rest}
      >
        {children}
      </div>
    );
  }

  return (
    <span
      data-slot="visually-hidden"
      ref={ref}
      className={classes}
      {...rest}
    >
      {children}
    </span>
  );
}
