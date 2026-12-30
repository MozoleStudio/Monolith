import {
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
} from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { PreviewCard as BasePreviewCard } from '@base-ui/react/preview-card';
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
import { controlType } from '../../utils/typography.ts';
import { convergePopupShellLayout } from './DropdownMenu.tsx';
import {
  mergeClassNameProp,
  mergeRadiusStyle,
  mergeStyleProp,
  resolvePopupZIndex,
  useModalLayerState,
  usePopupClearancePx,
} from './helpers.ts';

const NATIVE_DISABLED_TAGS = new Set(['button', 'input', 'select', 'textarea', 'fieldset']);

interface HoverCardContextValue {
  openDelay?: number;
  closeDelay?: number;
  registerDisabledTrigger: (id: string) => () => void;
}

const HoverCardContext = createContext<HoverCardContextValue | null>(null);

function preventBaseUIEvent(event: unknown): void {
  if (
    typeof event === 'object' &&
    event !== null &&
    'preventBaseUIHandler' in event &&
    typeof (event as { preventBaseUIHandler?: unknown }).preventBaseUIHandler === 'function'
  ) {
    (event as { preventBaseUIHandler: () => void }).preventBaseUIHandler();
  }
}

function isDisabledTriggerElement(trigger: Element | undefined): boolean {
  if (!(trigger instanceof HTMLElement)) return false;
  if (trigger.hasAttribute('data-disabled')) return true;
  if (trigger.getAttribute('aria-disabled') === 'true') return true;
  if ('disabled' in trigger && Boolean((trigger as HTMLButtonElement).disabled)) return true;
  return false;
}

export interface HoverCardProps extends ComponentPropsWithoutRef<typeof BasePreviewCard.Root> {
  openDelay?: number;
  closeDelay?: number;
}

/**
 * Hover/focus preview card (`HoverCardTrigger` + `HoverCardContent`).
 * `HoverCardContent` bundles `Portal` and `Positioner` internally — do not wrap it manually.
 *
 * @example
 * ```tsx
 * <HoverCard>
 *   <HoverCardTrigger render={<Link href="#profile">@mozole</Link>} />
 *   <HoverCardContent>Preview content</HoverCardContent>
 * </HoverCard>
 * ```
 */
export function HoverCard({
  openDelay,
  closeDelay,
  onOpenChange,
  ...props
}: HoverCardProps) {
  const disabledTriggerIdsRef = useRef<Set<string>>(new Set());

  const registerDisabledTrigger = useCallback((id: string) => {
    disabledTriggerIdsRef.current.add(id);
    return () => {
      disabledTriggerIdsRef.current.delete(id);
    };
  }, []);

  const handleOpenChange = useCallback<NonNullable<HoverCardProps['onOpenChange']>>(
    (nextOpen, eventDetails) => {
      if (nextOpen) {
        const trigger = eventDetails.trigger;
        if (
          isDisabledTriggerElement(trigger) ||
          (trigger?.id && disabledTriggerIdsRef.current.has(trigger.id))
        ) {
          eventDetails.cancel();
          return;
        }
      }
      onOpenChange?.(nextOpen, eventDetails);
    },
    [onOpenChange],
  );

  const contextValue = useMemo<HoverCardContextValue>(
    () => ({ openDelay, closeDelay, registerDisabledTrigger }),
    [openDelay, closeDelay, registerDisabledTrigger],
  );

  return (
    <HoverCardContext.Provider value={contextValue}>
      <BasePreviewCard.Root onOpenChange={handleOpenChange} {...props} />
    </HoverCardContext.Provider>
  );
}

export interface HoverCardTriggerProps extends ComponentPropsWithoutRef<typeof BasePreviewCard.Trigger> {
  disabled?: boolean;
}

/**
 * Anchors its parent `HoverCard`. Pass custom inline controls via Base UI's `render` prop
 * (`render={<Button variant="ghost">Inspect</Button>}`).
 */
export function HoverCardTrigger({
  disabled = false,
  delay,
  closeDelay,
  id,
  tabIndex,
  render,
  className,
  onMouseEnter,
  onMouseMove,
  onPointerEnter,
  onFocus,
  onClick,
  ...props
}: HoverCardTriggerProps) {
  const ctx = useContext(HoverCardContext);
  const fallbackId = useId();
  const renderId = isValidElement<{ id?: string }>(render) ? render.props.id : undefined;
  const effectiveId = id ?? renderId ?? fallbackId;

  useIsoLayoutEffect(() => {
    if (!disabled || !ctx) return;
    return ctx.registerDisabledTrigger(effectiveId);
  }, [ctx, disabled, effectiveId]);

  const resolvedRender =
    disabled &&
    isValidElement<{ disabled?: boolean }>(render) &&
    typeof render.type === 'string' &&
    NATIVE_DISABLED_TAGS.has(render.type) &&
    render.props.disabled === undefined
      ? cloneElement(render, { disabled: true })
      : render;

  return (
    <BasePreviewCard.Trigger
      data-slot="hover-card-trigger"
      id={id ?? (renderId ? undefined : fallbackId)}
      delay={delay ?? ctx?.openDelay}
      closeDelay={closeDelay ?? ctx?.closeDelay}
      render={resolvedRender}
      aria-disabled={disabled ? 'true' : undefined}
      data-disabled={disabled ? '' : undefined}
      tabIndex={disabled ? -1 : tabIndex}
      onMouseEnter={(event) => {
        if (disabled) {
          preventBaseUIEvent(event);
          return;
        }
        onMouseEnter?.(event);
      }}
      onMouseMove={(event) => {
        if (disabled) {
          preventBaseUIEvent(event);
          return;
        }
        onMouseMove?.(event);
      }}
      onPointerEnter={(event) => {
        if (disabled) {
          preventBaseUIEvent(event);
          return;
        }
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        if (disabled) {
          preventBaseUIEvent(event);
          return;
        }
        onFocus?.(event);
      }}
      onClick={(event) => {
        if (disabled) {
          preventBaseUIEvent(event);
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={mergeClassNameProp(
        cn(
          'monolith-focusable',
          disabled && !render && 'cursor-not-allowed opacity-[var(--disabled-opacity)]',
        ),
        className,
      )}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `HoverCardContent` already wraps `Portal` and
 * `MonolithPortalScope`; do not double-wrap `HoverCardContent`.
 */
export const HoverCardPortal = BasePreviewCard.Portal;

export interface HoverCardPositionerProps extends ComponentPropsWithoutRef<typeof BasePreviewCard.Positioner> {}

/**
 * Low-level `Positioner` escape hatch. `HoverCardContent` already renders `HoverCardPositioner`
 * internally via `side`, `align`, and `sideOffset`.
 */
export function HoverCardPositioner({ sideOffset = 8, className, style, ...props }: HoverCardPositionerProps) {
  const layer = useModalLayerState();
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  return (
    <BasePreviewCard.Positioner
      data-slot="hover-card-positioner"
      sideOffset={sideOffset}
      collisionPadding={clearance}
      style={mergeStyleProp({ zIndex: resolvePopupZIndex(layer) }, style)}
      className={mergeClassNameProp('z-[var(--z-modal)] outline-none', className)}
      {...props}
    />
  );
}

export interface HoverCardContentProps extends ComponentPropsWithoutRef<typeof BasePreviewCard.Popup> {
  side?: HoverCardPositionerProps['side'];
  align?: HoverCardPositionerProps['align'];
  sideOffset?: number;
  showArrow?: boolean;
  children?: ReactNode;
}

function HoverCardPopupShell({
  showArrow,
  className,
  style,
  children,
  isSteppedDown,
  surfaceClass,
  ...props
}: Omit<HoverCardContentProps, 'side' | 'align' | 'sideOffset'> & {
  showArrow: boolean;
  isSteppedDown: boolean;
  surfaceClass: string;
}) {
  const { density } = useMonolith();
  const popupNodeRef = useRef<HTMLDivElement | null>(null);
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
        el.style.setProperty('--monolith-popup-pad', `${getSafePadding(nextRadius).block}px`);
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
  const paddingPx = getSafePadding(radius).block;

  return (
    <BasePreviewCard.Popup
      data-slot="hover-card-content"
      {...props}
      ref={measureRef}
      style={mergeRadiusStyle(radius, style, { '--monolith-popup-pad': `${paddingPx}px` } as CSSProperties)}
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
        {showArrow && <HoverCardArrow />}
        <div className="max-h-[calc(var(--available-height)-2*var(--monolith-popup-pad)-2px)] overflow-y-auto">
          <ConcentricReset>{children}</ConcentricReset>
        </div>
      </FrostedOverlayScope>
    </BasePreviewCard.Popup>
  );
}

/**
 * Self-contained hover preview panel. Renders `Portal`, `MonolithPortalScope`,
 * `HoverCardPositioner`, and `ConcentricReset` internally.
 */
export function HoverCardContent({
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
}: HoverCardContentProps) {
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  return (
    <>
      {dirAnchor}
      <BasePreviewCard.Portal>
        <MonolithPortalScope dir={portalDir}>
          <HoverCardPositioner side={side} align={align} sideOffset={sideOffset}>
            <HoverCardPopupShell
              showArrow={showArrow}
              className={className}
              style={style}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
              {...props}
            >
              {children}
            </HoverCardPopupShell>
          </HoverCardPositioner>
        </MonolithPortalScope>
      </BasePreviewCard.Portal>
    </>
  );
}

export interface HoverCardArrowProps extends ComponentPropsWithoutRef<typeof BasePreviewCard.Arrow> {}

export function HoverCardArrow({ className, children, ...props }: HoverCardArrowProps) {
  const steppedDown = useFrostedStepDown();
  return (
    <BasePreviewCard.Arrow
      data-slot="hover-card-arrow"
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
    </BasePreviewCard.Arrow>
  );
}
