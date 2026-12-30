import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { M, ROW_HEIGHTS, concentricShellPadding, cornerRadius, springMass, springStep } from '@mozole/monolith-core';
import { X } from 'lucide-react';
import {
  ConcentricReset,
  FrostedPrimaryBoundary,
  MonolithPortalScope,
  getSafePadding,
  useConcentricRadius,
  useFrostedSurface,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import {
  readAnimatedOffset,
  recordDragSample,
  releaseVelocity,
  springKeyframes,
} from '../../utils/spring-settle.ts';
import type { PointerSample } from '../../utils/spring-settle.ts';
import {
  ModalLayerContext,
  ModalRuntimeContext,
  ModalScrimContext,
  computeDrawerDragOffset,
  focusFirstInteractive,
  isBaseUIChangeCanceled,
  mergeBackdropStyle,
  mergeClassNameProp,
  mergeRadiusStyle,
  processModalOpenChangeGuards,
  resolveDrawerSide,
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
import type { DrawerDragResult, DrawerSide, ModalLayerState, ModalScrimContextValue } from './helpers.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';

export { computeDrawerDragOffset };
export type { DrawerDragResult, DrawerSide };

type DrawerDirection = 'ltr' | 'rtl' | 'auto';

function detectLocalDirection(anchor: HTMLElement | null): 'ltr' | 'rtl' | undefined {
  if (!anchor || typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
    return undefined;
  }
  const dirHost = anchor.closest<HTMLElement>('[dir]');
  if (dirHost && dirHost !== document.documentElement && dirHost !== document.body) {
    return getComputedStyle(dirHost).direction === 'rtl' ? 'rtl' : 'ltr';
  }
  const anchorDir = getComputedStyle(anchor).direction;
  const rootEl = document.body ?? document.documentElement;
  const rootDir = getComputedStyle(rootEl).direction;
  if (anchorDir !== rootDir) {
    return anchorDir === 'rtl' ? 'rtl' : 'ltr';
  }
  return undefined;
}

interface DrawerContextValue {
  requestClose: () => void;
  inheritedDir?: DrawerDirection;
}

const DrawerContext = createContext<DrawerContextValue>({
  requestClose: () => {},
});

interface DrawerSurfaceContextValue {
  side: DrawerSide;
  draggable: boolean;
}

const DrawerSurfaceContext = createContext<DrawerSurfaceContextValue>({
  side: 'right',
  draggable: true,
});

export interface DrawerProps extends ComponentPropsWithoutRef<typeof BaseDialog.Root> {
  dir?: DrawerDirection;
  /** Overrides `MonolithProvider`'s `radialScrim` setting for this drawer. */
  radialScrim?: boolean;
}

/**
 * Edge-sliding modal or non-modal sheet (`DrawerTrigger` + `DrawerContent`).
 * `DrawerContent` bundles `Portal` and `Backdrop` internally — do not wrap it in `DrawerPortal`.
 *
 * @example
 * ```tsx
 * <Drawer>
 *   <DrawerTrigger render={<Button>Open</Button>} />
 *   <DrawerContent side="right">
 *     <DrawerHeader>
 *       <DrawerTitle>Details</DrawerTitle>
 *     </DrawerHeader>
 *   </DrawerContent>
 * </Drawer>
 * ```
 */
export function Drawer({ open, defaultOpen, onOpenChange, actionsRef, dir, modal, radialScrim, ...props }: DrawerProps) {
  const { radialScrim: providerRadialScrim } = useMonolith();
  const effectiveRadialScrim = radialScrim ?? providerRadialScrim;
  const scrimController = useScrimOriginController(effectiveRadialScrim);
  const scrimContextValue = useMemo<ModalScrimContextValue>(
    () => ({ radialScrim, controller: scrimController }),
    [radialScrim, scrimController],
  );
  const internalActionsRef = useRef<{ unmount: () => void; close: () => void } | null>(null);
  const resolvedActionsRef = actionsRef ?? internalActionsRef;
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen ?? false);
  const [localDir, setLocalDir] = useState<'ltr' | 'rtl' | undefined>(undefined);
  const isControlled = open !== undefined;
  const currentOpen = isControlled ? open : uncontrolledOpen;
  const stack = useOverlayStackLayer(currentOpen, 'drawer');
  const runtimeContextValue = useModalRuntimeContextValue();
  const layer = useMemo<ModalLayerState>(
    () => ({
      open: currentOpen,
      modal: modal !== false && modal !== 'trap-focus',
      trapFocus: modal !== false,
      stackTier: stack.tier,
      stackOffset: stack.offset,
      depth: stack.depth,
      zIndex: stack.zIndex,
      popupZIndex: stack.popupZIndex,
    }),
    [currentOpen, modal, stack],
  );

  useIsoLayoutEffect(() => {
    if (dir !== undefined) {
      setLocalDir(undefined);
      return;
    }
    const anchor = anchorRef.current;
    if (!anchor || typeof document === 'undefined') return;
    const syncDir = () => {
      setLocalDir(detectLocalDirection(anchor));
    };
    syncDir();
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(syncDir);
    let node: HTMLElement | null = anchor.parentElement;
    while (node) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ['dir', 'style', 'class'],
      });
      node = node.parentElement;
    }
    return () => observer.disconnect();
  }, [dir]);

  const handleOpenChange: NonNullable<DrawerProps['onOpenChange']> = (nextOpen, eventDetails) => {
    if (processModalOpenChangeGuards(nextOpen, eventDetails, runtimeContextValue)) {
      return;
    }
    onOpenChange?.(nextOpen, eventDetails);
    if (!isControlled && !isBaseUIChangeCanceled(eventDetails)) {
      setUncontrolledOpen(nextOpen);
    }
  };

  const requestClose = useCallback(() => {
    if (resolvedActionsRef.current?.close) {
      resolvedActionsRef.current.close();
      return;
    }
    if (!isControlled) {
      setUncontrolledOpen(false);
    }
  }, [isControlled, resolvedActionsRef]);

  const inheritedDir = dir ?? localDir;
  const contextValue = useMemo<DrawerContextValue>(
    () => ({ requestClose, inheritedDir }),
    [requestClose, inheritedDir],
  );

  return (
    <ModalRuntimeContext.Provider value={runtimeContextValue}>
      <ModalScrimContext.Provider value={scrimContextValue}>
        <ModalLayerContext.Provider value={layer}>
          <DrawerContext.Provider value={contextValue}>
            <span ref={anchorRef} hidden aria-hidden="true" />
            <BaseDialog.Root
              open={currentOpen}
              onOpenChange={handleOpenChange}
              actionsRef={resolvedActionsRef}
              modal={modal}
              {...props}
            />
          </DrawerContext.Provider>
        </ModalLayerContext.Provider>
      </ModalScrimContext.Provider>
    </ModalRuntimeContext.Provider>
  );
}

export interface DrawerTriggerProps extends ComponentPropsWithoutRef<typeof BaseDialog.Trigger> {}

/**
 * Opens its parent `Drawer`. Pass custom triggers via Base UI's `render` prop
 * (`render={<Button>Open</Button>}`).
 */
export function DrawerTrigger({ className, ...props }: DrawerTriggerProps) {
  return (
    <BaseDialog.Trigger
      data-slot="drawer-trigger"
      className={mergeClassNameProp('monolith-focusable', className)}
      {...props}
    />
  );
}

/**
 * Low-level Base UI `Portal` escape hatch. `DrawerContent` already mounts inside its own `Portal`
 * and `MonolithPortalScope`; do not wrap `DrawerContent` with `DrawerPortal`.
 */
export const DrawerPortal = BaseDialog.Portal;

export interface DrawerBackdropProps extends ComponentPropsWithoutRef<typeof BaseDialog.Backdrop> {
  /** Overrides `Drawer` and `MonolithProvider`'s `radialScrim` setting for this backdrop. */
  radialScrim?: boolean;
}

/**
 * Low-level `Backdrop` escape hatch. `DrawerContent` already renders `DrawerBackdrop` internally
 * when `modal` is enabled.
 */
export function DrawerBackdrop({ className, style, radialScrim, ...props }: DrawerBackdropProps) {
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
      data-slot="drawer-backdrop"
      style={mergeBackdropStyle(style, layer.zIndex ?? zLayer('drawer'), { radialScrim: resolvedRadialScrim })}
      className={mergeClassNameProp(
        cn(
          'fixed inset-0 z-[var(--z-drawer)] opacity-70',
          'transition-opacity duration-[var(--dur-md)] ease-[var(--ease-c2)]',
          'data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:pointer-events-none',
        ),
        className,
      )}
      {...props}
      ref={setBackdropRef}
    />
  );
}

const SIDE_LAYOUT: Record<'editorial' | 'dense', Record<DrawerSide, string>> = {
  editorial: {
    right: 'inset-y-[var(--space-loose)] end-[var(--space-loose)] w-[min(var(--panel-drawer),calc(100vw-2*var(--space-loose)))]',
    left: 'inset-y-[var(--space-loose)] start-[var(--space-loose)] w-[min(var(--panel-drawer),calc(100vw-2*var(--space-loose)))]',
    bottom: 'inset-x-[var(--space-loose)] bottom-[var(--space-loose)] max-h-[calc(100vh-2*var(--space-loose))]',
    top: 'inset-x-[var(--space-loose)] top-[var(--space-loose)] max-h-[calc(100vh-2*var(--space-loose))]',
  },
  dense: {
    right: 'inset-y-[var(--space-sibling)] end-[var(--space-sibling)] w-[min(var(--panel-drawer),calc(100vw-2*var(--space-sibling)))]',
    left: 'inset-y-[var(--space-sibling)] start-[var(--space-sibling)] w-[min(var(--panel-drawer),calc(100vw-2*var(--space-sibling)))]',
    bottom: 'inset-x-[var(--space-sibling)] bottom-[var(--space-sibling)] max-h-[calc(100vh-2*var(--space-sibling))]',
    top: 'inset-x-[var(--space-sibling)] top-[var(--space-sibling)] max-h-[calc(100vh-2*var(--space-sibling))]',
  },
};

const SIDE_TRANSITION: Record<DrawerSide, string> = {
  right: 'data-[starting-style]:translate-x-[calc(100%+var(--space-loose))] data-[ending-style]:translate-x-[calc(100%+var(--space-loose))] rtl:data-[starting-style]:-translate-x-[calc(100%+var(--space-loose))] rtl:data-[ending-style]:-translate-x-[calc(100%+var(--space-loose))]',
  left: 'data-[starting-style]:-translate-x-[calc(100%+var(--space-loose))] data-[ending-style]:-translate-x-[calc(100%+var(--space-loose))] rtl:data-[starting-style]:translate-x-[calc(100%+var(--space-loose))] rtl:data-[ending-style]:translate-x-[calc(100%+var(--space-loose))]',
  bottom: 'data-[starting-style]:translate-y-[calc(100%+var(--space-loose))] data-[ending-style]:translate-y-[calc(100%+var(--space-loose))]',
  top: 'data-[starting-style]:-translate-y-[calc(100%+var(--space-loose))] data-[ending-style]:-translate-y-[calc(100%+var(--space-loose))]',
};

/** Settle animation handle, so a grab mid-settle can suspend the spring instead of racing it. */
const SETTLE_ANIMATION_ID = 'monolith-spring-settle';

function isScrolledAlongDragAxis(
  target: HTMLElement | null,
  root: HTMLElement,
  isHorizontal: boolean,
  effectiveSide: DrawerSide,
): boolean {
  const isOverflowScrollable = (overflow: string) =>
    overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';
  const checkStartSide = effectiveSide === (isHorizontal ? 'right' : 'bottom');
  const checkEndSide = effectiveSide === (isHorizontal ? 'left' : 'top');

  // Walk scrollable descendants along the drag axis so scrolling an inner list never drags the sheet.
  let scrollAncestor: HTMLElement | null = target;
  while (scrollAncestor && scrollAncestor !== root) {
    const cs = typeof getComputedStyle === 'function' ? getComputedStyle(scrollAncestor) : null;
    const overflow = isHorizontal ? (cs?.overflowX ?? '') : (cs?.overflowY ?? '');
    const scrollPos = isHorizontal ? scrollAncestor.scrollLeft : scrollAncestor.scrollTop;
    const clientSize = isHorizontal ? scrollAncestor.clientWidth : scrollAncestor.clientHeight;
    const scrollSize = isHorizontal ? scrollAncestor.scrollWidth : scrollAncestor.scrollHeight;
    if (isOverflowScrollable(overflow) && scrollSize > clientSize + 1) {
      if (checkStartSide && scrollPos > 0) return true;
      if (checkEndSide && scrollPos + clientSize < scrollSize - 1) return true;
    }
    scrollAncestor = scrollAncestor.parentElement;
  }

  // Prevent drag-to-dismiss while vertical sheet content itself is scrolled.
  if (!isHorizontal) {
    if (effectiveSide === 'bottom' && root.scrollTop > 0) return true;
    if (
      effectiveSide === 'top' &&
      root.scrollHeight > root.clientHeight + 1 &&
      root.scrollTop + root.clientHeight < root.scrollHeight - 1
    ) {
      return true;
    }
  }
  return false;
}

function hasVerticalScrollableArea(container: HTMLElement): boolean {
  const isScrollableY = (el: HTMLElement): boolean => {
    const cs = getComputedStyle(el);
    const overflowY = cs.overflowY;
    return (
      (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') &&
      el.scrollHeight > el.clientHeight + 1
    );
  };
  if (isScrollableY(container)) return true;
  for (const child of container.querySelectorAll<HTMLElement>('*')) {
    if (isScrollableY(child)) return true;
  }
  return false;
}

function resolveTotalDragDisplacement(
  baseOffset: number,
  delta: number,
  side: DrawerSide,
): number {
  if (baseOffset === 0) return delta;
  const dismissSign = side === 'right' || side === 'bottom' ? 1 : -1;
  const directionalBase = baseOffset * dismissSign;
  if (directionalBase >= 0) {
    return baseOffset + delta;
  }
  // Invert hyperbolic rubber-band when grabbing mid-overscroll rebound so delta = 0 keeps baseOffset.
  const reach = 2 * M;
  const absBase = Math.min(Math.abs(directionalBase), reach - 0.5);
  const rawBase = -((reach * absBase) / (reach - absBase)) * dismissSign;
  return rawBase + delta;
}
export interface DrawerContentProps extends ComponentPropsWithoutRef<typeof BaseDialog.Popup> {
  side?: DrawerSide;
  draggable?: boolean;
  dismissThresholdPx?: number;
  showClose?: boolean;
  closeLabel?: string;
  children?: ReactNode;
}

/**
 * Self-contained edge sheet. Renders `Portal`, `MonolithPortalScope`, `DrawerBackdrop`,
 * rubber-band drag dismissal, and `ConcentricReset` internally — mount directly inside `<Drawer>`.
 */
export function DrawerContent({
  side = 'right',
  draggable = true,
  dismissThresholdPx = M * 1.5,
  showClose = true,
  closeLabel = 'Close drawer',
  dir,
  className,
  style,
  children,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onMouseDown,
  onClick,
  onFocus,
  finalFocus: finalFocusProp,
  ...props
}: DrawerContentProps) {
  const { density } = useMonolith();
  const { requestClose, inheritedDir } = useContext(DrawerContext);
  const runtimeCtx = useContext(ModalRuntimeContext);
  const scrimCtx = useContext(ModalScrimContext);
  const scrimController = scrimCtx?.controller;
  const openerSnapshotRef = runtimeCtx?.openerSnapshotRef ?? null;
  const layer = useModalLayerState();
  useIsoLayoutEffect(() => {
    scrimController?.setSide(side);
  }, [scrimController, side]);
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
  const rawDir = dir ?? inheritedDir;
  const resolvedDir: 'ltr' | 'rtl' | undefined =
    rawDir === 'ltr' || rawDir === 'rtl' ? rawDir : undefined;
  const prefersReducedMotion = useReducedMotion();
  const fallbackShortSide = side === 'bottom' || side === 'top' ? 360 : 420;
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    null,
    fallbackShortSide,
    0,
    { standalone: true },
  );
  const setPopupRef = useCallback(
    (node: HTMLDivElement | null) => {
      popupRef.current = node;
      measureRef(node);
      scrimController?.setSide(side);
      scrimController?.registerPopup(node);
    },
    [measureRef, scrimController, side],
  );
  const pad = getSafePadding(radius);
  const closeSize = ROW_HEIGHTS[density];
  const closeRadius = cornerRadius(closeSize, 0, density);
  const closeInset = concentricShellPadding(radius, closeRadius, 1);
  const handleRadius = cornerRadius(4, 0, density);

  const dragStartRef = useRef<number | null>(null);
  const dragCrossRef = useRef<number | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const dragCommittedRef = useRef(false);
  const dragSamplesRef = useRef<PointerSample[]>([]);
  // A grab during a settle adopts the offset the spring had reached, so the surface stays where the
  // eye left it instead of snapping back to rest before it follows the pointer.
  const dragBaseRef = useRef(0);
  const settleRef = useRef<Animation | null>(null);
  // The live offset is written straight to the slab's inline transform on every pointermove;
  // mirroring it in state would re-render the popup per event at high pointer rates.
  const dragOffsetRef = useRef(0);
  // The RTL-resolved side is read once when the gesture arms; re-resolving it per pointermove
  // would force a getComputedStyle recalc on every event.
  const dragSideRef = useRef<DrawerSide | null>(null);
  const dismissingRef = useRef(false);
  const awaitingCloseRef = useRef(false);
  const closeCheckRafRef = useRef(0);
  const dismissalStyleRef = useRef<{
    transition: string;
    transitionPriority: string;
    translate: string;
    translatePriority: string;
  } | null>(null);
  const dismissMetaRef = useRef<{
    from: number;
    to: number;
    v0: number;
    mass: number;
    axis: 'x' | 'y';
  } | null>(null);
  const layerOpenRef = useRef(layer.open);
  layerOpenRef.current = layer.open;
  const [isDragging, setIsDragging] = useState(false);
  const [prevOpenForDrag, setPrevOpenForDrag] = useState(layer.open);
  if (prevOpenForDrag !== layer.open) {
    setPrevOpenForDrag(layer.open);
    if (!layer.open && isDragging) {
      setIsDragging(false);
    }
  }
  const [hasVerticalScroll, setHasVerticalScroll] = useState(true);

  const resolveEffectiveSide = (element: HTMLElement): DrawerSide => {
    const direction =
      typeof getComputedStyle === 'function' && getComputedStyle(element).direction === 'rtl'
        ? 'rtl'
        : 'ltr';
    return resolveDrawerSide(side, direction);
  };

  const isHorizontal = side === 'left' || side === 'right';
  const DRAG_ACTIVATION_PX = M / 15;

  type PopupPointerEvent = Parameters<NonNullable<DrawerContentProps['onPointerDown']>>[0];

  /**
   * Settles the slab on Engine 1 of `docs/03-physics/motion-and-kinematics.md`.
   *
   * The frames come from the shared solver, so the pointer velocity `v0` bends the trajectory
   * instead of being reset the way a `transition-…` resets it, and the animation is played
   * `linear` — the curve is already in the frames. The mass is the slab's own footprint through
   * the bounded cube-root area law, so a taller sheet settles with heavier authority. Reduced
   * motion never runs the spring: the release commits as an instant state change.
   */
  const restoreDismissalStyles = useCallback((slab: HTMLElement | null) => {
    const saved = dismissalStyleRef.current;
    if (!saved) return;
    if (slab) {
      if (saved.transition) slab.style.setProperty('transition', saved.transition, saved.transitionPriority);
      else slab.style.removeProperty('transition');
      if (saved.translate) slab.style.setProperty('translate', saved.translate, saved.translatePriority);
      else slab.style.removeProperty('translate');
    }
    dismissalStyleRef.current = null;
  }, []);

  const startSettle = useCallback((slab: HTMLElement | null, from: number, v0: number) => {
    if (
      !slab ||
      (Math.abs(from) < 0.01 && Math.abs(v0) < 0.5) ||
      prefersReducedMotion ||
      typeof slab.animate !== 'function'
    ) {
      return;
    }

    const rect = slab.getBoundingClientRect();
    const plan = springKeyframes({
      from,
      to: 0,
      v0,
      mass: springMass(rect.width * rect.height),
      axis: isHorizontal ? 'x' : 'y',
    });
    const animation = slab.animate(plan.keyframes, {
      duration: plan.durationMs,
      easing: 'linear',
      fill: 'forwards',
    });
    animation.id = SETTLE_ANIMATION_ID;
    settleRef.current = animation;
    animation.addEventListener('finish', () => {
      if (settleRef.current !== animation) return;
      settleRef.current = null;
      try {
        // Hand the position back to the style so nothing is left holding the surface off-target.
        animation.cancel();
      } catch {
        // The popup may have unmounted while the spring was running.
      }
    });
  }, [isHorizontal, prefersReducedMotion]);

  /**
   * Dismisses from the visible release offset with Engine 1 aimed at the closed edge. The close
   * request runs with the animation so Base UI keeps the popup mounted until the spring lands;
   * the inline `translate`/`transition` suppression prevents the CSS exit from running a second
   * translation alongside the WAAPI spring.
   */
  const startDismissSettle = (
    slab: HTMLElement | null,
    from: number,
    v0: number,
    effectiveSide: DrawerSide,
  ): boolean => {
    if (!slab || prefersReducedMotion || typeof slab.animate !== 'function') return false;
    const rect = slab.getBoundingClientRect();
    const sign = effectiveSide === 'right' || effectiveSide === 'bottom' ? 1 : -1;
    let to: number;
    if (isHorizontal) {
      to =
        effectiveSide === 'right'
          ? from + Math.max(0, window.innerWidth - rect.left)
          : from - Math.max(0, rect.right);
    } else {
      to =
        effectiveSide === 'bottom'
          ? from + Math.max(0, window.innerHeight - rect.top)
          : from - Math.max(0, rect.bottom);
    }
    const fallback = (isHorizontal ? rect.width : rect.height) + 2 * M;
    if (!Number.isFinite(to) || (to - from) * sign <= 0.5) {
      to = from + sign * fallback;
    }
    const mass = springMass(rect.width * rect.height);
    const axis: 'x' | 'y' = isHorizontal ? 'x' : 'y';
    const plan = springKeyframes({ from, to, v0, mass, axis });
    dismissingRef.current = true;
    awaitingCloseRef.current = true;
    if (!dismissalStyleRef.current) {
      dismissalStyleRef.current = {
        transition: slab.style.getPropertyValue('transition'),
        transitionPriority: slab.style.getPropertyPriority('transition'),
        translate: slab.style.getPropertyValue('translate'),
        translatePriority: slab.style.getPropertyPriority('translate'),
      };
    }
    slab.style.setProperty('transition', 'none');
    slab.style.setProperty('translate', 'none');
    const animation = slab.animate(plan.keyframes, {
      duration: plan.durationMs,
      easing: 'linear',
      fill: 'forwards',
    });
    animation.id = SETTLE_ANIMATION_ID;
    settleRef.current = animation;
    dismissMetaRef.current = { from, to, v0, mass, axis };
    return true;
  };

  const settleBackFromDismissal = useCallback((slab: HTMLElement | null) => {
    const active = settleRef.current;
    const meta = dismissMetaRef.current;
    const axis = isHorizontal ? 'x' : 'y';
    const live = slab ? readAnimatedOffset(slab, axis) : 0;
    let liveV = 0;
    if (active && meta && !prefersReducedMotion) {
      const elapsedMs = typeof active.currentTime === 'number' ? Math.max(0, active.currentTime) : 0;
      liveV = springStep({ x: meta.from, v: meta.v0 }, meta.to, { mass: meta.mass }, elapsedMs).v;
    }
    settleRef.current = null;
    dismissMetaRef.current = null;
    dismissingRef.current = false;
    awaitingCloseRef.current = false;
    if (closeCheckRafRef.current) {
      window.cancelAnimationFrame(closeCheckRafRef.current);
      closeCheckRafRef.current = 0;
    }
    if (active) {
      try {
        active.cancel();
      } catch {
        // The popup may already have been unmounted.
      }
    }
    if (slab) {
      restoreDismissalStyles(slab);
      slab.style.removeProperty('transform');
      if (!prefersReducedMotion && (Math.abs(live) > 0.5 || Math.abs(liveV) > 0.5)) {
        startSettle(slab, live, liveV);
      }
    } else {
      dismissalStyleRef.current = null;
    }
  }, [isHorizontal, prefersReducedMotion, restoreDismissalStyles, startSettle]);

  // A reduced-motion preference can arrive while the spring is still flying. The document asks for
  // an immediate state change, so the running animation is finished on the spot instead of being
  // left to play out its sampled curve.
  useEffect(() => {
    if (!prefersReducedMotion) return;
    const animation = settleRef.current;
    if (!animation) return;
    try {
      animation.finish();
    } catch {
      // The popup may already have been unmounted.
    }
  }, [prefersReducedMotion]);

  // A preference flip mid-gesture drops the captured offset before paint: reduced motion never
  // shows slab displacement, and the inline transform is no longer cleared by a re-render now
  // that the offset lives outside state.
  useIsoLayoutEffect(() => {
    if (!prefersReducedMotion || dragOffsetRef.current === 0) return;
    dragOffsetRef.current = 0;
    popupRef.current?.style.removeProperty('transform');
  }, [prefersReducedMotion]);

  // Cancel any in-flight WAAPI spring and clear residual drag state when the drawer closes or unmounts.
  // A drag-dismissal spring keeps its final frame and suppressed CSS exit until Base UI unmounts.
  const resetDragAndSettle = useCallback((force = false) => {
    const preserveDismissal = !force && dismissingRef.current;
    if (!preserveDismissal) {
      const activeSettle = settleRef.current;
      if (activeSettle) {
        settleRef.current = null;
        try {
          activeSettle.cancel();
        } catch {
          // The popup may already have been collected with the portal.
        }
      }
      if (closeCheckRafRef.current) {
        window.cancelAnimationFrame(closeCheckRafRef.current);
        closeCheckRafRef.current = 0;
      }
      dismissingRef.current = false;
      awaitingCloseRef.current = false;
      dismissMetaRef.current = null;
    }
    dragStartRef.current = null;
    dragCrossRef.current = null;
    pointerIdRef.current = null;
    dragCommittedRef.current = false;
    dragSideRef.current = null;
    dragBaseRef.current = 0;
    dragSamplesRef.current = [];
    dragOffsetRef.current = 0;
    if (!preserveDismissal) {
      const popup = popupRef.current;
      restoreDismissalStyles(popup);
      if (popup) popup.style.removeProperty('transform');
    }
  }, [restoreDismissalStyles]);

  useEffect(() => {
    if (!layer.open) {
      resetDragAndSettle();
    }
  }, [layer.open, resetDragAndSettle]);

  // Reopening while a drag-dismissal spring is still closing cancels the exit and settles the
  // surface back to its open position from the visible offset and velocity.
  useIsoLayoutEffect(() => {
    if (!layer.open || !dismissingRef.current) return;
    settleBackFromDismissal(popupRef.current);
  }, [layer.open, settleBackFromDismissal]);

  useEffect(() => () => resetDragAndSettle(true), [resetDragAndSettle]);

  const verticalScrollTracked = layer.open && !isHorizontal && draggable;
  // Guard flips reset the flag in the caller; the hook owns only the measurement subscription.
  useIsoLayoutEffect(() => {
    if (!verticalScrollTracked || !popupRef.current) {
      setHasVerticalScroll(true);
    }
  }, [verticalScrollTracked]);
  useResizeSubscription(
    () => {
      const popup = popupRef.current;
      if (popup) {
        setHasVerticalScroll(hasVerticalScrollableArea(popup));
      }
    },
    { targets: [popupRef], enabled: verticalScrollTracked },
  );
  useEffect(() => {
    if (!verticalScrollTracked || typeof MutationObserver === 'undefined') return;
    const popup = popupRef.current;
    if (!popup) return;
    let rafId = 0;
    const scheduleCheck = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const currentPopup = popupRef.current;
        if (currentPopup) {
          setHasVerticalScroll(hasVerticalScrollableArea(currentPopup));
        }
      });
    };
    const observer = new MutationObserver(scheduleCheck);
    observer.observe(popup, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden', 'data-open', 'data-state'],
    });
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [verticalScrollTracked]);

  const handlePointerDown = (event: PopupPointerEvent) => {
    onPointerDown?.(event);
    transientHandlers.onPointerDown(event);
    if (
      !draggable ||
      event.button !== 0 ||
      (pointerIdRef.current !== null && event.pointerId !== pointerIdRef.current)
    ) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        'button, input, textarea, select, a, [data-no-drawer-drag], [role="scrollbar"], [data-slot="scroll-area"] [data-orientation], [data-slot="scrollbar-host"]',
      )
    ) {
      return;
    }
    const effectiveSide = resolveEffectiveSide(event.currentTarget);
    if (isScrolledAlongDragAxis(target, event.currentTarget, isHorizontal, effectiveSide)) {
      return;
    }
    dragStartRef.current = isHorizontal ? event.clientX : event.clientY;
    dragCrossRef.current = isHorizontal ? event.clientY : event.clientX;
    pointerIdRef.current = event.pointerId;
    dragCommittedRef.current = false;
    dragSamplesRef.current = [];
    dragSideRef.current = effectiveSide;
    // Settling springs suspend completely under a new grab (§ Hyperbolic Rubber-Band Overscroll).
    const settle = settleRef.current;
    if (settle) {
      settleRef.current = null;
      if (dismissingRef.current) {
        dismissingRef.current = false;
        awaitingCloseRef.current = false;
        dismissMetaRef.current = null;
        if (closeCheckRafRef.current) {
          window.cancelAnimationFrame(closeCheckRafRef.current);
          closeCheckRafRef.current = 0;
        }
        restoreDismissalStyles(event.currentTarget);
      }
      dragBaseRef.current = readAnimatedOffset(event.currentTarget, isHorizontal ? 'x' : 'y');
      if (dragBaseRef.current !== 0) {
        // Apply inline transform synchronously before canceling WAAPI so the slab never snaps to 0 for a frame.
        event.currentTarget.style.transform = isHorizontal
          ? `translate3d(${dragBaseRef.current.toFixed(1)}px, 0, 0)`
          : `translate3d(0, ${dragBaseRef.current.toFixed(1)}px, 0)`;
        dragOffsetRef.current = dragBaseRef.current;
      }
      try {
        settle.cancel();
      } catch {
        // The surface may already have been collected with the popup.
      }
    } else {
      dragBaseRef.current = 0;
    }
  };

  const handlePointerMove = (event: PopupPointerEvent) => {
    onPointerMove?.(event);
    if (dragStartRef.current === null || dragCrossRef.current === null) return;
    if (pointerIdRef.current !== null && event.pointerId !== pointerIdRef.current) return;
    const current = isHorizontal ? event.clientX : event.clientY;
    const cross = isHorizontal ? event.clientY : event.clientX;
    const delta = current - dragStartRef.current;
    const crossDelta = Math.abs(cross - dragCrossRef.current);

    if (!dragCommittedRef.current) {
      if (Math.abs(delta) <= DRAG_ACTIVATION_PX) return;
      // Cancel sheet drag when the pointer moves primarily along the orthogonal scroll axis.
      if (crossDelta > Math.abs(delta)) {
        const resumeFrom = dragBaseRef.current;
        dragStartRef.current = null;
        dragCrossRef.current = null;
        pointerIdRef.current = null;
        dragSideRef.current = null;
        dragBaseRef.current = 0;
        dragSamplesRef.current = [];
        if (resumeFrom !== 0) {
          event.currentTarget.style.removeProperty('transform');
          startSettle(event.currentTarget, resumeFrom, 0);
          dragOffsetRef.current = 0;
        }
        return;
      }
      dragCommittedRef.current = true;
      setIsDragging(true);
      try {
        if (pointerIdRef.current !== null) {
          event.currentTarget.setPointerCapture(pointerIdRef.current);
        }
      } catch {
        // Pointer capture may fail in synthetic test environments.
      }
    }

    // Reduced motion never enters the rubber-band curve: the release still dismisses past the
    // threshold, so the drawer closes as an instantaneous commit with no slab displacement.
    if (prefersReducedMotion) return;

    const effectiveSide = dragSideRef.current ?? resolveEffectiveSide(event.currentTarget);
    const totalDelta = resolveTotalDragDisplacement(dragBaseRef.current, delta, effectiveSide);
    const { offsetPx } = computeDrawerDragOffset(
      totalDelta,
      effectiveSide,
      dismissThresholdPx,
    );
    // 1:1 with the pointer: the offset already includes dragBaseRef.current.
    recordDragSample(dragSamplesRef.current, offsetPx);
    dragOffsetRef.current = offsetPx;
    event.currentTarget.style.transform = isHorizontal
      ? `translate3d(${offsetPx.toFixed(1)}px, 0, 0)`
      : `translate3d(0, ${offsetPx.toFixed(1)}px, 0)`;
  };

  const finishDrag = (event: PopupPointerEvent) => {
    if (dragStartRef.current === null) return;
    if (pointerIdRef.current !== null && event.pointerId !== pointerIdRef.current) return;
    const committed = dragCommittedRef.current;
    const current = isHorizontal ? event.clientX : event.clientY;
    const delta = current - dragStartRef.current;
    const effectiveSide = dragSideRef.current ?? resolveEffectiveSide(event.currentTarget);
    const totalDelta = resolveTotalDragDisplacement(dragBaseRef.current, delta, effectiveSide);
    const { offsetPx, shouldDismiss } = computeDrawerDragOffset(
      totalDelta,
      effectiveSide,
      dismissThresholdPx,
    );

    dragStartRef.current = null;
    dragCrossRef.current = null;
    dragSideRef.current = null;
    dragCommittedRef.current = false;

    if (pointerIdRef.current !== null && committed) {
      try {
        event.currentTarget.releasePointerCapture(pointerIdRef.current);
      } catch {
        // Ignore if capture was not set.
      }
    }
    pointerIdRef.current = null;

    if (!committed) {
      const resumeFrom = dragBaseRef.current;
      dragBaseRef.current = 0;
      dragSamplesRef.current = [];
      if (resumeFrom !== 0) {
        event.currentTarget.style.removeProperty('transform');
        startSettle(event.currentTarget, resumeFrom, 0);
        dragOffsetRef.current = 0;
      }
      return;
    }
    setIsDragging(false);

    const v0 = releaseVelocity(dragSamplesRef.current);
    dragBaseRef.current = 0;
    dragSamplesRef.current = [];

    if (shouldDismiss) {
      const slab = event.currentTarget;
      if (!prefersReducedMotion && startDismissSettle(slab, offsetPx, v0, effectiveSide)) {
        slab.style.removeProperty('transform');
        dragOffsetRef.current = 0;
        requestClose();
        if (typeof window !== 'undefined') {
          if (closeCheckRafRef.current) window.cancelAnimationFrame(closeCheckRafRef.current);
          closeCheckRafRef.current = window.requestAnimationFrame(() => {
            closeCheckRafRef.current = 0;
            if (!awaitingCloseRef.current) return;
            const target = popupRef.current;
            if (!target) return;
            // A controlled parent may have kept the drawer open: restore it instead of stranding it offscreen.
            if (layerOpenRef.current && !target.hasAttribute('data-ending-style')) {
              settleBackFromDismissal(target);
            } else {
              awaitingCloseRef.current = false;
            }
          });
        }
        return;
      }
      event.currentTarget.style.removeProperty('transform');
      dragOffsetRef.current = 0;
      requestClose();
      return;
    }

    // The spring takes over exactly where the finger let go, carrying the finger's own velocity.
    event.currentTarget.style.removeProperty('transform');
    startSettle(event.currentTarget, offsetPx, v0);
    dragOffsetRef.current = 0;
  };

  const handlePointerUp = (event: PopupPointerEvent) => {
    onPointerUp?.(event);
    finishDrag(event);
  };

  const handlePointerCancel = (event: PopupPointerEvent) => {
    onPointerCancel?.(event);
    transientHandlers.onPointerCancel(event);
    if (pointerIdRef.current !== null && event.pointerId !== pointerIdRef.current) return;
    const resumeFrom = dragOffsetRef.current !== 0 ? dragOffsetRef.current : dragBaseRef.current;
    dragStartRef.current = null;
    dragCrossRef.current = null;
    dragCommittedRef.current = false;
    pointerIdRef.current = null;
    dragSideRef.current = null;
    dragBaseRef.current = 0;
    dragSamplesRef.current = [];
    dragOffsetRef.current = 0;
    setIsDragging(false);
    event.currentTarget.style.removeProperty('transform');
    if (resumeFrom !== 0 && !prefersReducedMotion) {
      startSettle(event.currentTarget, resumeFrom, 0);
    }
  };

  const handlePopupMouseDown: DrawerContentProps['onMouseDown'] = (event) => {
    onMouseDown?.(event);
    transientHandlers.onMouseDown(event);
  };

  const handlePopupClick: DrawerContentProps['onClick'] = (event) => {
    onClick?.(event);
    transientHandlers.onClick(event);
  };

  const handlePopupFocus: DrawerContentProps['onFocus'] = (event) => {
    onFocus?.(event);
    transientHandlers.onFocus(event);
  };

  const { surfaceClass } = useFrostedSurface({ primary: layer.open });
  const layerZIndex = layer.zIndex ?? zLayer('drawer');
  const popupStyle = mergeRadiusStyle(
    radius,
    style,
    {
      '--monolith-popup-pad': `${pad.block}px`,
      zIndex: layerZIndex,
    } as CSSProperties,
  );

  const surfaceContextValue = useMemo<DrawerSurfaceContextValue>(
    () => ({ side, draggable }),
    [side, draggable],
  );

  return (
    <BaseDialog.Portal>
      <MonolithPortalScope dir={resolvedDir}>
        {layer.modal && <DrawerBackdrop />}
        <BaseDialog.Popup
          data-slot="drawer-content"
          aria-modal={layer.modal ? true : undefined}
          initialFocus={() => focusFirstInteractive(popupRef.current)}
          finalFocus={resolveModalFinalFocus(finalFocusProp, openerSnapshotRef)}
          {...props}
          ref={setPopupRef}
          style={popupStyle}
          data-side={side}
          data-dragging={isDragging ? 'true' : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onMouseDown={handlePopupMouseDown}
          onClick={handlePopupClick}
          onFocus={handlePopupFocus}
          className={mergeClassNameProp(
            cn(
              'monolith-shape [--glass-elevation:var(--shadow-3)] fixed z-[var(--z-drawer)] flex flex-col overflow-y-auto font-[family-name:var(--font-sans)]',
              draggable && (isHorizontal ? 'touch-pan-y' : !hasVerticalScroll ? 'touch-pan-x' : undefined),
              surfaceClass,
              // Entry and exit ride the m3 curve on the `translate` property. The drag transform is
              // deliberately outside this list: 1:1 while dragging, Engine 1 on release.
              'monolith-drawer-motion',
              'monolith-popup-pad',
              SIDE_LAYOUT[density][side],
              SIDE_TRANSITION[side],
            ),
            className,
          )}
        >
          <DrawerSurfaceContext.Provider value={surfaceContextValue}>
            <FrostedPrimaryBoundary>
              <ConcentricReset>
                {(side === 'bottom' || side === 'top') && draggable && (
                  <div
                    data-slot="drawer-handle"
                    style={{ '--r': `${handleRadius.toFixed(2)}px` } as CSSProperties}
                    className={cn(
                      'monolith-shape mx-auto h-1 w-10 shrink-0 touch-none bg-[var(--border-strong)]',
                      side === 'bottom' ? 'mb-[var(--space-loose)]' : 'order-last mt-[var(--space-loose)]',
                    )}
                    aria-hidden="true"
                  />
                )}
                {showClose && (
                  <DrawerClose
                    aria-label={closeLabel}
                    style={{
                      top: `${closeInset}px`,
                      insetInlineEnd: `${closeInset}px`,
                    }}
                    className={cn(
                      'monolith-shape monolith-focusable absolute inline-flex items-center justify-center',
                      'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)]',
                      'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                      'h-[var(--ctrl-row)] w-[var(--ctrl-row)]',
                    )}
                  >
                    <X size={density === 'dense' ? 15 : 20} aria-hidden="true" />
                  </DrawerClose>
                )}
                {children}
              </ConcentricReset>
            </FrostedPrimaryBoundary>
          </DrawerSurfaceContext.Provider>
        </BaseDialog.Popup>
      </MonolithPortalScope>
    </BaseDialog.Portal>
  );
}

export interface DrawerHeaderProps extends ComponentPropsWithoutRef<'div'> {}

export function DrawerHeader({ className, ...props }: DrawerHeaderProps) {
  const { density } = useMonolith();
  const { side, draggable } = useContext(DrawerSurfaceContext);
  const preventTouchScroll = draggable && (side === 'bottom' || side === 'top');
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        'flex flex-col pe-[var(--ctrl-row)]',
        preventTouchScroll && 'touch-none',
        density === 'dense' ? 'gap-[var(--space-inline)] mb-[var(--space-sibling)]' : 'gap-[var(--space-micro)] mb-[var(--space-block)]',
        className,
      )}
      {...props}
    />
  );
}

export interface DrawerTitleProps extends ComponentPropsWithoutRef<typeof BaseDialog.Title> {}

export function DrawerTitle({ className, style, ...props }: DrawerTitleProps) {
  const { side, draggable } = useContext(DrawerSurfaceContext);
  const preventTouchScroll = draggable && (side === 'bottom' || side === 'top');
  const flow = flowingTextStyle('calc(var(--type-base-px) * var(--type-ratio))');
  return (
    <BaseDialog.Title
      data-slot="drawer-title"
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      className={mergeClassNameProp(
        cn(
          'font-[family-name:var(--font-display)] font-semibold text-[var(--ink-primary)]',
          preventTouchScroll && 'touch-none',
        ),
        className,
      )}
      {...props}
    />
  );
}

export interface DrawerDescriptionProps extends ComponentPropsWithoutRef<typeof BaseDialog.Description> {}

export function DrawerDescription({ className, ...props }: DrawerDescriptionProps) {
  const { density } = useMonolith();
  return (
    <BaseDialog.Description
      data-slot="drawer-description"
      className={mergeClassNameProp(
        cn(
          'font-[family-name:var(--font-sans)] text-[var(--ink-secondary)]',
          controlType[density].primary,
          'leading-relaxed',
        ),
        className,
      )}
      {...props}
    />
  );
}

export interface DrawerFooterProps extends ComponentPropsWithoutRef<'div'> {}

export function DrawerFooter({ className, ...props }: DrawerFooterProps) {
  const { density } = useMonolith();
  return (
    <div
      data-slot="drawer-footer"
      className={cn(
        'mt-auto flex flex-wrap items-center justify-end',
        density === 'dense' ? 'pt-[var(--space-loose)] gap-[var(--space-tight)]' : 'pt-[var(--space-block)] gap-[var(--space-sibling)]',
        className,
      )}
      {...props}
    />
  );
}

export interface DrawerCloseProps extends ComponentPropsWithoutRef<typeof BaseDialog.Close> {}

export function DrawerClose({ className, style, render, ...props }: DrawerCloseProps) {
  const { density } = useMonolith();
  const radius = useConcentricRadius(ROW_HEIGHTS[density]);

  if (render) {
    return (
      <BaseDialog.Close
        data-slot="drawer-close"
        render={render}
        style={style}
        className={className}
        {...props}
      />
    );
  }

  return (
    <BaseDialog.Close
      data-slot="drawer-close"
      style={mergeRadiusStyle(radius, style)}
      className={mergeClassNameProp(withHitArea('monolith-focusable'), className)}
      {...props}
    />
  );
}
