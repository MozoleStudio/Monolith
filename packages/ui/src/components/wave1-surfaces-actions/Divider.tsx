import { useId } from 'react';
import type { ReactNode, Ref } from 'react';
import { Separator } from '@base-ui/react/separator';
import type { SeparatorProps } from '@base-ui/react/separator';
import { cn } from '../../utils/cn.ts';
import { pinnedControl } from '../../utils/typography.ts';

export interface DividerProps extends Omit<SeparatorProps, 'className'> {
  /** Axis of the divider. */
  orientation?: 'horizontal' | 'vertical';
  /** Uses --border-strong instead of --border-subtle. */
  strong?: boolean;
  /** Optional inline label for horizontal dividers. */
  label?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

export function Divider({
  orientation = 'horizontal',
  strong = false,
  label,
  className,
  ref,
  ...rest
}: DividerProps) {
  const labelId = useId();
  const lineColor = strong
    ? 'bg-[var(--border-strong)]'
    : 'bg-[var(--border-subtle)]';

  if (orientation === 'horizontal' && label !== undefined) {
    const isStringLabel = typeof label === 'string';
    const hasCallerAriaName = Boolean(rest['aria-label'] || rest['aria-labelledby']);
    let resolvedAriaLabel = rest['aria-label'];
    let resolvedAriaLabelledBy = rest['aria-labelledby'];
    if (!hasCallerAriaName) {
      if (isStringLabel) {
        resolvedAriaLabel = label;
      } else {
        resolvedAriaLabelledBy = labelId;
      }
    }
    return (
      <Separator
        data-slot="divider"
        ref={ref}
        orientation="horizontal"
        aria-label={resolvedAriaLabel}
        aria-labelledby={resolvedAriaLabelledBy}
        className={cn('flex w-full items-center gap-[var(--space-sibling)]', className)}
        {...rest}
      >
        <span aria-hidden="true" className={cn('h-px flex-1', lineColor)} />
        <span
          id={isStringLabel || hasCallerAriaName ? undefined : labelId}
          aria-hidden={isStringLabel ? true : undefined}
          className={`shrink-0 ${pinnedControl.denseSecondary} font-medium text-[var(--ink-muted)]`}
        >
          {label}
        </span>
        <span aria-hidden="true" className={cn('h-px flex-1', lineColor)} />
      </Separator>
    );
  }

  return (
    <Separator
      data-slot="divider"
      ref={ref}
      orientation={orientation}
      className={cn(
        'shrink-0',
        lineColor,
        orientation === 'horizontal'
          ? 'h-px w-full'
          : 'w-px self-stretch min-h-[1em]',
        className,
      )}
      {...rest}
    />
  );
}
