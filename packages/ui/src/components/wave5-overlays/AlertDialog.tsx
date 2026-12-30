import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertDialog as BaseAlertDialog } from '@base-ui/react/alert-dialog';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import { AlertTriangle } from 'lucide-react';
import {
  ConcentricReset,
  FrostedPrimaryBoundary,
  MonolithPortalScope,
  getSafePadding,
  useConcentricRadius,
  useFrostedSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { cn } from '../../utils/cn.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import {
  ModalLayerContext,
  ModalRuntimeContext,
  ModalScrimContext,
  focusFirstInteractive,
  isBaseUIChangeCanceled,
  mergeBackdropStyle,
  mergeClassNameProp,
  mergeRadiusStyle,
  processModalOpenChangeGuards,
  resolveModalFinalFocus,
  useModalBackgroundInert,
  useModalFocusTrap,
  useModalLayerState,
  useModalOpenerFallback,
  useModalRuntimeContextValue,
  useModalScrollLock,
  useModalTransientDismissGuard,
  useOverlayStackLayer,
  useScrimOriginController,
  zLayer,
} from './helpers.ts';
import type { ModalLayerState, ModalScrimContextValue } from './helpers.ts';

export interface AlertDialogProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Root> {
  /** Overrides `MonolithProvider`'s `radialScrim` setting for this alert dialog. */
  radialScrim?: boolean;
}

/**
 * Strict blocking confirmation modal (`AlertDialogTrigger` + `AlertDialogContent`).
 * `AlertDialogContent` bundles `Portal` and `Backdrop` internally — do not double-wrap them.
 *
 * @example
 * ```tsx
 * <AlertDialog>
 *   <AlertDialogTrigger render={<Button variant="destructive">Delete</Button>} />
 *   <AlertDialogContent>
 *     <AlertDialogHeader>
 *       <AlertDialogTitle>Delete item?</DialogTitle>
 *     </AlertDialogHeader>
 *     <AlertDialogFooter>
 *       <AlertDialogCancel />
 *       <AlertDialogAction>Delete item</AlertDialogAction>
 *     </AlertDialogFooter>
 *   </AlertDialogContent>
 * </AlertDialog>
 * ```
 */
export function AlertDialog({ open, defaultOpen, onOpenChange, radialScrim, ...props }: AlertDialogProps) {
  const { radialScrim: providerRadialScrim } = useMonolith();
  const effectiveRadialScrim = radialScrim ?? providerRadialScrim;
  const scrimController = useScrimOriginController(effectiveRadialScrim);
  const scrimContextValue = useMemo<ModalScrimContextValue>(
    () => ({ radialScrim, controller: scrimController }),
    [radialScrim, scrimController],
  );
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen ?? false);
  const isOpen = open ?? uncontrolledOpen;
  const stack = useOverlayStackLayer(isOpen, 'modal');
  const runtimeContextValue = useModalRuntimeContextValue();
  // An alert dialog has no non-modal mode: it always owns the document while it is open.
  const layer = useMemo<ModalLayerState>(
    () => ({
      open: isOpen,
      modal: true,
      trapFocus: true,
      stackTier: stack.tier,
      stackOffset: stack.offset,
      depth: stack.depth,
      zIndex: stack.zIndex,
      popupZIndex: stack.popupZIndex,
    }),
    [isOpen, stack],
  );
  const handleOpenChange = useCallback<NonNullable<AlertDialogProps['onOpenChange']>>(
    (next, eventDetails) => {
      if (processModalOpenChangeGuards(next, eventDetails, runtimeContextValue)) {
        return;
      }
      onOpenChange?.(next, eventDetails);
      if (open === undefined && !isBaseUIChangeCanceled(eventDetails)) {
        setUncontrolledOpen(next);
      }
    },
    [open, onOpenChange, runtimeContextValue],
  );

  return (
    <ModalRuntimeContext.Provider value={runtimeContextValue}>
      <ModalScrimContext.Provider value={scrimContextValue}>
        <ModalLayerContext.Provider value={layer}>
          <BaseAlertDialog.Root
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={handleOpenChange}
            {...props}
          />
        </ModalLayerContext.Provider>
      </ModalScrimContext.Provider>
    </ModalRuntimeContext.Provider>
  );
}

export interface AlertDialogTriggerProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Trigger> {}

/**
 * Opens its parent `AlertDialog`. Pass custom trigger controls via Base UI's `render` prop
 * (`render={<Button variant="destructive">Delete</Button>}`).
 */
export function AlertDialogTrigger({ className, ...props }: AlertDialogTriggerProps) {
  return (
    <BaseAlertDialog.Trigger
      data-slot="alert-dialog-trigger"
      className={mergeClassNameProp('monolith-focusable', className)}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `AlertDialogContent` already mounts inside its own
 * `Portal` and `MonolithPortalScope`; do not wrap `AlertDialogContent` with `AlertDialogPortal`.
 */
export const AlertDialogPortal = BaseAlertDialog.Portal;

export interface AlertDialogBackdropProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Backdrop> {
  /** Overrides `AlertDialog` and `MonolithProvider`'s `radialScrim` setting for this backdrop. */
  radialScrim?: boolean;
}

/**
 * Low-level `Backdrop` escape hatch. `AlertDialogContent` already renders `AlertDialogBackdrop`
 * internally — only mount directly for custom unstyled modal compositions.
 */
export function AlertDialogBackdrop({ className, style, radialScrim, ...props }: AlertDialogBackdropProps) {
  const { radialScrim: providerRadialScrim } = useMonolith();
  const layer = useModalLayerState();
  const scrimCtx = useContext(ModalScrimContext);
  const resolvedRadialScrim = radialScrim ?? scrimCtx?.radialScrim ?? providerRadialScrim;
  const controller = scrimCtx?.controller;
  const setBackdropRef = useCallback(
    (node: HTMLDivElement | null) => {
      controller?.registerBackdrop(resolvedRadialScrim ? node : null);
    },
    [controller, resolvedRadialScrim],
  );

  return (
    <BaseAlertDialog.Backdrop
      data-slot="alert-dialog-backdrop"
      style={mergeBackdropStyle(style, layer.zIndex ?? zLayer('modal'), { radialScrim: resolvedRadialScrim })}
      className={mergeClassNameProp(
        cn(
          'fixed inset-0 z-[var(--z-modal)] opacity-85',
          'transition-opacity duration-[var(--dur-lg)] ease-[var(--ease-c2)]',
          'data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:pointer-events-none',
        ),
        className,
      )}
      {...props}
      ref={setBackdropRef}
    />
  );
}

export interface AlertDialogContentProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Popup> {
  destructive?: boolean;
  children?: ReactNode;
}

/**
 * Self-contained alert dialog panel. Bundles `Portal`, `MonolithPortalScope`, `AlertDialogBackdrop`,
 * `ConcentricReset`, safe default focus placement, and scrim-dismiss protection internally.
 */
export function AlertDialogContent({
  destructive = true,
  dir,
  className,
  style,
  children,
  onPointerDown,
  onMouseDown,
  onClick,
  onPointerCancel,
  onFocus,
  finalFocus: finalFocusProp,
  ...props
}: AlertDialogContentProps) {
  const { density } = useMonolith();
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const layer = useModalLayerState();
  const runtimeCtx = useContext(ModalRuntimeContext);
  const scrimCtx = useContext(ModalScrimContext);
  const scrimController = scrimCtx?.controller;
  const openerSnapshotRef = runtimeCtx?.openerSnapshotRef ?? null;
  const { surfaceClass } = useFrostedSurface({ primary: layer.open });
  const popupNodeRef = useRef<HTMLDivElement | null>(null);
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    null,
    density === 'dense' ? 160 : 200,
    0,
    { standalone: true },
  );
  const paddingPx = getSafePadding(radius).block;

  // Same contract as the dialog: the canvas is held still and the page behind is closed to
  // assistive tech; Base UI still owns the safe, least-destructive first focus.
  const layerActive = layer.open && layer.modal;
  useModalScrollLock(layerActive);
  useModalBackgroundInert(layerActive);
  useModalFocusTrap(layerActive, popupNodeRef);
  const transientHandlers = useModalTransientDismissGuard(layer.open, popupNodeRef, runtimeCtx);
  useModalOpenerFallback(
    layer.open,
    layer.modal,
    popupNodeRef,
    openerSnapshotRef,
    runtimeCtx?.openerCapturedInEventRef ?? null,
  );

  const setPopupRef = useCallback(
    (node: HTMLDivElement | null) => {
      measureRef(node);
      popupNodeRef.current = node;
      scrimController?.registerPopup(node);
    },
    [measureRef, scrimController],
  );

  const handlePopupPointerDown: AlertDialogContentProps['onPointerDown'] = (event) => {
    onPointerDown?.(event);
    transientHandlers.onPointerDown(event);
  };

  const handlePopupMouseDown: AlertDialogContentProps['onMouseDown'] = (event) => {
    onMouseDown?.(event);
    transientHandlers.onMouseDown(event);
  };

  const handlePopupClick: AlertDialogContentProps['onClick'] = (event) => {
    onClick?.(event);
    transientHandlers.onClick(event);
  };

  const handlePopupPointerCancel: AlertDialogContentProps['onPointerCancel'] = (event) => {
    onPointerCancel?.(event);
    transientHandlers.onPointerCancel(event);
  };

  const handlePopupFocus: AlertDialogContentProps['onFocus'] = (event) => {
    onFocus?.(event);
    transientHandlers.onFocus(event);
  };

  const layerZIndex = layer.zIndex ?? zLayer('modal');

  return (
    <>
      {dirAnchor}
      <BaseAlertDialog.Portal>
        <MonolithPortalScope dir={portalDir}>
          <AlertDialogBackdrop />
          <BaseAlertDialog.Viewport
            style={{ zIndex: layerZIndex }}
            className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center overflow-y-auto p-[var(--space-loose)]"
          >
            <BaseAlertDialog.Popup
              data-slot="alert-dialog-content"
              aria-modal="true"
              initialFocus={() => focusFirstInteractive(popupNodeRef.current)}
              finalFocus={resolveModalFinalFocus(finalFocusProp, openerSnapshotRef)}
              {...props}
              onPointerDown={handlePopupPointerDown}
              onMouseDown={handlePopupMouseDown}
              onClick={handlePopupClick}
              onPointerCancel={handlePopupPointerCancel}
              onFocus={handlePopupFocus}
              ref={setPopupRef}
              style={mergeRadiusStyle(radius, style, { '--monolith-popup-pad': `${paddingPx}px` } as CSSProperties)}
              data-destructive={destructive ? 'true' : undefined}
              className={mergeClassNameProp(
                cn(
                  'monolith-shape [--glass-elevation:var(--shadow-4)] relative w-full max-w-[var(--panel-dialog-sm)] max-h-[calc(100vh-2*var(--space-loose))] overflow-y-auto font-[family-name:var(--font-sans)]',
                  surfaceClass,
                  destructive && 'border-[var(--status-danger-border)]',
                  'monolith-modal-motion',
                  'monolith-popup-pad',
                ),
                className,
              )}
            >
              <FrostedPrimaryBoundary>
                <ConcentricReset>{children}</ConcentricReset>
              </FrostedPrimaryBoundary>
            </BaseAlertDialog.Popup>
          </BaseAlertDialog.Viewport>
        </MonolithPortalScope>
      </BaseAlertDialog.Portal>
    </>
  );
}

export interface AlertDialogHeaderProps extends ComponentPropsWithoutRef<'div'> {
  showWarningIcon?: boolean;
}

export function AlertDialogHeader({
  showWarningIcon = false,
  className,
  children,
  ...props
}: AlertDialogHeaderProps) {
  const { density } = useMonolith();
  const iconSize = CONTROL_HEIGHTS[density].sm;
  const iconRadius = useConcentricRadius(iconSize);

  return (
    <div
      data-slot="alert-dialog-header"
      className={cn(
        'flex items-start',
        density === 'dense' ? 'gap-[var(--space-sibling)] mb-[var(--space-sibling)]' : 'gap-[var(--space-loose)] mb-[var(--space-block)]',
        className,
      )}
      {...props}
    >
      {showWarningIcon && (
        <span
          style={{ '--r': `${iconRadius.toFixed(2)}px` } as CSSProperties}
          className={cn(
            'monolith-shape inline-flex shrink-0 items-center justify-center',
            'bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
            'h-[var(--ctrl-sm)] w-[var(--ctrl-sm)]',
          )}
          aria-hidden="true"
        >
          <AlertTriangle size={density === 'dense' ? 15 : 20} />
        </span>
      )}
      <div className={cn('flex flex-col', density === 'dense' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-micro)]')}>
        {children}
      </div>
    </div>
  );
}

export interface AlertDialogTitleProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Title> {}

export function AlertDialogTitle({ className, style, ...props }: AlertDialogTitleProps) {
  const flow = flowingTextStyle('calc(var(--type-base-px) * var(--type-ratio))');
  return (
    <BaseAlertDialog.Title
      data-slot="alert-dialog-title"
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      className={mergeClassNameProp(
        'font-[family-name:var(--font-display)] font-semibold text-[var(--ink-primary)]',
        className,
      )}
      {...props}
    />
  );
}

export interface AlertDialogDescriptionProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Description> {}

export function AlertDialogDescription({ className, style, ...props }: AlertDialogDescriptionProps) {
  const flow = flowingTextStyle('var(--type-base-px)');
  return (
    <BaseAlertDialog.Description
      data-slot="alert-dialog-description"
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      className={mergeClassNameProp(
        'font-[family-name:var(--font-sans)] text-[var(--ink-secondary)]',
        className,
      )}
      {...props}
    />
  );
}

export interface AlertDialogFooterProps extends ComponentPropsWithoutRef<'div'> {}

export function AlertDialogFooter({ className, ...props }: AlertDialogFooterProps) {
  const { density } = useMonolith();
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        'flex flex-wrap items-center justify-end',
        density === 'dense' ? 'mt-[var(--space-loose)] gap-[var(--space-tight)]' : 'mt-[var(--space-block)] gap-[var(--space-sibling)]',
        className,
      )}
      {...props}
    />
  );
}

export interface AlertDialogCancelProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Close> {}

export function AlertDialogCancel({ className, style, render, ...props }: AlertDialogCancelProps) {
  const { density } = useMonolith();
  const height = CONTROL_HEIGHTS[density].md;
  const radius = useConcentricRadius(height);

  if (render) {
    return (
      <BaseAlertDialog.Close
        data-slot="alert-dialog-cancel"
        render={render}
        style={style}
        className={className}
        {...props}
      />
    );
  }

  return (
    <BaseAlertDialog.Close
      data-slot="alert-dialog-cancel"
      style={mergeRadiusStyle(radius, style, {
        '--ctrl-min-h': `${height}px`,
        ...interiorPaddingStyle(radius),
      } as CSSProperties)}
      className={mergeClassNameProp(
        cn(
          'monolith-shape monolith-focusable inline-flex cursor-pointer items-center justify-center font-medium',
          'min-h-[var(--ctrl-min-h)] pointer-coarse:min-h-[var(--touch-min)]',
          'bg-[var(--surface-3)] text-[var(--ink-primary)] border border-[var(--border-strong)]',
          'enabled:hover:bg-[var(--surface-3-hover)] enabled:active:bg-[var(--surface-3-active)] hover:border-[var(--border-hover)]',
          'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
          'disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed disabled:shadow-none',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    />
  );
}

export interface AlertDialogActionProps extends ComponentPropsWithoutRef<typeof BaseAlertDialog.Close> {
  variant?: 'destructive' | 'default';
}

export function AlertDialogAction({
  variant = 'destructive',
  className,
  style,
  render,
  ...props
}: AlertDialogActionProps) {
  const { density } = useMonolith();
  const height = CONTROL_HEIGHTS[density].md;
  const radius = useConcentricRadius(height);

  if (render) {
    return (
      <BaseAlertDialog.Close
        data-slot="alert-dialog-action"
        data-variant={variant}
        render={render}
        style={style}
        className={className}
        {...props}
      />
    );
  }

  return (
    <BaseAlertDialog.Close
      data-slot="alert-dialog-action"
      // The variant is the contract the focus picker reads: a destructive action must never be
      // the safe entry point, so it has to be identifiable in the DOM like a Button.
      data-variant={variant}
      style={mergeRadiusStyle(radius, style, {
        '--ctrl-min-h': `${height}px`,
        ...interiorPaddingStyle(radius),
      } as CSSProperties)}
      className={mergeClassNameProp(
        cn(
          'monolith-shape monolith-focusable inline-flex cursor-pointer items-center justify-center font-medium shadow-[var(--shadow-1)]',
          'min-h-[var(--ctrl-min-h)] pointer-coarse:min-h-[var(--touch-min)]',
          'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
          'disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed disabled:shadow-none',
          variant === 'destructive'
            ? 'bg-[var(--status-danger)] text-[var(--on-danger)] enabled:hover:bg-[var(--danger-hover)] enabled:active:bg-[var(--danger-active)]'
            : 'bg-[var(--accent)] text-[var(--on-accent)] enabled:hover:bg-[var(--accent-hover)] enabled:active:bg-[var(--accent-active)]',
          controlType[density].primary,
        ),
        className,
      )}
      {...props}
    />
  );
}
