import { createContext, useContext } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import {
  ConcentricProvider,
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cardPadding } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { useFieldScope } from './Field.tsx';
import {
  InputGroupDisabledContext,
  InputGroupSizeContext,
  getControlFontSize,
  getControlHeight,
  withRadiusStyle,
} from './form-utils.ts';
import type { ControlSize } from './form-utils.ts';

const InputGroupPresenceContext = createContext<boolean>(false);

export function useInsideInputGroup(): boolean {
  return useContext(InputGroupPresenceContext);
}

export interface InputGroupProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  size?: ControlSize;
  leading?: ReactNode;
  trailing?: ReactNode;
  leadingAddon?: ReactNode;
  trailingAddon?: ReactNode;
  invalid?: boolean;
  disabled?: boolean;
}

export function InputGroup({
  ref,
  size = 'md',
  leading,
  trailing,
  leadingAddon,
  trailingAddon,
  invalid = false,
  disabled = false,
  className,
  style,
  children,
  ...props
}: InputGroupProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, disabled: fieldDisabled } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const height = getControlHeight(size, density);
  const radius = useConcentricRadius(height);
  const slotPad = Math.round(cardPadding(radius).md);

  return (
    <InputGroupPresenceContext.Provider value={true}>
      <InputGroupDisabledContext.Provider value={isDisabled}>
        <InputGroupSizeContext.Provider value={size}>
          <ConcentricProvider outerShortSide={height} accumulatedPadding={0} borderWidth={1}>
            <div
              ref={ref}
              data-slot="input-group"
              aria-disabled={isDisabled || undefined}
              data-invalid={isInvalid ? '' : undefined}
              data-disabled={isDisabled ? 'true' : undefined}
              data-size={size}
              data-density={density}
              style={withRadiusStyle(radius, {
                '--ig-h': `${height}px`,
                ...style,
              } as CSSProperties)}
              className={cn(
                'monolith-shape group flex w-full items-stretch min-h-[var(--ig-h)] pointer-coarse:min-h-[max(var(--ig-h),calc(var(--touch-min)_+_2px))]',
                'bg-[var(--surface-2)] text-[var(--ink-primary)]',
                'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] has-[:focus-visible]:[transition:none]',
                isInvalid
                  ? 'border-[var(--status-danger-border)] focus-within:border-[var(--status-danger-border)] [transition:none]'
                  : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-within:border-[var(--border-strong)] has-[:focus-visible]:border-[var(--accent-focus)] has-[[aria-invalid=true]]:border-[var(--status-danger-border)] has-[[data-invalid]]:border-[var(--status-danger-border)] has-[[aria-invalid=true]]:[transition:none] has-[[data-invalid]]:[transition:none]',
                'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)] has-[:focus-visible]:outline-[var(--accent-focus)] data-[invalid]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[aria-invalid=true]]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[data-invalid]]:has-[:focus-visible]:outline-[var(--status-danger-ink)]',
                isDisabled && 'opacity-[var(--disabled-opacity)] cursor-not-allowed',
                getControlFontSize(size, density),
                'leading-none',
                className,
              )}
              {...props}
            >
              {leadingAddon ? (
                <div
                  style={withRadiusStyle(Math.max(0, radius - 1), {
                    paddingInlineStart: `${slotPad}px`,
                    paddingInlineEnd: `${slotPad}px`,
                  })}
                  className="monolith-shape-l flex shrink-0 items-center bg-[var(--surface-3)] text-[var(--ink-secondary)] border-e border-[var(--border-strong)] select-none"
                >
                  {leadingAddon}
                </div>
              ) : null}

              {leading ? (
                <div
                  inert={isDisabled || undefined}
                  style={{ paddingInlineStart: `${slotPad}px` }}
                  className="flex shrink-0 items-center text-[var(--ink-muted)] pointer-events-none"
                >
                  {leading}
                </div>
              ) : null}

              <div className="flex flex-1 min-w-0 items-stretch [&_.monolith-focusable]:outline-none [&_[data-slot=password-input]]:h-full [&_[data-slot=input]]:border-0 [&_[data-slot=input]]:bg-transparent [&_[data-slot=input]]:shadow-none [&_[data-slot=input]]:outline-none [&_[data-slot=input]]:focus-visible:shadow-none [&_[data-slot=input]]:focus-visible:outline-none [&_[data-slot=input]]:h-full [&_[data-slot=input]]:min-h-0 [&>input]:border-0 [&>input]:bg-transparent [&>input]:shadow-none [&>input]:outline-none [&>input]:focus-visible:shadow-none [&>input]:focus-visible:outline-none [&>input]:h-full [&>input]:min-h-0">
                {children}
              </div>

              {trailing ? (
                <div
                  inert={isDisabled || undefined}
                  style={{ paddingInlineEnd: `${slotPad}px` }}
                  className="flex shrink-0 items-center text-[var(--ink-muted)]"
                >
                  {trailing}
                </div>
              ) : null}

              {trailingAddon ? (
                <div
                  style={withRadiusStyle(Math.max(0, radius - 1), {
                    paddingInlineStart: `${slotPad}px`,
                    paddingInlineEnd: `${slotPad}px`,
                  })}
                  className="monolith-shape-r flex shrink-0 items-center bg-[var(--surface-3)] text-[var(--ink-secondary)] border-s border-[var(--border-strong)] select-none"
                >
                  {trailingAddon}
                </div>
              ) : null}
            </div>
          </ConcentricProvider>
        </InputGroupSizeContext.Provider>
      </InputGroupDisabledContext.Provider>
    </InputGroupPresenceContext.Provider>
  );
}
