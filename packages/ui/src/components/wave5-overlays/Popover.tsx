import { useRef } from 'react';
import type { ComponentPropsWithoutRef, ReactNode } from 'react';
import { Popover as BasePopover } from '@base-ui/react/popover';
import {
  ConcentricReset,
  FrostedOverlayScope,
  MonolithPortalScope,
  getSafePadding,
  useFrostedAncestorSurface,
  useFrostedStepDown,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { convergePopupShellLayout } from './DropdownMenu.tsx';
import {
  mergeClassNameProp,
  mergeRadiusStyle,
  mergeStyleProp,
  resolvePopupZIndex,
  useModalLayerState,
  usePopupClearancePx,
} from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export interface PopoverProps extends ComponentPropsWithoutRef<typeof BasePopover.Root> {}

/**
 * Anchored transient popover (`PopoverTrigger` + `PopoverContent`).
 * `PopoverContent` bundles `Portal` and `Positioner` internally — do not wrap it manually.
 *
 * @example
 * ```tsx
 * <Popover>
 *   <PopoverTrigger render={<Button>Details</Button>} />
 *   <PopoverContent>
 *     <PopoverTitle>Summary</PopoverTitle>
 *   </PopoverContent>
 * </Popover>
 * ```
 */
export function Popover(props: PopoverProps) {
  return <BasePopover.Root {...props} />;
}

export interface PopoverTriggerProps extends ComponentPropsWithoutRef<typeof BasePopover.Trigger> {}

/**
 * Opens its parent `Popover`. Pass custom trigger controls via Base UI's `render` prop
 * (`render={<Button>Details</Button>}`).
 */
export function PopoverTrigger({ className, ...props }: PopoverTriggerProps) {
  return (
    <BasePopover.Trigger
      data-slot="popover-trigger"
      className={mergeClassNameProp(
        'monolith-focusable data-[popup-open]:[transition:none] data-[popup-open]:border data-[popup-open]:border-solid data-[popup-open]:border-[var(--accent-focus)] aria-[expanded=true]:[transition:none] aria-[expanded=true]:border aria-[expanded=true]:border-solid aria-[expanded=true]:border-[var(--accent-focus)]',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `PopoverContent` already wraps `Portal` and
 * `MonolithPortalScope`; do not wrap `PopoverContent` with `PopoverPortal`.
 */
export const PopoverPortal = BasePopover.Portal;

export interface PopoverPositionerProps extends ComponentPropsWithoutRef<typeof BasePopover.Positioner> {}

/**
 * Low-level `Positioner` escape hatch. `PopoverContent` already renders `PopoverPositioner`
 * internally via `side`, `align`, and `sideOffset`.
 */
export function PopoverPositioner({ sideOffset = 8, className, style, ...props }: PopoverPositionerProps) {
  const layer = useModalLayerState();
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  return (
    <BasePopover.Positioner
      data-slot="popover-positioner"
      sideOffset={sideOffset}
      collisionPadding={clearance}
      style={mergeStyleProp({ zIndex: resolvePopupZIndex(layer) }, style)}
      className={mergeClassNameProp('z-[var(--z-modal)] outline-none', className)}
      {...props}
    />
  );
}

export interface PopoverContentProps extends ComponentPropsWithoutRef<typeof BasePopover.Popup> {
  side?: PopoverPositionerProps['side'];
  align?: PopoverPositionerProps['align'];
  sideOffset?: number;
  showArrow?: boolean;
  children?: ReactNode;
}

function PopoverPopupShell({
  showArrow,
  className,
  style,
  children,
  isSteppedDown,
  surfaceClass,
  ...props
}: Omit<PopoverContentProps, 'side' | 'align' | 'sideOffset'> & {
  showArrow: boolean;
  isSteppedDown: boolean;
  surfaceClass: string;
}) {
  const { density } = useMonolith();
  const popupNodeRef = useRef<HTMLDivElement | null>(null);

  useIsoLayoutEffect(() => {
    const popupEl = popupNodeRef.current;
    convergePopupShellLayout(
      popupEl,
      density,
      (nextRadius) => {
        if (!popupEl) return;
        popupEl.style.setProperty('--monolith-popup-pad', `${getSafePadding(nextRadius).block}px`);
      },
      false,
    );
  }, [density, children]);

  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    popupNodeRef,
    density === 'dense' ? 120 : 140,
    0,
    { standalone: true },
  );
  const pad = getSafePadding(radius);
  const paddingPx = pad.block;

  return (
    <BasePopover.Popup
      data-slot="popover-content"
      {...props}
      ref={measureRef}
      style={mergeRadiusStyle(radius, style, { '--monolith-popup-pad': `${paddingPx}px` } as React.CSSProperties)}
      className={mergeClassNameProp(
        cn(
          'monolith-shape [--glass-elevation:var(--shadow-2)] relative w-[var(--panel-popover)] max-w-[calc(100vw-2*var(--space-sibling))] overflow-visible outline-none',
          surfaceClass,
          'monolith-popup-motion',
          'monolith-popup-pad',
          controlType[density].primary,
        ),
        className,
      )}
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        {showArrow && <PopoverArrow />}
        <div className="max-h-[calc(var(--available-height)-2*var(--monolith-popup-pad)-2px)] overflow-y-auto">
          <ConcentricReset>{children}</ConcentricReset>
        </div>
      </FrostedOverlayScope>
    </BasePopover.Popup>
  );
}

/**
 * Self-contained anchored popover panel. Renders `Portal`, `MonolithPortalScope`,
 * `PopoverPositioner`, `ConcentricReset`, and frosted step-down internally.
 */
export function PopoverContent({
  // See DropdownMenuContent: dir resolves once via useLocalDirection +
  // MonolithPortalScope and is not spread onto the popup DOM.
  dir,
  side = 'bottom',
  align = 'center',
  sideOffset = 8,
  showArrow = false,
  className,
  style,
  children,
  ...props
}: PopoverContentProps) {
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  return (
    <>
      {dirAnchor}
      <BasePopover.Portal>
        <MonolithPortalScope dir={portalDir}>
          <PopoverPositioner side={side} align={align} sideOffset={sideOffset}>
            <PopoverPopupShell
              showArrow={showArrow}
              className={className}
              style={style}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
              {...props}
            >
              {children}
            </PopoverPopupShell>
          </PopoverPositioner>
        </MonolithPortalScope>
      </BasePopover.Portal>
    </>
  );
}

export interface PopoverArrowProps extends ComponentPropsWithoutRef<typeof BasePopover.Arrow> {}

export function PopoverArrow({ className, children, ...props }: PopoverArrowProps) {
  const steppedDown = useFrostedStepDown();
  return (
    <BasePopover.Arrow
      data-slot="popover-arrow"
      className={mergeClassNameProp(
        cn(
          'group pointer-events-none flex h-2 w-3 items-center justify-center',
          'data-[side=top]:-bottom-[7px]',
          'data-[side=bottom]:-top-[7px]',
          'data-[side=left]:h-3 data-[side=left]:w-2 ltr:data-[side=left]:-end-[7px] rtl:data-[side=left]:-start-[7px]',
          'data-[side=right]:h-3 data-[side=right]:w-2 ltr:data-[side=right]:-start-[7px] rtl:data-[side=right]:-end-[7px]',
          'data-[side=inline-start]:h-3 data-[side=inline-start]:w-2 data-[side=inline-start]:-end-[7px]',
          'data-[side=inline-end]:h-3 data-[side=inline-end]:w-2 data-[side=inline-end]:-start-[7px]',
        ),
        className,
      )}
      {...props}
    >
      {children ?? (
        <svg
          width="12"
          height="6"
          viewBox="0 0 12 6"
          aria-hidden="true"
          className="block shrink-0 overflow-visible group-data-[side=top]:rotate-180 group-data-[side=left]:rotate-90 group-data-[side=right]:-rotate-90 group-data-[side=inline-start]:rotate-90 rtl:group-data-[side=inline-start]:-rotate-90 group-data-[side=inline-end]:-rotate-90 rtl:group-data-[side=inline-end]:rotate-90"
        >
          <path
            d="M0 6 L6 0.75 L12 6 Z"
            fill={steppedDown ? 'var(--surface-3)' : 'var(--glass-frost-bg)'}
          />
          <path
            d="M0.5 5.5 L6 0.75 L11.5 5.5"
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </BasePopover.Arrow>
  );
}

export interface PopoverTitleProps extends ComponentPropsWithoutRef<typeof BasePopover.Title> {}

export function PopoverTitle({ className, ...props }: PopoverTitleProps) {
  const { density } = useMonolith();
  return (
    <BasePopover.Title
      data-slot="popover-title"
      className={mergeClassNameProp(
        cn(
          'font-semibold text-[var(--ink-primary)]',
          controlType[density].primary,
          density === 'dense' ? 'mb-[var(--space-inline)]' : 'mb-[var(--space-micro)]',
        ),
        className,
      )}
      {...props}
    />
  );
}

export interface PopoverDescriptionProps extends ComponentPropsWithoutRef<typeof BasePopover.Description> {}

export function PopoverDescription({ className, ...props }: PopoverDescriptionProps) {
  const { density } = useMonolith();
  return (
    <BasePopover.Description
      data-slot="popover-description"
      className={mergeClassNameProp(
        cn(
          'text-[var(--ink-secondary)]',
          density === 'dense' ? pinnedControl.denseSecondary : controlType.editorial.primary,
          'leading-relaxed',
        ),
        className,
      )}
      {...props}
    />
  );
}

export interface PopoverCloseProps extends ComponentPropsWithoutRef<typeof BasePopover.Close> {}

export function PopoverClose({ className, ...props }: PopoverCloseProps) {
  return (
    <BasePopover.Close
      data-slot="popover-close"
      className={mergeClassNameProp('monolith-focusable', className)}
      {...props}
    />
  );
}
