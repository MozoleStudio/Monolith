import { useCallback } from 'react';
import type { ClipboardEvent, CSSProperties } from 'react';
import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import type { NumberFieldRootProps as BaseNumberFieldRootProps } from '@base-ui/react/number-field';
import { Minus, Plus } from 'lucide-react';
import { useConcentricRadius, useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { useFieldScope } from './Field.tsx';
import {
  getControlFontSize,
  getControlHeight,
  sanitizeNumericPaste,
  withRadiusStyle,
} from './form-utils.ts';
import type { ControlSize } from './form-utils.ts';

function resolveLocaleDecimalSeparator(locale?: Intl.LocalesArgument): string {
  try {
    const part = new Intl.NumberFormat(locale)
      .formatToParts(1.1)
      .find((entry) => entry.type === 'decimal');
    return part?.value ?? '.';
  } catch {
    return '.';
  }
}

export interface NumberFieldProps
  extends Omit<BaseNumberFieldRootProps, 'className' | 'size'> {
  size?: ControlSize;
  invalid?: boolean;
  placeholder?: string;
  inputAriaLabel?: string;
  decrementLabel?: string;
  incrementLabel?: string;
  className?: string;
}

export function NumberField({
  size = 'md',
  invalid = false,
  disabled,
  placeholder,
  inputAriaLabel,
  decrementLabel = 'Decrease value',
  incrementLabel = 'Increase value',
  className,
  ...props
}: NumberFieldProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const height = getControlHeight(size, density);
  const radius = useConcentricRadius(height);
  const iconSize = density === 'dense' ? 12 : 15;
  const buttonWidth = density === 'dense' ? Math.max(24, height) : Math.max(36, height - 4);
  const { readOnly = false, locale } = props;

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLInputElement>) => {
      if (event.defaultPrevented || isDisabled || readOnly) {
        return;
      }

      const raw =
        event.clipboardData?.getData('text/plain') ||
        event.clipboardData?.getData('text') ||
        '';
      if (!raw) {
        return;
      }

      event.preventDefault();

      const input = event.currentTarget;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      const spliced = input.value.slice(0, start) + raw + input.value.slice(end);
      const sanitized = sanitizeNumericPaste(spliced, locale);
      if (!sanitized) {
        return;
      }

      const decimalSeparator = resolveLocaleDecimalSeparator(locale);
      const nextValue =
        decimalSeparator !== '.' ? sanitized.replace('.', decimalSeparator) : sanitized;

      const nativeSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set;
      if (nativeSetter) {
        nativeSetter.call(input, nextValue);
      } else {
        input.value = nextValue;
      }
      input.dispatchEvent(new Event('input', { bubbles: true }));
    },
    [isDisabled, locale, readOnly],
  );

  return (
    <BaseNumberField.Root
      data-slot="number-field"
      disabled={disabled || fieldDisabled || undefined}
      className={cn('inline-flex flex-col w-full', className)}
      {...props}
    >
      <BaseNumberField.Group
        {...(isInvalid ? { 'data-invalid': '' } : undefined)}
        data-size={size}
        data-density={density}
        style={withRadiusStyle(radius, { '--nf-h': `${height}px` } as CSSProperties)}
        className={cn(
          'monolith-shape flex w-full items-stretch overflow-hidden',
          'min-h-[var(--nf-h)] pointer-coarse:min-h-[max(var(--nf-h),calc(var(--touch-min)_+_2px))]',
          'bg-[var(--surface-2)] text-[var(--ink-primary)]',
          'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] has-[:focus-visible]:[transition:none]',
          isInvalid
            ? 'border-[var(--status-danger-border)] focus-within:border-[var(--status-danger-border)] [transition:none]'
            : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-within:border-[var(--border-strong)] has-[:focus-visible]:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:focus-within:border-[var(--status-danger-border)] data-[invalid]:[transition:none] has-[[aria-invalid=true]]:border-[var(--status-danger-border)] has-[[aria-invalid=true]]:[transition:none]',
          'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)] has-[:focus-visible]:outline-[var(--accent-focus)] data-[invalid]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[aria-invalid=true]]:has-[:focus-visible]:outline-[var(--status-danger-ink)]',
          'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed',
        )}
      >
        <BaseNumberField.Decrement
          aria-label={decrementLabel}
          style={{ '--nf-btn-w': `${buttonWidth}px` } as CSSProperties}
          className={cn(
            'flex shrink-0 items-center justify-center border-e border-[var(--border-strong)]',
            'w-[var(--nf-btn-w)] pointer-coarse:w-[max(var(--nf-btn-w),calc(var(--touch-min)_+_1px))]',
            'bg-transparent text-[var(--ink-secondary)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)] enabled:active:bg-[var(--surface-3-active)]',
            'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] active:duration-0',
            'disabled:cursor-not-allowed',
            'cursor-pointer select-none',
          )}
        >
          <Minus size={iconSize} strokeWidth={2} aria-hidden="true" />
        </BaseNumberField.Decrement>

        <BaseNumberField.Input
          dir="ltr"
          placeholder={placeholder}
          aria-label={inputAriaLabel}
          aria-invalid={isInvalid || undefined}
          onPaste={handlePaste}
          style={interiorPaddingStyle(radius)}
          className={cn(
            'w-full min-w-0 flex-1 bg-transparent text-center tabular-nums outline-none',
            'text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]',
            'disabled:cursor-not-allowed',
            getControlFontSize(size, density),
            'leading-none',
          )}
        />

        <BaseNumberField.Increment
          aria-label={incrementLabel}
          style={{ '--nf-btn-w': `${buttonWidth}px` } as CSSProperties}
          className={cn(
            'flex shrink-0 items-center justify-center border-s border-[var(--border-strong)]',
            'w-[var(--nf-btn-w)] pointer-coarse:w-[max(var(--nf-btn-w),calc(var(--touch-min)_+_1px))]',
            'bg-transparent text-[var(--ink-secondary)] enabled:hover:bg-[var(--surface-3)] enabled:hover:text-[var(--ink-primary)] enabled:active:bg-[var(--surface-3-active)]',
            'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] active:duration-0',
            'disabled:cursor-not-allowed',
            'cursor-pointer select-none',
          )}
        >
          <Plus size={iconSize} strokeWidth={2} aria-hidden="true" />
        </BaseNumberField.Increment>
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  );
}
