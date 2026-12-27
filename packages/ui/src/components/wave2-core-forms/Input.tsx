import type { CSSProperties, InputHTMLAttributes, Ref } from 'react';
import { Input as BaseInput } from '@base-ui/react/input';
import { useConcentricRadius, useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useFieldScope } from './Field.tsx';
import { useInsideInputGroup } from './InputGroup.tsx';
import {
  getControlFontSize,
  getControlHeight,
  getControlPaddingX,
  useInputGroupDisabled,
  useInputGroupSize,
  withRadiusStyle,
} from './form-utils.ts';
import type { ControlSize } from './form-utils.ts';

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  ref?: Ref<HTMLInputElement>;
  size?: ControlSize;
  invalid?: boolean;
}

export function Input({
  ref,
  size,
  invalid = false,
  disabled,
  className,
  style,
  ...props
}: InputProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled, describedBy: fieldDescribedBy } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const mergedDescribedBy = (() => {
    const parts = [
      ...(props['aria-describedby'] ? props['aria-describedby'].split(/\s+/) : []),
      ...(fieldDescribedBy ? fieldDescribedBy.split(/\s+/) : []),
    ].filter(Boolean);
    return parts.length > 0 ? Array.from(new Set(parts)).join(' ') : undefined;
  })();
  const groupSize = useInputGroupSize();
  const groupDisabled = useInputGroupDisabled();
  const insideInputGroup = useInsideInputGroup();
  const resolvedDisabled = disabled || groupDisabled || fieldDisabled || undefined;
  const resolvedSize = size ?? groupSize ?? 'md';
  const height = getControlHeight(resolvedSize, density);
  const paddingX = getControlPaddingX(resolvedSize, density);
  const radius = useConcentricRadius(height);

  return (
    <BaseInput
      data-slot="input"
      ref={ref}
      disabled={resolvedDisabled}
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? '' : undefined}
      data-size={resolvedSize}
      data-density={density}
      style={withRadiusStyle(radius, {
        ...(insideInputGroup ? undefined : { '--ctrl-min-h': `${height}px` }),
        paddingInlineStart: `${paddingX}px`,
        paddingInlineEnd: `${paddingX}px`,
        ...style,
      } as CSSProperties)}
      className={cn(
        'monolith-shape monolith-focusable w-full',
        !insideInputGroup && 'min-h-[var(--ctrl-min-h)] pointer-coarse:min-h-[var(--touch-min)]',
        'bg-[var(--surface-2)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]',
        'read-only:bg-[var(--surface-1)] read-only:text-[var(--ink-secondary)]',
        'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] focus-visible:[transition:none]',
        isInvalid
          ? 'border-[var(--status-danger-border)] focus-visible:border-[var(--status-danger-border)] [transition:none]'
          : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-visible:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
        'disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed disabled:shadow-none',
        getControlFontSize(resolvedSize, density),
        'leading-none',
        className,
      )}
      {...props}
      aria-describedby={mergedDescribedBy}
    />
  );
}
