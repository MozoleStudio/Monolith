import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { Toggle as BaseToggle } from '@base-ui/react/toggle';
import type { ToggleProps as BaseToggleProps } from '@base-ui/react/toggle';
import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import { concentricShellPadding, cornerRadius, stripShellPadding } from '@mozole/monolith-core';
import type { ToggleGroupProps as BaseToggleGroupProps } from '@base-ui/react/toggle-group';
import {
  ConcentricProvider,
  useConcentricRadius,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { resolveControlHeight } from './_internal.ts';
import type { ControlSize, MonolithCSSProperties } from './_internal.ts';
import { controlType } from '../../utils/typography.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';

export type ToggleVariant = 'default' | 'outline' | 'subtle';

interface ToggleGroupContextValue {
  size: ControlSize;
  variant: ToggleVariant;
  hasSlidingIndicator: boolean;
  isFramedGroup: boolean;
}

const ToggleGroupContext = createContext<ToggleGroupContextValue | null>(null);

export interface ToggleProps<Value extends string = string>
  extends Omit<BaseToggleProps<Value>, 'className'> {
  /** Ergonomic height mapped to CONTROL_HEIGHTS[density]. */
  size?: ControlSize;
  /** Visual variant. */
  variant?: ToggleVariant;
  className?: string;
  ref?: Ref<HTMLButtonElement>;
  children?: ReactNode;
}

const TOGGLE_VARIANT_CLASSES: Record<ToggleVariant, string> = {
  default:
    'bg-[var(--surface-2)] text-[var(--ink-secondary)] border border-[var(--border-strong)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"]):not([data-pressed])]:border-[var(--border-hover)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2-hover)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2-active)] data-[pressed]:bg-[var(--accent)] data-[pressed]:text-[var(--on-accent)] data-[pressed]:border-transparent data-[pressed]:hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--accent-hover)] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--accent-active)]',
  outline:
    'bg-transparent text-[var(--ink-secondary)] border border-[var(--border-strong)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-2-active)] data-[pressed]:bg-[color-mix(in_oklab,var(--accent)_18%,var(--surface-2))] data-[pressed]:text-[var(--ink-primary)] data-[pressed]:border-[var(--accent-focus)] data-[pressed]:hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[color-mix(in_oklab,var(--accent)_22%,var(--surface-2-hover))] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[color-mix(in_oklab,var(--accent)_14%,var(--surface-2-active))]',
  subtle:
    'bg-transparent text-[var(--ink-secondary)] border border-transparent hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-3)] hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-3-active)] data-[pressed]:bg-[var(--surface-3)] data-[pressed]:text-[var(--ink-primary)] data-[pressed]:hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-3-hover)] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:bg-[var(--surface-3-active)]',
};

const SLIDING_TOGGLE_VARIANT_CLASSES: Record<ToggleVariant, string> = {
  default:
    'bg-transparent text-[var(--ink-secondary)] border border-transparent hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"]):not([data-pressed])]:bg-[var(--surface-2-active)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] data-[pressed]:text-[var(--on-accent)] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--on-accent)] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:opacity-90',
  outline:
    'bg-transparent text-[var(--ink-secondary)] border border-transparent hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"]):not([data-pressed])]:bg-[var(--surface-2-active)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] data-[pressed]:text-[var(--ink-primary)] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:opacity-85',
  subtle:
    'bg-transparent text-[var(--ink-secondary)] border border-transparent hover:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"]):not([data-pressed])]:bg-[var(--surface-3-active)] active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:text-[var(--ink-primary)] data-[pressed]:text-[var(--ink-primary)] data-[pressed]:active:[&:not(:disabled):not([data-disabled]):not([aria-disabled="true"])]:opacity-85',
};

const INDICATOR_VARIANT_CLASSES: Record<ToggleVariant, string> = {
  default: 'bg-[var(--accent)] shadow-[var(--shadow-1)] forced-colors:border-2 forced-colors:border-[Highlight]',
  outline:
    'bg-[color-mix(in_oklab,var(--accent)_18%,var(--surface-2))] border border-[var(--accent-focus)] forced-colors:border-2 forced-colors:border-[Highlight]',
  subtle: 'bg-[var(--surface-3)] border border-[var(--border-strong)] shadow-[var(--shadow-1)] forced-colors:border-2 forced-colors:border-[Highlight]',
};

const TOGGLE_SIZE_SPACING: Record<ControlSize, string> = {
  xs: 'gap-[var(--space-inline)]',
  sm: 'gap-[var(--space-micro)]',
  md: 'gap-[var(--space-micro)]',
  lg: 'gap-[var(--space-tight)]',
};

export function Toggle<Value extends string = string>({
  size,
  variant,
  className,
  style,
  ref,
  children,
  ...rest
}: ToggleProps<Value>) {
  const { density } = useMonolith();
  const group = useContext(ToggleGroupContext);

  const resolvedSize = size ?? group?.size ?? 'md';
  const resolvedVariant = variant ?? group?.variant ?? 'default';
  const useSliding = Boolean(group?.hasSlidingIndicator && !variant);
  const height = resolveControlHeight(resolvedSize, density);
  const radius = useConcentricRadius(height);

  const baseStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    '--toggle-h': `${height}px`,
    ...interiorPaddingStyle(radius),
  };
  let mergedStyle: BaseToggleProps<Value>['style'] = baseStyle;
  if (typeof style === 'function') {
    mergedStyle = (state) => ({ ...baseStyle, ...style(state) });
  } else if (style) {
    mergedStyle = { ...baseStyle, ...style };
  }

  return (
    <BaseToggle<Value>
      data-slot="toggle"
      ref={ref}
      data-size={resolvedSize}
      data-variant={resolvedVariant}
      className={withHitArea(
        'monolith-shape relative z-1 inline-flex shrink-0 cursor-pointer items-center justify-center font-medium whitespace-nowrap select-none min-h-[max(var(--toggle-h),calc(1.25em+var(--space-hairline)*2))] pointer-coarse:min-w-[var(--touch-min)] pointer-coarse:min-h-[max(var(--touch-min),calc(1.25em+var(--space-hairline)*2))]',
        group?.isFramedGroup ? 'monolith-focusable-inset' : 'monolith-focusable',
        'transition-[background-color,border-color,color,opacity] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
        'disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] disabled:shadow-none',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:shadow-none',
        'forced-colors:data-[pressed]:bg-[Highlight] forced-colors:data-[pressed]:text-[HighlightText] forced-colors:data-[pressed]:border-[Highlight]',
        controlType[density].primary,
        'leading-none',
        useSliding
          ? SLIDING_TOGGLE_VARIANT_CLASSES[resolvedVariant]
          : TOGGLE_VARIANT_CLASSES[resolvedVariant],
        TOGGLE_SIZE_SPACING[resolvedSize],
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {children}
    </BaseToggle>
  );
}

export interface ToggleGroupProps<Value extends string = string>
  extends Omit<BaseToggleGroupProps<Value>, 'className'> {
  /** Shared control size for child Toggle items. */
  size?: ControlSize;
  /** Shared visual variant for child Toggle items. */
  variant?: ToggleVariant;
  /** Render without outer border/background shell when embedded inside an existing concentric strip (e.g. FloatingNav). */
  bare?: boolean;
  className?: string;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

interface IndicatorRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function ToggleGroupIndicator({
  variant,
  indicator,
  animateIndicator,
  itemHeight,
}: {
  variant: ToggleVariant;
  indicator: IndicatorRect;
  animateIndicator: boolean;
  itemHeight: number;
}) {
  const indicatorShortSide =
    indicator.height > 0 && indicator.width > 0
      ? Math.min(indicator.width, indicator.height)
      : itemHeight;
  const indicatorRadius = useConcentricRadius(indicatorShortSide, 0);

  return (
    <span
      data-slot="toggle-group-indicator"
      aria-hidden="true"
      className={cn(
        'monolith-shape pointer-events-none absolute top-0 z-0',
        animateIndicator &&
          'transition-[transform,width,height] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
        INDICATOR_VARIANT_CLASSES[variant],
      )}
      style={
        {
          '--r': `${indicatorRadius.toFixed(2)}px`,
          left: 0,
          width: `${indicator.width}px`,
          height: `${indicator.height}px`,
          transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
        } as MonolithCSSProperties
      }
    />
  );
}

export function ToggleGroup<Value extends string = string>({
  size = 'md',
  variant = 'subtle',
  bare = false,
  orientation = 'horizontal',
  className,
  style,
  ref,
  children,
  ...rest
}: ToggleGroupProps<Value>) {
  const { density } = useMonolith();
  const itemHeight = resolveControlHeight(size, density);
  const stripPad = bare ? 0 : stripShellPadding(itemHeight, density, 1);
  const fallbackShortSide = bare ? itemHeight : itemHeight + (stripPad + 1) * 2;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const combinedRef = useCallback(
    (el: HTMLDivElement | null) => {
      hostRef.current = el;
      if (typeof ref === 'function') {
        ref(el);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLDivElement | null }).current = el;
      }
    },
    [ref],
  );

  const {
    radius: outerRadius,
    shortSide: measuredShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLDivElement>(combinedRef, fallbackShortSide);

  const itemOwnRadius = cornerRadius(itemHeight, 0, density);
  const isMultiRowOrVertical =
    orientation === 'vertical' || measuredShortSide > fallbackShortSide + itemHeight * 0.5;
  const shellPad = bare
    ? 0
    : isMultiRowOrVertical
      ? concentricShellPadding(outerRadius, itemOwnRadius, 1)
      : stripPad;

  const hasSlidingIndicator = !rest.multiple;
  const [indicator, setIndicator] = useState<IndicatorRect | null>(null);
  const [animateIndicator, setAnimateIndicator] = useState(false);
  const hadIndicatorRef = useRef(false);

  const measureActiveIndicator = useCallback(() => {
    const container = hostRef.current;
    if (!container || !hasSlidingIndicator) {
      setIndicator(null);
      return;
    }
    const activeEl = container.querySelector<HTMLElement>(
      '[data-pressed], [aria-pressed="true"]',
    );
    if (!activeEl) {
      setIndicator(null);
      hadIndicatorRef.current = false;
      setAnimateIndicator(false);
      return;
    }
    if (activeEl.offsetWidth === 0 || activeEl.offsetHeight === 0) {
      return;
    }
    const next: IndicatorRect = {
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
    };
    setIndicator((prev) => {
      if (
        prev &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.height === next.height
      ) {
        return prev;
      }
      return next;
    });
    if (hadIndicatorRef.current) {
      setAnimateIndicator(true);
    } else {
      hadIndicatorRef.current = true;
    }
  }, [hasSlidingIndicator]);

  useIsoLayoutEffect(() => {
    measureActiveIndicator();
  }, [measureActiveIndicator, children, rest.value, rest.defaultValue, density, size, orientation, bare, shellPad]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || !hasSlidingIndicator) return;

    const observedTargets = new Set<Element>();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => measureActiveIndicator())
        : null;
    const syncObservedToggles = () => {
      if (!ro) return;
      if (!observedTargets.has(container)) {
        ro.observe(container);
        observedTargets.add(container);
      }
      container.querySelectorAll<HTMLElement>('[data-slot="toggle"], button').forEach((btn) => {
        if (!observedTargets.has(btn)) {
          ro.observe(btn);
          observedTargets.add(btn);
        }
      });
    };
    syncObservedToggles();

    const mo = new MutationObserver(() => {
      syncObservedToggles();
      measureActiveIndicator();
    });
    mo.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-pressed', 'aria-pressed'],
    });

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) measureActiveIndicator();
      });
    }

    return () => {
      cancelled = true;
      mo.disconnect();
      ro?.disconnect();
    };
  }, [hasSlidingIndicator, measureActiveIndicator]);

  const groupValue = useMemo(
    () => ({ size, variant, hasSlidingIndicator, isFramedGroup: !bare }),
    [size, variant, hasSlidingIndicator, bare],
  );

  const baseGroupStyle: MonolithCSSProperties | undefined = bare
    ? undefined
    : {
        '--r': `${outerRadius.toFixed(2)}px`,
        padding: `${shellPad}px`,
      };
  let mergedStyle: BaseToggleGroupProps<Value>['style'] = baseGroupStyle;
  if (typeof style === 'function') {
    mergedStyle = (state) => ({ ...baseGroupStyle, ...style(state) });
  } else if (style) {
    mergedStyle = { ...baseGroupStyle, ...style };
  }

  const innerContent = (
    <>
      {hasSlidingIndicator && indicator && (
        <ToggleGroupIndicator
          variant={variant}
          indicator={indicator}
          animateIndicator={animateIndicator}
          itemHeight={itemHeight}
        />
      )}
      {children}
    </>
  );

  return (
    <BaseToggleGroup<Value>
      data-slot="toggle-group"
      ref={measureRef}
      orientation={orientation}
      className={cn(
        'relative inline-flex w-fit max-w-full self-start',
        !bare && 'monolith-shape border border-[var(--border-subtle)] bg-[var(--surface-2)]',
        density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
        orientation === 'vertical' ? 'flex-col' : 'flex-row items-center',
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      <ToggleGroupContext.Provider value={groupValue}>
        {bare ? (
          innerContent
        ) : (
          <ConcentricProvider
            outerShortSide={measuredShortSide}
            accumulatedPadding={shellPad}
            borderWidth={1}
          >
            {innerContent}
          </ConcentricProvider>
        )}
      </ToggleGroupContext.Provider>
    </BaseToggleGroup>
  );
}
