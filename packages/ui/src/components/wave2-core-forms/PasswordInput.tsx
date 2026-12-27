import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useFieldScope } from './Field.tsx';
import { Input } from './Input.tsx';
import type { InputProps } from './Input.tsx';
import {
  getControlHeight,
  getControlPaddingX,
  useInputGroupDisabled,
  useInputGroupSize,
  withRadiusStyle,
} from './form-utils.ts';

export interface PasswordInputProps extends Omit<InputProps, 'type'> {
  defaultVisible?: boolean;
  visible?: boolean;
  onVisibleChange?: (visible: boolean) => void;
  showLabel?: string;
  hideLabel?: string;
}

const TOGGLE_BUTTON_SIZE_PX = 24;

const WRAPPER_LAYOUT_KEYS = new Set<string>([
  'width',
  'minWidth',
  'maxWidth',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'justifySelf',
  'order',
  'gridArea',
  'gridColumn',
  'gridColumnStart',
  'gridColumnEnd',
  'gridRow',
  'gridRowStart',
  'gridRowEnd',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginInline',
  'marginInlineStart',
  'marginInlineEnd',
  'marginBlock',
  'marginBlockStart',
  'marginBlockEnd',
]);

function splitPasswordStyle(style?: CSSProperties): {
  wrapperStyle: CSSProperties | undefined;
  inputStyle: CSSProperties | undefined;
} {
  if (!style) return { wrapperStyle: undefined, inputStyle: undefined };
  const wrapperEntries: Array<[string, unknown]> = [];
  const inputEntries: Array<[string, unknown]> = [];
  for (const entry of Object.entries(style)) {
    if (WRAPPER_LAYOUT_KEYS.has(entry[0])) {
      wrapperEntries.push(entry);
    } else {
      inputEntries.push(entry);
    }
  }
  return {
    wrapperStyle: wrapperEntries.length > 0 ? Object.fromEntries(wrapperEntries) : undefined,
    inputStyle: inputEntries.length > 0 ? Object.fromEntries(inputEntries) : undefined,
  };
}

export function PasswordInput({
  defaultVisible = false,
  visible,
  onVisibleChange,
  showLabel = 'Show password',
  hideLabel = 'Hide password',
  size,
  invalid = false,
  disabled = false,
  className,
  style,
  ...props
}: PasswordInputProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const groupSize = useInputGroupSize();
  const groupDisabled = useInputGroupDisabled();
  const isDisabled = Boolean(disabled || fieldDisabled || groupDisabled);
  const resolvedSize = size ?? groupSize ?? 'md';

  const isControlled = visible !== undefined;
  const [internalVisible, setInternalVisible] = useState(defaultVisible);
  const isVisible = isControlled ? visible : internalVisible;

  const height = getControlHeight(resolvedSize, density);
  const paddingX = getControlPaddingX(resolvedSize, density);
  const toggleInset = Math.max(4, Math.floor((height - TOGGLE_BUTTON_SIZE_PX) / 2));
  const toggleRadius = cornerRadius(TOGGLE_BUTTON_SIZE_PX, 0, density);
  const endReserve = Math.max(paddingX, TOGGLE_BUTTON_SIZE_PX + toggleInset + 6);
  const iconSize = density === 'dense' ? 12 : 15;
  const { wrapperStyle, inputStyle } = splitPasswordStyle(style);

  const toggleVisibility = () => {
    if (isDisabled) return;
    const next = !isVisible;
    if (!isControlled) {
      setInternalVisible(next);
    }
    onVisibleChange?.(next);
  };

  return (
    <div
      data-slot="password-input"
      style={wrapperStyle}
      className={cn('relative flex w-full items-center', className)}
    >
      <Input
        {...props}
        type={isVisible ? 'text' : 'password'}
        size={resolvedSize}
        invalid={isInvalid}
        disabled={isDisabled}
        style={{
          paddingInlineEnd: `${endReserve}px`,
          ...inputStyle,
        }}
      />

      <button
        type="button"
        disabled={isDisabled}
        aria-pressed={isVisible}
        aria-label={isVisible ? hideLabel : showLabel}
        onClick={toggleVisibility}
        style={withRadiusStyle(toggleRadius, {
          width: `${TOGGLE_BUTTON_SIZE_PX}px`,
          height: `${TOGGLE_BUTTON_SIZE_PX}px`,
          insetInlineEnd: `${toggleInset}px`,
        })}
        className={withHitArea(
          'monolith-shape monolith-focusable absolute inline-flex shrink-0 items-center justify-center',
          'text-[var(--ink-muted)] hover:bg-[var(--surface-3)] hover:text-[var(--ink-primary)]',
          'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          'cursor-pointer disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]',
        )}
      >
        {isVisible ? (
          <EyeOff size={iconSize} strokeWidth={2} aria-hidden="true" />
        ) : (
          <Eye size={iconSize} strokeWidth={2} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
