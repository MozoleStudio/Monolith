import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { Menubar as BaseMenubar } from '@base-ui/react/menubar';
import { Menu as BaseMenu } from '@base-ui/react/menu';
import { Check, ChevronRight } from 'lucide-react';
import { CONTROL_HEIGHTS, ROW_HEIGHTS, TAU_P, concentricShellPadding, cornerRadius, stripShellPadding } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { convergePopupShellLayout, estimateMenuShortSide } from '../wave5-overlays/DropdownMenu.tsx';
import { isBaseUIChangeCanceled, resolvePopupZIndex, useModalLayerState, usePopupClearancePx } from '../wave5-overlays/helpers.ts';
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

export interface MenubarProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseMenubar>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
}

/**
 * Horizontal application menu bar (`MenubarMenu` + `MenubarTrigger` + `MenubarContent`).
 * `MenubarContent` and `MenubarSubContent` bundle `Portal` and `Positioner` internally.
 *
 * @example
 * ```tsx
 * <Menubar>
 *   <MenubarMenu>
 *     <MenubarTrigger>File</MenubarTrigger>
 *     <MenubarContent>
 *       <MenubarItem onClick={() => {}}>New</MenubarItem>
 *     </MenubarContent>
 *   </MenubarMenu>
 * </Menubar>
 * ```
 */
export function Menubar({
  className,
  style,
  children,
  ...props
}: MenubarProps) {
  const { density } = useMonolith();
  const triggerHeight =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.chip
      : CONTROL_HEIGHTS.dense.sm;
  const shellPad = stripShellPadding(triggerHeight, density, 1);
  const outerShortSide = triggerHeight + (shellPad + 1) * 2;
  const radius = useConcentricRadius(outerShortSide, 0);

  return (
    <BaseMenubar
      data-slot="menubar"
      {...props}
      className={cn(
        'monolith-shape inline-flex max-w-full overflow-x-auto items-center border border-[var(--border-subtle)] bg-[var(--surface-2)] shadow-[var(--shadow-1)]',
        // A scroll container clips at its padding box, so the shell itself must reach --touch-min
        // (plus the 1px border on each side) for the trigger's hit layer to stay inside it.
        'pointer-coarse:min-h-[calc(var(--touch-min)+2px)]',
        density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, padding: `${shellPad}px`, ...style } as CSSProperties}
    >
      <ConcentricProvider
        outerShortSide={outerShortSide}
        accumulatedPadding={shellPad}
        borderWidth={1}
      >
        {children}
      </ConcentricProvider>
    </BaseMenubar>
  );
}

interface MenubarMenuOpenContextValue {
  open: boolean;
  disabled: boolean;
  hasOnOpenChange: boolean;
  wasOpenCanceled: () => boolean;
  commitOpen: () => void;
}

const MenubarMenuOpenContext = createContext<MenubarMenuOpenContextValue | null>(null);

export type MenubarMenuProps = ComponentPropsWithoutRef<typeof BaseMenu.Root>;

export function MenubarMenu({
  open: controlledOpen,
  defaultOpen = false,
  disabled = false,
  onOpenChange,
  ...props
}: MenubarMenuProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const lastCanceledOpenRef = useRef<boolean | null>(null);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const hasOnOpenChange = onOpenChange !== undefined;

  const handleOpenChange: NonNullable<MenubarMenuProps['onOpenChange']> = useCallback(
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

  const contextValue = useMemo<MenubarMenuOpenContextValue>(
    () => ({ open, disabled, hasOnOpenChange, wasOpenCanceled, commitOpen }),
    [open, disabled, hasOnOpenChange, wasOpenCanceled, commitOpen],
  );

  return (
    <MenubarMenuOpenContext.Provider value={contextValue}>
      <BaseMenu.Root open={open} disabled={disabled} onOpenChange={handleOpenChange} {...props} />
    </MenubarMenuOpenContext.Provider>
  );
}

export interface MenubarTriggerProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseMenu.Trigger>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
}

export function MenubarTrigger({
  className,
  style,
  children,
  onMouseDown,
  onClick,
  ...props
}: MenubarTriggerProps) {
  const { density } = useMonolith();
  const menuCtx = useContext(MenubarMenuOpenContext);
  const wasOpenOnMouseDownRef = useRef(false);
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.chip
      : CONTROL_HEIGHTS.dense.sm;
  const radius = useConcentricRadius(height, 0);

  const handleMouseDown: NonNullable<MenubarTriggerProps['onMouseDown']> = (event) => {
    wasOpenOnMouseDownRef.current = Boolean(menuCtx?.open);
    onMouseDown?.(event);
  };

  const handleClick: NonNullable<MenubarTriggerProps['onClick']> = (event) => {
    onClick?.(event);
    const wasOpenOnMouseDown = wasOpenOnMouseDownRef.current;
    wasOpenOnMouseDownRef.current = false;
    const targetDisabled =
      event.currentTarget.hasAttribute('disabled') ||
      event.currentTarget.getAttribute('aria-disabled') === 'true';
    if (
      !event.defaultPrevented &&
      !props.disabled &&
      !targetDisabled &&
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
      data-slot="menubar-trigger"
      {...props}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      className={withHitArea(
        'monolith-shape monolith-focusable-inset inline-flex cursor-default items-center justify-center border border-transparent font-medium text-[var(--ink-secondary)] select-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0 data-[popup-open]:[transition:none] aria-[expanded=true]:[transition:none]',
        'hover:bg-[var(--surface-3)]/80 hover:text-[var(--ink-primary)]',
        'data-[popup-open]:border-[var(--accent-focus)] data-[popup-open]:bg-[var(--surface-3)] data-[popup-open]:text-[var(--ink-primary)] aria-[expanded=true]:border-[var(--accent-focus)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
        'min-h-[var(--ctrl-chip)] leading-tight',
        controlType[density].primary,
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...interiorPaddingStyle(radius), ...style } as CSSProperties}
    >
      {children}
    </BaseMenu.Trigger>
  );
}

export interface MenubarContentProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseMenu.Popup>, 'className' | 'style'> {
  sideOffset?: number;
  align?: 'start' | 'center' | 'end';
  className?: string;
  style?: CSSProperties;
}

function MenubarPopupShell({
  className,
  style,
  children,
  isSteppedDown,
  surfaceClass,
  ...props
}: Omit<MenubarContentProps, 'sideOffset' | 'align'> & {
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
  const shellPad = concentricShellPadding(radius, itemRadius, 1);

  return (
    <BaseMenu.Popup
      data-slot="menubar-content"
      {...props}
      ref={measureRef}
      className={cn(
        'monolith-shape [--glass-elevation:var(--shadow-2)] min-w-[min(var(--panel-menu-min),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))))] max-w-[min(var(--panel-dialog-lg),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))))] max-h-[min(var(--available-height),var(--panel-list-max))] overflow-y-auto outline-none',
        surfaceClass,
        'monolith-popup-motion',
        'monolith-popup-pad',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, '--monolith-popup-pad': `${shellPad}px`, ...style } as CSSProperties}
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        <ConcentricProvider
          standalone
          outerShortSide={shortSide}
          accumulatedPadding={shellPad}
          borderWidth={1}
        >
          {children}
        </ConcentricProvider>
      </FrostedOverlayScope>
    </BaseMenu.Popup>
  );
}

/**
 * Self-contained menubar popup. Renders `Portal`, `MonolithPortalScope`, `Positioner`,
 * concentric row context, and frosted step-down internally.
 */
export function MenubarContent({
  // See DropdownMenuContent: dir resolves once via useLocalDirection +
  // MonolithPortalScope and is not spread onto the popup DOM.
  dir,
  sideOffset = 6,
  align = 'start',
  className,
  style,
  children,
  ...props
}: MenubarContentProps) {
  const modalLayer = useModalLayerState();
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  return (
    <>
      {dirAnchor}
      <BaseMenu.Portal>
        <MonolithPortalScope dir={portalDir}>
          <BaseMenu.Positioner
            sideOffset={sideOffset}
            align={align}
            collisionPadding={clearance}
            style={{ zIndex: resolvePopupZIndex(modalLayer) }}
          >
            <MenubarPopupShell
              className={className}
              style={style}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
              {...props}
            >
              {children}
            </MenubarPopupShell>
          </BaseMenu.Positioner>
        </MonolithPortalScope>
      </BaseMenu.Portal>
    </>
  );
}

export interface MenubarItemProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseMenu.Item>, 'className' | 'style'> {
  icon?: ReactNode;
  shortcut?: string;
  destructive?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function MenubarItem({
  icon,
  shortcut,
  destructive = false,
  className,
  style,
  children,
  ...props
}: MenubarItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density], 0);

  return (
    <BaseMenu.Item
      data-slot="menubar-item"
      {...props}
      data-destructive={destructive ? '' : undefined}
      className={cn(
        'monolith-shape monolith-focus-directional flex cursor-default items-center justify-between gap-[var(--space-sibling)] outline-none select-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)] leading-tight',
        controlType[density].primary,
        destructive
          ? 'text-[var(--status-danger-ink)]'
          : 'text-[var(--ink-primary)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...interiorPaddingStyle(radius), ...style } as CSSProperties}
    >
      <span className="flex items-center gap-[var(--space-tight)]">
        {icon && (
          <span className="inline-flex shrink-0 text-[var(--ink-secondary)]">
            {icon}
          </span>
        )}
        <span>{children}</span>
      </span>
      {shortcut && (
        <kbd className={`font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
          {shortcut}
        </kbd>
      )}
    </BaseMenu.Item>
  );
}

export interface MenubarCheckboxItemProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseMenu.CheckboxItem>,
    'className' | 'style'
  > {
  shortcut?: string;
  className?: string;
  style?: CSSProperties;
}

export function MenubarCheckboxItem({
  shortcut,
  className,
  style,
  children,
  ...props
}: MenubarCheckboxItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density], 0);

  return (
    <BaseMenu.CheckboxItem
      data-slot="menubar-checkbox-item"
      {...props}
      className={cn(
        'monolith-shape monolith-focus-directional flex cursor-default items-center justify-between gap-[var(--space-sibling)] outline-none select-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        'text-[var(--ink-primary)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
        'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)] leading-tight',
        controlType[density].primary,
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...interiorPaddingStyle(radius), ...style } as CSSProperties}
    >
      <span className="flex items-center gap-[var(--space-tight)]">
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-[var(--accent-focus)]">
          <BaseMenu.CheckboxItemIndicator>
            <Check size={density === 'editorial' ? 15 : 12} aria-hidden="true" />
          </BaseMenu.CheckboxItemIndicator>
        </span>
        <span>{children}</span>
      </span>
      {shortcut && (
        <kbd className={`font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
          {shortcut}
        </kbd>
      )}
    </BaseMenu.CheckboxItem>
  );
}

export type MenubarRadioGroupProps = ComponentPropsWithoutRef<
  typeof BaseMenu.RadioGroup
>;

export function MenubarRadioGroup(props: MenubarRadioGroupProps) {
  return <BaseMenu.RadioGroup data-slot="menubar-radio-group" {...props} />;
}

export interface MenubarRadioItemProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseMenu.RadioItem>,
    'className' | 'style'
  > {
  className?: string;
  style?: CSSProperties;
}

export function MenubarRadioItem({
  className,
  style,
  children,
  ...props
}: MenubarRadioItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density], 0);

  return (
    <BaseMenu.RadioItem
      data-slot="menubar-radio-item"
      {...props}
      className={cn(
        'monolith-shape monolith-focus-directional flex cursor-default items-center gap-[var(--space-tight)] outline-none select-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        'text-[var(--ink-primary)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
        'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)] leading-tight',
        controlType[density].primary,
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...interiorPaddingStyle(radius), ...style } as CSSProperties}
    >
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center">
        <BaseMenu.RadioItemIndicator>
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-focus)]" />
        </BaseMenu.RadioItemIndicator>
      </span>
      <span>{children}</span>
    </BaseMenu.RadioItem>
  );
}

export interface MenubarSeparatorProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseMenu.Separator>, 'className'> {
  className?: string;
}

export function MenubarSeparator({
  className,
  ...props
}: MenubarSeparatorProps) {
  return (
    <BaseMenu.Separator
      data-slot="menubar-separator"
      {...props}
      className={cn('my-[var(--space-inline)] h-px bg-[var(--border-subtle)]', className)}
    />
  );
}

export type MenubarGroupProps = ComponentPropsWithoutRef<typeof BaseMenu.Group>;

export function MenubarGroup(props: MenubarGroupProps) {
  return <BaseMenu.Group data-slot="menubar-group" {...props} />;
}

export interface MenubarLabelProps extends ComponentPropsWithoutRef<'div'> {
  className?: string;
}

export function MenubarLabel({
  className,
  children,
  ...props
}: MenubarLabelProps) {
  return (
    <div
      data-slot="menubar-label"
      role="presentation"
      {...props}
      className={cn(
        `px-[var(--space-sibling)] py-[var(--space-micro)] font-mono ${pinnedControl.denseSecondary} tracking-wider text-[var(--ink-muted)] uppercase select-none`,
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface MenubarGroupLabelProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseMenu.GroupLabel>, 'className'> {
  className?: string;
}

export function MenubarGroupLabel({
  className,
  children,
  ...props
}: MenubarGroupLabelProps) {
  return (
    <BaseMenu.GroupLabel
      data-slot="menubar-group-label"
      {...props}
      className={cn(
        `px-[var(--space-sibling)] py-[var(--space-micro)] font-mono ${pinnedControl.denseSecondary} tracking-wider text-[var(--ink-muted)] uppercase select-none`,
        className,
      )}
    >
      {children}
    </BaseMenu.GroupLabel>
  );
}

export type MenubarSubProps = ComponentPropsWithoutRef<
  typeof BaseMenu.SubmenuRoot
>;

export function MenubarSub(props: MenubarSubProps) {
  return <BaseMenu.SubmenuRoot data-slot="menubar-sub" {...props} />;
}

export interface MenubarSubTriggerProps
  extends Omit<
    ComponentPropsWithoutRef<typeof BaseMenu.SubmenuTrigger>,
    'className' | 'style'
  > {
  icon?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function MenubarSubTrigger({
  icon,
  closeDelay = TAU_P,
  className,
  style,
  children,
  ...props
}: MenubarSubTriggerProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density], 0);

  return (
    <BaseMenu.SubmenuTrigger
      data-slot="menubar-sub-trigger"
      closeDelay={closeDelay}
      {...props}
      className={cn(
        'monolith-shape monolith-focus-directional flex cursor-default items-center justify-between gap-[var(--space-sibling)] outline-none select-none',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        'text-[var(--ink-primary)] data-[popup-open]:bg-[var(--surface-3)]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)]',
        'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)] leading-tight',
        controlType[density].primary,
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...interiorPaddingStyle(radius), ...style } as CSSProperties}
    >
      <span className="flex items-center gap-[var(--space-tight)]">
        {icon && (
          <span className="inline-flex shrink-0 text-[var(--ink-secondary)]">
            {icon}
          </span>
        )}
        <span>{children}</span>
      </span>
      <ChevronRight
        size={density === 'editorial' ? 15 : 12}
        aria-hidden="true"
        className="text-[var(--ink-muted)] rtl:-scale-x-100"
      />
    </BaseMenu.SubmenuTrigger>
  );
}

export interface MenubarSubContentProps extends MenubarContentProps {}

/**
 * Self-contained cascading submenu popup (`Portal` + `Positioner` handled internally via `MenubarContent`).
 */
export function MenubarSubContent({
  sideOffset = 4,
  align = 'start',
  ...props
}: MenubarSubContentProps) {
  return (
    <MenubarContent data-slot="menubar-sub-content" sideOffset={sideOffset} align={align} {...props} />
  );
}
