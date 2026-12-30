import { ROW_HEIGHTS, TAU_P, concentricShellPadding, cornerRadius } from '@mozole/monolith-core';
import { useMemo, useRef } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { ContextMenu as BaseContextMenu } from '@base-ui/react/context-menu';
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
import { convergePopupShellLayout, estimateMenuShortSide } from './DropdownMenu.tsx';
import {
  mergeClassNameProp,
  mergeRadiusStyle,
  mergeStyleProp,
  resolvePopupZIndex,
  useModalLayerState,
  usePopupClearancePx,
} from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export interface ContextMenuProps extends ComponentPropsWithoutRef<typeof BaseContextMenu.Root> {}

/**
 * Pointer context menu (`ContextMenuTrigger` + `ContextMenuContent`).
 * `ContextMenuContent` bundles `Portal` and `Positioner` internally — do not wrap it manually.
 *
 * @example
 * ```tsx
 * <ContextMenu>
 *   <ContextMenuTrigger>Right-click target</ContextMenuTrigger>
 *   <ContextMenuContent>
 *     <ContextMenuItem onSelect={() => {}}>Copy</ContextMenuItem>
 *   </ContextMenuContent>
 * </ContextMenu>
 * ```
 */
export function ContextMenu(props: ContextMenuProps) {
  return <BaseContextMenu.Root {...props} />;
}

export interface ContextMenuTriggerProps extends ComponentPropsWithoutRef<typeof BaseContextMenu.Trigger> {}

export function ContextMenuTrigger({ className, ...props }: ContextMenuTriggerProps) {
  return (
    <BaseContextMenu.Trigger
      data-slot="context-menu-trigger"
      className={mergeClassNameProp('monolith-focusable', className)}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `ContextMenuContent` already wraps `Portal` and
 * `MonolithPortalScope`; do not wrap `ContextMenuContent` with `ContextMenuPortal`.
 */
export const ContextMenuPortal = BaseContextMenu.Portal;
export const ContextMenuGroup = BaseContextMenu.Group;
export const ContextMenuRadioGroup = BaseContextMenu.RadioGroup;
export const ContextMenuSub = BaseContextMenu.SubmenuRoot;

export interface ContextMenuPositionerProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.Positioner> {}

/**
 * Low-level `Positioner` escape hatch. `ContextMenuContent` already renders `ContextMenuPositioner`
 * internally.
 */
export function ContextMenuPositioner({ className, style, ...props }: ContextMenuPositionerProps) {
  const layer = useModalLayerState();
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  return (
    <BaseContextMenu.Positioner
      data-slot="context-menu-positioner"
      collisionPadding={clearance}
      style={mergeStyleProp({ zIndex: resolvePopupZIndex(layer) }, style)}
      className={mergeClassNameProp('z-[var(--z-modal)] outline-none', className)}
      {...props}
    />
  );
}

export interface ContextMenuContentProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.Popup> {
  children?: ReactNode;
}

function ContextMenuPopupShell({
  className,
  style,
  children,
  isSteppedDown,
  surfaceClass,
  ...props
}: ContextMenuContentProps & {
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
    <BaseContextMenu.Popup
      data-slot="context-menu-content"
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
    </BaseContextMenu.Popup>
  );
}

/**
 * Self-contained context menu popup. Renders `Portal`, `MonolithPortalScope`,
 * `ContextMenuPositioner`, concentric row context, and frosted step-down internally.
 */
export function ContextMenuContent({
  // See DropdownMenuContent: dir resolves once via useLocalDirection +
  // MonolithPortalScope and is not spread onto the popup DOM.
  dir,
  className,
  style,
  children,
  ...props
}: ContextMenuContentProps) {
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  return (
    <>
      {dirAnchor}
      <BaseContextMenu.Portal>
        <MonolithPortalScope dir={portalDir}>
          <ContextMenuPositioner>
            <ContextMenuPopupShell
              className={className}
              style={style}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
              {...props}
            >
              {children}
            </ContextMenuPopupShell>
          </ContextMenuPositioner>
        </MonolithPortalScope>
      </BaseContextMenu.Portal>
    </>
  );
}

const CONTEXT_ITEM_BASE =
  'monolith-shape monolith-focus-directional relative flex w-full cursor-default select-none items-center gap-[var(--space-tight)] outline-none ' +
  'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] ' +
  'data-[highlighted]:text-[var(--ink-primary)] ' +
  'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed data-[disabled]:shadow-none';

export interface ContextMenuItemProps extends ComponentPropsWithoutRef<typeof BaseContextMenu.Item> {
  inset?: boolean;
  destructive?: boolean;
  shortcut?: string;
}

export function ContextMenuItem({
  inset = false,
  destructive = false,
  shortcut,
  className,
  style,
  children,
  ...props
}: ContextMenuItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseContextMenu.Item
      data-slot="context-menu-item"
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
          CONTEXT_ITEM_BASE,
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
      {shortcut && <ContextMenuShortcut>{shortcut}</ContextMenuShortcut>}
    </BaseContextMenu.Item>
  );
}

export interface ContextMenuCheckboxItemProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.CheckboxItem> {
  shortcut?: string;
}

export function ContextMenuCheckboxItem({
  shortcut,
  className,
  style,
  children,
  ...props
}: ContextMenuCheckboxItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseContextMenu.CheckboxItem
      data-slot="context-menu-checkbox-item"
      style={mergeRadiusStyle(radius, style, {
        paddingInlineStart: INDICATOR_COLUMN_INSET,
        paddingInlineEnd: inlineInteriorPadding(radius),
      })}
      className={mergeClassNameProp(
        cn(
          CONTEXT_ITEM_BASE,
          'text-[var(--ink-secondary)]',
          'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    >
      <span className="absolute start-[var(--space-snug)] flex h-4 w-4 items-center justify-center text-[var(--accent-focus)]">
        <BaseContextMenu.CheckboxItemIndicator>
          <Check size={density === 'dense' ? 12 : 15} aria-hidden="true" />
        </BaseContextMenu.CheckboxItemIndicator>
      </span>
      <span className="flex flex-1 items-center gap-[var(--space-tight)] truncate">{children}</span>
      {shortcut && <ContextMenuShortcut>{shortcut}</ContextMenuShortcut>}
    </BaseContextMenu.CheckboxItem>
  );
}

export interface ContextMenuRadioItemProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.RadioItem> {}

export function ContextMenuRadioItem({
  className,
  style,
  children,
  ...props
}: ContextMenuRadioItemProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseContextMenu.RadioItem
      data-slot="context-menu-radio-item"
      style={mergeRadiusStyle(radius, style, {
        paddingInlineStart: INDICATOR_COLUMN_INSET,
        paddingInlineEnd: inlineInteriorPadding(radius),
      })}
      className={mergeClassNameProp(
        cn(
          CONTEXT_ITEM_BASE,
          'text-[var(--ink-secondary)]',
          'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    >
      <span className="absolute start-[var(--space-snug)] flex h-4 w-4 items-center justify-center text-[var(--accent-focus)]">
        <BaseContextMenu.RadioItemIndicator>
          <Circle className="h-2 w-2 fill-current" aria-hidden="true" />
        </BaseContextMenu.RadioItemIndicator>
      </span>
      <span className="flex flex-1 items-center gap-[var(--space-tight)] truncate">{children}</span>
    </BaseContextMenu.RadioItem>
  );
}

export interface ContextMenuSubTriggerProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.SubmenuTrigger> {
  inset?: boolean;
}

export function ContextMenuSubTrigger({
  inset = false,
  closeDelay = TAU_P,
  className,
  style,
  children,
  ...props
}: ContextMenuSubTriggerProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  return (
    <BaseContextMenu.SubmenuTrigger
      data-slot="context-menu-sub-trigger"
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
          CONTEXT_ITEM_BASE,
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
    </BaseContextMenu.SubmenuTrigger>
  );
}

export interface ContextMenuGroupLabelProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.GroupLabel> {}

export function ContextMenuGroupLabel({ className, ...props }: ContextMenuGroupLabelProps) {
  const { density } = useMonolith();
  return (
    <BaseContextMenu.GroupLabel
      data-slot="context-menu-group-label"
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

export interface ContextMenuSeparatorProps
  extends ComponentPropsWithoutRef<typeof BaseContextMenu.Separator> {}

export function ContextMenuSeparator({ className, ...props }: ContextMenuSeparatorProps) {
  return (
    <BaseContextMenu.Separator
      data-slot="context-menu-separator"
      className={mergeClassNameProp('my-[var(--space-inline)] h-px bg-[var(--border-subtle)]', className)}
      {...props}
    />
  );
}

export interface ContextMenuShortcutProps extends ComponentPropsWithoutRef<'kbd'> {}

export function ContextMenuShortcut({ className, ...props }: ContextMenuShortcutProps) {
  return (
    <kbd
      data-slot="context-menu-shortcut"
      className={cn(
        `ms-auto ps-[var(--space-loose)] font-mono ${pinnedControl.denseSecondary} tracking-wider text-[var(--ink-muted)]`,
        className,
      )}
      {...props}
    />
  );
}
