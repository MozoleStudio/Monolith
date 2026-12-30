import { cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import type { ReactNode } from 'react';
import { Switch as BaseSwitch } from '@base-ui/react/switch';
import type { SwitchRootProps as BaseSwitchRootProps } from '@base-ui/react/switch';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { HIT_AREA_CLASS, withHitArea } from '../../utils/hit-area.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { useFieldScope } from './Field.tsx';
import { mergeRadiusFormStyle, withRadiusStyle } from './form-utils.ts';

export interface SwitchProps extends Omit<BaseSwitchRootProps, 'className'> {
  label?: ReactNode;
  description?: ReactNode;
  invalid?: boolean;
  className?: string;
}

export function Switch({
  label,
  description,
  invalid = false,
  disabled,
  className,
  style,
  ...props
}: SwitchProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const trackWidth = density === 'dense' ? 34 : 44;
  const trackHeight = density === 'dense' ? 18 : 24;
  const thumbSize = density === 'dense' ? 14 : 18;
  const totalInset = (trackHeight - thumbSize) / 2;
  const innerPad = Math.max(1, totalInset - 1);
  const travel = trackWidth - thumbSize - totalInset * 2;
  const trackRadius = cornerRadius(trackHeight, 0, density);
  const thumbRadius = innerCornerRadius(trackHeight, innerPad, density, 1);

  const hasLabel = Boolean(label || description);

  const switchControl = (
    <BaseSwitch.Root
      nativeButton
      render={<button type="button" />}
      disabled={disabled || fieldDisabled || undefined}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? '' : undefined}
      style={mergeRadiusFormStyle(
        trackRadius,
        {
          width: `${trackWidth}px`,
          height: `${trackHeight}px`,
          padding: `${innerPad}px`,
        },
        style,
      )}
      className={cn(
        'monolith-shape monolith-focusable group relative inline-flex shrink-0 items-center',
        'border bg-[var(--surface-3)] enabled:hover:bg-[var(--surface-3-hover)]',
        isInvalid
          ? 'border-[var(--status-danger-border)] [transition:none]'
          : 'border-[var(--border-strong)] data-[checked]:bg-[var(--accent)] data-[checked]:border-[var(--accent)] data-[checked]:enabled:hover:bg-[var(--accent-hover)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
        isInvalid && 'data-[checked]:bg-[var(--accent)] data-[checked]:enabled:hover:bg-[var(--accent-hover)]',
        'forced-colors:border-[ButtonText] forced-colors:data-[checked]:bg-[Highlight] forced-colors:data-[checked]:border-[Highlight]',
        'transition-colors duration-[var(--dur-sm)] [transition-timing-function:var(--ease-c2)] active:duration-0',
        !hasLabel && 'data-[disabled]:opacity-[var(--disabled-opacity)]',
        'data-[disabled]:cursor-not-allowed',
        'cursor-pointer',
        !hasLabel && HIT_AREA_CLASS,
        !hasLabel ? className : undefined,
      )}
      {...props}
    >
      <BaseSwitch.Thumb
        style={withRadiusStyle(thumbRadius, {
          width: `${thumbSize}px`,
          height: `${thumbSize}px`,
          ['--switch-travel' as string]: `${travel}px`,
        })}
        className={cn(
          'monolith-shape block bg-[var(--ink-primary)] data-[checked]:bg-[var(--on-accent)] shadow-[var(--shadow-1)] group-data-[disabled]:shadow-none',
          'forced-colors:bg-[ButtonText] forced-colors:border forced-colors:border-[ButtonText] forced-colors:data-[checked]:bg-[HighlightText] forced-colors:data-[checked]:border-[HighlightText]',
          'transition-[transform,translate,background-color] duration-[var(--dur-sm)] [transition-timing-function:var(--ease-c2)]',
          'ltr:data-[checked]:translate-x-[var(--switch-travel)] rtl:data-[checked]:-translate-x-[var(--switch-travel)]',
        )}
      />
    </BaseSwitch.Root>
  );

  if (!label && !description) {
    return switchControl;
  }

  // Stacked rows take the 44px pitch instead of a bare layer: two 44px layers on rows closer
  // than that overlap, and the lower sibling would swallow the upper row's bottom band.
  return (
    <label
      data-slot="switch"
      className={withHitArea(
        'monolith-touch-target inline-flex items-start select-none',
        density === 'dense' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-sibling)]',
        isDisabled ? 'opacity-[var(--disabled-opacity)] cursor-not-allowed' : 'cursor-pointer',
        'has-[[data-disabled]]:opacity-[var(--disabled-opacity)] has-[[data-disabled]]:cursor-not-allowed',
        className,
      )}
    >
      <span className="mt-[var(--space-hairline)] flex items-center">{switchControl}</span>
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
