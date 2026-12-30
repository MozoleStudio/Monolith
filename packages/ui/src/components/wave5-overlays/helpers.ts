import type { CSSProperties, FocusEvent as ReactFocusEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, RefObject } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { BODY_GROWTH_RATIO, M, SQRT_GAMMA, fluidProgress, rubberBand } from '@mozole/monolith-core';
import type { Density } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';

/** Minimum viewport clearance for anchored popups: the tight spacing step, never below 8px. */
export function computePopupClearancePx(
  density: Density,
  viewportWidth: number,
  rootFontSizePx: number,
): number {
  const t = fluidProgress(viewportWidth);
  const typeUnitPx = (Number.isFinite(rootFontSizePx) && rootFontSizePx > 0 ? rootFontSizePx : 16) / 16;
  const base = (M / 4) * (1 + BODY_GROWTH_RATIO * t) * (density === 'dense' ? 1 / SQRT_GAMMA : 1) * typeUnitPx;
  return Math.max(8, base * 0.5);
}

interface ViewportMetricsSnapshot {
  width: number;
  rootFont: number;
}

const SERVER_VIEWPORT_METRICS: ViewportMetricsSnapshot = { width: 360, rootFont: 16 };
const viewportMetricsListeners = new Set<() => void>();
let cachedViewportMetrics: ViewportMetricsSnapshot = SERVER_VIEWPORT_METRICS;
let viewportMetricsTeardown: (() => void) | null = null;

function readViewportMetrics(): ViewportMetricsSnapshot {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return SERVER_VIEWPORT_METRICS;
  }
  const width = window.innerWidth;
  const rootFont = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  if (
    Math.abs(cachedViewportMetrics.width - width) < 0.01 &&
    Math.abs(cachedViewportMetrics.rootFont - rootFont) < 0.01
  ) {
    return cachedViewportMetrics;
  }
  cachedViewportMetrics = { width, rootFont };
  return cachedViewportMetrics;
}

function subscribeViewportMetrics(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  viewportMetricsListeners.add(listener);
  if (viewportMetricsListeners.size === 1) {
    readViewportMetrics();
    const notify = () => {
      const prev = cachedViewportMetrics;
      const next = readViewportMetrics();
      if (next !== prev) {
        for (const fn of viewportMetricsListeners) fn();
      }
    };
    window.addEventListener('resize', notify, { passive: true });
    const observer =
      typeof MutationObserver !== 'undefined' ? new MutationObserver(notify) : null;
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['style', 'class', 'data-density'],
    });
    viewportMetricsTeardown = () => {
      window.removeEventListener('resize', notify);
      observer?.disconnect();
      viewportMetricsTeardown = null;
    };
  }
  return () => {
    viewportMetricsListeners.delete(listener);
    if (viewportMetricsListeners.size === 0 && viewportMetricsTeardown) {
      viewportMetricsTeardown();
    }
  };
}

function getViewportMetricsSnapshot(): ViewportMetricsSnapshot {
  return readViewportMetrics();
}

function getServerViewportMetricsSnapshot(): ViewportMetricsSnapshot {
  return SERVER_VIEWPORT_METRICS;
}

/**
 * Live popup clearance matching `--space-tight` (including 200% text resizing), with an 8px
 * floor so existing pointer geometry never tightens. Shares one window/document observer across
 * all mounted consumers.
 */
export function usePopupClearancePx(density: Density): number {
  const metrics = useSyncExternalStore(
    subscribeViewportMetrics,
    getViewportMetricsSnapshot,
    getServerViewportMetricsSnapshot,
  );
  return computePopupClearancePx(density, metrics.width, metrics.rootFont);
}

export type BaseStyleProp<TState> =
  | CSSProperties
  | ((state: TState) => CSSProperties | undefined)
  | undefined;

export type BaseClassNameProp<TState> =
  | string
  | ((state: TState) => string | undefined)
  | undefined;

export function mergeClassNameProp<TState>(
  base: string,
  className: BaseClassNameProp<TState>,
): string | ((state: TState) => string) {
  if (typeof className === 'function') {
    return (state: TState) => cn(base, className(state));
  }
  return cn(base, className);
}

export type ZLayerTier = 'sticky' | 'header' | 'drawer' | 'modal' | 'toast';
export type OverlayStackBaseTier = 'drawer' | 'modal';

/**
 * Resolves a CSS z-index expression honoring `--z-base` (applied to `--z-*` on `body`)
 * and elevating transient popups above open modal layers (`--z-modal + 1`).
 */
export function zLayer(tier: ZLayerTier, elevated = false): string {
  if (elevated && tier === 'modal') {
    return 'calc(var(--z-modal) + 1)';
  }
  return `var(--z-${tier})`;
}

/**
 * Resolves the CSS z-index for a transient popup (`Popover`, `DropdownMenu`, `ContextMenu`,
 * `HoverCard`) so it sits immediately above its owning open modal/drawer layer without floating
 * above any newer stacked modal opened on top of that layer.
 */
export function resolvePopupZIndex(layer: ModalLayerState): string {
  if (layer.open && layer.popupZIndex) {
    return layer.popupZIndex;
  }
  return zLayer('modal', layer.open);
}

export function mergeStyleProp<TState>(
  base: CSSProperties,
  style: BaseStyleProp<TState>,
): CSSProperties | ((state: TState) => CSSProperties) {
  if (typeof style === 'function') {
    return (state: TState) => ({ ...base, ...(style(state) ?? {}) });
  }
  return style ? { ...base, ...style } : base;
}

export function mergeRadiusStyle<TState>(
  radius: number,
  style: BaseStyleProp<TState>,
  extra?: CSSProperties,
): CSSProperties | ((state: TState) => CSSProperties) {
  const base = { '--r': `${radius.toFixed(2)}px`, ...extra } as CSSProperties;
  if (typeof style === 'function') {
    return (state: TState) => ({ ...base, ...(style(state) ?? {}) });
  }
  return style ? { ...base, ...style } : base;
}

export interface BackdropStyleOptions {
  radialScrim?: boolean;
}

export function mergeBackdropStyle<TState>(
  style: BaseStyleProp<TState>,
  zIndex?: string,
  options?: BackdropStyleOptions,
): CSSProperties | ((state: TState) => CSSProperties) {
  const base: CSSProperties =
    options?.radialScrim === false
      ? {
          backgroundColor: 'transparent',
          backgroundImage: 'none',
          ...(zIndex !== undefined ? { zIndex } : undefined),
        }
      : {
          backgroundColor: 'color-mix(in oklab, var(--color-dark-1) 52%, transparent)',
          backgroundImage: 'var(--scrim-c2)',
          ...(zIndex !== undefined ? { zIndex } : undefined),
        };
  if (typeof style === 'function') {
    return (state: TState) => ({ ...base, ...(style(state) ?? {}) });
  }
  return style ? { ...base, ...style } : base;
}

export interface ScrimOriginController {
  setEnabled: (enabled: boolean) => void;
  setSide: (side: DrawerSide | undefined) => void;
  registerBackdrop: (el: HTMLElement | null) => void;
  registerPopup: (el: HTMLElement | null) => void;
  update: () => void;
  dispose: () => void;
}

function clearScrimOriginProps(el: HTMLElement | null): void {
  if (!el) return;
  el.style.removeProperty('--scrim-origin-x');
  el.style.removeProperty('--scrim-origin-y');
}

function parseTranslateOffsets(cs: CSSStyleDeclaration): { tx: number; ty: number } {
  let tx = 0;
  let ty = 0;

  // Individual CSS `translate` property (used by `.monolith-modal-motion`).
  const translateProp = cs.translate;
  if (translateProp && translateProp !== 'none') {
    const parts = translateProp.trim().split(/\s+/);
    const rawX = parts[0];
    const rawY = parts[1];
    if (rawX && rawX.endsWith('px')) tx += parseFloat(rawX) || 0;
    if (rawY && rawY.endsWith('px')) ty += parseFloat(rawY) || 0;
  }

  // `transform` matrix translation (used by `FloatingNav` mobile sheet `translate3d`).
  const transformProp = cs.transform;
  if (transformProp && transformProp !== 'none' && typeof DOMMatrixReadOnly !== 'undefined') {
    try {
      const matrix = new DOMMatrixReadOnly(transformProp);
      tx += matrix.m41;
      ty += matrix.m42;
    } catch {
      // Ignore malformed transform strings.
    }
  }

  return { tx, ty };
}

function computeScrimOriginCenter(
  popupEl: HTMLElement,
  backdropEl: HTMLElement,
  side: DrawerSide | undefined,
): { x: number; y: number } | null {
  const bRect = backdropEl.getBoundingClientRect();
  if (!(bRect.width > 0 && bRect.height > 0)) return null;

  const cs = getComputedStyle(popupEl);

  // For edge-anchored drawers, compute the resting center from physical CSS insets and
  // layout dimensions (`offsetWidth`/`offsetHeight`) so slide-in motion never shifts the origin.
  if (side !== undefined) {
    const w = popupEl.offsetWidth;
    const h = popupEl.offsetHeight;
    if (!(w > 0 && h > 0)) return null;

    const dir = cs.direction === 'rtl' ? 'rtl' : 'ltr';
    const physicalSide = resolveDrawerSide(side, dir);
    let x: number;
    let y: number;

    if (physicalSide === 'right') {
      const insetRight = parseFloat(cs.right) || 0;
      const insetTop = parseFloat(cs.top) || 0;
      x = bRect.width - insetRight - w / 2;
      y = insetTop + h / 2;
    } else if (physicalSide === 'left') {
      const insetLeft = parseFloat(cs.left) || 0;
      const insetTop = parseFloat(cs.top) || 0;
      x = insetLeft + w / 2;
      y = insetTop + h / 2;
    } else if (physicalSide === 'bottom') {
      const insetLeft = parseFloat(cs.left) || 0;
      const insetBottom = parseFloat(cs.bottom) || 0;
      x = insetLeft + w / 2;
      y = bRect.height - insetBottom - h / 2;
    } else {
      const insetLeft = parseFloat(cs.left) || 0;
      const insetTop = parseFloat(cs.top) || 0;
      x = insetLeft + w / 2;
      y = insetTop + h / 2;
    }

    return { x, y };
  }

  const pRect = popupEl.getBoundingClientRect();
  if (!(pRect.width > 0 && pRect.height > 0)) return null;

  const { tx, ty } = parseTranslateOffsets(cs);
  return {
    x: pRect.left - bRect.left + pRect.width / 2 - tx,
    y: pRect.top - bRect.top + pRect.height / 2 - ty,
  };
}

/**
 * State-free controller that writes `--scrim-origin-x` and `--scrim-origin-y` directly onto
 * an overlay backdrop's inline style so centering causes zero React re-renders.
 */
function createScrimOriginController(): ScrimOriginController {
  let enabled = true;
  let disposed = false;
  let side: DrawerSide | undefined = undefined;
  let backdropEl: HTMLElement | null = null;
  let popupEl: HTMLElement | null = null;
  let lastX = Number.NaN;
  let lastY = Number.NaN;
  let observer: ResizeObserver | null = null;
  let listeningResize = false;

  const update = () => {
    if (typeof window === 'undefined') return;
    if (!backdropEl) return;
    if (!enabled) {
      lastX = Number.NaN;
      lastY = Number.NaN;
      clearScrimOriginProps(backdropEl);
      return;
    }
    if (!popupEl) return;
    const center = computeScrimOriginCenter(popupEl, backdropEl, side);
    if (!center) return;
    if (Math.abs(center.x - lastX) < 0.5 && Math.abs(center.y - lastY) < 0.5) {
      return;
    }
    lastX = center.x;
    lastY = center.y;
    backdropEl.style.setProperty('--scrim-origin-x', `${center.x.toFixed(1)}px`);
    backdropEl.style.setProperty('--scrim-origin-y', `${center.y.toFixed(1)}px`);
  };

  const syncSubscriptions = () => {
    if (typeof window === 'undefined') return;
    const shouldObserve = enabled && backdropEl !== null && popupEl !== null;

    if (observer) {
      observer.disconnect();
    }
    if (shouldObserve && typeof ResizeObserver !== 'undefined') {
      if (!observer) {
        observer = new ResizeObserver(update);
      }
      if (backdropEl) observer.observe(backdropEl);
      if (popupEl) observer.observe(popupEl);
    }

    if (shouldObserve && !listeningResize) {
      window.addEventListener('resize', update, { passive: true });
      listeningResize = true;
    } else if (!shouldObserve && listeningResize) {
      window.removeEventListener('resize', update);
      listeningResize = false;
    }
  };

  const resetLast = () => {
    lastX = Number.NaN;
    lastY = Number.NaN;
  };

  return {
    setEnabled(next) {
      if (!disposed && enabled === next) return;
      disposed = false;
      enabled = next;
      resetLast();
      if (!enabled) {
        clearScrimOriginProps(backdropEl);
      } else {
        update();
      }
      syncSubscriptions();
    },
    setSide(next) {
      if (side === next) return;
      side = next;
      resetLast();
      update();
    },
    registerBackdrop(el) {
      if (backdropEl === el) return;
      if (backdropEl && el === null) {
        clearScrimOriginProps(backdropEl);
      }
      backdropEl = el;
      disposed = false;
      resetLast();
      update();
      syncSubscriptions();
    },
    registerPopup(el) {
      if (popupEl === el) return;
      popupEl = el;
      disposed = false;
      resetLast();
      update();
      syncSubscriptions();
    },
    update,
    dispose() {
      disposed = true;
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      if (listeningResize && typeof window !== 'undefined') {
        window.removeEventListener('resize', update);
        listeningResize = false;
      }
      clearScrimOriginProps(backdropEl);
      resetLast();
    },
  };
}

export interface ModalScrimContextValue {
  radialScrim: boolean | undefined;
  controller: ScrimOriginController;
}

export const ModalScrimContext = createContext<ModalScrimContextValue | null>(null);

export function useScrimOriginController(
  enabled: boolean,
  side?: DrawerSide,
): ScrimOriginController {
  const [controller] = useState<ScrimOriginController>(() => createScrimOriginController());

  useCanvasLockEffect(() => {
    if (side !== undefined) {
      controller.setSide(side);
    }
    controller.setEnabled(enabled);
    controller.update();
  }, [controller, enabled, side]);

  useEffect(() => {
    return () => {
      controller.dispose();
    };
  }, [controller]);

  return controller;
}

// A layout effect on the client so the canvas lock is taken before Base UI's own document lock,
// while the server render stays free of the `useLayoutEffect` warning.
const useCanvasLockEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Width the scroll track takes out of the viewport, measured before anything locks the canvas.
 * Hiding the track widens the canvas by exactly this much, so it is the width that has to come
 * back as trailing padding.
 */
function measureScrollbarWidth(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  return Math.max(0, window.innerWidth - document.documentElement.clientWidth);
}

interface CanvasLockSnapshot {
  overflow: string;
  paddingRight: string;
}

let canvasLockCount = 0;
let canvasLockSnapshot: CanvasLockSnapshot | null = null;

function acquireCanvasLock(): void {
  if (canvasLockCount === 0) {
    const body = document.body;
    canvasLockSnapshot = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    const scrollbarWidth = measureScrollbarWidth();
    if (scrollbarWidth > 0) {
      const currentPadRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPadRight + scrollbarWidth}px`;
    }
    body.style.overflow = 'hidden';
  }
  canvasLockCount += 1;
}

function releaseCanvasLock(): void {
  canvasLockCount = Math.max(0, canvasLockCount - 1);
  if (canvasLockCount > 0 || canvasLockSnapshot === null) return;
  document.body.style.overflow = canvasLockSnapshot.overflow;
  document.body.style.paddingRight = canvasLockSnapshot.paddingRight;
  canvasLockSnapshot = null;
}

/**
 * Zero-shift canvas lock: hides the document scroll and hands the width the scroll track gave back
 * to `document.body.paddingRight`, so centered content behind the scrim never jumps sideways.
 *
 * The lock is counted, not owned: a second layer opened on top of the first reuses the measurement
 * instead of measuring the already-locked canvas and padding it twice, and the canvas only returns
 * to its resting styles when the last layer lets go.
 */
export function useModalScrollLock(open: boolean): void {
  useCanvasLockEffect(() => {
    if (!open || typeof document === 'undefined') return;
    acquireCanvasLock();
    return releaseCanvasLock;
  }, [open]);
}

const NON_INTERACTIVE_BODY_TAGS = new Set(['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE']);

function isPortalOrAuxiliaryRoot(el: HTMLElement): boolean {
  if (NON_INTERACTIVE_BODY_TAGS.has(el.tagName)) return true;
  if (
    el.hasAttribute('data-base-ui-portal') ||
    el.hasAttribute('data-monolith-portal') ||
    el.hasAttribute('data-monolith-glass-filter-svg') ||
    el.getAttribute('data-slot') === 'monolith-portal-scope' ||
    el.getAttribute('data-slot') === 'meniscus-glass-filter' ||
    el.getAttribute('data-slot') === 'scrollbar-host' ||
    el.getAttribute('role') === 'dialog' ||
    el.getAttribute('role') === 'alertdialog'
  ) {
    return true;
  }
  return Boolean(
    el.querySelector(
      '[data-slot="monolith-portal-scope"], [data-base-ui-portal], [data-monolith-portal]',
    ),
  );
}

function resolveBackgroundRoots(): HTMLElement[] {
  const bodyChildren = Array.from(document.body.children).filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && !isPortalOrAuxiliaryRoot(child),
  );
  if (bodyChildren.length > 0) {
    return bodyChildren;
  }
  const root = document.getElementById('root');
  if (root && !isPortalOrAuxiliaryRoot(root)) {
    return [root];
  }
  return [];
}

let backgroundInertCount = 0;
let backgroundRestorers: Array<() => void> = [];

function acquireBackgroundInertness(): void {
  if (backgroundInertCount === 0) {
    backgroundRestorers = resolveBackgroundRoots().map((element) => {
      // Only take back what this hook changed: Base UI marks the same roots from its own focus
      // manager, and preserving prior attribute values avoids stranding `aria-hidden="false"`.
      const hadInert = element.hasAttribute('inert');
      const prevAriaHidden = element.getAttribute('aria-hidden');
      element.setAttribute('inert', '');
      element.setAttribute('aria-hidden', 'true');
      return () => {
        if (!hadInert) element.removeAttribute('inert');
        if (prevAriaHidden === null) {
          element.removeAttribute('aria-hidden');
        } else {
          element.setAttribute('aria-hidden', prevAriaHidden);
        }
      };
    });
  }
  backgroundInertCount += 1;
}

function releaseBackgroundInertness(): void {
  backgroundInertCount = Math.max(0, backgroundInertCount - 1);
  if (backgroundInertCount > 0) return;
  for (const restore of backgroundRestorers) restore();
  backgroundRestorers = [];
}

/**
 * Closes the application root to pointers, keyboard sweeps, and screen readers while a modal layer
 * is up, so the virtual cursor cannot read the dimmed page behind the scrim.
 */
export function useModalBackgroundInert(open: boolean): void {
  useCanvasLockEffect(() => {
    if (!open || typeof document === 'undefined') return;
    acquireBackgroundInertness();
    return releaseBackgroundInertness;
  }, [open]);
}

export interface ModalLayerState {
  /** Whether the layer is open, from the controlled `open` prop or its uncontrolled state. */
  open: boolean;
  /** Whether the layer is modal, i.e. it locks the canvas and closes the page behind it. */
  modal: boolean;
  /** Whether the layer traps keyboard Tab cycling (`true` for modal and `'trap-focus'`). */
  trapFocus?: boolean;
  /** Stacking tier resolved for this overlay layer (`'drawer'` or `'modal'`). */
  stackTier?: OverlayStackBaseTier;
  /** Non-negative even z-index offset within `stackTier` for stacked overlays. */
  stackOffset?: number;
  /** Nesting depth within enclosing open `ModalLayerContext` providers. */
  depth?: number;
  /** Resolved CSS z-index expression for this layer's backdrop and surface. */
  zIndex?: string;
  /** Resolved CSS z-index expression for transient popups opened inside this layer. */
  popupZIndex?: string;
}

export const ModalLayerContext = createContext<ModalLayerState>({
  open: false,
  modal: true,
  trapFocus: true,
});

/** Reads the open and modality state of the surrounding modal root. */
export function useModalLayerState(): ModalLayerState {
  return useContext(ModalLayerContext);
}

export interface OverlayStackPlacement {
  tier: OverlayStackBaseTier;
  offset: number;
  depth: number;
  zIndex: string;
  popupZIndex: string;
}

interface OverlayStackEntry {
  id: symbol;
  tier: OverlayStackBaseTier;
  offset: number;
  depth: number;
}

const overlayStack: OverlayStackEntry[] = [];
const overlayStackListeners = new Set<() => void>();

function notifyOverlayStack(): void {
  for (const listener of overlayStackListeners) {
    listener();
  }
}

function subscribeOverlayStack(listener: () => void): () => void {
  overlayStackListeners.add(listener);
  return () => {
    overlayStackListeners.delete(listener);
  };
}

function formatOverlayZIndex(tier: OverlayStackBaseTier, offset: number): string {
  return offset === 0 ? `var(--z-${tier})` : `calc(var(--z-${tier}) + ${offset})`;
}

function overlayTierRank(tier: OverlayStackBaseTier): number {
  return tier === 'modal' ? 1 : 0;
}

function pickHigherPlacement(
  current: { tier: OverlayStackBaseTier; offset: number } | null,
  tier: OverlayStackBaseTier,
  offset: number,
): { tier: OverlayStackBaseTier; offset: number } {
  if (
    current === null ||
    overlayTierRank(tier) > overlayTierRank(current.tier) ||
    (tier === current.tier && offset > current.offset)
  ) {
    return { tier, offset };
  }
  return current;
}

function computeNextOverlayPlacement(
  baseTier: OverlayStackBaseTier,
  depth: number,
  parentOpen: boolean,
  parentTier: OverlayStackBaseTier | undefined,
  parentOffset: number | undefined,
): { tier: OverlayStackBaseTier; offset: number } {
  let highest: { tier: OverlayStackBaseTier; offset: number } | null = null;

  if (parentOpen) {
    highest = pickHigherPlacement(highest, parentTier ?? 'modal', parentOffset ?? 0);
  }

  for (const entry of overlayStack) {
    if (entry.depth <= depth) {
      highest = pickHigherPlacement(highest, entry.tier, entry.offset);
    }
  }

  if (highest === null) {
    return { tier: baseTier, offset: 0 };
  }
  if (overlayTierRank(baseTier) > overlayTierRank(highest.tier)) {
    return { tier: baseTier, offset: 0 };
  }
  return { tier: highest.tier, offset: highest.offset + 2 };
}

/**
 * Assigns a monotonically ordered z-index slot (`zIndex` for the backdrop/surface and
 * `popupZIndex = zIndex + 1` for transient popups owned by that surface) so stacked modals,
 * drawers, and popups never invert visually against the focus-trap stack.
 */
export function useOverlayStackLayer(
  open: boolean,
  baseTier: OverlayStackBaseTier,
): OverlayStackPlacement {
  const parentLayer = useModalLayerState();
  const depth = parentLayer.open ? (parentLayer.depth ?? 0) + 1 : 0;
  const parentOpen = parentLayer.open;
  const parentTier = parentLayer.stackTier;
  const parentOffset = parentLayer.stackOffset;
  const [entryId] = useState<symbol>(() => Symbol('overlay-stack-layer'));

  const getSnapshot = useCallback(
    () => overlayStack.find((item) => item.id === entryId),
    [entryId],
  );
  const getServerSnapshot = useCallback(() => undefined, []);
  const activeEntry = useSyncExternalStore(
    subscribeOverlayStack,
    getSnapshot,
    getServerSnapshot,
  );

  useCanvasLockEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const existingIdx = overlayStack.findIndex((item) => item.id === entryId);
    if (existingIdx !== -1) {
      overlayStack.splice(existingIdx, 1);
    }
    const next = computeNextOverlayPlacement(
      baseTier,
      depth,
      parentOpen,
      parentTier,
      parentOffset,
    );
    const entry: OverlayStackEntry = {
      id: entryId,
      tier: next.tier,
      offset: next.offset,
      depth,
    };
    overlayStack.push(entry);
    notifyOverlayStack();
    return () => {
      const idx = overlayStack.indexOf(entry);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
        notifyOverlayStack();
      }
    };
  }, [open, baseTier, depth, entryId, parentOpen, parentTier, parentOffset]);

  const resolvedTier = (open ? activeEntry?.tier : undefined) ?? baseTier;
  const resolvedOffset = (open ? activeEntry?.offset : undefined) ?? 0;

  return useMemo<OverlayStackPlacement>(
    () => ({
      tier: resolvedTier,
      offset: resolvedOffset,
      depth,
      zIndex: formatOverlayZIndex(resolvedTier, resolvedOffset),
      popupZIndex: formatOverlayZIndex(resolvedTier, resolvedOffset + 1),
    }),
    [resolvedTier, resolvedOffset, depth],
  );
}

const MODAL_TABBABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  'details > summary:first-of-type',
  '[tabindex]',
].join(', ');

interface ModalFocusTrapEntry {
  containerRef: RefObject<HTMLElement | null>;
  onEscapeRef: RefObject<(() => void) | undefined>;
}

const modalFocusTrapStack: ModalFocusTrapEntry[] = [];

function getTopmostTrapEntry(): ModalFocusTrapEntry | null {
  for (let i = modalFocusTrapStack.length - 1; i >= 0; i -= 1) {
    const entry = modalFocusTrapStack[i];
    const container = entry?.containerRef.current ?? null;
    if (container && container.isConnected) {
      return entry ?? null;
    }
  }
  return null;
}

function getTopmostTrapContainer(): HTMLElement | null {
  return getTopmostTrapEntry()?.containerRef.current ?? null;
}

/** Returns the topmost active modal container currently on the focus trap stack. */
export function getTopmostModalContainer(): HTMLElement | null {
  return getTopmostTrapContainer();
}

function isInsideClosedDetails(element: HTMLElement, stopAt: HTMLElement): boolean {
  let current: HTMLElement | null = element.parentElement;
  while (current && current !== stopAt) {
    if (current.tagName === 'DETAILS' && !current.hasAttribute('open')) {
      const summary = current.querySelector(':scope > summary');
      if (summary && (element === summary || summary.contains(element))) {
        return false;
      }
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function isInsideDisabledFieldset(element: HTMLElement, stopAt: HTMLElement): boolean {
  let current: HTMLElement | null = element.parentElement;
  while (current && current !== stopAt) {
    if (current.tagName === 'FIELDSET' && current.hasAttribute('disabled')) {
      const firstLegend = current.querySelector(':scope > legend');
      if (firstLegend && firstLegend.contains(element)) {
        return false;
      }
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function isModalTabbableCandidate(element: HTMLElement, container: HTMLElement): boolean {
  if (element.hasAttribute('data-base-ui-focus-guard')) return false;
  if (element.tabIndex < 0) return false;
  if (element.hasAttribute('disabled')) return false;
  if (element.closest('[inert], [hidden]')) return false;
  if (isInsideDisabledFieldset(element, container)) return false;
  if (isInsideClosedDetails(element, container)) return false;
  if (element.getClientRects().length === 0) return false;
  const style = window.getComputedStyle(element);
  if (style.visibility === 'hidden' || style.visibility === 'collapse' || style.display === 'none') {
    return false;
  }
  return true;
}

function getModalTabbableElements(container: HTMLElement): HTMLElement[] {
  const raw = Array.from(container.querySelectorAll<HTMLElement>(MODAL_TABBABLE_SELECTOR)).filter(
    (element) => isModalTabbableCandidate(element, container),
  );

  // Within each radio group sharing a name and form, only the checked radio (or the first
  // radio when none is checked) participates in native Tab order.
  const checkedRadioByGroup = new Map<string, HTMLInputElement>();
  const firstRadioByGroup = new Map<string, HTMLInputElement>();
  const anonymousFormIds = new WeakMap<HTMLFormElement, number>();
  let nextAnonymousFormId = 0;
  const radioGroupKey = (radio: HTMLInputElement): string => {
    if (!radio.form) {
      return `__doc__:${radio.name}`;
    }
    if (radio.form.id) {
      return `id:${radio.form.id}:${radio.name}`;
    }
    let anonId = anonymousFormIds.get(radio.form);
    if (anonId === undefined) {
      anonId = (nextAnonymousFormId += 1);
      anonymousFormIds.set(radio.form, anonId);
    }
    return `__form_${anonId}__:${radio.name}`;
  };

  for (const element of raw) {
    if (element instanceof HTMLInputElement && element.type === 'radio' && element.name) {
      const key = radioGroupKey(element);
      if (!firstRadioByGroup.has(key)) {
        firstRadioByGroup.set(key, element);
      }
      if (element.checked) {
        checkedRadioByGroup.set(key, element);
      }
    }
  }

  const activeEl = document.activeElement;
  const filtered = raw.filter((element) => {
    if (element instanceof HTMLInputElement && element.type === 'radio' && element.name) {
      const key = radioGroupKey(element);
      const checked = checkedRadioByGroup.get(key);
      if (checked) return element === checked || element === activeEl;
      return element === firstRadioByGroup.get(key) || element === activeEl;
    }
    return true;
  });

  const hasPositiveTabIndex = filtered.some((element) => element.tabIndex > 0);
  if (!hasPositiveTabIndex) {
    return filtered;
  }

  return filtered
    .map((element, index) => ({ element, index, tabIndex: element.tabIndex }))
    .sort((a, b) => {
      if (a.tabIndex === b.tabIndex) return a.index - b.index;
      if (a.tabIndex === 0) return 1;
      if (b.tabIndex === 0) return -1;
      return a.tabIndex - b.tabIndex;
    })
    .map((item) => item.element);
}

function isInsideTransientPortalPopup(element: HTMLElement): boolean {
  if (element.hasAttribute('data-base-ui-focus-guard')) return false;
  for (const entry of modalFocusTrapStack) {
    const modalEl = entry.containerRef.current;
    if (modalEl && modalEl.contains(element)) {
      return false;
    }
  }
  // Base UI Popover.Popup (Popover, DatePicker, DateRangePicker, TimePicker) stamps role="dialog"
  // inside [data-base-ui-portal]. Only treat modal/overlay dialog containers as non-transient.
  const dialogAncestor = element.closest<HTMLElement>('[role="dialog"], [role="alertdialog"]');
  if (
    dialogAncestor &&
    (dialogAncestor.getAttribute('aria-modal') === 'true' ||
      dialogAncestor.matches(
        '[data-slot="dialog-content"], [data-slot="alert-dialog-content"], [data-slot="drawer-content"], [data-slot="command-palette"], [data-slot="floating-nav-menu"]',
      ))
  ) {
    return false;
  }
  return Boolean(element.closest('[data-monolith-portal], [data-base-ui-portal]'));
}

function focusModalContainerFallback(container: HTMLElement): void {
  if (container.tabIndex >= 0 || container.hasAttribute('tabindex')) {
    container.focus();
  }
}

function handleModalTrapKeyDown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    if (event.defaultPrevented) return;
    const topEntry = getTopmostTrapEntry();
    const onEscape = topEntry?.onEscapeRef.current;
    if (!onEscape) return;
    const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (activeEl && isInsideTransientPortalPopup(activeEl)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    onEscape();
    return;
  }

  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }

  const container = getTopmostTrapContainer();
  if (!container) return;

  const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const tabbables = getModalTabbableElements(container);

  if (activeEl && container.contains(activeEl) && !activeEl.hasAttribute('data-base-ui-focus-guard')) {
    if (tabbables.length === 0) {
      event.preventDefault();
      focusModalContainerFallback(container);
      return;
    }

    const first = tabbables[0]!;
    const last = tabbables[tabbables.length - 1]!;

    if (tabbables.length === 1) {
      event.preventDefault();
      first.focus();
      return;
    }

    const inTabbables = tabbables.includes(activeEl);
    if (event.shiftKey) {
      if (
        activeEl === first ||
        activeEl === container ||
        (!inTabbables && (first.compareDocumentPosition(activeEl) & Node.DOCUMENT_POSITION_PRECEDING) !== 0)
      ) {
        event.preventDefault();
        last.focus();
      }
    } else if (
      activeEl === last ||
      activeEl === container ||
      (!inTabbables && (last.compareDocumentPosition(activeEl) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0)
    ) {
      event.preventDefault();
      first.focus();
    }
    return;
  }

  if (activeEl && isInsideTransientPortalPopup(activeEl)) {
    return;
  }

  event.preventDefault();
  if (tabbables.length === 0) {
    focusModalContainerFallback(container);
    return;
  }
  const target = event.shiftKey ? tabbables[tabbables.length - 1]! : tabbables[0]!;
  target.focus();
}

function handleModalTrapFocusIn(event: FocusEvent): void {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !target.hasAttribute('data-base-ui-focus-guard')) {
    return;
  }

  const container = getTopmostTrapContainer();
  if (!container) return;

  // Scope guard interception strictly to the topmost modal's own adjacent inside sentinels so
  // nested transient popups (Select, Popover, DatePicker, DropdownMenu) can cycle and exit via
  // their own Base UI focus guards.
  if (
    target.parentElement === null ||
    target.parentElement !== container.parentElement ||
    container.contains(target)
  ) {
    return;
  }

  const tabbables = getModalTabbableElements(container);
  if (tabbables.length === 0) {
    focusModalContainerFallback(container);
    return;
  }

  const first = tabbables[0]!;
  const last = tabbables[tabbables.length - 1]!;
  const related = event.relatedTarget instanceof HTMLElement ? event.relatedTarget : null;

  if (related === first) {
    last.focus();
  } else if (related === last) {
    first.focus();
  } else if ((container.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_PRECEDING) !== 0) {
    last.focus();
  } else {
    first.focus();
  }
}

/**
 * Keeps keyboard Tab cycling synchronously confined to the topmost active modal container so
 * rapid Tab/Shift+Tab presses wrap directly between the first and last tabbable elements
 * without landing on Base UI's rAF-delayed `[data-base-ui-focus-guard]` sentinels or escaping
 * into outer layers.
 */
export function useModalFocusTrap(
  active: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onEscape?: () => void,
): void {
  const onEscapeRef = useRef(onEscape);
  useCanvasLockEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useCanvasLockEffect(() => {
    if (!active || typeof document === 'undefined') return;
    const entry: ModalFocusTrapEntry = { containerRef, onEscapeRef };
    if (modalFocusTrapStack.length === 0) {
      document.addEventListener('keydown', handleModalTrapKeyDown);
      document.addEventListener('focusin', handleModalTrapFocusIn);
    }
    modalFocusTrapStack.push(entry);
    return () => {
      const idx = modalFocusTrapStack.indexOf(entry);
      if (idx !== -1) {
        modalFocusTrapStack.splice(idx, 1);
      }
      if (modalFocusTrapStack.length === 0) {
        document.removeEventListener('keydown', handleModalTrapKeyDown);
        document.removeEventListener('focusin', handleModalTrapFocusIn);
      }
    };
  }, [active, containerRef]);
}

const PREFERRED_FOCUS_SELECTOR =
  'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled])';
const FALLBACK_FOCUS_SELECTOR =
  'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

function isEntryCandidate(element: HTMLElement): boolean {
  // The corner dismiss control and any explicit close control are never the entry point.
  if (element.getAttribute('data-slot')?.endsWith('-close')) return false;
  if (element.getAttribute('aria-hidden') === 'true') return false;
  if (element.tabIndex < 0) return false;
  if (element.closest('[inert]')) return false;
  return element.getClientRects().length > 0;
}

/**
 * Resolves the control a freshly opened modal moves focus to: the first interactive field, then the
 * first safe action, and finally the content container itself so focus still lands inside the layer.
 */
export function focusFirstInteractive(container: HTMLElement | null): HTMLElement | null {
  if (!container) return null;
  // A destructive action is never the safe entry point: pressing Enter on an unseen focused
  // button must not delete anything. `Button variant="destructive"` publishes `data-variant`.
  const entry = (selector: string): HTMLElement | undefined =>
    Array.from(container.querySelectorAll<HTMLElement>(selector))
      .filter((element) => element.dataset.variant !== 'destructive')
      .find(isEntryCandidate);
  return entry(PREFERRED_FOCUS_SELECTOR) ?? entry(FALLBACK_FOCUS_SELECTOR) ?? container;
}

export interface OpenerFallbackSnapshot {
  opener: HTMLElement;
  levels: Array<{
    parent: HTMLElement;
    nextSiblings: HTMLElement[];
    prevSiblings: HTMLElement[];
  }>;
}

/**
 * Snapshots an overlay opener's local sibling and ancestor hierarchy before opening so that if the
 * trigger is deleted while the modal is open, focus restores to the nearest surviving sibling or
 * section heading instead of falling onto `document.body`.
 */
export function captureOpenerFallback(opener: HTMLElement | null): OpenerFallbackSnapshot | null {
  if (!opener || typeof document === 'undefined' || !opener.isConnected) return null;
  const levels: OpenerFallbackSnapshot['levels'] = [];
  let cursor: HTMLElement | null = opener;
  while (cursor && cursor.parentElement && cursor.parentElement !== document.body && cursor.parentElement !== document.documentElement) {
    const parent: HTMLElement = cursor.parentElement;
    const nextSiblings: HTMLElement[] = [];
    let next = cursor.nextElementSibling;
    while (next) {
      if (next instanceof HTMLElement) nextSiblings.push(next);
      next = next.nextElementSibling;
    }
    const prevSiblings: HTMLElement[] = [];
    let prev = cursor.previousElementSibling;
    while (prev) {
      if (prev instanceof HTMLElement) prevSiblings.push(prev);
      prev = prev.previousElementSibling;
    }
    levels.push({ parent, nextSiblings, prevSiblings });
    cursor = parent;
  }
  return { opener, levels };
}

function isSurvivingFocusable(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') return false;
  if (el.closest('[inert], [hidden]')) return false;
  if (el.tabIndex < 0) return false;
  if (el.getClientRects().length === 0) return false;
  const cs = window.getComputedStyle(el);
  return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.visibility !== 'collapse';
}

export function isOpenerElementUsable(el: HTMLElement | null): boolean {
  return Boolean(el && isSurvivingFocusable(el));
}

function findFocusableInNode(node: HTMLElement): HTMLElement | null {
  if (!node.isConnected) return null;
  if (node.matches(MODAL_TABBABLE_SELECTOR) && isSurvivingFocusable(node)) {
    return node;
  }
  const candidates = Array.from(node.querySelectorAll<HTMLElement>(MODAL_TABBABLE_SELECTOR));
  return candidates.find(isSurvivingFocusable) ?? null;
}

/**
 * Restores focus to the nearest surviving sibling or section heading when the original modal
 * trigger was removed, disabled, or hidden while the overlay was active.
 */
export function restoreOpenerFallback(
  snapshot: OpenerFallbackSnapshot | null,
  options?: { forceFromPageFallback?: boolean },
): boolean {
  if (!snapshot || typeof document === 'undefined') return false;
  const { opener, levels } = snapshot;
  if (isSurvivingFocusable(opener)) return false;

  const active = document.activeElement;
  const localRoot = levels[0]?.parent;
  const alreadyInLocalGroup = Boolean(
    localRoot && localRoot.isConnected && active instanceof Node && localRoot.contains(active),
  );
  if (alreadyInLocalGroup) {
    return false;
  }
  if (
    !options?.forceFromPageFallback &&
    active &&
    active !== document.body &&
    active !== document.documentElement &&
    active.isConnected
  ) {
    return false;
  }

  for (const level of levels) {
    if (!level.parent.isConnected || level.parent.closest('[inert], [hidden]')) continue;
    for (const sib of level.nextSiblings) {
      const target = findFocusableInNode(sib);
      if (target) {
        target.focus({ preventScroll: true });
        return document.activeElement === target;
      }
    }
    for (const sib of level.prevSiblings) {
      const target = findFocusableInNode(sib);
      if (target) {
        target.focus({ preventScroll: true });
        return document.activeElement === target;
      }
    }
    const anyInParent = findFocusableInNode(level.parent);
    if (anyInParent) {
      anyInParent.focus({ preventScroll: true });
      return document.activeElement === anyInParent;
    }
  }

  for (const level of levels) {
    if (!level.parent.isConnected || level.parent.closest('[inert], [hidden]')) continue;
    const heading = level.parent.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6');
    if (heading && heading.getClientRects().length > 0) {
      if (!heading.hasAttribute('tabindex')) {
        heading.tabIndex = -1;
      }
      heading.focus({ preventScroll: true });
      return document.activeElement === heading;
    }
  }

  return false;
}

export interface ModalOpenChangeDetailsLike {
  reason?: string;
  event?: Event;
  trigger?: EventTarget | null;
  cancel?: () => void;
  allowPropagation?: () => void;
  isCanceled?: boolean;
}

export interface ModalRuntimeContextValue {
  openerSnapshotRef: RefObject<OpenerFallbackSnapshot | null>;
  openerCapturedInEventRef: RefObject<boolean>;
  transientDismissGuardRef: RefObject<boolean>;
  guardedEscapeEventRef: RefObject<Event | null>;
}

export const ModalRuntimeContext = createContext<ModalRuntimeContextValue | null>(null);

export function useModalRuntimeContextValue(): ModalRuntimeContextValue {
  const openerSnapshotRef = useRef<OpenerFallbackSnapshot | null>(null);
  const openerCapturedInEventRef = useRef(false);
  const transientDismissGuardRef = useRef(false);
  const guardedEscapeEventRef = useRef<Event | null>(null);
  return useMemo<ModalRuntimeContextValue>(
    () => ({
      openerSnapshotRef,
      openerCapturedInEventRef,
      transientDismissGuardRef,
      guardedEscapeEventRef,
    }),
    [],
  );
}

/**
 * Evaluates nested transient-overlay dismissal guards and snapshots the opener element before
 * a modal opens. Returns `true` when the dismiss transition was canceled by a guard.
 */
export function processModalOpenChangeGuards(
  next: boolean,
  eventDetails: unknown,
  runtime: ModalRuntimeContextValue,
): boolean {
  const details = eventDetails as ModalOpenChangeDetailsLike | undefined;
  const reason = details?.reason;
  if (
    !next &&
    reason === 'escape-key' &&
    runtime.guardedEscapeEventRef.current !== null &&
    details?.event === runtime.guardedEscapeEventRef.current
  ) {
    runtime.guardedEscapeEventRef.current = null;
    details.cancel?.();
    details.allowPropagation?.();
    return true;
  }
  if (
    !next &&
    runtime.transientDismissGuardRef.current &&
    (reason === 'outside-press' || reason === 'escape-key')
  ) {
    runtime.transientDismissGuardRef.current = false;
    details?.cancel?.();
    return true;
  }
  if (next && typeof document !== 'undefined') {
    const triggerEl = details?.trigger;
    let candidate: HTMLElement | null = null;
    if (triggerEl instanceof HTMLElement) {
      candidate = triggerEl;
    } else if (document.activeElement instanceof HTMLElement) {
      candidate = document.activeElement;
    }
    runtime.openerSnapshotRef.current = captureOpenerFallback(candidate);
    runtime.openerCapturedInEventRef.current = true;
  }
  return false;
}

export function isBaseUIChangeCanceled(eventDetails: unknown): boolean {
  return Boolean((eventDetails as ModalOpenChangeDetailsLike | undefined)?.isCanceled);
}

const OPEN_TRANSIENT_TRIGGER_SELECTOR =
  '[data-popup-open]:not([data-slot="dialog-trigger"]):not([data-slot="alert-dialog-trigger"]):not([data-slot="drawer-trigger"]), [aria-haspopup][aria-expanded="true"]:not([data-slot="dialog-trigger"]):not([data-slot="alert-dialog-trigger"]):not([data-slot="drawer-trigger"]), [role="combobox"][aria-expanded="true"]';

const INTERACTIVE_MODAL_TARGET_SELECTOR =
  'button, a[href], input, select, textarea, summary, label, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex="-1"])';

function findOpenTransientTrigger(container: HTMLElement | null): HTMLElement | null {
  if (!container) return null;
  const triggers = container.querySelectorAll<HTMLElement>(OPEN_TRANSIENT_TRIGGER_SELECTOR);
  for (const trigger of triggers) {
    const controlsId = trigger.getAttribute('aria-controls');
    if (controlsId && typeof document !== 'undefined') {
      const controlled = document.getElementById(controlsId);
      if (controlled?.closest('[data-ending-style]')) {
        continue;
      }
    }
    return trigger;
  }
  return null;
}

function isInteractiveModalTarget(target: EventTarget | null, container: HTMLElement | null): boolean {
  if (!(target instanceof HTMLElement) || !container) return false;
  const interactive = target.closest<HTMLElement>(INTERACTIVE_MODAL_TARGET_SELECTOR);
  return Boolean(interactive && interactive !== container && container.contains(interactive));
}

export interface ModalTransientPopupHandlers<T extends HTMLElement = HTMLElement> {
  onPointerDown: (event: ReactPointerEvent<T>) => void;
  onMouseDown: (event: ReactMouseEvent<T>) => void;
  onClick: (event: ReactMouseEvent<T>) => void;
  onPointerCancel: (event: ReactPointerEvent<T>) => void;
  onFocus: (event: ReactFocusEvent<T>) => void;
}

/**
 * Guards an enclosing modal (`Dialog`, `AlertDialog`, `Drawer`) against dismissing on the same
 * Escape keystroke or outside-press cycle as a nested transient popup (`Select`, `Popover`,
 * `DropdownMenu`, `Combobox`) and returns focus to that popup's trigger after outside-press close.
 */
export function useModalTransientDismissGuard<T extends HTMLElement = HTMLElement>(
  open: boolean,
  popupRef: RefObject<T | null>,
  runtimeCtx: ModalRuntimeContextValue | null,
): ModalTransientPopupHandlers<T> {
  const transientDismissGuardRef = runtimeCtx?.transientDismissGuardRef ?? null;
  const guardedEscapeEventRef = runtimeCtx?.guardedEscapeEventRef ?? null;
  const pendingOutsideDismissTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    let clearTimer = 0;
    let escapeTimer = 0;
    const clearGuard = () => {
      if (transientDismissGuardRef) {
        transientDismissGuardRef.current = false;
      }
      if (clearTimer) {
        window.clearTimeout(clearTimer);
        clearTimer = 0;
      }
    };
    const clearEscapeGuard = () => {
      if (guardedEscapeEventRef) {
        guardedEscapeEventRef.current = null;
      }
      if (escapeTimer) {
        window.clearTimeout(escapeTimer);
        escapeTimer = 0;
      }
    };
    const armTransientDismissGuard = () => {
      if (!transientDismissGuardRef) return;
      transientDismissGuardRef.current = true;
      if (clearTimer) window.clearTimeout(clearTimer);
      clearTimer = window.setTimeout(clearGuard, 150);
    };
    const handleWindowPointerDownCapture = (event: PointerEvent) => {
      const container = popupRef.current;
      if (!container || !(event.target instanceof Node)) {
        return;
      }
      const trigger = findOpenTransientTrigger(container);
      if (!trigger) return;
      const inContainer = container.contains(event.target);
      if (inContainer && isInteractiveModalTarget(event.target, container)) {
        pendingOutsideDismissTriggerRef.current = null;
        return;
      }
      armTransientDismissGuard();
      pendingOutsideDismissTriggerRef.current = trigger;
    };
    const handleWindowPointerEnd = () => {
      if (transientDismissGuardRef?.current) {
        queueMicrotask(clearGuard);
      }
    };
    const handleWindowKeyDownCapture = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const container = popupRef.current;
      if (!container || !guardedEscapeEventRef) return;
      if (findOpenTransientTrigger(container)) {
        guardedEscapeEventRef.current = event;
        if (escapeTimer) window.clearTimeout(escapeTimer);
        escapeTimer = window.setTimeout(() => {
          escapeTimer = 0;
          if (guardedEscapeEventRef.current === event) {
            guardedEscapeEventRef.current = null;
          }
        }, 0);
      }
    };
    window.addEventListener('pointerdown', handleWindowPointerDownCapture, true);
    window.addEventListener('click', handleWindowPointerEnd, false);
    window.addEventListener('pointercancel', handleWindowPointerEnd, false);
    window.addEventListener('keydown', handleWindowKeyDownCapture, true);
    return () => {
      window.removeEventListener('pointerdown', handleWindowPointerDownCapture, true);
      window.removeEventListener('click', handleWindowPointerEnd, false);
      window.removeEventListener('pointercancel', handleWindowPointerEnd, false);
      window.removeEventListener('keydown', handleWindowKeyDownCapture, true);
      clearGuard();
      clearEscapeGuard();
    };
  }, [open, popupRef, transientDismissGuardRef, guardedEscapeEventRef]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<T>) => {
      const container = popupRef.current;
      if (isInteractiveModalTarget(event.target, container)) {
        pendingOutsideDismissTriggerRef.current = null;
        return;
      }
      const trigger = findOpenTransientTrigger(container);
      if (trigger) {
        pendingOutsideDismissTriggerRef.current = trigger;
      }
    },
    [popupRef],
  );

  const onMouseDown = useCallback(
    (event: ReactMouseEvent<T>) => {
      if (event.defaultPrevented) return;
      const container = popupRef.current;
      if (isInteractiveModalTarget(event.target, container)) return;
      const trigger = findOpenTransientTrigger(container) ?? pendingOutsideDismissTriggerRef.current;
      if (trigger) {
        pendingOutsideDismissTriggerRef.current = trigger;
        event.preventDefault();
      }
    },
    [popupRef],
  );

  const onClick = useCallback(() => {
    const trigger = pendingOutsideDismissTriggerRef.current;
    if (!trigger) return;
    const clearPending = () => {
      if (pendingOutsideDismissTriggerRef.current === trigger) {
        pendingOutsideDismissTriggerRef.current = null;
      }
    };
    queueMicrotask(() => {
      if (
        trigger.isConnected &&
        (document.activeElement === popupRef.current || document.activeElement === document.body)
      ) {
        trigger.focus({ preventScroll: true });
      }
    });
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(clearPending);
    } else {
      clearPending();
    }
  }, [popupRef]);

  const onPointerCancel = useCallback(() => {
    pendingOutsideDismissTriggerRef.current = null;
  }, []);

  const onFocus = useCallback(
    (event: ReactFocusEvent<T>) => {
      const trigger = pendingOutsideDismissTriggerRef.current;
      if (trigger && event.target === popupRef.current) {
        queueMicrotask(() => {
          if (trigger.isConnected && document.activeElement === popupRef.current) {
            trigger.focus({ preventScroll: true });
          }
        });
      }
    },
    [popupRef],
  );

  return useMemo(
    () => ({ onPointerDown, onMouseDown, onClick, onPointerCancel, onFocus }),
    [onPointerDown, onMouseDown, onClick, onPointerCancel, onFocus],
  );
}

/**
 * Captures the active opener element before `FloatingFocusManager` moves focus on controlled opens,
 * restores focus to the nearest surviving sibling or heading when the opener disappears while open,
 * and releases snapshot references immediately on close.
 */
export function useModalOpenerFallback(
  open: boolean,
  modal: boolean,
  popupRef: RefObject<HTMLElement | null>,
  openerSnapshotRef: RefObject<OpenerFallbackSnapshot | null> | null,
  openerCapturedInEventRef?: RefObject<boolean> | null,
): void {
  const wasOpenLayoutRef = useRef(false);
  const wasOpenEffectRef = useRef(open);
  const isOpenRef = useRef(open);
  const modalRef = useRef(modal);

  useCanvasLockEffect(() => {
    isOpenRef.current = open;
    modalRef.current = modal;
    const wasOpen = wasOpenLayoutRef.current;
    wasOpenLayoutRef.current = open;
    if (open && !wasOpen && openerSnapshotRef && typeof document !== 'undefined') {
      if (openerCapturedInEventRef?.current) {
        openerCapturedInEventRef.current = false;
      } else {
        const candidate = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (candidate && !popupRef.current?.contains(candidate)) {
          openerSnapshotRef.current = captureOpenerFallback(candidate);
        } else {
          openerSnapshotRef.current = null;
        }
      }
    }
  }, [open, modal, popupRef, openerSnapshotRef, openerCapturedInEventRef]);

  useEffect(() => {
    const wasOpen = wasOpenEffectRef.current;
    wasOpenEffectRef.current = open;
    if (!wasOpen || open || !openerSnapshotRef?.current) return;
    const snapshot = openerSnapshotRef.current;
    let rafId = 0;
    const tryRestore = () => {
      restoreOpenerFallback(snapshot, { forceFromPageFallback: modalRef.current });
    };
    tryRestore();
    queueMicrotask(tryRestore);
    if (typeof window !== 'undefined') {
      rafId = window.requestAnimationFrame(tryRestore);
    }
    return () => {
      if (rafId && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [open, openerSnapshotRef]);

  useEffect(() => {
    return () => {
      if (!isOpenRef.current) return;
      const snapshot = openerSnapshotRef?.current;
      if (!snapshot) return;
      openerSnapshotRef.current = null;
      const forceFromPageFallback = modalRef.current;
      queueMicrotask(() => {
        restoreOpenerFallback(snapshot, { forceFromPageFallback });
      });
    };
  }, [openerSnapshotRef]);
}

export function resolveModalFinalFocus<TFinalFocus>(
  finalFocusProp: TFinalFocus | undefined,
  openerSnapshotRef: RefObject<OpenerFallbackSnapshot | null> | null,
): TFinalFocus | (() => boolean) {
  if (finalFocusProp !== undefined) {
    return finalFocusProp;
  }
  return () => {
    const snapshot = openerSnapshotRef?.current;
    if (!snapshot) return true;
    const usable = isOpenerElementUsable(snapshot.opener);
    if (openerSnapshotRef) {
      openerSnapshotRef.current = null;
    }
    if (!usable) {
      queueMicrotask(() => {
        restoreOpenerFallback(snapshot, { forceFromPageFallback: true });
      });
    }
    return usable;
  };
}

const openTooltipDismissStack: Array<() => void> = [];

function handleOpenTooltipEscape(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.isComposing) return;
  const topDismiss = openTooltipDismissStack[openTooltipDismissStack.length - 1];
  if (!topDismiss) return;
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  topDismiss();
}

/**
 * Registers an open tooltip's dismiss callback so a capture-phase `Escape` closes only the
 * topmost tooltip before underlying `Dialog`, `AlertDialog`, `Drawer`, `Popover`, or `FloatingNav`
 * handlers can process the key event.
 */
export function registerOpenTooltip(dismiss: () => void): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }
  if (openTooltipDismissStack.length === 0) {
    document.addEventListener('keydown', handleOpenTooltipEscape, true);
  }
  openTooltipDismissStack.push(dismiss);
  return () => {
    const idx = openTooltipDismissStack.lastIndexOf(dismiss);
    if (idx !== -1) {
      openTooltipDismissStack.splice(idx, 1);
    }
    if (openTooltipDismissStack.length === 0) {
      document.removeEventListener('keydown', handleOpenTooltipEscape, true);
    }
  };
}

export type DrawerSide = 'right' | 'left' | 'bottom' | 'top';

/** A drawer opens from its declared edge, mirrored in an RTL subtree. */
export function resolveDrawerSide(side: DrawerSide, direction: 'ltr' | 'rtl'): DrawerSide {
  if (direction !== 'rtl') return side;
  if (side === 'left') return 'right';
  if (side === 'right') return 'left';
  return side;
}

export interface DrawerDragResult {
  offsetPx: number;
  shouldDismiss: boolean;
}

/**
 * Computes visual drag offset with rubber-band resistance on overscroll
 * and determines whether release should dismiss the drawer.
 */
export function computeDrawerDragOffset(
  deltaPx: number,
  side: DrawerSide,
  dismissThresholdPx: number = M * 1.5,
): DrawerDragResult {
  const dismissSign = side === 'right' || side === 'bottom' ? 1 : -1;
  const directionalDelta = deltaPx * dismissSign;

  if (directionalDelta < 0) {
    return {
      offsetPx: rubberBand(directionalDelta, 2 * M) * dismissSign,
      shouldDismiss: false,
    };
  }

  return {
    offsetPx: directionalDelta * dismissSign,
    shouldDismiss: directionalDelta >= dismissThresholdPx,
  };
}

export interface CommandItemBase {
  id: string;
  label: string;
  description?: string;
  group?: string;
  keywords?: string[];
  disabled?: boolean;
}

export interface CommandGroupBase<T extends CommandItemBase> {
  name: string;
  items: T[];
}

export function filterCommandItems<T extends CommandItemBase>(items: T[], query: string): T[] {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return items;

  return items.filter((item) => {
    const haystack = [
      item.label,
      item.description ?? '',
      item.group ?? '',
      ...(item.keywords ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
}

export function groupCommandItems<T extends CommandItemBase>(
  items: T[],
  defaultGroupName: string = 'General',
): CommandGroupBase<T>[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = item.group?.trim() || defaultGroupName;
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      map.set(key, [item]);
    }
  }
  return Array.from(map.entries()).map(([name, groupedItems]) => ({
    name,
    items: groupedItems,
  }));
}

export function nextEnabledIndex<T extends CommandItemBase>(
  items: T[],
  currentIndex: number,
  direction: 1 | -1,
): number {
  const total = items.length;
  if (total === 0) return -1;

  for (let step = 1; step <= total; step++) {
    const candidate = (((currentIndex + direction * step) % total) + total) % total;
    if (!items[candidate]?.disabled) {
      return candidate;
    }
  }
  return -1;
}
