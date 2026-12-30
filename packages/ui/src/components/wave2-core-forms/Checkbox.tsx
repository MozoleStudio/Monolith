import type { ReactNode } from 'react';
import { Checkbox as BaseCheckbox } from '@base-ui/react/checkbox';
import type { CheckboxRootProps as BaseCheckboxRootProps } from '@base-ui/react/checkbox';
import { Check, Minus } from 'lucide-react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { HIT_AREA_CLASS, withHitArea } from '../../utils/hit-area.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { useFieldScope } from './Field.tsx';
import { mergeRadiusFormStyle } from './form-utils.ts';

export interface CheckboxProps
  extends Omit<BaseCheckboxRootProps, 'className'> {
  label?: ReactNode;
  description?: ReactNode;
  invalid?: boolean;
  className?: string;
}

export function Checkbox({
  label,
  description,
  invalid = false,
  indeterminate = false,
  disabled,
  className,
  style,
  ...props
}: CheckboxProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const boxSize = density === 'dense' ? 16 : 20;
  const radius = cornerRadius(boxSize, 0, density);
  const iconSize = 12;

  const hasLabel = Boolean(label || description);

  const checkboxControl = (
    <BaseCheckbox.Root
      indeterminate={indeterminate}
      disabled={disabled || fieldDisabled || undefined}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? '' : undefined}
      style={mergeRadiusFormStyle(
        radius,
        {
          width: `${boxSize}px`,
          height: `${boxSize}px`,
        },
        style,
      )}
      className={cn(
        'monolith-shape monolith-focusable inline-flex shrink-0 items-center justify-center',
        'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] active:duration-0',
        'bg-[var(--surface-2)] text-[var(--on-accent)] [&:not([data-disabled])]:hover:bg-[var(--surface-2-hover)]',
        isInvalid
          ? 'border-[var(--status-danger-border)] [transition:none]'
          : 'border-[var(--border-strong)] [&:not([data-disabled])]:hover:border-[var(--border-hover)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
        'data-[checked]:bg-[var(--accent)] data-[checked]:border-[var(--accent)] data-[checked]:[&:not([data-disabled])]:hover:bg-[var(--accent-hover)]',
        'data-[indeterminate]:bg-[var(--accent)] data-[indeterminate]:border-[var(--accent)] data-[indeterminate]:[&:not([data-disabled])]:hover:bg-[var(--accent-hover)]',
        !hasLabel && 'data-[disabled]:opacity-[var(--disabled-opacity)]',
        'data-[disabled]:cursor-not-allowed',
        'cursor-pointer',
        !hasLabel && HIT_AREA_CLASS,
        !hasLabel ? className : undefined,
      )}
      {...props}
    >
      <BaseCheckbox.Indicator
        keepMounted
        className="flex items-center justify-center transition-[opacity,transform,scale,visibility] duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] data-[unchecked]:invisible data-[unchecked]:opacity-0 data-[unchecked]:scale-75"
      >
        {indeterminate ? (
          <Minus size={iconSize} strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Check size={iconSize} strokeWidth={2.5} aria-hidden="true" />
        )}
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );

  if (!label && !description) {
    return checkboxControl;
  }

  // Stacked rows take the 44px pitch instead of a bare layer: two 44px layers on rows closer
  // than that overlap, and the lower sibling would swallow the upper row's bottom band.
  return (
    <label
      data-slot="checkbox"
      className={withHitArea(
        'monolith-touch-target inline-flex items-start select-none',
        density === 'dense' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-snug)]',
        isDisabled ? 'opacity-[var(--disabled-opacity)] cursor-not-allowed' : 'cursor-pointer',
        'has-[[data-disabled]]:opacity-[var(--disabled-opacity)] has-[[data-disabled]]:cursor-not-allowed',
        className,
      )}
    >
      <span className="mt-[var(--space-hairline)] flex items-center">{checkboxControl}</span>
      <span className="flex flex-col gap-[var(--space-hairline)]">
        {label ? (
          <span
            className={cn(
              'font-medium text-[var(--ink-primary)]',
              controlType[density].primary, 'leading-none',
            )}
          >
            {label}
          </span>
        ) : null}
        {description ? (
          <span
            className={cn(controlType[density].secondary, 'text-[var(--ink-secondary)]')}
            style={flowingTextStyle(controlType[density].secondaryPx)}
          >
            {description}
          </span>
        ) : null}
      </span>
    </label>
  );
}
