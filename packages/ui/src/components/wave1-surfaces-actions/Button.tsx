import { isValidElement, useEffect, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Button as BaseButton } from '@base-ui/react/button';
import type { ButtonProps as BaseButtonProps } from '@base-ui/react/button';
import { Loader2 } from 'lucide-react';
import { T_DOHERTY } from '@mozole/monolith-core';
import {
  useConcentricRadius,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { controlType } from '../../utils/typography.ts';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { inlineInteriorPadding } from '../interior-padding.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { resolveControlHeight } from './_internal.ts';
import type { ControlSize, MonolithCSSProperties } from './_internal.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';

export interface ButtonProps extends Omit<BaseButtonProps, 'className'> {
  /** Visual hierarchy variant. */
  variant?: ButtonVariant;
  /** Ergonomic height mapped to CONTROL_HEIGHTS[density]. */
  size?: ControlSize;
  /** Holds the control in the pending state and reveals a delayed spinner. */
  loading?: boolean;
  /** Optional leading icon element. */
  leadingIcon?: ReactNode;
  /** Optional trailing icon element. */
  trailingIcon?: ReactNode;
  /** Stretches button to full container width. */
  fullWidth?: boolean;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  children?: ReactNode;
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

const SIZE_SPACING: Record<ControlSize, string> = {
  xs: 'gap-[var(--space-inline)]',
  sm: 'gap-[var(--space-micro)]',
  md: 'gap-[var(--space-tight)]',
  lg: 'gap-[var(--space-tight)]',
};

/**
 * Two-sided loader hysteresis from `docs/04-human/time-and-feedback.md`: the indicator is withheld
 * for `T_DOHERTY` (400 ms) so work that resolves inside the cognitive-flow window never flashes a
 * spinner, and once painted it is held for that same span so the eye can parse the state change
 * instead of seeing a strobe. Returns whether the indicator belongs on screen right now.
 *
 * Shared with `IconButton` so both controls run one implementation of the timer.
 */
export function useLoaderHysteresis(loading: boolean, holdMs: number = T_DOHERTY): boolean {
  const [visible, setVisible] = useState(false);
  const [painted, setPainted] = useState(false);
  const paintedAtRef = useRef<number | null>(null);

  // Measure the minimum visible hold from the first real animation frame after mount so
  // frame stalls between timer expiry and first paint cannot cut the 400 ms dwell short.
  const schedulePainted = useRafSchedule(() => {
    paintedAtRef.current =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    setPainted(true);
  });

  useIsoLayoutEffect(() => {
    if (!visible) return;
    schedulePainted();
    return schedulePainted.cancel;
  }, [visible, schedulePainted]);

  useEffect(() => {
    if (loading) {
      if (visible) return;
      const onset = setTimeout(() => {
        setVisible(true);
      }, holdMs);
      return () => clearTimeout(onset);
    }

    if (!visible || !painted || paintedAtRef.current === null) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const hold = setTimeout(
      () => {
        paintedAtRef.current = null;
        setPainted(false);
        setVisible(false);
      },
      Math.max(0, Math.ceil(holdMs - (now - paintedAtRef.current))),
    );
    return () => clearTimeout(hold);
  }, [loading, visible, painted, holdMs]);

  return visible;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  leadingIcon,
  trailingIcon,
  fullWidth = false,
  className,
  style,
  ref,
  onClick,
  render,
  nativeButton,
  role,
  children,
  ...rest
}: ButtonProps) {
  const { density } = useMonolith();
  const baseHeight = resolveControlHeight(size, density);
  const concentricRadius = useConcentricRadius(baseHeight);
  const {
    radius: measuredRadius,
    shortSide: measuredShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLButtonElement>(ref ?? null, baseHeight);
  const isMeasuredWrapped = measuredShortSide > baseHeight + 2;
  const textRef = useRef<HTMLSpanElement | null>(null);
  const [isLabelWrapped, setIsLabelWrapped] = useState(false);
  const showLoader = useLoaderHysteresis(loading);

  const fontPx = density === 'editorial' ? 15 : 12.59;
  const hasStringLabel = typeof children === 'string' || typeof children === 'number';

  useIsoLayoutEffect(() => {
    if (!hasStringLabel || typeof window === 'undefined') {
      setIsLabelWrapped(false);
    }
  }, [hasStringLabel]);

  useResizeSubscription(
    () => {
      const el = textRef.current;
      if (!el) return;
      const h = el.getBoundingClientRect().height;
      setIsLabelWrapped(h > fontPx * 1.5);
    },
    {
      targets: [textRef],
      enabled: hasStringLabel,
      deps: [hasStringLabel ? children : null, fontPx],
    },
  );

  const isWrapped = isMeasuredWrapped || isLabelWrapped;
  const radius = isMeasuredWrapped ? measuredRadius : concentricRadius;
  const lineBoxPx = isWrapped ? Math.ceil(fontPx * 1.25) : fontPx;
  const singleLinePadBlock = Math.max(
    0,
    Math.min(6, Math.floor((baseHeight - 2 - (lineBoxPx + 1)) / 2)),
  );
  const padBlock = isWrapped ? Math.max(4, singleLinePadBlock) : singleLinePadBlock;

  // Preserve native link semantics when Button renders an anchor element instead of a button.
  const isAnchorRender = isValidElement(render) && render.type === 'a';
  const roleProps =
    role !== undefined
      ? { role }
      : isAnchorRender && nativeButton === false
        ? { role: undefined }
        : {};
  const ariaDisabledProps = loading ? { 'aria-disabled': true as const } : {};

  const baseStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    '--monolith-popup-pad-x': `${inlineInteriorPadding(radius)}px`,
    '--monolith-popup-pad-y': `${padBlock}px`,
    minHeight: `${baseHeight}px`,
  };
  let mergedStyle: BaseButtonProps['style'] = baseStyle;
  if (typeof style === 'function') {
    mergedStyle = (state) => ({ ...baseStyle, ...style(state) });
  } else if (style) {
    mergedStyle = { ...baseStyle, ...style };
  }

  // Pending keeps the footprint, the boundary and the elevation; only the trigger is suppressed.
  const handleClick: NonNullable<ButtonProps['onClick']> = (event) => {
    if (loading) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };

  return (
    <BaseButton
      data-slot="button"
      ref={measureRef}
      render={render}
      nativeButton={nativeButton}
      disabled={disabled}
      aria-busy={loading || undefined}
      {...ariaDisabledProps}
      {...roleProps}
      data-pending={loading ? 'true' : undefined}
      data-variant={variant}
      data-size={size}
      className={withHitArea(
        'monolith-shape monolith-focusable monolith-popup-pad-x monolith-popup-pad-y inline-flex max-w-full min-w-0 shrink-0 cursor-pointer items-center justify-center text-center font-medium select-none',
        // Pressing is a physical state, not a fade: the document puts the pressed surface inside
        // 30 ms, so the colour transition is scoped to hover and release and the press snaps.
        'transition-[background-color,border-color,color,box-shadow,opacity] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
        'disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] disabled:shadow-none',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:shadow-none',
        loading && 'pointer-events-none',
        controlType[density].primary,
        'leading-none',
        VARIANT_CLASSES[variant],
        SIZE_SPACING[size],
        fullWidth && 'w-full',
        className,
      )}
      style={mergedStyle}
      onClick={handleClick}
      {...rest}
    >
      <span className="relative inline-flex max-w-full min-w-0 items-center justify-center gap-[inherit]">
        {/* The label row is what fades; the spinner is its sibling, or it would inherit the
            opacity and stay in the DOM while being invisible on screen. */}
        <span
          className={cn(
            'inline-flex max-w-full min-w-0 items-center justify-center gap-[inherit] [overflow-wrap:anywhere]',
            isWrapped ? 'leading-tight' : 'leading-none',
            showLoader
              ? 'opacity-0 transition-none'
              : 'transition-opacity duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          )}
        >
          {leadingIcon && (
            <span className="inline-flex shrink-0 items-center" aria-hidden="true">
              {leadingIcon}
            </span>
          )}
          {hasStringLabel ? (
            <span
              ref={textRef}
              className={cn(
                'min-w-0 max-w-full [overflow-wrap:anywhere]',
                isWrapped ? 'leading-tight' : 'leading-none',
              )}
            >
              {children}
            </span>
          ) : (
            children
          )}
          {trailingIcon && (
            <span className="inline-flex shrink-0 items-center" aria-hidden="true">
              {trailingIcon}
            </span>
          )}
        </span>
        {showLoader && (
          <Loader2
            data-slot="button-loader"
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
