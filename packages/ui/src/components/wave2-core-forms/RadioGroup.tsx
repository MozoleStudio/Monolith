import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { RadioGroup as BaseRadioGroup } from '@base-ui/react/radio-group';
import type { RadioGroupProps as BaseRadioGroupProps } from '@base-ui/react/radio-group';
import { Radio as BaseRadio } from '@base-ui/react/radio';
import type { RadioRootProps as BaseRadioRootProps } from '@base-ui/react/radio';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { HIT_AREA_CLASS, withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { useFieldScope } from './Field.tsx';
import { mergeFormStyle } from './form-utils.ts';

interface RadioGroupStateContextValue {
  invalid: boolean;
  disabled: boolean;
}

const RadioGroupStateContext = createContext<RadioGroupStateContextValue>({
  invalid: false,
  disabled: false,
});

export interface RadioGroupProps
  extends Omit<BaseRadioGroupProps, 'className'> {
  orientation?: 'vertical' | 'horizontal';
  invalid?: boolean;
  className?: string;
}

export function RadioGroup({
  orientation = 'vertical',
  invalid = false,
  disabled,
  className,
  children,
  ...props
}: RadioGroupProps) {
  const { density } = useMonolith();
  const {
    inField,
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    registerGroupControl,
  } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);

  useIsoLayoutEffect(() => {
    if (!inField) return;
    return registerGroupControl();
  }, [inField, registerGroupControl]);

  const groupState = useMemo<RadioGroupStateContextValue>(
    () => ({ invalid: isInvalid, disabled: isDisabled }),
    [isInvalid, isDisabled],
  );

  return (
    <RadioGroupStateContext.Provider value={groupState}>
      <BaseRadioGroup
        data-slot="radio-group"
        data-orientation={orientation}
        data-density={density}
        disabled={disabled || fieldDisabled || undefined}
        aria-invalid={isInvalid || undefined}
        data-invalid={isInvalid ? '' : undefined}
        className={cn(
          'flex',
          orientation === 'horizontal' ? 'flex-row flex-wrap' : 'flex-col',
          density === 'dense' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-sibling)]',
          className,
        )}
        {...props}
      >
        {children}
      </BaseRadioGroup>
    </RadioGroupStateContext.Provider>
  );
}

export interface RadioItemProps extends Omit<BaseRadioRootProps, 'className'> {
  label?: ReactNode;
  description?: ReactNode;
  className?: string;
}

export function RadioItem({
  label,
  description,
  disabled,
  className,
  style,
  ...props
}: RadioItemProps) {
  const { density } = useMonolith();
  const { inField, invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const { invalid: groupInvalid, disabled: groupDisabled } = useContext(RadioGroupStateContext);
  const isInvalid = Boolean(groupInvalid || fieldInvalid);
  const isDisabled = Boolean(disabled || groupDisabled || fieldDisabled);
  const outerSize = density === 'dense' ? 16 : 20;
  const innerSize = density === 'dense' ? 7 : 9;

  const hasLabel = Boolean(label || description);

  const radioControl = (
    <BaseRadio.Root
      disabled={disabled || groupDisabled || fieldDisabled || undefined}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? '' : undefined}
      style={mergeFormStyle(
        {
          width: `${outerSize}px`,
          height: `${outerSize}px`,
        },
        style,
      )}
      className={cn(
        'monolith-focusable inline-flex shrink-0 items-center justify-center rounded-full',
        'border bg-[var(--surface-2)] [&:not([data-disabled])]:hover:bg-[var(--surface-2-hover)]',
        isInvalid
          ? 'border-[var(--status-danger-border)] [transition:none]'
          : 'border-[var(--border-strong)] [&:not([data-disabled])]:hover:border-[var(--border-hover)] data-[checked]:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
        'forced-colors:border-[ButtonText] forced-colors:data-[checked]:border-[Highlight]',
        'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] active:duration-0',
        !hasLabel && 'data-[disabled]:opacity-[var(--disabled-opacity)]',
        'data-[disabled]:cursor-not-allowed',
        'cursor-pointer',
        !hasLabel && HIT_AREA_CLASS,
        !hasLabel ? className : undefined,
      )}
      {...props}
    >
      <BaseRadio.Indicator
        keepMounted
        style={{
          width: `${innerSize}px`,
          height: `${innerSize}px`,
        }}
        className={cn(
          'rounded-full bg-[var(--accent-focus)]',
          'forced-colors:bg-[Highlight] forced-colors:border forced-colors:border-[Highlight]',
          'transition-[transform,scale,opacity] duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)]',
          'data-[unchecked]:scale-0 data-[unchecked]:opacity-0 data-[checked]:scale-100 data-[checked]:opacity-100',
        )}
      />
    </BaseRadio.Root>
  );

  if (!label && !description) {
    // Isolate each radio item's LabelableProvider when nested inside Field so radios do not
    // share the Field root's single control ID.
    return inField ? (
      <BaseField.Item disabled={isDisabled} className="inline-flex">
        {radioControl}
      </BaseField.Item>
    ) : (
      radioControl
    );
  }

  const labelClassName = withHitArea(
    'monolith-touch-target inline-flex items-start select-none',
    density === 'dense' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-snug)]',
    isDisabled ? 'opacity-[var(--disabled-opacity)] cursor-not-allowed' : 'cursor-pointer',
    'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed',
    'has-[[data-disabled]]:opacity-[var(--disabled-opacity)] has-[[data-disabled]]:cursor-not-allowed',
    className,
  );

  const labelContent = (
    <>
      <span className="mt-[var(--space-hairline)] flex items-center">{radioControl}</span>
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
    </>
  );

  // Stacked rows take the 44px pitch instead of a bare layer: two 44px layers on rows closer
  // than that overlap, and the lower sibling would swallow the upper row's bottom band.
  if (inField) {
    return (
      <BaseField.Item
        disabled={isDisabled}
        // eslint-disable-next-line jsx-a11y/label-has-associated-control -- BaseRadio.Root renders the associated radio input inside labelContent
        render={<label data-slot="radio-item" />}
        className={labelClassName}
      >
        {labelContent}
      </BaseField.Item>
    );
  }

  return (
    <label data-slot="radio-item" className={labelClassName}>
      {labelContent}
    </label>
  );
}
