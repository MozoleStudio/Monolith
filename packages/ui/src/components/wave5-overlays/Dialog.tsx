import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import {
  CONTROL_HEIGHTS,
  concentricShellPadding,
  cornerRadius,
} from '@mozole/monolith-core';
import { X } from 'lucide-react';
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
import { flowingTextStyle } from '../../utils/typography.ts';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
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

export type DialogSize = 'sm' | 'md' | 'lg' | 'full';

const DIALOG_SIZE_CLASSES: Record<DialogSize, string> = {
  sm: 'max-w-[var(--panel-dialog-sm)]',
  md: 'max-w-[var(--panel-dialog-md)]',
  lg: 'max-w-[var(--panel-dialog-lg)]',
  full: 'max-w-[calc(100vw-2*var(--space-loose))] max-h-[calc(100vh-2*var(--space-loose))]',
};

const DIALOG_FALLBACK_SHORT_SIDE: Record<DialogSize, number> = {
  sm: 200,
  md: 240,
  lg: 320,
  full: 480,
};

export interface DialogProps extends ComponentPropsWithoutRef<typeof BaseDialog.Root> {
  /** Overrides `MonolithProvider`'s `radialScrim` setting for this dialog. */
  radialScrim?: boolean;
}

/**
 * Modal dialog root (`DialogTrigger` + `DialogContent`).
 * `DialogContent` bundles `Portal`, `Backdrop`, and focus/scroll locking internally — do not wrap
 * `DialogContent` in `DialogPortal` or render a separate `DialogBackdrop`.
 *
 * @example
 * ```tsx
 * <Dialog>
 *   <DialogTrigger render={<Button>Open</Button>} />
 *   <DialogContent>
 *     <DialogHeader>
 *       <DialogTitle>Title</DialogTitle>
 *     </DialogHeader>
 *   </DialogContent>
 * </Dialog>
 * ```
 */
export function Dialog({ open, defaultOpen, onOpenChange, modal, radialScrim, ...props }: DialogProps) {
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
  const layer = useMemo<ModalLayerState>(
    () => ({
      open: isOpen,
      modal: modal !== false && modal !== 'trap-focus',
      trapFocus: modal !== false,
      stackTier: stack.tier,
      stackOffset: stack.offset,
      depth: stack.depth,
      zIndex: stack.zIndex,
      popupZIndex: stack.popupZIndex,
    }),
    [isOpen, modal, stack],
  );
  const handleOpenChange = useCallback<NonNullable<DialogProps['onOpenChange']>>(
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
          <BaseDialog.Root
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={handleOpenChange}
            modal={modal}
            {...props}
          />
        </ModalLayerContext.Provider>
      </ModalScrimContext.Provider>
    </ModalRuntimeContext.Provider>
  );
}

export interface DialogTriggerProps extends ComponentPropsWithoutRef<typeof BaseDialog.Trigger> {}

/**
 * Opens its parent `Dialog`. Use Base UI's `render` prop to compose custom controls (such as
 * `<Button>`) without nesting `<button>` elements.
 *
 * @example
 * ```tsx
 * <DialogTrigger render={<Button variant="secondary">Edit settings</Button>} />
 * ```
 */
export function DialogTrigger({ className, ...props }: DialogTriggerProps) {
  return (
    <BaseDialog.Trigger
      data-slot="dialog-trigger"
      className={mergeClassNameProp('monolith-focusable', className)}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `DialogContent` already mounts inside its own `Portal`
 * and `MonolithPortalScope`, so do not wrap `DialogContent` with `DialogPortal`.
 */
export const DialogPortal = BaseDialog.Portal;

export interface DialogBackdropProps extends ComponentPropsWithoutRef<typeof BaseDialog.Backdrop> {
  /** Overrides `Dialog` and `MonolithProvider`'s `radialScrim` setting for this backdrop. */
  radialScrim?: boolean;
}

/**
 * Low-level `Backdrop` escape hatch. `DialogContent` already renders `DialogBackdrop`
 * internally — only mount this directly when building a custom unstyled dialog shell.
 */
export function DialogBackdrop({ className, style, radialScrim, ...props }: DialogBackdropProps) {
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
    <BaseDialog.Backdrop
      data-slot="dialog-backdrop"
      style={mergeBackdropStyle(style, layer.zIndex ?? zLayer('modal'), { radialScrim: resolvedRadialScrim })}
      className={mergeClassNameProp(
        cn(
          'fixed inset-0 z-[var(--z-modal)] opacity-80',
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

export interface DialogContentProps extends ComponentPropsWithoutRef<typeof BaseDialog.Popup> {
  size?: DialogSize;
  showClose?: boolean;
  closeLabel?: string;
  children?: ReactNode;
}

/**
 * Self-contained modal dialog surface. Renders `Portal`, `MonolithPortalScope`, `DialogBackdrop`,
 * centered `Viewport`, `ConcentricReset`, focus containment, and single-active frosted glass
 * step-down automatically — mount directly inside `<Dialog>` without wrapping in `DialogPortal`.
 */
export function DialogContent({
  size = 'md',
  showClose = true,
  closeLabel = 'Close',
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
}: DialogContentProps) {
  const { density } = useMonolith();
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const layer = useModalLayerState();
  const runtimeCtx = useContext(ModalRuntimeContext);
  const scrimCtx = useContext(ModalScrimContext);
  const scrimController = scrimCtx?.controller;
  const openerSnapshotRef = runtimeCtx?.openerSnapshotRef ?? null;
  const { surfaceClass } = useFrostedSurface({ primary: layer.open });
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    null,
    DIALOG_FALLBACK_SHORT_SIDE[size],
    0,
    { standalone: true },
  );
  const safePad = getSafePadding(radius);
  const paddingPx = safePad.block;
  const closeSize =
    density === 'dense' ? CONTROL_HEIGHTS.dense.md : CONTROL_HEIGHTS.editorial.sm;
  const closeRadius = cornerRadius(closeSize, 0, density);
  const closeInset = concentricShellPadding(radius, closeRadius, 1);

  // A modal layer holds the canvas still and closes the page behind it; a non-modal or
  // focus-trapping-only dialog leaves the document alone.
  const layerActive = layer.open && layer.modal;
  const trapActive = layer.open && (layer.trapFocus ?? layer.modal);
  useModalScrollLock(layerActive);
  useModalBackgroundInert(layerActive);

  const popupRef = useRef<HTMLDivElement | null>(null);
  useModalFocusTrap(trapActive, popupRef);
  const transientHandlers = useModalTransientDismissGuard(layer.open, popupRef, runtimeCtx);
  useModalOpenerFallback(
    layer.open,
    layer.modal,
    popupRef,
    openerSnapshotRef,
    runtimeCtx?.openerCapturedInEventRef ?? null,
  );

  const setPopupRef = useCallback(
    (node: HTMLDivElement | null) => {
      popupRef.current = node;
      measureRef(node);
      scrimController?.registerPopup(node);
    },
    [measureRef, scrimController],
  );

  const handlePopupPointerDown: DialogContentProps['onPointerDown'] = (event) => {
    onPointerDown?.(event);
    transientHandlers.onPointerDown(event);
  };

  const handlePopupMouseDown: DialogContentProps['onMouseDown'] = (event) => {
    onMouseDown?.(event);
    transientHandlers.onMouseDown(event);
  };

  const handlePopupClick: DialogContentProps['onClick'] = (event) => {
    onClick?.(event);
    transientHandlers.onClick(event);
  };

  const handlePopupPointerCancel: DialogContentProps['onPointerCancel'] = (event) => {
    onPointerCancel?.(event);
    transientHandlers.onPointerCancel(event);
  };

  const handlePopupFocus: DialogContentProps['onFocus'] = (event) => {
    onFocus?.(event);
    transientHandlers.onFocus(event);
  };

  const layerZIndex = layer.zIndex ?? zLayer('modal');

  return (
    <>
      {dirAnchor}
      <BaseDialog.Portal>
        <MonolithPortalScope dir={portalDir}>
          {layer.modal && <DialogBackdrop />}
          <BaseDialog.Viewport
            style={{ zIndex: layerZIndex }}
            className={cn(
              'fixed inset-0 z-[var(--z-modal)] flex items-center justify-center overflow-y-auto p-[var(--space-loose)]',
              !layer.modal && 'pointer-events-none',
            )}
          >
            <BaseDialog.Popup
              data-slot="dialog-content"
              aria-modal={layer.modal ? true : undefined}
              // Focus opens on the first interactive field; a layer with nothing to interact with
              // falls back to the content container itself rather than the dismiss control.
              initialFocus={() => focusFirstInteractive(popupRef.current)}
              finalFocus={resolveModalFinalFocus(finalFocusProp, openerSnapshotRef)}
              tabIndex={-1}
              {...props}
              onPointerDown={handlePopupPointerDown}
              onMouseDown={handlePopupMouseDown}
              onClick={handlePopupClick}
              onPointerCancel={handlePopupPointerCancel}
              onFocus={handlePopupFocus}
              ref={setPopupRef}
              style={mergeRadiusStyle(radius, style, { '--monolith-popup-pad': `${paddingPx}px` } as CSSProperties)}
              className={mergeClassNameProp(
                cn(
                  'monolith-shape [--glass-elevation:var(--shadow-4)] pointer-events-auto relative w-full max-h-[calc(100vh-2*var(--space-loose))] overflow-y-auto font-[family-name:var(--font-sans)]',
                  surfaceClass,
                  'monolith-modal-motion',
                  'monolith-popup-pad',
                  DIALOG_SIZE_CLASSES[size],
                ),
                className,
              )}
            >
              <FrostedPrimaryBoundary>
                <ConcentricReset>
                  {showClose && (
                    <DialogClose
                      aria-label={closeLabel}
                      style={{
                        top: `${closeInset}px`,
                        insetInlineEnd: `${closeInset}px`,
                        width: `${closeSize}px`,
                        height: `${closeSize}px`,
                        '--r': `${closeRadius.toFixed(2)}px`,
                      } as CSSProperties}
                      className={cn(
                        'monolith-shape monolith-focusable absolute inline-flex cursor-pointer items-center justify-center',
                        'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)] active:bg-[var(--surface-3-active)]',
                        'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                      )}
                    >
                      <X size={density === 'dense' ? 15 : 20} aria-hidden="true" />
                    </DialogClose>
                  )}
                  {children}
                </ConcentricReset>
              </FrostedPrimaryBoundary>
            </BaseDialog.Popup>
          </BaseDialog.Viewport>
        </MonolithPortalScope>
      </BaseDialog.Portal>
    </>
  );
}

export interface DialogHeaderProps extends ComponentPropsWithoutRef<'div'> {}

export function DialogHeader({ className, ...props }: DialogHeaderProps) {
  const { density } = useMonolith();
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        'flex flex-col pe-[var(--ctrl-sm)]',
        density === 'dense' ? 'gap-[var(--space-inline)] mb-[var(--space-sibling)]' : 'gap-[var(--space-micro)] mb-[var(--space-block)]',
        className,
      )}
      {...props}
    />
  );
}

export interface DialogTitleProps extends ComponentPropsWithoutRef<typeof BaseDialog.Title> {}

export function DialogTitle({ className, style, ...props }: DialogTitleProps) {
  const flow = flowingTextStyle('calc(var(--type-base-px) * var(--type-ratio))');
  return (
    <BaseDialog.Title
      data-slot="dialog-title"
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      className={mergeClassNameProp(
        'font-[family-name:var(--font-display)] font-semibold text-[var(--ink-primary)]',
        className,
      )}
      {...props}
    />
  );
}

export interface DialogDescriptionProps extends ComponentPropsWithoutRef<typeof BaseDialog.Description> {}

export function DialogDescription({ className, style, ...props }: DialogDescriptionProps) {
  const flow = flowingTextStyle('var(--type-base-px)');
  return (
    <BaseDialog.Description
      data-slot="dialog-description"
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      className={mergeClassNameProp(
        'font-[family-name:var(--font-sans)] text-[var(--ink-secondary)]',
        className,
      )}
      {...props}
    />
  );
}

export interface DialogFooterProps extends ComponentPropsWithoutRef<'div'> {}

export function DialogFooter({ className, ...props }: DialogFooterProps) {
  const { density } = useMonolith();
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'flex flex-wrap items-center justify-end',
        density === 'dense' ? 'mt-[var(--space-loose)] gap-[var(--space-tight)]' : 'mt-[var(--space-block)] gap-[var(--space-sibling)]',
        className,
      )}
      {...props}
    />
  );
}

export interface DialogCloseProps extends ComponentPropsWithoutRef<typeof BaseDialog.Close> {}

export function DialogClose({ className, style, render, ...props }: DialogCloseProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(
    density === 'dense' ? CONTROL_HEIGHTS.dense.md : CONTROL_HEIGHTS.editorial.sm,
  );

  if (render) {
    return (
      <BaseDialog.Close
        data-slot="dialog-close"
        render={render}
        style={style}
        className={className}
        {...props}
      />
    );
  }

  return (
    <BaseDialog.Close
      data-slot="dialog-close"
      style={mergeRadiusStyle(radius, style)}
      className={mergeClassNameProp(withHitArea('monolith-shape monolith-focusable'), className)}
      {...props}
    />
  );
}
