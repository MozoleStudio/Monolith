import { useRef } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { NavigationMenu as BaseNavigationMenu } from '@base-ui/react/navigation-menu';
import { ChevronDown } from 'lucide-react';
import { CONTROL_HEIGHTS, bentoShellPadding } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { controlType } from '../../utils/typography.ts';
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
import { interiorPaddingStyle } from '../interior-padding.ts';
import { convergePopupShellLayout } from '../wave5-overlays/DropdownMenu.tsx';
import { resolvePopupZIndex, useModalLayerState } from '../wave5-overlays/helpers.ts';

export interface NavigationMenuProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseNavigationMenu.Root>,
    'className'
  > {
  includeViewport?: boolean;
  className?: string;
}

export function NavigationMenu({
  includeViewport = true,
  className,
  children,
  ...props
}: NavigationMenuProps) {
  return (
    <BaseNavigationMenu.Root
      data-slot="navigation-menu"
      {...props}
      className={cn('relative inline-flex items-center', className)}
    >
      {children}
      {includeViewport && <NavigationMenuViewport />}
    </BaseNavigationMenu.Root>
  );
}

export interface NavigationMenuListProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseNavigationMenu.List>,
    'className'
  > {
  className?: string;
}

export function NavigationMenuList({
  className,
  children,
  ...props
}: NavigationMenuListProps) {
  const { density } = useMonolith();
  return (
    <BaseNavigationMenu.List
      data-slot="navigation-menu-list"
      {...props}
      className={cn(
        'flex flex-wrap list-none items-center p-0 m-0 max-w-full',
        density === 'editorial' ? 'gap-[var(--space-micro)]' : 'gap-[var(--space-inline)]',
        className,
      )}
    >
      {children}
    </BaseNavigationMenu.List>
  );
}

export interface NavigationMenuItemProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseNavigationMenu.Item>,
    'className'
  > {
  className?: string;
}

export function NavigationMenuItem({
  className,
  children,
  ...props
}: NavigationMenuItemProps) {
  return (
    <BaseNavigationMenu.Item data-slot="navigation-menu-item" {...props} className={cn('relative', className)}>
      {children}
    </BaseNavigationMenu.Item>
  );
}

export interface NavigationMenuTriggerProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseNavigationMenu.Trigger>,
    'className' | 'style'
  > {
  hideChevron?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function NavigationMenuTrigger({
  hideChevron = false,
  className,
  style,
  children,
  ...props
}: NavigationMenuTriggerProps) {
  const { density } = useMonolith();
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const radius = useConcentricRadius(height, 0);

  return (
    <BaseNavigationMenu.Trigger
      data-slot="navigation-menu-trigger"
      {...props}
      className={withHitArea(
        'monolith-shape monolith-focusable pointer-events-auto inline-flex items-center justify-center gap-[var(--space-micro)] font-medium whitespace-nowrap select-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/80 hover:text-[var(--ink-primary)]',
        'data-[popup-open]:bg-[var(--surface-3)] data-[popup-open]:text-[var(--ink-primary)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
        controlType[density].primary,
        'leading-none',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          height: `${height}px`,
          ...interiorPaddingStyle(radius),
          ...style,
        } as CSSProperties
      }
    >
      <span>{children}</span>
      {!hideChevron && (
        <BaseNavigationMenu.Icon className="inline-flex transition-transform duration-[var(--dur-micro)] ease-[var(--ease-n3)] data-[popup-open]:rotate-180">
          <ChevronDown size={density === 'editorial' ? 15 : 12} aria-hidden="true" />
        </BaseNavigationMenu.Icon>
      )}
    </BaseNavigationMenu.Trigger>
  );
}

export interface NavigationMenuContentProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseNavigationMenu.Content>,
    'className'
  > {
  className?: string;
}

export function NavigationMenuContent({
  className,
  children,
  ...props
}: NavigationMenuContentProps) {
  const { density } = useMonolith();
  return (
    <BaseNavigationMenu.Content
      data-slot="navigation-menu-content"
      {...props}
      className={cn(
        'w-max max-w-[calc(100vw-2*var(--space-tight))] transition-[transform,scale,translate,opacity] duration-[var(--dur-sm)] ease-[var(--ease-c2)]',
        'data-[ending-style]:opacity-0 data-[ending-style]:pointer-events-none',
        density === 'editorial' ? 'p-[var(--space-sibling)]' : 'p-[var(--space-tight)]',
        className,
      )}
    >
      {children}
    </BaseNavigationMenu.Content>
  );
}

export interface NavigationMenuLinkProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseNavigationMenu.Link>,
    'className' | 'style' | 'title'
  > {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  active?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function NavigationMenuLink({
  title,
  description,
  icon,
  active = false,
  className,
  style,
  children,
  ...props
}: NavigationMenuLinkProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(44, 0);

  return (
    <BaseNavigationMenu.Link
      data-slot="navigation-menu-link"
      {...props}
      active={active}
      className={withHitArea(
        'monolith-shape monolith-focus-directional block no-underline outline-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        controlType[density].primary,
        'leading-none',
        active
          ? 'text-[var(--ink-primary)]'
          : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/80 hover:text-[var(--ink-primary)]',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          ...interiorPaddingStyle(radius, 'block'),
          ...style,
        } as CSSProperties
      }
    >
      {title !== undefined || description !== undefined ? (
        <div className="flex items-start gap-[var(--space-snug)]">
          {icon && (
            <span className="mt-[var(--space-hairline)] inline-flex shrink-0 text-[var(--accent-focus)]">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            {title && (
              <div className="font-medium text-[var(--ink-primary)]">{title}</div>
            )}
            {description && (
              <p className={cn('mt-[var(--space-hairline)] text-[var(--ink-muted)]', controlType[density].secondary)}>
                {description}
              </p>
            )}
          </div>
        </div>
      ) : (
        children
      )}
    </BaseNavigationMenu.Link>
  );
}

export interface NavigationMenuViewportProps {
  sideOffset?: number;
  className?: string;
}

function NavigationMenuViewportShell({
  className,
  isSteppedDown,
  surfaceClass,
}: {
  className?: string;
  isSteppedDown: boolean;
  surfaceClass: string;
}) {
  const { density } = useMonolith();
  const popupNodeRef = useRef<HTMLDivElement | null>(null);

  useIsoLayoutEffect(() => {
    convergePopupShellLayout(popupNodeRef.current, density, () => {}, true);
  }, [density]);

  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(
    popupNodeRef,
    density === 'dense' ? 180 : 220,
    0,
    { standalone: true },
  );
  const shellPad = Math.max(1, Math.round(bentoShellPadding(radius)));

  return (
    <BaseNavigationMenu.Popup
      data-slot="navigation-menu-viewport"
      ref={measureRef}
      className={cn(
        'monolith-shape [--glass-elevation:var(--shadow-2)] relative overflow-hidden max-w-[calc(100vw-2*var(--space-tight))]',
        surfaceClass,
        'h-[var(--popup-height)] w-[var(--popup-width)]',
        'monolith-popup-motion',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px` } as CSSProperties}
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        <ConcentricProvider
          standalone
          outerShortSide={shortSide}
          accumulatedPadding={shellPad}
          borderWidth={1}
        >
          <BaseNavigationMenu.Viewport className="relative h-full w-full" />
        </ConcentricProvider>
      </FrostedOverlayScope>
    </BaseNavigationMenu.Popup>
  );
}

export function NavigationMenuViewport({
  sideOffset = 8,
  className,
}: NavigationMenuViewportProps) {
  const modalLayer = useModalLayerState();
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection();
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  return (
    <>
      {dirAnchor}
      <BaseNavigationMenu.Portal>
        <MonolithPortalScope dir={portalDir}>
          <BaseNavigationMenu.Positioner
            sideOffset={sideOffset}
            style={{ zIndex: resolvePopupZIndex(modalLayer) }}
          >
            <NavigationMenuViewportShell
              className={className}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
            />
          </BaseNavigationMenu.Positioner>
        </MonolithPortalScope>
      </BaseNavigationMenu.Portal>
    </>
  );
}
