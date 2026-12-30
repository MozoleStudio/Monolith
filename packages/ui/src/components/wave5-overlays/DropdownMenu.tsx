import { ROW_HEIGHTS, TAU_P, concentricShellPadding, cornerRadius } from '@mozole/monolith-core';
import type { Density } from '@mozole/monolith-core';
import { Children, Fragment, createContext, isValidElement, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Check, ChevronRight, Circle } from 'lucide-react';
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
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { INDICATOR_COLUMN_INSET, inlineInteriorPadding, interiorPaddingStyle } from '../interior-padding.ts';
import {
  isBaseUIChangeCanceled,
  mergeClassNameProp,
  mergeRadiusStyle,
  mergeStyleProp,
  resolvePopupZIndex,
  useModalLayerState,
  usePopupClearancePx,
} from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

function getComponentName(type: unknown): string {
  if (typeof type === 'string') return type;
  if (typeof type === 'function') {
    const fn = type as { displayName?: string; name?: string };
    return fn.displayName ?? fn.name ?? '';
  }
  return '';
}

function estimateMenuContentHeight(nodes: ReactNode, rowH: number, density: Density): number {
  let total = 0;
  for (const child of Children.toArray(nodes)) {
    if (!isValidElement<{ children?: ReactNode }>(child)) {
      if (typeof child === 'string' || typeof child === 'number') {
        total += rowH;
      }
      continue;
    }
    if (child.type === Fragment) {
      total += estimateMenuContentHeight(child.props.children, rowH, density);
      continue;
    }
    const name = getComponentName(child.type);
    if (name.endsWith('Separator')) {
      total += density === 'dense' ? 7 : 9;
    } else if (name.endsWith('GroupLabel') || name.endsWith('Label')) {
      total += density === 'dense' ? 20 : 24;
    } else if (name.endsWith('Group') || name.endsWith('RadioGroup')) {
      total += estimateMenuContentHeight(child.props.children, rowH, density);
    } else {
      // Submenu roots render only their trigger row inside this popup; items render one row.
      total += rowH;
    }
  }
  return total;
}

function convergeMenuShortSide(density: Density, contentHeight: number): number {
  const itemHeight = ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const safeContent = Math.max(itemHeight, contentHeight);
  const minWidthEst = density === 'dense' ? 140 : 168;
  let shortSide = Math.min(minWidthEst, safeContent + 16);
  for (let i = 0; i < 4; i += 1) {
    const r = cornerRadius(shortSide, 0, density);
    const pad = concentricShellPadding(r, itemRadius, 1);
    shortSide = Math.min(minWidthEst, safeContent + (pad + 1) * 2);
  }
  return Math.max(itemHeight + 10, shortSide);
}

export function estimateMenuShortSide(density: Density, children: ReactNode): number {
  const rowH = ROW_HEIGHTS[density];
  return convergeMenuShortSide(density, estimateMenuContentHeight(children, rowH, density));
}

export function estimateMenuItemsShortSide(
  density: Density,
  items: ReadonlyArray<{ separatorBefore?: boolean }>,
): number {
  const rowH = ROW_HEIGHTS[density];
  const sepH = density === 'dense' ? 7 : 9;
  const contentHeight = items.reduce(
    (sum, item) => sum + rowH + (item.separatorBefore ? sepH : 0),
    0,
  );
  return convergeMenuShortSide(density, contentHeight);
}

export function convergePopupShellLayout(
  el: HTMLElement | null,
  density: Density,
  applyPadding: (radius: number) => void,
  skipPadding: boolean,
): void {
  if (!el) return;
  let prevShortSide = 0;
  for (let pass = 0; pass < 4; pass += 1) {
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    if (!(width > 0 && height > 0)) break;
    const shortSide = Math.min(width, height);
    const radius = cornerRadius(shortSide, 0, density);
    el.style.setProperty('--r', `${radius.toFixed(2)}px`);
    if (!skipPadding) {
      applyPadding(radius);
    }
    if (Math.abs(shortSide - prevShortSide) <= 0.5) break;
    prevShortSide = shortSide;
  }
}

interface DropdownMenuOpenContextValue {
  open: boolean;
  disabled: boolean;
  hasOnOpenChange: boolean;
  wasOpenCanceled: () => boolean;
  commitOpen: () => void;
}

const DropdownMenuOpenContext = createContext<DropdownMenuOpenContextValue | null>(null);

export interface DropdownMenuProps extends ComponentPropsWithoutRef<typeof BaseMenu.Root> {}

/**
 * Anchored action menu (`DropdownMenuTrigger` + `DropdownMenuContent`).
 * `DropdownMenuContent` bundles `Portal` and `Positioner` internally — do not wrap it manually.
 *
 * @example
 * ```tsx
 * <DropdownMenu>
 *   <DropdownMenuTrigger render={<Button>Actions</Button>} />
 *   <DropdownMenuContent>
 *     <DropdownMenuItem onSelect={() => {}}>Duplicate</DropdownMenuItem>
 *   </DropdownMenuContent>
 * </DropdownMenu>
 * ```
 */
export function DropdownMenu({
  open: controlledOpen,
  defaultOpen = false,
  disabled = false,
  onOpenChange,
  ...props
}: DropdownMenuProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const lastCanceledOpenRef = useRef<boolean | null>(null);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const hasOnOpenChange = onOpenChange !== undefined;

  const handleOpenChange: NonNullable<DropdownMenuProps['onOpenChange']> = useCallback(
    (nextOpen, eventDetails) => {
      onOpenChange?.(nextOpen, eventDetails);
      if (isBaseUIChangeCanceled(eventDetails)) {
        lastCanceledOpenRef.current = nextOpen;
        return;
      }
      lastCanceledOpenRef.current = null;
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
    },
    [isControlled, onOpenChange],
  );

  // Base UI Menu.Trigger schedules pointer open on the next animation frame; commit
  // uncontrolled clicks synchronously when no consumer handler can cancel the open.
  const commitOpen = useCallback(() => {
    if (!isControlled && !disabled) {
      setUncontrolledOpen(true);
    }
  }, [isControlled, disabled]);

  const wasOpenCanceled = useCallback(() => lastCanceledOpenRef.current === true, []);

  const openContextValue = useMemo<DropdownMenuOpenContextValue>(
    () => ({ open, disabled, hasOnOpenChange, wasOpenCanceled, commitOpen }),
    [open, disabled, hasOnOpenChange, wasOpenCanceled, commitOpen],
  );

  return (
    <DropdownMenuOpenContext.Provider value={openContextValue}>
      <BaseMenu.Root open={open} disabled={disabled} onOpenChange={handleOpenChange} {...props} />
    </DropdownMenuOpenContext.Provider>
  );
}

export interface DropdownMenuTriggerProps extends ComponentPropsWithoutRef<typeof BaseMenu.Trigger> {}

/**
 * Opens its parent `DropdownMenu`. Pass custom trigger buttons via Base UI's `render` prop
 * (`render={<Button>Actions</Button>}`).
 */
export function DropdownMenuTrigger({
  className,
  onMouseDown,
  onClick,
  ...props
}: DropdownMenuTriggerProps) {
  const menuCtx = useContext(DropdownMenuOpenContext);
  const wasOpenOnMouseDownRef = useRef(false);

  const handleMouseDown: NonNullable<DropdownMenuTriggerProps['onMouseDown']> = (event) => {
    wasOpenOnMouseDownRef.current = Boolean(menuCtx?.open);
    onMouseDown?.(event);
  };

  const handleClick: NonNullable<DropdownMenuTriggerProps['onClick']> = (event) => {
    onClick?.(event);
    const wasOpenOnMouseDown = wasOpenOnMouseDownRef.current;
    wasOpenOnMouseDownRef.current = false;
    if (
      !event.defaultPrevented &&
      !props.disabled &&
      menuCtx &&
      !menuCtx.disabled &&
      !wasOpenOnMouseDown &&
      !menuCtx.hasOnOpenChange &&
      !menuCtx.wasOpenCanceled() &&
      !menuCtx.open
    ) {
      menuCtx.commitOpen();
    }
  };

  return (
    <BaseMenu.Trigger
      data-slot="dropdown-menu-trigger"
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      className={mergeClassNameProp(
        'monolith-focusable data-[popup-open]:[transition:none] data-[popup-open]:border data-[popup-open]:border-solid data-[popup-open]:border-[var(--accent-focus)] aria-[expanded=true]:[transition:none] aria-[expanded=true]:border aria-[expanded=true]:border-solid aria-[expanded=true]:border-[var(--accent-focus)]',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `DropdownMenuContent` already wraps `Portal` and
 * `MonolithPortalScope`; do not wrap `DropdownMenuContent` with `DropdownMenuPortal`.
 */
export const DropdownMenuPortal = BaseMenu.Portal;
export const DropdownMenuGroup = BaseMenu.Group;
export const DropdownMenuRadioGroup = BaseMenu.RadioGroup;
export const DropdownMenuSub = BaseMenu.SubmenuRoot;

export interface DropdownMenuPositionerProps extends ComponentPropsWithoutRef<typeof BaseMenu.Positioner> {}

/**
 * Low-level `Positioner` escape hatch. `DropdownMenuContent` already renders
 * `DropdownMenuPositioner` internally via `side`, `align`, and `sideOffset`.
 */
export function DropdownMenuPositioner({ sideOffset = 6, className, style, ...props }: DropdownMenuPositionerProps) {
  const layer = useModalLayerState();
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  return (
    <BaseMenu.Positioner
      data-slot="dropdown-menu-positioner"
      sideOffset={sideOffset}
      collisionPadding={clearance}
      style={mergeStyleProp({ zIndex: resolvePopupZIndex(layer) }, style)}
      className={mergeClassNameProp('z-[var(--z-modal)] outline-none', className)}
      {...props}
    />
  );
}

export interface DropdownMenuContentProps extends ComponentPropsWithoutRef<typeof BaseMenu.Popup> {
  side?: DropdownMenuPositionerProps['side'];
  align?: DropdownMenuPositionerProps['align'];
  sideOffset?: number;
  children?: ReactNode;
}

function DropdownMenuPopupShell({
  className,
  style,
  children,
  isSteppedDown,
  surfaceClass,
  ...props
}: Omit<DropdownMenuContentProps, 'side' | 'align' | 'sideOffset'> & {
  isSteppedDown: boolean;
  surfaceClass: string;
}) {
  const { density } = useMonolith();
  const popupNodeRef = useRef<HTMLDivElement | null>(null);
  const itemHeight = ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const fallbackShortSide = useMemo(
    () => estimateMenuShortSide(density, children),
    [density, children],
  );
  useIsoLayoutEffect(() => {
    const el = popupNodeRef.current;
    // Converge only updates the default-padding custom property consumed by
    // the padding utility class below; consumer inline padding (shorthand,
    // longhand, calc() or var()) always wins by cascade and is never touched.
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
  }, [density, itemRadius, children]);

  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(
    popupNodeRef,
    fallbackShortSide,
    0,
    { standalone: true },
  );
  const popupPad = concentricShellPadding(radius, itemRadius, 1);

  return (
    <BaseMenu.Popup
      data-slot="dropdown-menu-content"
      {...props}
      ref={measureRef}
      style={mergeRadiusStyle(radius, style, { '--monolith-popup-pad': `${popupPad}px` } as CSSProperties)}
      className={mergeClassNameProp(
        cn(
          'monolith-shape [--glass-elevation:var(--shadow-2)] min-w-[min(var(--panel-menu-min),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))))] max-w-[min(var(--panel-dialog-lg),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))))] max-h-[min(var(--available-height),var(--panel-list-max))] overflow-y-auto outline-none',
          surfaceClass,
          'monolith-popup-motion',
          'monolith-popup-pad',
        ),
        className,
      )}
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        <ConcentricProvider standalone outerShortSide={shortSide} accumulatedPadding={popupPad} borderWidth={1}>
          {children}
        </ConcentricProvider>
      </FrostedOverlayScope>
    </BaseMenu.Popup>
  );
}

/**
 * Self-contained menu popup. Renders `Portal`, `MonolithPortalScope`, `DropdownMenuPositioner`,
 * concentric row context, and frosted step-down internally.
 */
export function DropdownMenuContent({
  // Direction is resolved once (below + MonolithPortalScope) and stamped on
  // the portal scope; do not also spread it onto the popup DOM, where
  // dir="auto"/explicit values would override the resolved direction.
  dir,
  side,
  align = 'start',
  sideOffset = 6,
  className,
  style,
  children,
  ...props
}: DropdownMenuContentProps) {
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  return (
    <>
      {dirAnchor}
      <BaseMenu.Portal>
        <MonolithPortalScope dir={portalDir}>
          <DropdownMenuPositioner side={side} align={align} sideOffset={sideOffset}>
            <DropdownMenuPopupShell
              className={className}
              style={style}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
              {...props}
            >
              {children}
            </DropdownMenuPopupShell>
          </DropdownMenuPositioner>
        </MonolithPortalScope>
      </BaseMenu.Portal>
    </>
  );
}

const DIRECTIONAL_ITEM_BASE =
  'monolith-shape monolith-focus-directional relative flex w-full cursor-default select-none items-center gap-[var(--space-tight)] outline-none ' +
  'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] ' +
  'data-[highlighted]:text-[var(--ink-primary)] ' +
  'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed data-[disabled]:shadow-none';

export interface DropdownMenuItemProps extends ComponentPropsWithoutRef<typeof BaseMenu.Item> {
  inset?: boolean;
  destructive?: boolean;
  shortcut?: string;
}

export function DropdownMenuItem({
  inset = false,
  destructive = false,
  shortcut,
  className,
  style,
  children,
  ...props
}: DropdownMenuItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseMenu.Item
      data-slot="dropdown-menu-item"
      data-destructive={destructive ? '' : undefined}
      style={mergeRadiusStyle(
        radius,
        style,
        inset
          ? {
              paddingInlineStart: INDICATOR_COLUMN_INSET,
              paddingInlineEnd: inlineInteriorPadding(radius),
            }
          : interiorPaddingStyle(radius),
      )}
      className={mergeClassNameProp(
        cn(
          DIRECTIONAL_ITEM_BASE,
          'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
          destructive
            ? 'text-[var(--status-danger-ink)] data-[highlighted]:text-[var(--status-danger-ink)]'
            : 'text-[var(--ink-secondary)]',
        ),
        className,
      )}
      {...props}
    >
      <span className="flex flex-1 items-center gap-[var(--space-tight)] truncate">{children}</span>
      {shortcut && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
    </BaseMenu.Item>
  );
}

export interface DropdownMenuCheckboxItemProps
  extends ComponentPropsWithoutRef<typeof BaseMenu.CheckboxItem> {
  shortcut?: string;
}

export function DropdownMenuCheckboxItem({
  shortcut,
  className,
  style,
  children,
  ...props
}: DropdownMenuCheckboxItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseMenu.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      style={mergeRadiusStyle(radius, style, {
        paddingInlineStart: INDICATOR_COLUMN_INSET,
        paddingInlineEnd: inlineInteriorPadding(radius),
      })}
      className={mergeClassNameProp(
        cn(
          DIRECTIONAL_ITEM_BASE,
          'text-[var(--ink-secondary)]',
          'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    >
      <span className="absolute start-[var(--space-snug)] flex h-4 w-4 items-center justify-center text-[var(--accent-focus)]">
        <BaseMenu.CheckboxItemIndicator>
          <Check size={density === 'dense' ? 12 : 15} aria-hidden="true" />
        </BaseMenu.CheckboxItemIndicator>
      </span>
      <span className="flex flex-1 items-center gap-[var(--space-tight)] truncate">{children}</span>
      {shortcut && <DropdownMenuShortcut>{shortcut}</DropdownMenuShortcut>}
    </BaseMenu.CheckboxItem>
  );
}

export interface DropdownMenuRadioItemProps
  extends ComponentPropsWithoutRef<typeof BaseMenu.RadioItem> {}

export function DropdownMenuRadioItem({
  className,
  style,
  children,
  ...props
}: DropdownMenuRadioItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseMenu.RadioItem
      data-slot="dropdown-menu-radio-item"
      style={mergeRadiusStyle(radius, style, {
        paddingInlineStart: INDICATOR_COLUMN_INSET,
        paddingInlineEnd: inlineInteriorPadding(radius),
      })}
      className={mergeClassNameProp(
        cn(
          DIRECTIONAL_ITEM_BASE,
          'text-[var(--ink-secondary)]',
          'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    >
      <span className="absolute start-[var(--space-snug)] flex h-4 w-4 items-center justify-center text-[var(--accent-focus)]">
        <BaseMenu.RadioItemIndicator>
          <Circle className="h-2 w-2 fill-current" aria-hidden="true" />
        </BaseMenu.RadioItemIndicator>
      </span>
      <span className="flex flex-1 items-center gap-[var(--space-tight)] truncate">{children}</span>
    </BaseMenu.RadioItem>
  );
}

export interface DropdownMenuSubTriggerProps
  extends ComponentPropsWithoutRef<typeof BaseMenu.SubmenuTrigger> {
  inset?: boolean;
}

export function DropdownMenuSubTrigger({
  inset = false,
  closeDelay = TAU_P,
  className,
  style,
  children,
  ...props
}: DropdownMenuSubTriggerProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseMenu.SubmenuTrigger
      data-slot="dropdown-menu-sub-trigger"
      closeDelay={closeDelay}
      style={mergeRadiusStyle(
        radius,
        style,
        inset
          ? {
              paddingInlineStart: INDICATOR_COLUMN_INSET,
              paddingInlineEnd: inlineInteriorPadding(radius),
            }
          : interiorPaddingStyle(radius),
      )}
      className={mergeClassNameProp(
        cn(
          DIRECTIONAL_ITEM_BASE,
          'text-[var(--ink-secondary)]',
          'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    >
      <span className="flex flex-1 items-center gap-[var(--space-tight)] truncate">{children}</span>
      <ChevronRight size={density === 'dense' ? 12 : 15} className="ms-auto text-[var(--ink-muted)] rtl:-scale-x-100" aria-hidden="true" />
    </BaseMenu.SubmenuTrigger>
  );
}

export interface DropdownMenuGroupLabelProps
  extends ComponentPropsWithoutRef<typeof BaseMenu.GroupLabel> {}

export function DropdownMenuGroupLabel({ className, ...props }: DropdownMenuGroupLabelProps) {
  const { density } = useMonolith();
  return (
    <BaseMenu.GroupLabel
      data-slot="dropdown-menu-group-label"
      className={mergeClassNameProp(
        cn(
          'font-mono uppercase tracking-wider text-[var(--ink-muted)]',
          density === 'dense' ? `px-[var(--space-sibling)] py-[var(--space-inline)] ${pinnedControl.denseSecondary}` : `px-[var(--space-sibling)] py-[var(--space-micro)] ${pinnedControl.denseSecondary}`,
        ),
        className,
      )}
      {...props}
    />
  );
}

export interface DropdownMenuSeparatorProps
  extends ComponentPropsWithoutRef<typeof BaseMenu.Separator> {}

export function DropdownMenuSeparator({ className, ...props }: DropdownMenuSeparatorProps) {
  return (
    <BaseMenu.Separator
      data-slot="dropdown-menu-separator"
      className={mergeClassNameProp('my-[var(--space-inline)] h-px bg-[var(--border-subtle)]', className)}
      {...props}
    />
  );
}

export interface DropdownMenuShortcutProps extends ComponentPropsWithoutRef<'kbd'> {}

export function DropdownMenuShortcut({ className, ...props }: DropdownMenuShortcutProps) {
  return (
    <kbd
      data-slot="dropdown-menu-shortcut"
      className={cn(
        `ms-auto ps-[var(--space-loose)] font-mono ${pinnedControl.denseSecondary} tracking-wider text-[var(--ink-muted)]`,
        className,
      )}
      {...props}
    />
  );
}
