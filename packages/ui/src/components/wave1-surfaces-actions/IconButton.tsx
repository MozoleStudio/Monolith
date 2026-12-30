import { isValidElement } from 'react';
import type { ReactNode, Ref } from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import type { ButtonProps as BaseButtonProps } from '@base-ui/react/button';
import { Loader2 } from 'lucide-react';
import {
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useLoaderHysteresis } from './Button.tsx';
import type { ButtonVariant } from './Button.tsx';
import { resolveControlHeight } from './_internal.ts';
import type { ControlSize, MonolithCSSProperties } from './_internal.ts';

export interface IconButtonProps extends Omit<BaseButtonProps, 'className'> {
  /** Required accessible label for screen readers. */
  'aria-label': string;
  /** Visual hierarchy variant (defaults to 'ghost'). */
  variant?: ButtonVariant;
  /** Square dimension mapped to CONTROL_HEIGHTS[density]. */
  size?: ControlSize;
  /** Holds the control in the pending state and reveals a delayed spinner over the icon. */
  loading?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--accent)] text-[var(--on-accent)] border border-transparent shadow-[var(--shadow-1)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--accent-hover)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--accent-active)]',
  secondary:
    'bg-[var(--surface-2)] text-[var(--ink-primary)] border border-[var(--border-strong)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2-hover)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2-active)]',
  ghost:
    'bg-transparent text-[var(--ink-primary)] border border-transparent hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2-active)]',
  destructive:
    'bg-[var(--status-danger)] text-[var(--on-danger)] border border-transparent shadow-[var(--shadow-1)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--danger-hover)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--danger-active)]',
};

export function IconButton({
  'aria-label': ariaLabel,
  variant = 'ghost',
  size = 'md',
  loading = false,
  disabled = false,
  className,
  style,
  ref,
  onClick,
  render,
  nativeButton,
  role,
  children,
  ...rest
}: IconButtonProps) {
  const { density } = useMonolith();
  const dimension = resolveControlHeight(size, density);
  const radius = useConcentricRadius(dimension);
  const showLoader = useLoaderHysteresis(loading);

  // Preserve native link semantics when IconButton renders an anchor element instead of a button.
  const isAnchorRender = isValidElement(render) && render.type === 'a';
  const roleProps =
    role !== undefined
      ? { role }
      : isAnchorRender && nativeButton === false
        ? { role: undefined }
        : {};

  const baseStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    width: `${dimension}px`,
    height: `${dimension}px`,
  };
  let mergedStyle: BaseButtonProps['style'] = baseStyle;
  if (typeof style === 'function') {
    mergedStyle = (state) => ({ ...baseStyle, ...style(state) });
  } else if (style) {
    mergedStyle = { ...baseStyle, ...style };
  }

  // Pending keeps the footprint, the boundary and the elevation; only the trigger is suppressed.
  const handleClick: NonNullable<IconButtonProps['onClick']> = (event) => {
    if (loading) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  return (
    <BaseButton
      data-slot="icon-button"
      ref={ref}
      render={render}
      nativeButton={nativeButton}
      aria-label={ariaLabel}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      {...roleProps}
      data-pending={loading ? 'true' : undefined}
      data-variant={variant}
      data-size={size}
      className={withHitArea(
        'monolith-shape monolith-focusable inline-flex shrink-0 cursor-pointer items-center justify-center select-none',
        'transition-[background-color,border-color,color,box-shadow,opacity] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
        'disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] disabled:shadow-none',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:shadow-none',
        loading && 'pointer-events-none',
        VARIANT_CLASSES[variant],
        className,
      )}
      style={mergedStyle}
      onClick={handleClick}
      {...rest}
    >
      <span className="relative inline-flex items-center justify-center">
        {/* The glyph fades; the spinner is its sibling so it stays visible. */}
        <span
          className={cn(
            'inline-flex items-center justify-center',
            'transition-opacity duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
            showLoader && 'opacity-0',
          )}
        >
          {children}
        </span>
        {showLoader && (
          <Loader2
            data-slot="icon-button-loader"
            size={size === 'xs' ? 12 : 15}
            className={cn(
              'absolute inset-0 m-auto motion-reduce:animate-none',
              loading && 'animate-spin',
            )}
            aria-hidden="true"
          />
        )}
      </span>
      {loading && (
        <span
          aria-hidden="true"
          className="pointer-events-auto absolute inset-0 cursor-default"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
        />
      )}
    </BaseButton>
  );
}
