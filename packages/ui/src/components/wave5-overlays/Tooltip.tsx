import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { cornerRadius } from '@mozole/monolith-core';
import type { Density } from '@mozole/monolith-core';
import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import {
  ConcentricReset,
  FrostedOverlayScope,
  MonolithPortalScope,
  useFrostedStepDown,
  useFrostedSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { mergeAriaIds } from '../../utils/aria.ts';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { blockInteriorPadding, inlineInteriorPadding } from '../interior-padding.ts';
import { convergePopupShellLayout } from './DropdownMenu.tsx';
import {
  isBaseUIChangeCanceled,
  mergeClassNameProp,
  mergeRadiusStyle,
  mergeStyleProp,
  registerOpenTooltip,
  usePopupClearancePx,
  zLayer,
} from './helpers.ts';
import { pinnedControl } from '../../utils/typography.ts';

interface TooltipA11yContextValue {
  contentId: string;
  open: boolean;
  setOverrideId: (id: string | undefined) => void;
}

const TooltipA11yContext = createContext<TooltipA11yContextValue | null>(null);

export const TooltipProvider = BaseTooltip.Provider;
export type TooltipProviderProps = ComponentPropsWithoutRef<typeof BaseTooltip.Provider>;

export interface TooltipProps extends ComponentPropsWithoutRef<typeof BaseTooltip.Root> {}

/**
 * Anchored hint overlay (`TooltipTrigger` + `TooltipContent`).
 * Wrap your app or region in `TooltipProvider` to coordinate shared hover delay groups;
 * `TooltipContent` bundles `Portal` and `Positioner` internally — do not double-wrap them.
 *
 * @example
 * ```tsx
 * <Tooltip>
 *   <TooltipTrigger render={<IconButton aria-label="Settings"><Settings /></IconButton>} />
 *   <TooltipContent>Settings</TooltipContent>
 * </Tooltip>
 * ```
 */
export function Tooltip({
  open,
  defaultOpen = false,
  disabled = false,
  onOpenChange,
  actionsRef: externalActionsRef,
  ...props
}: TooltipProps) {
  const generatedId = useId();
  const internalActionsRef = useRef<NonNullable<TooltipProps['actionsRef']>['current']>(null);
  const [overrideId, setOverrideId] = useState<string | undefined>(undefined);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = open !== undefined;
  const isOpen = !disabled && (isControlled ? open : uncontrolledOpen);
  const canDismissOnEscape = !isControlled || onOpenChange !== undefined;

  useIsoLayoutEffect(() => {
    if (!externalActionsRef) return;
    externalActionsRef.current = internalActionsRef.current;
    return () => {
      externalActionsRef.current = null;
    };
  }, [externalActionsRef]);

  useIsoLayoutEffect(() => {
    if (!isOpen || !canDismissOnEscape) return;
    return registerOpenTooltip(() => {
      internalActionsRef.current?.close();
    });
  }, [isOpen, canDismissOnEscape]);

  const handleOpenChange = useCallback<NonNullable<TooltipProps['onOpenChange']>>(
    (nextOpen, eventDetails) => {
      onOpenChange?.(nextOpen, eventDetails);
      if (!isControlled && !isBaseUIChangeCanceled(eventDetails)) {
        setUncontrolledOpen(nextOpen);
      }
    },
    [isControlled, onOpenChange],
  );

  const a11yValue = useMemo<TooltipA11yContextValue>(
    () => ({
      contentId: overrideId ?? generatedId,
      open: isOpen,
      setOverrideId,
    }),
    [overrideId, generatedId, isOpen],
  );

  return (
    <TooltipA11yContext.Provider value={a11yValue}>
      <BaseTooltip.Root
        open={open}
        defaultOpen={defaultOpen}
        disabled={disabled}
        actionsRef={internalActionsRef}
        onOpenChange={handleOpenChange}
        {...props}
      />
    </TooltipA11yContext.Provider>
  );
}

export interface TooltipTriggerProps extends ComponentPropsWithoutRef<typeof BaseTooltip.Trigger> {}

/**
 * Anchors its parent `Tooltip`. Pass custom interactive controls via Base UI's `render` prop
 * (`render={<IconButton aria-label="Help"><Info /></IconButton>}`).
 */
export function TooltipTrigger({
  className,
  render,
  'aria-describedby': ariaDescribedBy,
  ...props
}: TooltipTriggerProps) {
  const a11y = useContext(TooltipA11yContext);
  const activeTooltipId = a11y?.open ? a11y.contentId : undefined;
  const renderDescribedBy =
    isValidElement<{ 'aria-describedby'?: string }>(render)
      ? render.props['aria-describedby']
      : undefined;
  const mergedDescribedBy = mergeAriaIds(renderDescribedBy, ariaDescribedBy, activeTooltipId);
  const resolvedRender =
    isValidElement<{ 'aria-describedby'?: string }>(render) &&
    renderDescribedBy !== undefined &&
    mergedDescribedBy !== renderDescribedBy
      ? cloneElement(render, { 'aria-describedby': mergedDescribedBy })
      : render;

  return (
    <BaseTooltip.Trigger
      data-slot="tooltip-trigger"
      render={resolvedRender}
      aria-describedby={mergedDescribedBy}
      className={mergeClassNameProp('monolith-focusable', className)}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `TooltipContent` already wraps `Portal` and
 * `MonolithPortalScope`; do not wrap `TooltipContent` with `TooltipPortal`.
 */
export const TooltipPortal = BaseTooltip.Portal;

export interface TooltipPositionerProps extends ComponentPropsWithoutRef<typeof BaseTooltip.Positioner> {}

/**
 * Low-level `Positioner` escape hatch. `TooltipContent` already renders `TooltipPositioner`
 * internally via `side`, `align`, and `sideOffset`.
 */
export function TooltipPositioner({ sideOffset = 6, className, style, ...props }: TooltipPositionerProps) {
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  return (
    <BaseTooltip.Positioner
      data-slot="tooltip-positioner"
      sideOffset={sideOffset}
      collisionPadding={clearance}
      style={mergeStyleProp({ zIndex: zLayer('toast') }, style)}
      className={mergeClassNameProp(
        'z-[var(--z-toast)] max-w-[calc(100vw-2*max(8px,var(--space-tight)))] outline-none',
        className,
      )}
      {...props}
    />
  );
}

export interface TooltipContentProps extends ComponentPropsWithoutRef<typeof BaseTooltip.Popup> {
  side?: TooltipPositionerProps['side'];
  align?: TooltipPositionerProps['align'];
  sideOffset?: number;
  showArrow?: boolean;
  children?: ReactNode;
}

function inspectTooltipContentMetrics(node: ReactNode): { textLength: number; lineBreaks: number } {
  let textLength = 0;
  let lineBreaks = 0;
  for (const child of Children.toArray(node)) {
    if (typeof child === 'string' || typeof child === 'number') {
      const str = String(child);
      textLength += str.length;
      lineBreaks += str.split('\n').length - 1;
    } else if (isValidElement<{ children?: ReactNode }>(child)) {
      if (child.type === 'br') {
        lineBreaks += 1;
      } else {
        if (child.type === 'p' || child.type === 'div' || child.type === 'li') {
          lineBreaks += 1;
        }
        const nested = inspectTooltipContentMetrics(child.props.children);
        textLength += nested.textLength;
        lineBreaks += nested.lineBreaks;
      }
    }
  }
  return { textLength, lineBreaks };
}

function estimateTooltipShortSide(density: Density, children: ReactNode): number {
  const baseShortSide = density === 'dense' ? 32 : 40;
  const { textLength, lineBreaks } = inspectTooltipContentMetrics(children);
  // `--panel-tooltip-max` is 30ch (~225px at 12px); proportional 12px text fits ~38-42 chars
  // on a single line. Guessing multi-line too early inflates R and pad-x, trapping short
  // single-line hints in a wrapped 2-line hysteresis fixed point.
  const estimatedLines = Math.max(
    lineBreaks > 0 ? lineBreaks + 1 : 1,
    textLength > 40 ? Math.ceil(textLength / 36) : 1,
  );
  if (estimatedLines <= 1) return baseShortSide;
  const lineHeight = 16.5;
  const contentHeight = Math.min(5, estimatedLines) * lineHeight;
  let shortSide = Math.max(baseShortSide, contentHeight + 16);
  for (let i = 0; i < 3; i += 1) {
    const r = cornerRadius(shortSide, 0, density);
    shortSide = Math.max(baseShortSide, contentHeight + blockInteriorPadding(r) * 2);
  }
  return shortSide;
}

function resolveTooltipInlinePadding(radius: number, shortSide: number): number {
  // Single-line compact hints use inline padding (P = R); wrapped multi-line tooltips are
  // rectangular text blocks and use block padding (P = ceil(R / gamma)) so side insets do
  // not choke the 30ch text column.
  return shortSide > 48 ? blockInteriorPadding(radius) : inlineInteriorPadding(radius);
}

function TooltipPopupShell({
  showArrow,
  resolvedId,
  role,
  className,
  style,
  children,
  isSteppedDown,
  surfaceClass,
  ...props
}: Omit<TooltipContentProps, 'side' | 'align' | 'sideOffset' | 'id'> & {
  showArrow: boolean;
  resolvedId: string;
  isSteppedDown: boolean;
  surfaceClass: string;
}) {
  const { density } = useMonolith();
  const popupNodeRef = useRef<HTMLDivElement | null>(null);
  const fallbackShortSide = useMemo(
    () => estimateTooltipShortSide(density, children),
    [density, children],
  );
  useIsoLayoutEffect(() => {
    const el = popupNodeRef.current;
    // Converge only updates the default-padding custom properties consumed by
    // the padding utility classes below; consumer inline padding (shorthand,
    // longhand, calc() or var()) always wins by cascade and is never touched.
    convergePopupShellLayout(
      el,
      density,
      (nextRadius) => {
        if (!el) return;
        const nextShortSide = Math.min(el.offsetWidth, el.offsetHeight);
        el.style.setProperty(
          '--monolith-popup-pad-x',
          `${resolveTooltipInlinePadding(nextRadius, nextShortSide)}px`,
        );
        el.style.setProperty('--monolith-popup-pad-y', `${blockInteriorPadding(nextRadius)}px`);
      },
      false,
    );
  }, [density, children]);

  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(
    popupNodeRef,
    fallbackShortSide,
    0,
    { standalone: true },
  );

  return (
    <BaseTooltip.Popup
      data-slot="tooltip-content"
      id={resolvedId}
      role={role}
      {...props}
      ref={measureRef}
      style={mergeRadiusStyle(radius, style, {
        '--monolith-popup-pad-x': `${resolveTooltipInlinePadding(radius, shortSide)}px`,
        '--monolith-popup-pad-y': `${blockInteriorPadding(radius)}px`,
      } as CSSProperties)}
      className={mergeClassNameProp(
        cn(
          'monolith-shape [--glass-elevation:var(--shadow-2)] relative max-w-[min(var(--panel-tooltip-max),calc(100vw-2*max(8px,var(--space-tight))))] select-none outline-none [overflow-wrap:anywhere]',
          surfaceClass,
          'monolith-popup-motion [--popup-settle:var(--popup-settle-compact)]',
          'monolith-popup-pad-x monolith-popup-pad-y',
          `${pinnedControl.denseSecondary} leading-snug`,
        ),
        className,
      )}
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        {showArrow && <TooltipArrow />}
        <ConcentricReset>{children}</ConcentricReset>
      </FrostedOverlayScope>
    </BaseTooltip.Popup>
  );
}

/**
 * Self-contained tooltip popup. Renders `Portal`, `MonolithPortalScope`, `TooltipPositioner`,
 * `ConcentricReset`, and frosted step-down internally.
 */
export function TooltipContent({
  // See DropdownMenuContent: dir resolves once via useLocalDirection +
  // MonolithPortalScope and is not spread onto the popup DOM.
  dir,
  side = 'top',
  align = 'center',
  sideOffset = 6,
  showArrow = false,
  id,
  role = 'tooltip',
  className,
  style,
  children,
  ...props
}: TooltipContentProps) {
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const a11y = useContext(TooltipA11yContext);
  const fallbackId = useId();
  const { isSteppedDown, surfaceClass } = useFrostedSurface({ globalCheck: true });

  const setOverrideId = a11y?.setOverrideId;

  useIsoLayoutEffect(() => {
    if (!setOverrideId || id === undefined) return;
    setOverrideId(id);
    return () => setOverrideId(undefined);
  }, [setOverrideId, id]);

  const resolvedId = id ?? a11y?.contentId ?? fallbackId;

  return (
    <>
      {dirAnchor}
      <BaseTooltip.Portal>
        <MonolithPortalScope dir={portalDir}>
          <TooltipPositioner side={side} align={align} sideOffset={sideOffset}>
            <TooltipPopupShell
              showArrow={showArrow}
              resolvedId={resolvedId}
              role={role}
              className={className}
              style={style}
              isSteppedDown={isSteppedDown}
              surfaceClass={surfaceClass}
              {...props}
            >
              {children}
            </TooltipPopupShell>
          </TooltipPositioner>
        </MonolithPortalScope>
      </BaseTooltip.Portal>
    </>
  );
}

export interface TooltipArrowProps extends ComponentPropsWithoutRef<typeof BaseTooltip.Arrow> {}

export function TooltipArrow({ className, children, ...props }: TooltipArrowProps) {
  const steppedDown = useFrostedStepDown();
  return (
    <BaseTooltip.Arrow
      data-slot="tooltip-arrow"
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
    </BaseTooltip.Arrow>
  );
}
