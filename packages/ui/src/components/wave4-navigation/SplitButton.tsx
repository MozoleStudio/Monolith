import { Fragment, useMemo, useRef } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { ChevronDown, Loader2 } from 'lucide-react';
import { CONTROL_HEIGHTS, ROW_HEIGHTS, concentricShellPadding, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { convergePopupShellLayout, estimateMenuItemsShortSide } from '../wave5-overlays/DropdownMenu.tsx';
import { resolvePopupZIndex, useModalLayerState, usePopupClearancePx } from '../wave5-overlays/helpers.ts';
import { useLoaderHysteresis } from '../wave1-surfaces-actions/Button.tsx';
import {
  ConcentricProvider,
  FrostedOverlayScope,
  MonolithPortalScope,
  useConcentricRadius,
  useFrostedAncestorSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export interface SplitButtonItem {
  id: string;
  label: ReactNode;
  icon?: ReactNode;
  shortcut?: string;
  disabled?: boolean;
  destructive?: boolean;
  separatorBefore?: boolean;
  onSelect?: () => void;
}

export type SplitButtonVariant = 'accent' | 'surface' | 'outline';
export type SplitButtonSize = 'sm' | 'md' | 'lg';

export interface SplitButtonProps {
  label?: ReactNode;
  children?: ReactNode;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  items: SplitButtonItem[];
  variant?: SplitButtonVariant;
  size?: SplitButtonSize;
  disabled?: boolean;
  /** Holds the primary action in a pending state and reveals a delayed spinner. */
  loading?: boolean;
  menuAriaLabel?: string;
  align?: 'start' | 'center' | 'end';
  className?: string;
  style?: CSSProperties;
  popupClassName?: string;
  popupStyle?: CSSProperties;
}

function resolveHeight(
  density: 'editorial' | 'dense',
  size: SplitButtonSize,
): number {
  return CONTROL_HEIGHTS[density][size];
}

function SplitButtonPopupShell({
  items,
  isSteppedDown,
  surfaceClass,
  popupClassName,
  popupStyle,
}: {
  items: SplitButtonItem[];
  isSteppedDown: boolean;
  surfaceClass: string;
  popupClassName?: string;
  popupStyle?: CSSProperties;
}) {
  const { density } = useMonolith();
  const popupNodeRef = useRef<HTMLDivElement | null>(null);
  const itemHeight = ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const fallbackShortSide = useMemo(
    () => estimateMenuItemsShortSide(density, items),
    [density, items],
  );

  useIsoLayoutEffect(() => {
    const el = popupNodeRef.current;
    convergePopupShellLayout(
      el,
      density,
      (nextRadius) => {
        if (!el) return;
        const pad = concentricShellPadding(nextRadius, itemRadius, 1);
        el.style.setProperty('--monolith-popup-pad', `${pad}px`);
      },
      false,
    );
  }, [density, itemRadius, items]);

  const {
    radius: popupRadius,
    shortSide: popupShortSide,
    measureRef: popupMeasureRef,
  } = useMeasuredRadius<HTMLDivElement>(
    popupNodeRef,
    fallbackShortSide,
    0,
    { standalone: true },
  );
  const popupPad = concentricShellPadding(popupRadius, itemRadius, 1);
  const nestedItemR = innerCornerRadius(popupShortSide, popupPad, density, 1);
  const computedItemRadius = nestedItemR > 0 ? Math.min(itemRadius, nestedItemR) : itemRadius;

  return (
    <BaseMenu.Popup
      data-slot="split-button-content"
      ref={popupMeasureRef}
      className={cn(
        'monolith-shape [--glass-elevation:var(--shadow-2)] min-w-[min(var(--panel-menu-min),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))))] max-w-[min(var(--panel-dialog-lg),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))))] max-h-[min(var(--available-height),var(--panel-list-max))] overflow-y-auto outline-none',
        surfaceClass,
        'monolith-popup-motion',
        'monolith-popup-pad',
        popupClassName,
      )}
      style={
        {
          '--r': `${popupRadius.toFixed(2)}px`,
          '--monolith-popup-pad': `${popupPad}px`,
          ...popupStyle,
        } as CSSProperties
      }
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        <ConcentricProvider
          standalone
          outerShortSide={popupShortSide}
          accumulatedPadding={popupPad}
          borderWidth={1}
        >
          {items.map((item) => (
            <Fragment key={item.id}>
              {item.separatorBefore && (
                <BaseMenu.Separator className="my-[var(--space-inline)] h-px bg-[var(--border-subtle)]" />
              )}
              <BaseMenu.Item
                disabled={item.disabled}
                data-destructive={item.destructive ? '' : undefined}
                onClick={item.onSelect}
                className={cn(
                  'monolith-shape monolith-focus-directional flex cursor-default items-center justify-between gap-[var(--space-sibling)] outline-none select-none',
                  'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                  'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
                  controlType[density].primary,
                  item.destructive
                    ? 'text-[var(--status-danger-ink)]'
                    : 'text-[var(--ink-primary)]',
                  'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
                )}
                style={
                  {
                    '--r': `${computedItemRadius.toFixed(2)}px`,
                    ...interiorPaddingStyle(computedItemRadius),
                  } as CSSProperties
                }
              >
                <span className="flex items-center gap-[var(--space-tight)]">
                  {item.icon && (
                    <span className="inline-flex shrink-0 text-[var(--ink-secondary)]">
                      {item.icon}
                    </span>
                  )}
                  <span>{item.label}</span>
                </span>
                {item.shortcut && (
                  <kbd className={`font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
                    {item.shortcut}
                  </kbd>
                )}
              </BaseMenu.Item>
            </Fragment>
          ))}
        </ConcentricProvider>
      </FrostedOverlayScope>
    </BaseMenu.Popup>
  );
}

export function SplitButton({
  label,
  children,
  onClick,
  items,
  variant = 'accent',
  size = 'md',
  disabled = false,
  loading = false,
  menuAriaLabel = 'More options',
  align = 'end',
  className,
  style,
  popupClassName,
  popupStyle,
}: SplitButtonProps) {
  const { density } = useMonolith();
  const modalLayer = useModalLayerState();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { dir: portalDir } = useLocalDirection(undefined, rootRef);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const showLoader = useLoaderHysteresis(loading);
  const clearance = usePopupClearancePx(density);
  const height = resolveHeight(density, size);
  const radius = useConcentricRadius(height, 0);
  const innerRadius = Math.max(0, radius - 1);

  const variantClasses: Record<SplitButtonVariant, string> = {
    accent:
      'bg-[var(--accent)] text-[var(--on-accent)] border-transparent shadow-[var(--shadow-1)]',
    surface:
      'bg-[var(--surface-2)] text-[var(--ink-primary)] border-[var(--border-strong)] shadow-[var(--shadow-1)]',
    outline:
      'bg-transparent text-[var(--ink-primary)] border-[var(--border-strong)]',
  };

  const dividerClass =
    variant === 'accent'
      ? 'bg-[color-mix(in_oklab,var(--on-accent)_22%,transparent)]'
      : 'bg-[var(--border-subtle)]';

  const hoverClass =
    variant === 'accent'
      ? 'hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]'
      : variant === 'surface'
        ? 'hover:bg-[var(--surface-2-hover)] active:bg-[var(--surface-2-active)]'
        : 'hover:bg-[var(--surface-3-hover)] active:bg-[var(--surface-3-active)]';

  const labelText = controlType[density].primary;

  const triggerWidth =
    density === 'editorial'
      ? size === 'sm'
        ? 'w-[var(--ctrl-row)]'
        : size === 'lg'
          ? 'w-[var(--ctrl-md)]'
          : 'w-[var(--ctrl-sm)]'
      : size === 'sm'
        ? 'w-[var(--ctrl-chip)]'
        : size === 'lg'
          ? 'w-[var(--ctrl-sm)]'
          : 'w-[var(--ctrl-row)]';

  const handlePrimaryClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <div
      ref={rootRef}
      data-slot="split-button"
      role="group"
      className={cn(
        'monolith-shape inline-flex items-stretch border',
        'h-[var(--sb-h)] pointer-coarse:h-[max(var(--sb-h),calc(var(--touch-min)_+_2px))]',
        'transition-[border-color,box-shadow,opacity] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        variantClasses[variant],
        !disabled && variant !== 'accent' && 'hover:border-[var(--border-hover)]',
        disabled && 'cursor-not-allowed opacity-[var(--disabled-opacity,0.35)] shadow-none',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          '--sb-h': `${height}px`,
          ...style,
        } as CSSProperties
      }
    >
      <button
        type="button"
        disabled={disabled}
        aria-busy={loading || undefined}
        aria-disabled={loading || undefined}
        data-pending={loading ? 'true' : undefined}
        onClick={handlePrimaryClick}
        style={
          {
            '--r': `${innerRadius.toFixed(2)}px`,
            ...interiorPaddingStyle(innerRadius),
          } as CSSProperties
        }
        className={cn(
          'monolith-shape-l monolith-focusable inline-flex items-center justify-center gap-[var(--space-tight)] font-medium whitespace-nowrap',
          'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
          labelText,
          !disabled && !loading && hoverClass,
          disabled && 'cursor-not-allowed',
          loading && 'pointer-events-none',
        )}
      >
        <span className="relative inline-flex items-center justify-center gap-[inherit]">
          <span
            className={cn(
              'inline-flex items-center justify-center gap-[inherit]',
              'transition-opacity duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
              showLoader && 'opacity-0',
            )}
          >
            {label ?? children}
          </span>
          {showLoader && (
            <Loader2
              data-slot="split-button-loader"
              size={density === 'dense' && size === 'sm' ? 12 : 15}
              className={cn(
                'absolute inset-0 m-auto motion-reduce:animate-none',
                loading && 'animate-spin',
              )}
              aria-hidden="true"
            />
          )}
        </span>
      </button>

      <span aria-hidden="true" className={cn('my-[var(--space-micro)] w-px shrink-0', dividerClass)} />

      <BaseMenu.Root modal={false} disabled={disabled}>
        <BaseMenu.Trigger
          disabled={disabled}
          aria-label={menuAriaLabel}
          style={{ '--r': `${innerRadius.toFixed(2)}px` } as CSSProperties}
          className={cn(
            'monolith-shape-r monolith-focusable inline-flex shrink-0 items-center justify-center',
            'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0 data-[popup-open]:duration-0',
            triggerWidth,
            'pointer-coarse:min-w-[var(--touch-min)]',
            !disabled && hoverClass,
            disabled && 'cursor-not-allowed',
          )}
        >
          <ChevronDown
            size={density === 'editorial' ? 15 : 12}
            aria-hidden="true"
            className="transition-transform duration-[var(--dur-micro)] ease-[var(--ease-n3)] in-data-[popup-open]:rotate-180"
          />
        </BaseMenu.Trigger>

        <BaseMenu.Portal>
          <MonolithPortalScope dir={portalDir}>
            <BaseMenu.Positioner
              sideOffset={6}
              align={align}
              collisionPadding={clearance}
              style={{ zIndex: resolvePopupZIndex(modalLayer) }}
            >
              <SplitButtonPopupShell
                items={items}
                isSteppedDown={isSteppedDown}
                surfaceClass={surfaceClass}
                popupClassName={popupClassName}
                popupStyle={popupStyle}
              />
            </BaseMenu.Positioner>
          </MonolithPortalScope>
        </BaseMenu.Portal>
      </BaseMenu.Root>
    </div>
  );
}
