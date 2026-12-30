import { useDirection } from '@base-ui/react/direction-provider';
import { Toast as BaseToast } from '@base-ui/react/toast';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties, FocusEvent as ReactFocusEvent, ReactNode } from 'react';
import { X } from 'lucide-react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import {
  FrostedOverlayScope,
  MonolithPortalScope,
  useFrostedSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import { controlType } from '../../utils/typography.ts';
import { interiorPaddingStyle, interiorPaddingStyleXY } from '../interior-padding.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { focusFirstInteractive, getTopmostModalContainer, zLayer } from '../wave5-overlays/helpers.ts';
import { getToastStaggerDelayMs } from './helpers.ts';

/**
 * The document keeps plain toasts inside 3–5 s and gives an undoable one 6–8 s, because the
 * action has to stay readable while the user decides. The provider's `timeout` is a single
 * global, so the rule is applied where the toast is created: an `actionProps` toast takes the
 * longer window, and any explicit `timeout` still wins.
 */
export const ACTION_TOAST_TIMEOUT_MS = 7000;
const ACTION_TOAST_MIN_TIMEOUT_MS = 6000;

type BaseToastManager = ReturnType<typeof BaseToast.createToastManager>;
type ToastAddOptions = Parameters<BaseToastManager['add']>[0];

/** Action toasts enforce the 6000 ms reading floor unless explicitly persistent (`timeout: 0`). */
export function resolveToastTimeout(options: {
  timeout?: number;
  actionProps?: unknown;
}): number | undefined {
  if (options.actionProps) {
    if (options.timeout === 0) return 0;
    return options.timeout !== undefined
      ? Math.max(options.timeout, ACTION_TOAST_MIN_TIMEOUT_MS)
      : ACTION_TOAST_TIMEOUT_MS;
  }
  return options.timeout;
}

/** Rapid repeats of the same event are one event: the document asks for them to be merged. */
export const TOAST_COALESCE_WINDOW_MS = 2000;

/** A stable key for the events that can repeat: only a string title can be matched safely. */
export function toastEventKey(options: { title?: unknown; description?: unknown }): string | undefined {
  if (typeof options.title !== 'string') return undefined;
  const description = typeof options.description === 'string' ? options.description : '';
  return `${options.title}\u0000${description}`;
}

type RecentEvents = Map<string, { id: string; at: number }>;

interface ToastCoalesceState {
  recent: RecentEvents;
  activeIds: Set<string>;
}

const MANAGER_COALESCE_STATE = new WeakMap<BaseToastManager, ToastCoalesceState>();
const ToastCoalesceContext = createContext<ToastCoalesceState | null>(null);

function markToastClosed(state: ToastCoalesceState, id?: string): void {
  if (!id) {
    state.activeIds.clear();
    state.recent.clear();
    return;
  }
  state.activeIds.delete(id);
  for (const [key, entry] of state.recent.entries()) {
    if (entry.id === id) {
      state.recent.delete(key);
    }
  }
}

/**
 * Wraps an `add` so that a repeated event inside the coalesce window updates the card already on
 * screen instead of adding a second one, and so every toast carries the documented window.
 * If the earlier toast has already been closed or dismissed, a fresh toast is created instead.
 */
function coalescingAdd(
  add: BaseToastManager['add'],
  update: BaseToastManager['update'],
  state: ToastCoalesceState,
): BaseToastManager['add'] {
  return ((options: ToastAddOptions) => {
    const key = toastEventKey(options);
    const now = Date.now();
    const userOnClose = options.onClose;
    const userOnRemove = options.onRemove;

    if (key !== undefined) {
      const previous = state.recent.get(key);
      if (
        previous &&
        state.activeIds.has(previous.id) &&
        now - previous.at < TOAST_COALESCE_WINDOW_MS
      ) {
        state.recent.set(key, { id: previous.id, at: now });
        update(previous.id, {
          ...options,
          timeout: resolveToastTimeout(options),
          onClose: () => {
            markToastClosed(state, previous.id);
            userOnClose?.();
          },
          onRemove: () => {
            markToastClosed(state, previous.id);
            userOnRemove?.();
          },
        });
        return previous.id;
      }
    }

    let createdId = options.id ?? '';
    const id = add({
      ...options,
      timeout: resolveToastTimeout(options),
      onClose: () => {
        if (createdId) markToastClosed(state, createdId);
        userOnClose?.();
      },
      onRemove: () => {
        if (createdId) markToastClosed(state, createdId);
        userOnRemove?.();
      },
    });
    createdId = id;
    state.activeIds.add(id);
    if (key !== undefined) state.recent.set(key, { id, at: now });
    return id;
  }) as BaseToastManager['add'];
}

export const createToastManager = (): BaseToastManager => {
  const manager = BaseToast.createToastManager();
  const state: ToastCoalesceState = { recent: new Map(), activeIds: new Set() };
  MANAGER_COALESCE_STATE.set(manager, state);
  const rawAdd = manager.add.bind(manager);
  const rawUpdate = manager.update.bind(manager);
  const rawClose = manager.close.bind(manager);
  manager.add = coalescingAdd(rawAdd, rawUpdate, state);
  manager.close = ((id?: string) => {
    markToastClosed(state, id);
    return rawClose(id);
  }) as BaseToastManager['close'];
  return manager;
};

/**
 * Wraps `BaseToast.useToastManager` with the provider's shared coalesce state so repeated events
 * across components and `createToastManager` calls merge consistently and close cleanup stays in sync.
 */
export function useToast(): BaseToastManager {
  const manager = BaseToast.useToastManager();
  const sharedState = useContext(ToastCoalesceContext);
  const [fallbackState] = useState<ToastCoalesceState>(() => ({
    recent: new Map(),
    activeIds: new Set(),
  }));
  const state = sharedState ?? fallbackState;
  return useMemo(() => {
    // The manager carries methods on its prototype, so the wrapper copies the prototype rather than
    // spreading own properties into a bare object.
    const rawAdd = manager.add.bind(manager);
    const rawUpdate = manager.update.bind(manager);
    const rawClose = manager.close.bind(manager);
    const wrapped = Object.create(Object.getPrototypeOf(manager)) as BaseToastManager;
    return Object.assign(wrapped, manager, {
      add: coalescingAdd(rawAdd, rawUpdate, state),
      close: ((id?: string) => {
        markToastClosed(state, id);
        return rawClose(id);
      }) as BaseToastManager['close'],
    });
  }, [manager, state]);
}

export type ToastPlacement =
  | 'top-right'
  | 'top-left'
  | 'bottom-right'
  | 'bottom-left';

export interface ToastProviderProps {
  children: ReactNode;
  timeout?: number;
  limit?: number;
  placement?: ToastPlacement;
  toastManager?: ComponentPropsWithoutRef<typeof BaseToast.Provider>['toastManager'];
}

const PLACEMENT_CLASSES: Record<ToastPlacement, string> = {
  'top-right': 'top-[var(--space-loose)] end-[var(--space-loose)] items-end',
  'top-left': 'top-[var(--space-loose)] start-[var(--space-loose)] items-start',
  'bottom-right': 'bottom-[var(--space-loose)] end-[var(--space-loose)] items-end',
  'bottom-left': 'bottom-[var(--space-loose)] start-[var(--space-loose)] items-start',
};

const TYPE_ACCENT: Record<string, string> = {
  info: 'border-[color-mix(in_oklab,var(--accent-focus)_54%,transparent)]',
  success: 'border-[var(--status-success-border)]',
  warning: 'border-[var(--status-warning-border)]',
  danger: 'border-[var(--status-danger-border)]',
};

type ToastObject = ReturnType<typeof BaseToast.useToastManager>['toasts'][number];

const ToastFocusRestoreContext = createContext<(toastRoot: HTMLElement | null) => void>(() => {});
const ToastExternalViewportContext = createContext<{
  registerExternal: () => () => void;
} | null>(null);

function ToastItem({
  toast,
  index,
  isTopToast,
  placement,
}: {
  toast: ToastObject;
  index: number;
  isTopToast: boolean;
  placement: ToastPlacement;
}) {
  const { density } = useMonolith();
  const direction = useDirection();
  const prefersReducedMotion = useReducedMotion();
  const isRtl = direction === 'rtl';
  const isTop = placement.startsWith('top');
  const isEnd = placement.endsWith('right');
  const swipeLeft = isEnd ? isRtl : !isRtl;
  const swipeDirection: ('up' | 'down' | 'left' | 'right')[] = [
    isTop ? 'up' : 'down',
    swipeLeft ? 'left' : 'right',
  ];
  const { isSteppedDown, surfaceClass } = useFrostedSurface({ globalCheck: true });
  const effectiveSteppedDown = isSteppedDown || !isTopToast;
  const effectiveSurfaceClass = effectiveSteppedDown ? 'monolith-surface-stepped' : surfaceClass;
  const isDense = density === 'dense';
  const toastRootRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusAfterDismiss = useContext(ToastFocusRestoreContext);
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    null,
    isDense ? 52 : 68,
    0,
    { standalone: true },
  );
  const setRootRef = useCallback(
    (node: HTMLDivElement | null) => {
      toastRootRef.current = node;
      measureRef(node);
    },
    [measureRef],
  );
  const { radius: closeRadius, measureRef: closeRef } = useMeasuredRadius<HTMLButtonElement>(null, CONTROL_HEIGHTS[density].xs, 0);
  const { radius: actionRadius, measureRef: actionRef } = useMeasuredRadius<HTMLButtonElement>(null, CONTROL_HEIGHTS[density].xs, 0);
  const delayMs = getToastStaggerDelayMs(index);
  const typeAccent = toast.type ? TYPE_ACCENT[toast.type] : undefined;

  useIsoLayoutEffect(() => {
    if (toast.transitionStatus === 'ending') {
      restoreFocusAfterDismiss(toastRootRef.current);
    }
  }, [toast.transitionStatus, restoreFocusAfterDismiss]);

  return (
    <BaseToast.Root
      data-slot="toast"
      data-placement={placement}
      ref={setRootRef}
      toast={toast}
      swipeDirection={swipeDirection}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          restoreFocusAfterDismiss(toastRootRef.current);
        }
      }}
      className={cn(
        'monolith-shape monolith-focusable [--glass-elevation:var(--shadow-3)] pointer-events-auto relative flex w-full max-w-full items-start gap-[var(--space-sibling)]',
        effectiveSurfaceClass,
        'monolith-toast-motion',
        'data-[limited]:hidden',
        typeAccent,
        controlType[density].primary,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          ...interiorPaddingStyle(radius, 'block'),
          transitionDelay: prefersReducedMotion ? '0ms' : `${delayMs}ms`,
        } as CSSProperties
      }
    >
      <FrostedOverlayScope steppedDown={effectiveSteppedDown}>
      <BaseToast.Content className="min-w-0 flex-1 space-y-[var(--space-inline)]">
        {toast.title && (
          <BaseToast.Title className="font-medium text-[var(--ink-primary)]">
            {toast.title}
          </BaseToast.Title>
        )}
        {toast.description && (
          <BaseToast.Description className="text-[var(--ink-secondary)]">
            {toast.description}
          </BaseToast.Description>
        )}
        {toast.actionProps && (
          <BaseToast.Action
            ref={actionRef}
            style={
              {
                '--r': `${actionRadius.toFixed(2)}px`,
                '--toast-action-min-h': `${CONTROL_HEIGHTS[density].xs}px`,
                ...interiorPaddingStyle(actionRadius, 'inline'),
              } as CSSProperties
            }
            className={withHitArea(
              'monolith-shape monolith-focusable mt-[var(--space-tight)] inline-flex min-h-[var(--toast-action-min-h)] items-center whitespace-nowrap border border-[var(--border-strong)] bg-[var(--surface-3)]/85 font-medium text-[var(--ink-primary)] transition-[background-color,border-color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0 hover:border-[var(--border-hover)] hover:bg-[var(--surface-3-hover)] active:bg-[var(--surface-3-active)] pointer-coarse:min-h-[var(--touch-min)]',
            )}
          />
        )}
      </BaseToast.Content>

      <BaseToast.Close
        ref={closeRef}
        aria-label="Dismiss notification"
        onClick={() => restoreFocusAfterDismiss(toastRootRef.current)}
        className={withHitArea(
          'monolith-shape monolith-focusable shrink-0 cursor-pointer text-[var(--ink-muted)] transition-colors duration-[var(--dur-micro)] active:duration-0 hover:bg-[var(--surface-3)] hover:text-[var(--ink-primary)]',
        )}
        style={
          {
            '--r': `${closeRadius.toFixed(2)}px`,
            ...interiorPaddingStyleXY(closeRadius),
          } as CSSProperties
        }
      >
        <X size={isDense ? 12 : 15} aria-hidden="true" />
      </BaseToast.Close>
      </FrostedOverlayScope>
    </BaseToast.Root>
  );
}

function ToastList({
  onEmpty,
  placement,
}: {
  onEmpty: () => void;
  placement: ToastPlacement;
}) {
  const { toasts } = BaseToast.useToastManager();
  useEffect(() => {
    if (toasts.length === 0) {
      onEmpty();
    }
  }, [toasts.length, onEmpty]);
  return (
    <>
      {toasts.map((toast, index) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          index={index}
          isTopToast={index === 0}
          placement={placement}
        />
      ))}
    </>
  );
}

export interface ToastViewportProps {
  placement?: ToastPlacement;
  className?: string;
}

interface InternalToastViewportProps extends ToastViewportProps {
  isDefaultAutoMount?: boolean;
}

function isFocusableToastTarget(element: HTMLElement | null): element is HTMLElement {
  if (!element || !element.isConnected) return false;
  if (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true') {
    return false;
  }
  if (element.closest('[inert], [hidden], fieldset[disabled]')) return false;
  if (element.tabIndex < 0 && !element.hasAttribute('tabindex')) return false;
  if (element.getClientRects().length === 0) return false;
  const style = getComputedStyle(element);
  if (style.visibility === 'hidden' || style.visibility === 'collapse' || style.display === 'none') {
    return false;
  }
  return true;
}

export function ToastViewport({
  placement = 'bottom-right',
  className,
  isDefaultAutoMount = false,
}: InternalToastViewportProps) {
  const registry = useContext(ToastExternalViewportContext);
  useIsoLayoutEffect(() => {
    if (isDefaultAutoMount || !registry) return;
    return registry.registerExternal();
  }, [isDefaultAutoMount, registry]);
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection();
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const handleViewportFocus = useCallback((event: ReactFocusEvent<HTMLDivElement>) => {
    const related = event.relatedTarget;
    const viewport = event.currentTarget;
    if (
      related instanceof HTMLElement &&
      !viewport.contains(related) &&
      related !== document.body &&
      related !== document.documentElement &&
      isFocusableToastTarget(related)
    ) {
      prevFocusRef.current = related;
    }
  }, []);

  const restoreFocusAfterDismiss = useCallback((toastRoot: HTMLElement | null) => {
    queueMicrotask(() => {
      if (typeof document === 'undefined') return;
      const active = document.activeElement;
      const needsRestore =
        active === null ||
        active === document.body ||
        active === document.documentElement ||
        (toastRoot !== null && toastRoot.contains(active));
      if (!needsRestore) return;

      const prev = prevFocusRef.current;
      if (isFocusableToastTarget(prev) && !viewportRef.current?.contains(prev)) {
        prev.focus({ preventScroll: true });
        return;
      }
      prevFocusRef.current = null;

      const topModal = getTopmostModalContainer();
      if (topModal) {
        focusFirstInteractive(topModal)?.focus({ preventScroll: true });
      }
    });
  }, []);

  const clearPrevFocus = useCallback(() => {
    prevFocusRef.current = null;
  }, []);

  return (
    <>
      {dirAnchor}
      <BaseToast.Portal>
        <MonolithPortalScope dir={portalDir}>
          <ToastFocusRestoreContext.Provider value={restoreFocusAfterDismiss}>
            <BaseToast.Viewport
              ref={viewportRef}
              data-slot="toast-viewport"
              onFocus={handleViewportFocus}
              className={cn(
                'pointer-events-none fixed flex w-full max-w-[min(var(--panel-picker-max),calc(100vw-2*var(--space-loose)))] flex-col gap-[var(--space-tight)] outline-none',
                PLACEMENT_CLASSES[placement],
                className,
              )}
              style={{ zIndex: zLayer('toast') }}
            >
              <ToastList onEmpty={clearPrevFocus} placement={placement} />
            </BaseToast.Viewport>
          </ToastFocusRestoreContext.Provider>
        </MonolithPortalScope>
      </BaseToast.Portal>
    </>
  );
}

export function ToastProvider({
  children,
  timeout = 5000,
  limit = 3,
  placement = 'bottom-right',
  toastManager,
}: ToastProviderProps) {
  // The documented usage is `<ToastProvider>` + `useToast()`; the 7 s action window and the merge of
  // repeated events live in the manager, so the provider has to own one by default. Passing a
  // manager still wins, and building one here keeps the wrapped behaviour for every consumer.
  const manager = useMemo(() => toastManager ?? createToastManager(), [toastManager]);
  const coalesceState = useMemo<ToastCoalesceState>(
    () =>
      MANAGER_COALESCE_STATE.get(manager) ?? {
        recent: new Map(),
        activeIds: new Set(),
      },
    [manager],
  );
  const [externalCount, setExternalCount] = useState(0);
  const registry = useMemo(
    () => ({
      registerExternal: () => {
        setExternalCount((c) => c + 1);
        return () => setExternalCount((c) => Math.max(0, c - 1));
      },
    }),
    [],
  );
  return (
    <BaseToast.Provider
      timeout={timeout}
      limit={limit}
      toastManager={manager}
    >
      <ToastCoalesceContext.Provider value={coalesceState}>
        <ToastExternalViewportContext.Provider value={registry}>
          {children}
          {externalCount === 0 && (
            <ToastViewport placement={placement} isDefaultAutoMount />
          )}
        </ToastExternalViewportContext.Provider>
      </ToastCoalesceContext.Provider>
    </BaseToast.Provider>
  );
}

export const Toast = {
  Provider: ToastProvider,
  Viewport: ToastViewport,
  useToast,
  createToastManager,
};
