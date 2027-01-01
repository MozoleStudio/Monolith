import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ComponentPropsWithoutRef, CSSProperties, ElementType, ReactNode, RefObject } from 'react';
import {
  APCA_PREFERRED,
  ROOT_COLORS,
  SURFACE_COLORS,
  apcaContrast,
  cornerClearance,
  cornerRadius,
  innerCornerRadius,
  resolveAccentTokens,
  solveInteractiveStateFills,
} from '@mozole/monolith-core';
import type { Density, ThemePolarity } from '@mozole/monolith-core';
import { MeniscusGlassFilter } from '../components/MeniscusGlassFilter.tsx';
import { ScrollbarHost } from '../components/scrollbar-host.tsx';
import {
  blockInteriorPadding,
  inlineInteriorPadding,
} from '../components/interior-padding.ts';
import { useIsoLayoutEffect } from '../utils/iso-layout-effect.ts';
import { DirectionProvider, useDirection } from '@base-ui/react/direction-provider';

export interface MonolithContextValue {
  density: Density;
  theme: ThemePolarity;
  radialScrim: boolean;
  reducedTransparency: boolean;
}

const MonolithContext = createContext<MonolithContextValue>({
  density: 'editorial',
  theme: 'dark',
  radialScrim: true,
  reducedTransparency: false,
});

const MonolithNestedContext = createContext<boolean>(false);

interface MonolithScopeState {
  accent?: string;
  fonts?: MonolithFonts;
  cssVars: Readonly<Record<string, string>> | null;
  rootDirection?: 'ltr' | 'rtl';
  externalRtl?: boolean;
}

const EMPTY_SCOPE_STATE: MonolithScopeState = { cssVars: null };
const MonolithScopeContext = createContext<MonolithScopeState>(EMPTY_SCOPE_STATE);

/**
 * Tracks the document root's computed text direction (`ltr` / `rtl`) in an SSR-safe manner:
 * initializes to `'ltr'` during SSR and the initial hydration pass, then syncs pre-paint
 * via `useIsoLayoutEffect` and observes live `dir`/`style`/`class` mutations on `html`/`body`.
 */
function useDocumentDirection(enabled: boolean): 'ltr' | 'rtl' {
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');

  useIsoLayoutEffect(() => {
    if (!enabled || typeof document === 'undefined' || typeof getComputedStyle !== 'function') {
      return;
    }
    const syncRootDir = () => {
      const rootEl = document.body ?? document.documentElement;
      setDirection(getComputedStyle(rootEl).direction === 'rtl' ? 'rtl' : 'ltr');
    };
    syncRootDir();
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(syncRootDir);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['dir', 'style', 'class'],
    });
    if (document.body) {
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['dir', 'style', 'class'],
      });
    }
    return () => observer.disconnect();
  }, [enabled]);

  return direction;
}

const FrostedAncestorContext = createContext<boolean>(false);
const FrostedStepDownContext = createContext<boolean>(false);

interface FrostedRegistryToken {
  release: () => void;
}

type FrostedRegister = (id: string) => FrostedRegistryToken;

const NOOP_REGISTER: FrostedRegister = () => ({ release: () => {} });
const EMPTY_ORDERS: ReadonlyMap<string, number> = new Map();

interface FrostedOrdersStore {
  getSnapshot: () => ReadonlyMap<string, number>;
  subscribe: (listener: () => void) => () => void;
  register: FrostedRegister;
}

const NOOP_FROSTED_STORE: FrostedOrdersStore = {
  getSnapshot: () => EMPTY_ORDERS,
  subscribe: () => () => {},
  register: NOOP_REGISTER,
};

// Keyed by React's `useId`, not by a counter: a surface may register twice (the same dialog
// content mounts, unmounts and mounts again), and a counter would leave the first id behind.
// Storing the map outside React state prevents root MonolithProvider re-renders on overlay toggle.
function createFrostedOrdersStore(): FrostedOrdersStore {
  let orders: ReadonlyMap<string, number> = EMPTY_ORDERS;
  let sequence = 0;
  const listeners = new Set<() => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    getSnapshot: () => orders,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    register: (id) => {
      const order = (sequence += 1);
      const next = new Map(orders);
      next.set(id, order);
      orders = next;
      notify();
      return {
        release: () => {
          if (!orders.has(id)) return;
          const updated = new Map(orders);
          updated.delete(id);
          orders = updated;
          notify();
        },
      };
    },
  };
}

/**
 * Per-provider-instance store for open primary frosted overlays. Its identity stays stable
 * across the lifetime of a root provider, so only consumers subscribed via `useSyncExternalStore`
 * re-render when overlays open or close.
 */
const FrostedStoreContext = createContext<FrostedOrdersStore>(NOOP_FROSTED_STORE);

export interface MonolithFonts {
  sans?: string;
  display?: string;
  serif?: string;
  mono?: string;
}

export interface MonolithProviderProps {
  density?: Density;
  theme?: ThemePolarity;
  /** Optional custom brand hex color (#rrggbb); computes OKLCH 100-900 scale and APCA-locked tokens. */
  accent?: string;
  /** Optional consumer typeface overrides synced to --font-sans, --font-display, --font-serif, and --font-mono. */
  fonts?: MonolithFonts;
  /** Mounts the singleton SVG cubic meniscus-glass filter once at the root provider (default: true). */
  includeGlassFilter?: boolean;
  /**
   * `monolith` (default) hides the native scrollbar everywhere on the page and draws the Monolith
   * track instead; `native` leaves the browser's scrollbars alone.
   */
  scrollbars?: 'monolith' | 'native';
  /**
   * Enables the 9-stop C² radial scrim on modal overlays centered on the opened popup (default: true).
   * Nested providers inherit the parent setting when omitted.
   */
  radialScrim?: boolean;
  /**
   * Collapses Clear and Frosted optical glass to opaque surfaces programmatically.
   * Provides an explicit accessibility fallback on browsers lacking `prefers-reduced-transparency`
   * support (such as Firefox). Nested providers inherit the parent setting when omitted.
   */
  reducedTransparency?: boolean;
  children: ReactNode;
}

const HEX_COLOR_RE = /^#?[0-9a-fA-F]{6}$/;

function resolveHighContrastFocus(
  resolved: ReturnType<typeof resolveAccentTokens>,
  theme: ThemePolarity,
): string {
  const extreme = theme === 'dark' ? resolved.scale[0]! : resolved.scale[8]!;
  const surfaces = [
    SURFACE_COLORS[theme][1],
    SURFACE_COLORS[theme][2],
    SURFACE_COLORS[theme][3],
  ];
  const worstLc = Math.min(...surfaces.map((surface) => Math.abs(apcaContrast(extreme.hex, surface))));
  if (worstLc >= APCA_PREFERRED.primary) {
    return extreme.hex;
  }
  return theme === 'dark' ? ROOT_COLORS.light : ROOT_COLORS.dark;
}

export function MonolithProvider({
  density = 'editorial',
  theme = 'dark',
  accent,
  fonts,
  includeGlassFilter = true,
  scrollbars = 'monolith',
  radialScrim,
  reducedTransparency,
  children,
}: MonolithProviderProps) {
  const isNested = useContext(MonolithNestedContext);
  const parentContext = useContext(MonolithContext);
  const parentScope = useContext(MonolithScopeContext);
  const parentFrostedStore = useContext(FrostedStoreContext);
  const parentDirection = useDirection();
  const docDirection = useDocumentDirection(!isNested);
  const hasExternalRtl = isNested ? Boolean(parentScope.externalRtl) : parentDirection === 'rtl';
  const resolvedRootDirection: 'ltr' | 'rtl' = hasExternalRtl ? 'rtl' : docDirection;
  const effectiveRadialScrim = radialScrim ?? (isNested ? parentContext.radialScrim : true);
  const effectiveReducedTransparency =
    reducedTransparency ?? (isNested ? parentContext.reducedTransparency : false);
  const [ownFrostedStore] = useState<FrostedOrdersStore | null>(() =>
    isNested ? null : createFrostedOrdersStore(),
  );
  // Nested providers re-provide the parent's store unchanged so the whole provider
  // tree shares one open stack; only the root provider owns the store above.
  const frostedStore: FrostedOrdersStore = isNested
    ? parentFrostedStore
    : (ownFrostedStore ?? NOOP_FROSTED_STORE);

  const value = useMemo<MonolithContextValue>(
    () => ({
      density,
      theme,
      radialScrim: effectiveRadialScrim,
      reducedTransparency: effectiveReducedTransparency,
    }),
    [density, theme, effectiveRadialScrim, effectiveReducedTransparency],
  );

  const [prefersContrastMore, setPrefersContrastMore] = useState(false);

  useIsoLayoutEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia('(prefers-contrast: more)');
    setPrefersContrastMore(mql.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setPrefersContrastMore(event.matches);
    };
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    }
    mql.addListener(onChange);
    return () => mql.removeListener(onChange);
  }, []);

  const effectiveAccent = accent ?? parentScope.accent;

  const accentCssVars = useMemo<Record<string, string> | null>(() => {
    const trimmedAccent = effectiveAccent?.trim();
    if (!trimmedAccent || !HEX_COLOR_RE.test(trimmedAccent)) return null;
    const resolved = resolveAccentTokens(trimmedAccent);
    const interactiveStates = solveInteractiveStateFills(
      resolved.baseHex,
      resolved.onAccent,
      theme,
    );
    const focusColor = prefersContrastMore
      ? resolveHighContrastFocus(resolved, theme)
      : theme === 'dark'
        ? resolved.darkFocus
        : resolved.lightFocus;
    const vars: Record<string, string> = {
      '--accent': resolved.baseHex,
      '--accent-base': resolved.baseHex,
      '--on-accent': resolved.onAccent,
      '--accent-hover': interactiveStates.hoverPreservedStandard
        ? 'oklch(from var(--accent) calc(l + var(--hover-delta-l)) c h)'
        : interactiveStates.hoverHex,
      '--accent-active': interactiveStates.activePreservedStandard
        ? 'oklch(from var(--accent) calc(l + var(--active-delta-l)) c h)'
        : interactiveStates.activeHex,
      '--accent-focus': focusColor,
      '--accent-indicator': theme === 'dark' ? resolved.darkIndicator : resolved.lightIndicator,
    };
    for (const stop of resolved.scale) {
      vars[`--color-accent-${stop.step}`] = stop.hex;
    }
    return vars;
  }, [effectiveAccent, theme, prefersContrastMore]);

  const fontSans = fonts?.sans?.trim() || parentScope.fonts?.sans || undefined;
  const fontDisplay = fonts?.display?.trim() || parentScope.fonts?.display || undefined;
  const fontSerif = fonts?.serif?.trim() || parentScope.fonts?.serif || undefined;
  const fontMono = fonts?.mono?.trim() || parentScope.fonts?.mono || undefined;

  const effectiveFonts = useMemo<MonolithFonts | undefined>(() => {
    if (!fontSans && !fontDisplay && !fontSerif && !fontMono) return undefined;
    return { sans: fontSans, display: fontDisplay, serif: fontSerif, mono: fontMono };
  }, [fontSans, fontDisplay, fontSerif, fontMono]);

  const fontCssVars = useMemo<Record<string, string> | null>(() => {
    const vars: Record<string, string> = {};
    if (fontSans) vars['--font-sans'] = fontSans;
    if (fontDisplay) vars['--font-display'] = fontDisplay;
    if (fontSerif) vars['--font-serif'] = fontSerif;
    if (fontMono) vars['--font-mono'] = fontMono;
    return Object.keys(vars).length > 0 ? vars : null;
  }, [fontSans, fontDisplay, fontSerif, fontMono]);

  const syncedCssVars = useMemo<Record<string, string> | null>(() => {
    if (!accentCssVars && !fontCssVars) return null;
    return { ...accentCssVars, ...fontCssVars };
  }, [accentCssVars, fontCssVars]);

  const scopeRootDirection = isNested ? parentScope.rootDirection : docDirection;
  const scopeState = useMemo<MonolithScopeState>(
    () => ({
      accent: effectiveAccent,
      fonts: effectiveFonts,
      cssVars: syncedCssVars,
      rootDirection: scopeRootDirection,
      externalRtl: hasExternalRtl,
    }),
    [effectiveAccent, effectiveFonts, syncedCssVars, scopeRootDirection, hasExternalRtl],
  );

  // Root provider syncs theme, density, custom accent, and font CSS variables to documentElement
  // so portals mounted under document.body resolve the same tokens.
  useEffect(() => {
    if (isNested || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-density', density);
    root.setAttribute('data-scrollbars', scrollbars);
    if (effectiveReducedTransparency) {
      root.setAttribute('data-reduced-transparency', 'true');
    } else {
      root.removeAttribute('data-reduced-transparency');
    }
    if (syncedCssVars) {
      for (const [key, val] of Object.entries(syncedCssVars)) {
        root.style.setProperty(key, val);
      }
    }
    return () => {
      delete root.dataset.scrollbars;
      root.removeAttribute('data-reduced-transparency');
      if (syncedCssVars) {
        for (const key of Object.keys(syncedCssVars)) {
          root.style.removeProperty(key);
        }
      }
    };
  }, [isNested, theme, density, scrollbars, effectiveReducedTransparency, syncedCssVars]);

  const providerContent = (
    <MonolithNestedContext.Provider value={true}>
      <MonolithScopeContext.Provider value={scopeState}>
        <FrostedStoreContext.Provider value={frostedStore}>
          <MonolithContext.Provider value={value}>
            {!isNested && includeGlassFilter ? <MeniscusGlassFilter /> : null}
            {!isNested && scrollbars === 'monolith' ? <ScrollbarHost /> : null}
            <div
              data-theme={theme}
              data-density={density}
              data-reduced-transparency={effectiveReducedTransparency ? 'true' : undefined}
              className="font-[family-name:var(--font-sans)]"
              style={{
                display: 'contents',
                fontSize: 'var(--type-base)',
                ...(syncedCssVars as CSSProperties | null),
              }}
            >
              {children}
            </div>
          </MonolithContext.Provider>
        </FrostedStoreContext.Provider>
      </MonolithScopeContext.Provider>
    </MonolithNestedContext.Provider>
  );

  return isNested ? (
    providerContent
  ) : (
    <DirectionProvider direction={resolvedRootDirection}>{providerContent}</DirectionProvider>
  );
}

export function useMonolith(): MonolithContextValue {
  return useContext(MonolithContext);
}

/**
 * Detects a local text-direction override (`dir="rtl"` / `dir="ltr"`) on an ancestor
 * inside the document so portaled overlays mounted under `document.body` inherit the
 * direction of their origin subtree.
 */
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

/**
 * Tracks the local direction of a portal's origin subtree. Pass `targetRef` when the
 * component already mounts a host element in the origin tree; omit it to receive a
 * zero-layout hidden anchor span.
 */
export function useLocalDirection(
  explicitDir?: string,
  targetRef?: RefObject<HTMLElement | null>,
): { dir: string | undefined; anchor: ReactNode } {
  const internalAnchorRef = useRef<HTMLSpanElement | null>(null);
  const [localDir, setLocalDir] = useState<'ltr' | 'rtl' | undefined>(undefined);
  const normalizedExplicit = explicitDir?.toLowerCase();
  const concreteDir =
    normalizedExplicit === 'ltr' || normalizedExplicit === 'rtl' ? normalizedExplicit : undefined;

  useIsoLayoutEffect(() => {
    if (concreteDir !== undefined) {
      setLocalDir(undefined);
      return;
    }
    const anchorEl = targetRef ? targetRef.current : internalAnchorRef.current;
    if (!anchorEl || typeof document === 'undefined') return;
    const syncDir = () => {
      setLocalDir(detectLocalDirection(anchorEl));
    };
    syncDir();
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(syncDir);
    let node: HTMLElement | null = anchorEl;
    while (node) {
      observer.observe(node, {
        attributes: true,
        attributeFilter: ['dir', 'style', 'class'],
      });
      node = node.parentElement;
    }
    return () => observer.disconnect();
  }, [concreteDir, targetRef]);

  const anchor = targetRef ? null : (
    <span ref={internalAnchorRef} hidden aria-hidden="true" />
  );

  return { dir: concreteDir ?? localDir, anchor };
}

export interface MonolithPortalScopeProps {
  dir?: string;
  children: ReactNode;
}

/**
 * Re-establishes the nearest `MonolithProvider` / `DensityScope` tokens (`data-theme`,
 * `data-density`, custom accent/font CSS variables, and optional origin `dir`) inside
 * portaled DOM subtrees mounted under `document.body`.
 */
export function MonolithPortalScope({ dir, children }: MonolithPortalScopeProps) {
  const { theme, density, reducedTransparency } = useMonolith();
  const { cssVars, rootDirection: providerRootDir, externalRtl } = useContext(MonolithScopeContext);
  // Reuse the caller's existing direction resolution (`useLocalDirection`):
  // a concrete `dir` here already encodes a local subtree override (incl.
  // live subtree flips) or an explicit component `dir` prop. Base UI's
  // floating placement only consults its own direction context, so feed it
  // the same resolved value: explicit `dir`, else an explicit rtl consumer
  // DirectionProvider, else the root document direction (synced pre-paint;
  // `dir="auto"` falls through like unset).
  const consumerDirection = useDirection();
  const trackRootDirection = dir !== 'rtl' && dir !== 'ltr';
  const rootDirection = useDocumentDirection(trackRootDirection);
  const hasExplicitConsumerRtl =
    consumerDirection === 'rtl' &&
    (Boolean(externalRtl) || providerRootDir === undefined || providerRootDir !== 'rtl');
  const resolvedDirection: 'ltr' | 'rtl' =
    dir === 'rtl' || dir === 'ltr'
      ? dir
      : hasExplicitConsumerRtl || rootDirection === 'rtl'
        ? 'rtl'
        : 'ltr';
  // Stamp `dir` only when resolution came from a non-root source (concrete
  // prop or explicit consumer DirectionProvider). Root-resolved portals inherit
  // the document direction directly so CSS mirroring follows live html/body flips
  // synchronously while the observer updates React state.
  const stampedDirection =
    dir === 'rtl' || dir === 'ltr' || hasExplicitConsumerRtl ? resolvedDirection : undefined;

  return (
    <div
      data-slot="monolith-portal-scope"
      data-theme={theme}
      data-density={density}
      data-reduced-transparency={reducedTransparency ? 'true' : undefined}
      dir={stampedDirection}
      className="font-[family-name:var(--font-sans)]"
      style={{
        display: 'contents',
        fontSize: 'var(--type-base)',
        ...(cssVars as CSSProperties | null),
      }}
    >
      <DirectionProvider direction={resolvedDirection}>{children}</DirectionProvider>
    </div>
  );
}

export interface DensityScopeProps {
  density: Density;
  /**
   * When `true` (default), renders a `<div data-density={density} style={{ display: 'contents' }}>`
   * wrapper so CSS density custom properties cascade to children. Set `false` when the host
   * element stamps `data-density={density}` directly to preserve its DOM structure.
   */
  wrapper?: boolean;
  children: ReactNode;
}

/**
 * Overrides density for a subtree without modifying `document.documentElement`,
 * mounting a second `MeniscusGlassFilter`, or replacing the parent `theme` or frosted
 * registry contexts.
 */
export function DensityScope({
  density,
  wrapper = true,
  children,
}: DensityScopeProps) {
  const { theme, radialScrim, reducedTransparency } = useMonolith();
  const value = useMemo<MonolithContextValue>(
    () => ({ density, theme, radialScrim, reducedTransparency }),
    [density, theme, radialScrim, reducedTransparency],
  );

  return (
    <MonolithContext.Provider value={value}>
      {wrapper ? (
        <div
          data-density={density}
          style={{ display: 'contents', fontSize: 'var(--type-base)' }}
        >
          {children}
        </div>
      ) : (
        children
      )}
    </MonolithContext.Provider>
  );
}

/**
 * Marks a primary frosted glass overlay (Dialog, AlertDialog, Drawer, CommandPalette,
 * or full-screen FloatingNav sheet) as active while mounted, propagating frosted ancestor
 * state so nested or global overlays step down to solid --surface-3.
 */
export function FrostedPrimaryBoundary({
  active = true,
  children,
}: {
  active?: boolean;
  children: ReactNode;
}) {
  if (!active) {
    return <>{children}</>;
  }

  return (
    <FrostedAncestorContext.Provider value={true}>
      {children}
    </FrostedAncestorContext.Provider>
  );
}

/**
 * Propagates frosted glass context into secondary overlays and portals while passing
 * the current overlay's step-down status to companion elements such as popup arrows.
 */
export function FrostedOverlayScope({
  steppedDown = false,
  children,
}: {
  steppedDown?: boolean;
  children: ReactNode;
}) {
  return (
    <FrostedStepDownContext.Provider value={steppedDown}>
      <FrostedAncestorContext.Provider value={true}>
        {children}
      </FrostedAncestorContext.Provider>
    </FrostedStepDownContext.Provider>
  );
}

export interface FrostedSurfaceOptions {
  /** Also step down when any primary frosted modal/drawer/sheet is open anywhere in the provider tree (for global portals such as Toast and Tooltip). */
  globalCheck?: boolean;
  /**
   * Marks the surface as a primary frosted overlay (Dialog, AlertDialog, Drawer, CommandPalette).
   * Primaries join the open stack; only the most recently opened one keeps its filter, so two
   * sibling dialogs never run two backdrop filters over the same pixels.
   */
  primary?: boolean;
}

/**
 * Joins the open stack while `active` and returns this surface's open order, or `null`. The order is
 * what a sibling comparison needs; a bare count cannot say which surface arrived last.
 */
function useFrostedPrimaryRegistration(
  active: boolean,
  openOrders: ReadonlyMap<string, number>,
  register: FrostedRegister,
): {
  id: string;
  order: number | null;
} {
  const id = useId();

  useEffect(() => {
    if (!active) return;
    const token = register(id);
    return () => token.release();
  }, [active, id, register]);

  return { id, order: openOrders.get(id) ?? null };
}

export function useFrostedSurface(options?: FrostedSurfaceOptions): {
  isSteppedDown: boolean;
  surfaceClass: 'glass-meniscus-frosted' | 'monolith-surface-stepped';
} {
  const hasAncestor = useContext(FrostedAncestorContext);
  const store = useContext(FrostedStoreContext);
  const openOrders = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const registration = useFrostedPrimaryRegistration(
    Boolean(options?.primary),
    openOrders,
    store.register,
  );
  const topOrder = openOrders.size > 0 ? Math.max(...openOrders.values()) : null;
  // A primary that is not the newest open surface steps down even though its own boundary is not
  // above it — two sibling dialogs land exactly here.
  const supersededBySibling =
    registration.order !== null && topOrder !== null && registration.order !== topOrder;
  const activeCount = openOrders.size;
  const isSteppedDown =
    hasAncestor || supersededBySibling || Boolean(options?.globalCheck && activeCount > 0);
  return {
    isSteppedDown,
    surfaceClass: isSteppedDown ? 'monolith-surface-stepped' : 'glass-meniscus-frosted',
  };
}

/**
 * Drop-in replacement for `useFrostedSurface()` called without options: without `primary`
 * or `globalCheck` the registry contributes nothing (the surface never joins the open
 * stack), so step-down derives from frosted ancestor propagation alone. Reading only
 * `FrostedAncestorContext` means the surface never re-renders when unrelated overlays
 * open or close. Call sites that pass `primary` or `globalCheck` must keep
 * `useFrostedSurface`.
 */
export function useFrostedAncestorSurface(): {
  isSteppedDown: boolean;
  surfaceClass: 'glass-meniscus-frosted' | 'monolith-surface-stepped';
} {
  const isSteppedDown = useContext(FrostedAncestorContext);
  return {
    isSteppedDown,
    surfaceClass: isSteppedDown ? 'monolith-surface-stepped' : 'glass-meniscus-frosted',
  };
}

export function useFrostedStepDown(): boolean {
  return useContext(FrostedStepDownContext);
}

/**
 * Concentric nesting context propagating the outer shell short side,
 * accumulated padding, and border width to nested child controls.
 */
interface ConcentricContextValue {
  outerShortSide: number;
  accumulatedPadding: number;
  borderWidth: number;
}

const ConcentricContext = createContext<ConcentricContextValue | null>(null);

export function ConcentricProvider({
  outerShortSide,
  accumulatedPadding,
  borderWidth = 0,
  standalone = false,
  reset = false,
  children,
}: Omit<ConcentricContextValue, 'borderWidth'> & {
  borderWidth?: number;
  standalone?: boolean;
  reset?: boolean;
  children: ReactNode;
}) {
  const { density } = useMonolith();
  const parent = useContext(ConcentricContext);
  const value = useMemo<ConcentricContextValue | null>(() => {
    if (reset) return null;
    if (!standalone && parent) {
      const parentInner = innerCornerRadius(
        parent.outerShortSide,
        parent.accumulatedPadding,
        density,
        parent.borderWidth,
      );
      const ownOuter = cornerRadius(outerShortSide, 0, density);
      if (parentInner > 0 && parentInner < ownOuter) {
        return {
          outerShortSide: parent.outerShortSide,
          accumulatedPadding: parent.accumulatedPadding + accumulatedPadding,
          borderWidth: parent.borderWidth + borderWidth,
        };
      }
    }
    return { outerShortSide, accumulatedPadding, borderWidth };
  }, [reset, standalone, parent, density, outerShortSide, accumulatedPadding, borderWidth]);
  return (
    <ConcentricContext.Provider value={value}>
      {children}
    </ConcentricContext.Provider>
  );
}

/**
 * Resets ancestor concentric context inside spacious panels (Card md/lg, Dialog, Drawer)
 * and portals so free-standing child controls compute their own hyperbolic radius.
 */
export function ConcentricReset({ children }: { children: ReactNode }) {
  return (
    <ConcentricContext.Provider value={null}>
      {children}
    </ConcentricContext.Provider>
  );
}

/**
 * Signals that direct full-bleed child surfaces (such as Carousel slides) sit flush
 * inside a parent clipping viewport that owns the outer superellipse mask.
 */
const FlushClipContext = createContext<boolean>(false);

export function FlushClipProvider({
  value = true,
  children,
}: {
  value?: boolean;
  children: ReactNode;
}) {
  return (
    <FlushClipContext.Provider value={value}>
      {children}
    </FlushClipContext.Provider>
  );
}

export function useFlushClip(): boolean {
  return useContext(FlushClipContext);
}

export interface ConcentricRadiusOptions {
  /** When true, ignores any ancestor ConcentricContext (required for portaled overlays). */
  standalone?: boolean;
}

export function useConcentricRadius(
  ownShortSide: number,
  ownPaddingFromParent: number = 0,
  options?: ConcentricRadiusOptions,
): number {
  const { density } = useMonolith();
  const ownRadius = cornerRadius(ownShortSide, 0, density);
  const parent = useContext(ConcentricContext);
  if (options?.standalone || !parent) {
    return ownRadius;
  }
  const totalPad = parent.accumulatedPadding + ownPaddingFromParent;
  const nestedRadius = innerCornerRadius(
    parent.outerShortSide,
    totalPad,
    density,
    parent.borderWidth,
  );
  // When padding reaches (R - b) / gamma, nested radius drops to 0; free-standing children keep their own radius.
  if (nestedRadius <= 0) {
    return ownRadius;
  }
  return Math.min(ownRadius, nestedRadius);
}

/**
 * Tracks an element's true layout dimensions via ResizeObserver (borderBoxSize / offsetWidth,
 * unaffected by CSS transforms) and computes its Monolith hyperbolic corner radius.
 *
 * The measurement feeds back into the element it measures: the short side picks the radius, the
 * radius picks the shell padding and the children's radii, and both move the border box. One
 * padding step is 2px of box, and a child's own step adds another 2px, so a 4px change can be
 * nothing but the previous frame's answer. Re-reading it makes the surface answer its own answer
 * forever (oscillating between adjacent padding steps). Changes below one
 * full round trip are ignored, and 6px of short side is at most 0.4px of radius at the radii this
 * system resolves.
 */
const MEASURED_HYSTERESIS_PX = 6;

/** How long after an accepted reading a reversal still counts as the loop echoing itself. */
const PING_PONG_WINDOW_MS = 120;

type HeightAnimEntry = { target: HTMLElement; start: number; end: number };

const PADDING_PROP_KEYS = {
  'padding-top': 'paddingTop',
  'padding-bottom': 'paddingBottom',
  'padding-left': 'paddingLeft',
  'padding-right': 'paddingRight',
} as const;

const BLOCK_ANIM_PROPS = new Set<string>([
  'height',
  'grid-template-rows',
  'padding-top',
  'padding-bottom',
  'padding-left',
  'padding-right',
]);

const MAX_ANIM_CACHE_MS = 600;

function readAnimationRemainingMs(animation: CSSTransition, effect: KeyframeEffect): number {
  const timing = typeof effect.getComputedTiming === 'function' ? effect.getComputedTiming() : null;
  const endTime = typeof timing?.endTime === 'number' ? timing.endTime : 0;
  const currentTime = typeof animation.currentTime === 'number' ? animation.currentTime : 0;
  const remaining = Math.max(0, endTime - currentTime);
  return Number.isFinite(remaining) ? remaining : 0;
}

function isPositionedOutOfFlow(target: HTMLElement, host: HTMLElement): boolean {
  if (target === host) return false;
  const pos = getComputedStyle(target).position;
  return pos === 'absolute' || pos === 'fixed';
}

function measureGridRowSettledHeight(target: HTMLElement): { start: number; end: number } {
  // Chromium returns the current interpolated pixel size in both keyframes of a
  // `grid-template-rows` CSSTransition, so determine settled open/closed from DOM state.
  const isClosing =
    target.getAttribute('aria-hidden') === 'true' ||
    target.hasAttribute('inert') ||
    target.getAttribute('data-panel-open') === 'false' ||
    (target.classList.contains('grid-rows-[0fr]') &&
      !target.classList.contains('grid-rows-[1fr]')) ||
    target.style.gridTemplateRows === '0fr' ||
    target.style.gridTemplateRows === '0px';
  if (isClosing) return { start: 1, end: 0 };

  const targetStyle = getComputedStyle(target);
  const targetChromeY =
    (Number.parseFloat(targetStyle.paddingTop) || 0) +
    (Number.parseFloat(targetStyle.paddingBottom) || 0) +
    (Number.parseFloat(targetStyle.borderTopWidth) || 0) +
    (Number.parseFloat(targetStyle.borderBottomWidth) || 0);
  const firstChild = target.firstElementChild as HTMLElement | null;
  if (!firstChild) {
    return { start: 0, end: target.scrollHeight + targetChromeY };
  }
  const childStyle = getComputedStyle(firstChild);
  const borderY =
    (Number.parseFloat(childStyle.borderTopWidth) || 0) +
    (Number.parseFloat(childStyle.borderBottomWidth) || 0);
  return { start: 0, end: firstChild.scrollHeight + borderY + targetChromeY };
}

function resolvePaddingDelta(
  property: keyof typeof PADDING_PROP_KEYS,
  lastFrame: Record<string, unknown> | undefined,
  hostStyle: CSSStyleDeclaration,
): { block: number; inline: number } {
  const key = PADDING_PROP_KEYS[property];
  const end = Number.parseFloat(String(lastFrame?.[key] ?? ''));
  const now = Number.parseFloat(hostStyle[key]);
  if (!Number.isFinite(end) || !Number.isFinite(now)) return { block: 0, inline: 0 };
  const diff = end - now;
  return property === 'padding-top' || property === 'padding-bottom'
    ? { block: diff, inline: 0 }
    : { block: 0, inline: diff };
}

function computeHeightAnimsDelta(
  host: HTMLElement,
  heightAnims: HeightAnimEntry[],
  currentHeights: number[],
): number {
  let heightDelta = 0;
  for (let i = 0; i < heightAnims.length; i++) {
    const { target, start, end } = heightAnims[i]!;
    let settled = end;
    const isOpening = end > 0 && !(Number.isFinite(start) && start >= end);
    if (isOpening && target !== host) {
      const targetStyle = getComputedStyle(target);
      if (targetStyle.overflowY !== 'auto' && targetStyle.overflowY !== 'scroll') {
        const borderY =
          (Number.parseFloat(targetStyle.borderTopWidth) || 0) +
          (Number.parseFloat(targetStyle.borderBottomWidth) || 0);
        let contentHeight = target.scrollHeight + borderY;
        const maxH = Number.parseFloat(targetStyle.maxHeight);
        if (Number.isFinite(maxH)) contentHeight = Math.min(contentHeight, maxH);
        settled = Math.max(end, contentHeight);
      }
    }
    heightDelta += settled - currentHeights[i]!;
  }
  return heightDelta;
}

function probeInlineReflowDelta(
  el: HTMLElement,
  hs: CSSStyleDeclaration,
  inlineSize: number,
  padInlineDelta: number,
  skipReflow: boolean,
  measureHeightAnims: () => void,
): number | null {
  const isBorderBox = hs.boxSizing === 'border-box';
  const horizChrome = isBorderBox
    ? 0
    : (Number.parseFloat(hs.paddingLeft) || 0) +
      (Number.parseFloat(hs.paddingRight) || 0) +
      (Number.parseFloat(hs.borderLeftWidth) || 0) +
      (Number.parseFloat(hs.borderRightWidth) || 0);
  const probeMaxW = inlineSize - horizChrome - padInlineDelta;
  if (probeMaxW <= 1) return null;

  const untransformed = hs.transform === 'none';
  const baseBlock = untransformed ? el.getBoundingClientRect().height : el.offsetHeight;
  const prevMaxWidth = el.style.maxWidth;
  const prevMaxWidthPriority = el.style.getPropertyPriority('max-width');
  try {
    el.style.setProperty('max-width', `${probeMaxW}px`);
    const probedBlock = untransformed ? el.getBoundingClientRect().height : el.offsetHeight;
    measureHeightAnims();
    return skipReflow ? 0 : probedBlock - baseBlock;
  } finally {
    if (prevMaxWidth) {
      el.style.setProperty('max-width', prevMaxWidth, prevMaxWidthPriority);
    } else {
      el.style.removeProperty('max-width');
    }
  }
}

function assignRefValue<T>(
  target: RefObject<T | null> | ((el: T | null) => void) | null,
  value: T | null,
): void {
  if (typeof target === 'function') {
    target(value);
  } else if (target && 'current' in target) {
    (target as { current: T | null }).current = value;
  }
}

export function useMeasuredRadius<T extends HTMLElement>(
  ref: RefObject<T | null> | ((el: T | null) => void) | null,
  fallbackShortSide: number,
  ownPaddingFromParent: number = 0,
  options?: ConcentricRadiusOptions,
): { radius: number; shortSide: number; measureRef: (el: T | null) => void } {
  const [measuredShortSide, setMeasuredShortSide] = useState<number>(fallbackShortSide);
  const [node, setNode] = useState<T | null>(null);
  const forwardedRef = useRef(ref);
  const internalElRef = useRef<T | null>(null);
  const activeElRef = useRef<T | null>(null);
  const prevFallbackRef = useRef<number>(fallbackShortSide);
  const syncStepsRef = useRef(0);
  const measureNowRef = useRef<(() => void) | null>(null);
  /** Last value actually applied, so the band compares against what is on screen. */
  const appliedRef = useRef<number | null>(null);
  /** Value active just before `appliedRef`, catching 2-cycle self-oscillation at constant width. */
  const prevAppliedRef = useRef<number | null>(null);
  /** Inline size at the last accepted reading, distinguishing layout echo from external resize. */
  const prevInlineRef = useRef<number | null>(null);
  /** Sign of the last accepted change: a small reversal is the surface answering itself. */
  const directionRef = useRef(0);
  /** When the last reading was accepted, so a reversal can be told from a real resize. */
  const appliedAtRef = useRef(0);
  /** When the shell last saw an active height/padding transition, scoping the 400ms settle tail. */
  const lastAnimatingAtRef = useRef(0);

  useIsoLayoutEffect(() => {
    const prevRef = forwardedRef.current;
    forwardedRef.current = ref;
    if (prevRef !== ref && internalElRef.current !== null && typeof ref !== 'function') {
      assignRefValue(forwardedRef.current, internalElRef.current);
    }
  }, [ref]);

  const measureRef = useCallback((el: T | null) => {
    if (internalElRef.current !== el) {
      internalElRef.current = el;
      setNode(el);
    }
    assignRefValue(forwardedRef.current, el);
  }, []);

  useIsoLayoutEffect(() => {
    const targetRef = forwardedRef.current;
    const el =
      node ??
      internalElRef.current ??
      (targetRef && typeof targetRef !== 'function' ? targetRef.current : null);
    if (el !== activeElRef.current || prevFallbackRef.current !== fallbackShortSide) {
      activeElRef.current = el;
      prevFallbackRef.current = fallbackShortSide;
      appliedRef.current = null;
      prevAppliedRef.current = null;
      prevInlineRef.current = null;
      directionRef.current = 0;
      syncStepsRef.current = 0;
      lastAnimatingAtRef.current = 0;
      if (!el) {
        setMeasuredShortSide(fallbackShortSide);
      }
    }
    if (!el || typeof ResizeObserver === 'undefined') {
      measureNowRef.current = null;
      return;
    }
    /**
     * Net block-size change still owed by running `height` and host `padding` transitions.
     * A shell whose height animates open or closed resolves its radius against the settled height,
     * including any wrapping reflow caused by the host's own inline padding gliding inward, so
     * R(S0) stays constant for the whole motion instead of drifting or snapping when transitions end.
     */
    const pendingBlockDelta = (
      inlineSize: number,
    ): { delta: number; animating: boolean; maxRemainingMs: number } => {
      if (typeof el.getAnimations !== 'function' || typeof CSSTransition === 'undefined') {
        return { delta: 0, animating: false, maxRemainingMs: 0 };
      }
      let padBlockDelta = 0;
      let padInlineDelta = 0;
      let hasPadAnims = false;
      let maxRemainingMs = 0;
      const heightAnims: HeightAnimEntry[] = [];
      let hostStyle: CSSStyleDeclaration | null = null;
      const readHostStyle = () => (hostStyle ??= getComputedStyle(el));

      for (const animation of el.getAnimations({ subtree: true })) {
        if (!(animation instanceof CSSTransition)) continue;
        const property = animation.transitionProperty;
        const effect = animation.effect as KeyframeEffect | null;
        const target = effect?.target as HTMLElement | null | undefined;
        if (!effect || !target) continue;
        const frames = effect.getKeyframes();
        const first = frames[0] as Record<string, unknown> | undefined;
        const last = frames[frames.length - 1] as Record<string, unknown> | undefined;
        if (property === 'height') {
          if (isPositionedOutOfFlow(target, el)) continue;
          const end = Number.parseFloat(String(last?.height ?? ''));
          const start = Number.parseFloat(String(first?.height ?? ''));
          if (Number.isFinite(end)) {
            heightAnims.push({ target, start, end });
            maxRemainingMs = Math.max(maxRemainingMs, readAnimationRemainingMs(animation, effect));
          }
        } else if (property === 'grid-template-rows') {
          if (isPositionedOutOfFlow(target, el)) continue;
          heightAnims.push({ target, ...measureGridRowSettledHeight(target) });
          maxRemainingMs = Math.max(maxRemainingMs, readAnimationRemainingMs(animation, effect));
        } else if (target === el && property in PADDING_PROP_KEYS) {
          hasPadAnims = true;
          maxRemainingMs = Math.max(maxRemainingMs, readAnimationRemainingMs(animation, effect));
          // The host's own padding glides to its settled value, changing both block size and child inline width.
          const padDelta = resolvePaddingDelta(
            property as keyof typeof PADDING_PROP_KEYS,
            last,
            readHostStyle(),
          );
          padBlockDelta += padDelta.block;
          padInlineDelta += padDelta.inline;
        }
      }

      if (!hasPadAnims && padBlockDelta === 0 && padInlineDelta === 0 && heightAnims.length === 0) {
        return { delta: 0, animating: false, maxRemainingMs: 0 };
      }
      const animating =
        heightAnims.length > 0 ||
        hasPadAnims ||
        Math.abs(padBlockDelta) > 0.25 ||
        Math.abs(padInlineDelta) > 0.25;

      const currentHeights = heightAnims.map(({ target }) => target.getBoundingClientRect().height);
      const canProbeInline =
        padInlineDelta > 0.1 &&
        !/\b(all|max-width|max-inline-size|width|inline-size)\b/.test(
          readHostStyle().transitionProperty,
        );

      let heightDelta = 0;
      const measureHeightAnims = () => {
        heightDelta = computeHeightAnimsDelta(el, heightAnims, currentHeights);
      };

      if (canProbeInline) {
        const reflowDelta = probeInlineReflowDelta(
          el,
          readHostStyle(),
          inlineSize,
          padInlineDelta,
          heightAnims.some((anim) => anim.target === el),
          measureHeightAnims,
        );
        if (reflowDelta !== null) {
          return { delta: padBlockDelta + reflowDelta + heightDelta, animating, maxRemainingMs };
        }
      }

      measureHeightAnims();
      return { delta: padBlockDelta + heightDelta, animating, maxRemainingMs };
    };
    let animCache: { inlineSize: number; expiresAt: number } | null = null;
    const cacheIfAnimating = (
      inlineSize: number,
      animating: boolean,
      maxRemainingMs: number,
    ) => {
      if (animating && maxRemainingMs > 0) {
        const ttlMs = Math.min(MAX_ANIM_CACHE_MS, Math.max(16, maxRemainingMs + 32));
        animCache = { inlineSize, expiresAt: performance.now() + ttlMs };
      } else {
        animCache = null;
      }
    };
    const readLayoutShortSide = (
      entry?: ResizeObserverEntry,
    ): { shortSide: number; inlineSize: number; animating: boolean } => {
      const box = entry?.borderBoxSize?.[0];
      if (box && box.inlineSize > 0 && box.blockSize > 0) {
        const pending = pendingBlockDelta(box.inlineSize);
        const baseBlock =
          pending.animating && getComputedStyle(el).transform === 'none'
            ? el.getBoundingClientRect().height
            : box.blockSize;
        const shortSide = Math.min(box.inlineSize, Math.max(1, baseBlock + pending.delta));
        cacheIfAnimating(box.inlineSize, pending.animating, pending.maxRemainingMs);
        return { shortSide, inlineSize: box.inlineSize, animating: pending.animating };
      }
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        const hs = getComputedStyle(el);
        const untransformed = hs.transform === 'none';
        const rect = untransformed ? el.getBoundingClientRect() : null;
        const inlineSize = rect && rect.width > 0 ? rect.width : el.offsetWidth;
        const pending = pendingBlockDelta(inlineSize);
        const baseBlock =
          pending.animating && rect ? rect.height : el.offsetHeight;
        const shortSide = Math.min(inlineSize, Math.max(1, baseBlock + pending.delta));
        cacheIfAnimating(inlineSize, pending.animating, pending.maxRemainingMs);
        return { shortSide, inlineSize, animating: pending.animating };
      }
      animCache = null;
      const rect = el.getBoundingClientRect();
      return {
        shortSide: Math.min(rect.width, rect.height),
        inlineSize: rect.width,
        animating: false,
      };
    };
    const update = ({
      shortSide: s,
      inlineSize,
      animating,
    }: {
      shortSide: number;
      inlineSize: number;
      animating: boolean;
    }) => {
      if (!(s > 0)) return;
      const applied = appliedRef.current;
      const delta = applied === null ? 0 : s - applied;
      const now = performance.now();
      if (animating) {
        lastAnimatingAtRef.current = now;
      }
      // Ignore <=2.5px padding-feedback / height-to-auto rounding echoes while transitions run
      // or during the 400ms tail after an animated transition; manual resizes bypass this tail.
      const withinSettleTail =
        animating || (lastAnimatingAtRef.current > 0 && now - lastAnimatingAtRef.current < 400);
      if (applied !== null && (withinSettleTail ? Math.abs(delta) <= 2.5 : Math.abs(delta) < 1)) return;
      if (applied !== null && Math.abs(delta) <= MEASURED_HYSTERESIS_PX) {
        // Drift in one direction is a real resize that happens to be small. A reversal is usually
        // the loop answering itself — suppress echoes while animating, in the ping-pong window,
        // or when returning to the prior reading at constant container width.
        if (Math.sign(delta) === 0) return;
        const reversal = directionRef.current !== 0 && Math.sign(delta) !== directionRef.current;
        const sameInlineSize =
          prevInlineRef.current !== null && Math.abs(inlineSize - prevInlineRef.current) < 0.5;
        const returnsToPrior =
          sameInlineSize &&
          prevAppliedRef.current !== null &&
          Math.abs(s - prevAppliedRef.current) <= 2 &&
          now - appliedAtRef.current < 400;
        if (reversal && (animating || returnsToPrior || now - appliedAtRef.current < PING_PONG_WINDOW_MS)) {
          return;
        }
      }
      if (Math.sign(delta) !== 0) directionRef.current = Math.sign(delta);
      prevAppliedRef.current = applied;
      prevInlineRef.current = inlineSize;
      appliedRef.current = s;
      appliedAtRef.current = now;
      setMeasuredShortSide(s);
    };
    const measureNow = () => {
      update(readLayoutShortSide());
    };
    measureNowRef.current = measureNow;
    measureNow();
    const handleBlockTransitionBoundary = (event: TransitionEvent) => {
      if (BLOCK_ANIM_PROPS.has(event.propertyName)) {
        animCache = null;
      }
    };
    el.addEventListener('transitionrun', handleBlockTransitionBoundary, true);
    el.addEventListener('transitionend', handleBlockTransitionBoundary, true);
    el.addEventListener('transitioncancel', handleBlockTransitionBoundary, true);
    const ro = new ResizeObserver((entries) => {
      syncStepsRef.current = 0;
      const entry = entries[0];
      const box = entry?.borderBoxSize?.[0];
      if (
        animCache &&
        box &&
        box.inlineSize > 0 &&
        Math.abs(box.inlineSize - animCache.inlineSize) < 0.5 &&
        performance.now() < animCache.expiresAt
      ) {
        return;
      }
      update(readLayoutShortSide(entry));
    });
    ro.observe(el);
    return () => {
      if (measureNowRef.current === measureNow) {
        measureNowRef.current = null;
      }
      el.removeEventListener('transitionrun', handleBlockTransitionBoundary, true);
      el.removeEventListener('transitionend', handleBlockTransitionBoundary, true);
      el.removeEventListener('transitioncancel', handleBlockTransitionBoundary, true);
      ro.disconnect();
    };
  }, [node, fallbackShortSide]);

  // Synchronously converge shell radius -> padding -> short-side feedback before first paint.
  useIsoLayoutEffect(() => {
    if (syncStepsRef.current >= 4) return;
    syncStepsRef.current += 1;
    measureNowRef.current?.();
  }, [measuredShortSide]);

  const radius = useConcentricRadius(measuredShortSide, ownPaddingFromParent, options);
  return { radius, shortSide: measuredShortSide, measureRef };
}

/**
 * Derives corner-safe internal padding from a surface's radius (card-pad-md = ceil(R / gamma)).
 * Keeps text baselines clear of superellipse corners in Editorial while remaining compact in Dense.
 */
export function getSafePadding(radius: number): {
  x: number;
  y: number;
  block: number;
  clearance: number;
} {
  const x = inlineInteriorPadding(radius);
  const y = blockInteriorPadding(radius);
  return {
    x,
    y,
    block: y,
    clearance: Math.ceil(cornerClearance(radius)),
  };
}

export type MeasuredShapeProps<T extends ElementType = 'div'> = {
  as?: T;
  fallbackShortSide?: number;
  standalone?: boolean;
  /** Stroke border width in px subtracted when propagating concentric radius to shell children (default: 0). */
  borderWidth?: number;
  /** When true (and safePadding is falsy), provides ConcentricProvider context to enclosed children. */
  shell?: boolean;
  /** Interior padding in px propagated when shell is true; defaults to numeric style.padding when finite, else 0. */
  shellPadding?: number;
  /** Automatically derives corner-safe padding from R / gamma ('xy' or true for asymmetric x/y, 'block' for uniform block padding). */
  safePadding?: boolean | 'xy' | 'block';
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'className' | 'style' | 'children'>;

/**
 * Superellipse container that observes its real DOM layout box via ResizeObserver
 * and automatically sets `--r` (and optional corner-safe padding from `getSafePadding`).
 */
export function MeasuredShape<T extends ElementType = 'div'>({
  as,
  fallbackShortSide = 32,
  standalone = false,
  borderWidth = 0,
  shell = false,
  shellPadding,
  safePadding = false,
  className,
  style,
  children,
  ...rest
}: MeasuredShapeProps<T>) {
  const Component = (as ?? 'div') as ElementType;
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLElement>(
    null,
    fallbackShortSide,
    0,
    standalone ? { standalone: true } : undefined,
  );
  const mergedClass = className ? `monolith-shape ${className}` : 'monolith-shape';
  const pad = safePadding ? getSafePadding(radius) : null;
  const padStyle: CSSProperties | undefined = pad
    ? safePadding === 'block'
      ? { padding: `${pad.block}px` }
      : {
          paddingLeft: `${pad.x}px`,
          paddingRight: `${pad.x}px`,
          paddingTop: `${pad.y}px`,
          paddingBottom: `${pad.y}px`,
        }
    : undefined;

  const resolvedShellPad =
    shellPadding !== undefined
      ? shellPadding
      : typeof style?.padding === 'number' && Number.isFinite(style.padding)
        ? style.padding
        : 0;

  const content = safePadding ? (
    <ConcentricReset>{children}</ConcentricReset>
  ) : shell ? (
    <ConcentricProvider
      outerShortSide={shortSide}
      accumulatedPadding={resolvedShellPad}
      borderWidth={borderWidth}
      standalone={standalone}
    >
      {children}
    </ConcentricProvider>
  ) : (
    children
  );

  return (
    <Component
      ref={measureRef}
      className={mergedClass}
      style={{ '--r': `${radius.toFixed(2)}px`, ...padStyle, ...style } as CSSProperties}
      {...rest}
    >
      {content}
    </Component>
  );
}
