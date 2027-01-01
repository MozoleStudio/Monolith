import { controlType } from '../../utils/typography.ts';
import { cornerRadius } from '@mozole/monolith-core';
import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Slider as BaseSlider } from '@base-ui/react/slider';
import type { SliderRootProps as BaseSliderRootProps } from '@base-ui/react/slider';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useFieldScope } from './Field.tsx';
import { withRadiusStyle } from './form-utils.ts';

interface SliderThumbItemProps {
  index: number | undefined;
  thumbRadius: number;
  thumbSize: number;
  isInvalid: boolean;
  standaloneInvalid: boolean;
  ariaDescribedBy?: string;
  getAriaLabel?: (index: number) => string;
  getAriaValueText?: (formattedValue: string, value: number, index: number) => string;
}

function SliderThumbItem({
  index,
  thumbRadius,
  thumbSize,
  isInvalid,
  standaloneInvalid,
  ariaDescribedBy,
  getAriaLabel,
  getAriaValueText,
}: SliderThumbItemProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useIsoLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || !standaloneInvalid) return;
    input.setAttribute('aria-invalid', 'true');
    return () => {
      if (!input.closest('[data-slot="slider"][data-invalid]')) {
        input.removeAttribute('aria-invalid');
      }
    };
  }, [standaloneInvalid]);

  return (
    <BaseSlider.Thumb
      index={index}
      inputRef={inputRef}
      aria-describedby={ariaDescribedBy}
      // eslint-disable-next-line jsx-a11y/label-has-associated-control -- Base UI injects the associated <input type="range"> as Thumb's child at runtime
      render={<label />}
      getAriaLabel={getAriaLabel}
      getAriaValueText={getAriaValueText}
      style={withRadiusStyle(thumbRadius, {
        width: `${thumbSize}px`,
        height: `${thumbSize}px`,
      })}
      className={withHitArea(
        'monolith-slider-thumb monolith-shape monolith-focusable block cursor-pointer',
        'bg-[var(--color-light-1)] border-2 shadow-[var(--shadow-1)]',
        isInvalid
          ? 'border-[var(--status-danger-border)] has-[:focus-visible]:outline-[var(--status-danger-ink)]'
          : 'border-[var(--accent-indicator)] has-[:focus-visible]:outline-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:has-[:focus-visible]:outline-[var(--status-danger-ink)]',
        'hover:scale-110 data-[dragging]:scale-115',
        'motion-reduce:hover:scale-100 motion-reduce:data-[dragging]:scale-100',
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:shadow-none',
      )}
    />
  );
}

export interface SliderProps<
  Value extends number | readonly number[] = number | readonly number[],
> extends Omit<BaseSliderRootProps<Value>, 'className'> {
  label?: ReactNode;
  showValue?: boolean;
  invalid?: boolean;
  formatValue?: (values: readonly number[]) => ReactNode;
  getAriaLabel?: (index: number) => string;
  getAriaValueText?: (formattedValue: string, value: number, index: number) => string;
  className?: string;
}

export function Slider<
  Value extends number | readonly number[] = number | readonly number[],
>({
  label,
  showValue = false,
  invalid = false,
  formatValue,
  getAriaLabel,
  getAriaValueText,
  orientation = 'horizontal',
  value,
  defaultValue,
  disabled,
  'aria-describedby': ariaDescribedBy,
  className,
  ...props
}: SliderProps<Value>) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const standaloneInvalid = Boolean(invalid && !fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const isVertical = orientation === 'vertical';
  const trackSize = density === 'dense' ? 4 : 6;
  const thumbSize = density === 'dense' ? 14 : 18;
  const trackRadius = cornerRadius(trackSize, 0, density);
  const thumbRadius = cornerRadius(thumbSize, 0, density);

  const thumbCount = Array.isArray(value)
    ? value.length
    : Array.isArray(defaultValue)
      ? defaultValue.length
      : 1;

  return (
    <BaseSlider.Root
      data-slot="slider"
      orientation={orientation}
      value={value}
      defaultValue={defaultValue}
      disabled={disabled || fieldDisabled || undefined}
      {...(isInvalid ? { 'data-invalid': '' } : undefined)}
      data-density={density}
      className={cn(
        'monolith-slider-root flex flex-col select-none',
        isVertical ? 'w-fit items-center' : 'w-full',
        density === 'dense' ? 'gap-[var(--space-micro)]' : 'gap-[var(--space-tight)]',
        isDisabled && 'opacity-[var(--disabled-opacity)]',
        'data-[disabled]:opacity-[var(--disabled-opacity)]',
        className,
      )}
      {...props}
    >
      {label || showValue ? (
        <div
          className={cn(
            'flex items-center justify-between gap-[var(--space-tight)]',
            !isVertical && 'w-full',
          )}
        >
          {label ? (
            <BaseSlider.Label
              className={cn(
                'font-medium text-[var(--ink-primary)]',
                controlType[density].primary, 'leading-none',
              )}
            >
              {label}
            </BaseSlider.Label>
          ) : (
            <span />
          )}
          {showValue ? (
            <BaseSlider.Value className={cn(controlType[density].primary, 'leading-none tabular-nums font-medium text-[var(--ink-secondary)]')}>
              {(formattedValues, rawValues) =>
                isolateBidiChildren(
                  formatValue
                    ? formatValue(rawValues)
                    : formattedValues.join(' – '),
                  'slider-val',
                )
              }
            </BaseSlider.Value>
          ) : null}
        </div>
      ) : null}

      <BaseSlider.Control
        style={
          isVertical
            ? { minWidth: `${thumbSize + 6}px`, minHeight: '160px' }
            : { minHeight: `${thumbSize + 6}px` }
        }
        className={cn(
          'relative flex items-center justify-center touch-none',
          isVertical ? 'flex-col h-full pointer-coarse:min-w-[var(--touch-min)]' : 'w-full pointer-coarse:min-h-[var(--touch-min)]',
          isDisabled ? 'cursor-not-allowed' : 'cursor-pointer',
          'data-[disabled]:cursor-not-allowed',
        )}
      >
        <BaseSlider.Track
          style={withRadiusStyle(
            trackRadius,
            isVertical
              ? { width: `${trackSize}px`, height: '100%' }
              : { height: `${trackSize}px`, width: '100%' },
          )}
          className={cn(
            'monolith-shape relative overflow-hidden bg-[var(--surface-3)]',
            isVertical && 'flex-1',
            isInvalid
              ? 'ring-1 ring-[var(--status-danger-border)]'
              : 'data-[invalid]:ring-1 data-[invalid]:ring-[var(--status-danger-border)]',
          )}
        >
          <BaseSlider.Indicator
            style={withRadiusStyle(trackRadius)}
            className={cn(
              'monolith-slider-indicator monolith-shape',
              isInvalid
                ? 'bg-[var(--status-danger)]'
                : 'bg-[var(--accent-indicator)] data-[invalid]:bg-[var(--status-danger)]',
              isVertical ? 'w-full' : 'h-full',
            )}
          />
        </BaseSlider.Track>

        {Array.from({ length: thumbCount }, (_, index) => (
          <SliderThumbItem
            key={index}
            index={thumbCount > 1 ? index : undefined}
            thumbRadius={thumbRadius}
            thumbSize={thumbSize}
            isInvalid={isInvalid}
            standaloneInvalid={standaloneInvalid}
            ariaDescribedBy={ariaDescribedBy}
            getAriaLabel={getAriaLabel}
            getAriaValueText={getAriaValueText}
          />
        ))}
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}
