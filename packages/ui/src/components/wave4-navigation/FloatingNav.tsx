import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AnchorHTMLAttributes, CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import {
  CONTROL_HEIGHTS,
  M,
  concentricShellPadding,
  cornerRadius,
  innerCornerRadius,
  stripShellPadding,
} from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import {
  ConcentricProvider,
  ConcentricReset,
  FrostedOverlayScope,
  FrostedPrimaryBoundary,
  MonolithPortalScope,
  getSafePadding,
  useConcentricRadius,
  useFrostedSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { interiorPaddingStyle } from '../interior-padding.ts';
import {
  ModalLayerContext,
  mergeBackdropStyle,
  useModalBackgroundInert,
  useModalFocusTrap,
  useModalScrollLock,
  useOverlayStackLayer,
  useScrimOriginController,
  zLayer,
} from '../wave5-overlays/helpers.ts';
import type { ModalLayerState } from '../wave5-overlays/helpers.ts';
import { AppShellHeaderContext } from './AppShell.tsx';
import { hasSlotContent } from './helpers.ts';

export type FloatingNavLayout = 'split' | 'unified';
export type FloatingNavSurface = 'clear' | 'frosted';

function sampleBandTheme(navEl: HTMLElement): 'dark' | 'light' | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const rect = navEl.getBoundingClientRect();
  if (!(rect.width > 0 && rect.height > 0)) return null;

  const midY = Math.min(Math.max(0, rect.top + rect.height / 2), Math.max(0, window.innerHeight - 1));
  const midX = Math.min(Math.max(0, rect.left + rect.width / 2), Math.max(0, window.innerWidth - 1));

  const readValidBand = (candidate: Element | null): 'dark' | 'light' | null => {
    let cur: Element | null = candidate;
    while (cur && cur !== document.documentElement && cur !== document.body) {
      if (cur === navEl || navEl.contains(cur) || cur.contains(navEl)) {
        cur = cur.parentElement;
        continue;
      }
      const themeAttr = cur.getAttribute('data-theme');
      if (
        (themeAttr === 'dark' || themeAttr === 'light') &&
        getComputedStyle(cur).display !== 'contents'
      ) {
        return themeAttr;
      }
      cur = cur.parentElement;
    }
    return null;
  };

  if (typeof document.elementsFromPoint === 'function') {
    const hits = document.elementsFromPoint(midX, midY);
    for (const hit of hits) {
      if (hit === navEl || navEl.contains(hit)) continue;
      if (hit === document.documentElement || hit === document.body) continue;
      const bandTheme = readValidBand(hit);
      if (bandTheme) return bandTheme;
    }
  }

  const bands = document.querySelectorAll<HTMLElement>('[data-theme]');
  let matched: 'dark' | 'light' | null = null;
  for (const band of bands) {
    if (band === navEl || navEl.contains(band) || band.contains(navEl)) continue;
    if (band === document.documentElement || band === document.body) continue;
    const raw = band.getAttribute('data-theme');
    if (raw !== 'dark' && raw !== 'light') continue;
    if (getComputedStyle(band).display === 'contents') continue;
    const r = band.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.top <= midY && r.bottom >= midY) {
      matched = raw;
    }
  }
  return matched;
}

type FocusRestoreMode = 'none' | 'always' | 'if-lost';

interface FloatingNavMenuContextValue {
  inMenu: boolean;
  inSubGrid: boolean;
  closeMenu: (restoreMode?: FocusRestoreMode) => void;
  activeGroupId: string | null;
  toggleGroup: (id: string) => void;
}

const FloatingNavMenuContext = createContext<FloatingNavMenuContextValue>({
  inMenu: false,
  inSubGrid: false,
  closeMenu: () => {},
  activeGroupId: null,
  toggleGroup: () => {},
});

function CollapsibleSlot({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [width, setWidth] = useState<number | null>(null);
  const [animate, setAnimate] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const [collapsingVisible, setCollapsingVisible] = useState(false);

  if (open !== wasOpen) {
    setWasOpen(open);
    setCollapsingVisible(!open && animate && !prefersReducedMotion);
  }

  const measure = () => {
    const el = innerRef.current;
    if (!el) return;
    const next = Math.ceil(el.getBoundingClientRect().width);
    if (next > 0) setWidth(next);
  };

  useResizeSubscription(measure, {
    targets: [innerRef],
  });

  const scheduleAnimate = useRafSchedule(() => setAnimate(true));

  useEffect(() => {
    scheduleAnimate();
    return scheduleAnimate.cancel;
  }, [scheduleAnimate]);

  useEffect(() => {
    if (open || !collapsingVisible) return;
    const el = outerRef.current;
    let durMs = 160;
    if (el) {
      const raw = getComputedStyle(el).getPropertyValue('--dur-sm').trim();
      if (raw.endsWith('ms')) {
        const parsed = Number.parseFloat(raw);
        if (Number.isFinite(parsed) && parsed >= 0) durMs = parsed;
      } else if (raw.endsWith('s')) {
        const parsed = Number.parseFloat(raw) * 1000;
        if (Number.isFinite(parsed) && parsed >= 0) durMs = parsed;
      }
    }
    if (prefersReducedMotion || durMs <= 0) {
      setCollapsingVisible(false);
      return;
    }
    const timer = setTimeout(() => setCollapsingVisible(false), durMs + 24);
    return () => clearTimeout(timer);
  }, [open, collapsingVisible, prefersReducedMotion]);

  const shouldAnimate = animate && !prefersReducedMotion;
  const isVisible = open || collapsingVisible;

  return (
    <div
      ref={outerRef}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      onTransitionEnd={(event) => {
        if (event.target === outerRef.current && event.propertyName === 'width' && !open) {
          setCollapsingVisible(false);
        }
      }}
      className={cn(
        'shrink-0',
        shouldAnimate && 'transition-[width,opacity,margin] duration-[var(--dur-sm)] ease-[var(--ease-n3)]',
        open ? 'overflow-visible' : 'overflow-hidden',
        open ? 'opacity-100' : 'pointer-events-none opacity-0',
        isVisible ? 'visible' : 'invisible',
        className,
      )}
      style={{
        width: open ? (width !== null ? `${width}px` : 'auto') : '0px',
      }}
    >
      <div ref={innerRef} className="flex w-max items-center">
        {children}
      </div>
    </div>
  );
}

export interface FloatingNavProps extends HTMLAttributes<HTMLElement> {
  /** 'split' renders two morphing floating islands (brand + switcher on left, nav/hamburger + CTA on right). 'unified' renders a single classic bar. */
  layout?: FloatingNavLayout;
  brand?: ReactNode;
  /** Optional collapsible control next to brand (e.g. TR/EN language switch). Collapses on scroll down in 'split' layout. */
  switcher?: ReactNode;
  links?: ReactNode;
  actions?: ReactNode;
  /** Optional footer slot rendered at the bottom of the fullscreen menu dialog. */
  menuFooter?: ReactNode;
  navAriaLabel?: string;
  menuButtonLabel?: string;
  closeMenuLabel?: string;
  sticky?: boolean;
  glass?: boolean;
  /** Glass surface variant when `glass` is true: 'clear' (default, zero tint) or 'frosted'. */
  surface?: FloatingNavSurface;
  /** Opt-in polarity tracking for sticky/fixed bars crossing light/dark `[data-theme]` bands. */
  adaptivePolarity?: boolean;
  /** Automatically collapse switcher and nav links into hamburger when scrolling down (split layout). */
  collapseOnScroll?: boolean;
  /** Scroll offset in px before scroll-down collapse activates. */
  scrollThreshold?: number;
  /** Controlled compact state override. */
  compact?: boolean;
  onCompactChange?: (compact: boolean) => void;
  /** Overrides `MonolithProvider`'s `radialScrim` setting for the mobile menu backdrop. */
  radialScrim?: boolean;
  children?: ReactNode;
}

export function FloatingNav({
  layout = 'split',
  brand,
  switcher,
  links,
  actions,
  menuFooter,
  navAriaLabel = 'Primary navigation',
  menuButtonLabel = 'Toggle navigation menu',
  closeMenuLabel = 'Close navigation menu',
  sticky = true,
  glass = true,
  surface = 'clear',
  adaptivePolarity = false,
  collapseOnScroll = true,
  scrollThreshold = 48,
  compact: controlledCompact,
  onCompactChange,
  radialScrim,
  className,
  style,
  children,
  ...props
}: FloatingNavProps) {
  const { density, theme, radialScrim: providerRadialScrim } = useMonolith();
  const insideAppShellHeader = useContext(AppShellHeaderContext);
  const RootTag = insideAppShellHeader ? 'div' : 'header';
  const resolvedRadialScrim = radialScrim ?? providerRadialScrim;
  const hasBrand = hasSlotContent(brand);
  const hasSwitcher = hasSlotContent(switcher);
  const hasLinks = hasSlotContent(links);
  const hasActions = hasSlotContent(actions);
  const hasMenuFooter = hasSlotContent(menuFooter);
  const hasChildren = hasSlotContent(children);
  const scrimController = useScrimOriginController(resolvedRadialScrim);
  const setBackdropRef = useCallback(
    (node: HTMLDivElement | null) => {
      scrimController.registerBackdrop(resolvedRadialScrim ? node : null);
    },
    [scrimController, resolvedRadialScrim],
  );
  const menuId = useId();
  const isSplit = layout === 'split';

  const itemHeight = CONTROL_HEIGHTS[density].sm;
  const shellPad = stripShellPadding(itemHeight, density, 1);
  const shellOuterHeight = itemHeight + 2 * (shellPad + 1);

  const unifiedHeaderRef = useRef<HTMLElement | null>(null);
  const {
    radius: unifiedRadius,
    shortSide: unifiedShortSide,
    measureRef: unifiedRef,
  } = useMeasuredRadius<HTMLElement>(unifiedHeaderRef, shellOuterHeight, 0);
  const leftNodeRef = useRef<HTMLDivElement | null>(null);
  const {
    radius: leftRadius,
    shortSide: leftShortSide,
    measureRef: leftRef,
  } = useMeasuredRadius<HTMLDivElement>(leftNodeRef, shellOuterHeight, 0);
  const {
    radius: rightRadius,
    shortSide: rightShortSide,
    measureRef: rightRef,
  } = useMeasuredRadius<HTMLDivElement>(null, shellOuterHeight, 0);
  const overlayNodeRef = useRef<HTMLDivElement | null>(null);
  const {
    radius: overlayRadius,
    measureRef: overlayRef,
  } = useMeasuredRadius<HTMLDivElement>(overlayNodeRef, 640, 0, { standalone: true });
  const setOverlayRef = useCallback(
    (node: HTMLDivElement | null) => {
      overlayRef(node);
      scrimController.registerPopup(node);
    },
    [overlayRef, scrimController],
  );

  const [uncontrolledCompact, setUncontrolledCompact] = useState(false);
  const [isNarrowContainer, setIsNarrowContainer] = useState(false);
  const [linksOverflow, setLinksOverflow] = useState(false);
  const [actionsOverflow, setActionsOverflow] = useState(false);
  /** Inline size the islands need side by side with the links expanded; remembered while folded. */
  const expandedNeedRef = useRef(0);
  /** Inline size the islands need side by side when links are folded and actions remain visible. */
  const compactActionsNeedRef = useRef(0);
  const lastActionsWidthRef = useRef(0);
  const linksFoldedRef = useRef(false);
  const actionsFoldedRef = useRef(false);
  const [hasMeasuredWidth, setHasMeasuredWidth] = useState(false);
  const splitContainerRef = useRef<HTMLElement | null>(null);
  const brandRef = useRef<HTMLDivElement | null>(null);
  const switcherInnerRef = useRef<HTMLDivElement | null>(null);
  const linksNavRef = useRef<HTMLElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const { dir: portalDir } = useLocalDirection(props.dir, splitContainerRef);
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [prevHasLinks, setPrevHasLinks] = useState(hasLinks);
  if (hasLinks !== prevHasLinks) {
    setPrevHasLinks(hasLinks);
    if (!hasLinks && menuOpen) {
      setMenuOpen(false);
      setActiveGroupId(null);
    }
  }
  const prefersReducedMotion = useReducedMotion();
  const [overlayActive, setOverlayActive] = useState(false);
  const lastScrollYRef = useRef(0);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusModeRef = useRef<FocusRestoreMode>('none');
  const menuFocusedLinkRef = useRef<{ href: string | null; text: string } | null>(null);

  const isControlled = controlledCompact !== undefined;
  const isCompact = isControlled ? controlledCompact : uncontrolledCompact;
  const linksCompact = isCompact || isNarrowContainer || linksOverflow;
  const actionsCompact = Boolean(
    isSplit && hasLinks && linksCompact && hasActions && actionsOverflow,
  );
  const overlayOpen = menuOpen && linksCompact && hasLinks;
  const isOverlayActive = prefersReducedMotion ? overlayOpen : overlayActive;
  const { surfaceClass: overlaySurfaceClass } = useFrostedSurface({ primary: overlayOpen });
  const overlayStack = useOverlayStackLayer(overlayOpen, 'drawer');
  const modalLayerValue = useMemo<ModalLayerState>(
    () => ({
      open: overlayOpen,
      modal: true,
      trapFocus: true,
      stackTier: overlayStack.tier,
      stackOffset: overlayStack.offset,
      depth: overlayStack.depth,
      zIndex: overlayStack.zIndex,
      popupZIndex: overlayStack.popupZIndex,
    }),
    [overlayOpen, overlayStack],
  );

  // `docs/06-patterns/navigation-and-orientation.md`: the trailing island folds when the
  // **container** is narrower than `10 M` (600 u), not when the window is. A nav inside a narrow
  // column must fold on a wide screen too, and a nav in a wide column must not fold on a phone.
  useIsoLayoutEffect(() => {
    if (!isSplit) return;
    const el = splitContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const threshold = M * 10;
    const read = (width: number) => {
      setIsNarrowContainer(width > 0 && width < threshold);
      setHasMeasuredWidth(true);
    };
    read(el.getBoundingClientRect().width);
    const observer = new ResizeObserver((entries) => {
      read(entries[0]?.contentRect.width ?? el.getBoundingClientRect().width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isSplit]);

  // The leading and trailing islands are two floating strips with open air between them. When their
  // expanded widths no longer fit the container side by side, the links fold into the menu trigger
  // instead of wrapping a full-width island onto a second row.
  const evaluate = useCallback(
    (recomputeFolded = false) => {
      if (typeof ResizeObserver === 'undefined') return;
      const el = splitContainerRef.current;
      if (!el) return;
      linksFoldedRef.current = linksCompact;
      actionsFoldedRef.current = actionsCompact;
      const cs = getComputedStyle(el);
      const width =
        el.clientWidth -
        (Number.parseFloat(cs.paddingLeft) || 0) -
        (Number.parseFloat(cs.paddingRight) || 0);
      if (!(width > 0)) return;
      const gap = Number.parseFloat(cs.columnGap) || 0;
      const islandChrome = (shellPad + 1) * 2;

      if (actionsRef.current) {
        lastActionsWidthRef.current = actionsRef.current.scrollWidth;
      }

      if (!linksFoldedRef.current) {
        const islands = [...el.children] as HTMLElement[];
        expandedNeedRef.current =
          islands.reduce((sum, island) => sum + island.offsetWidth, 0) +
          gap * Math.max(0, islands.length - 1);
      } else if (recomputeFolded || expandedNeedRef.current === 0) {
        const brandW = brandRef.current ? brandRef.current.scrollWidth : 0;
        const switcherW = switcherInnerRef.current ? switcherInnerRef.current.offsetWidth : 0;
        const switcherGap = hasBrand && hasSwitcher ? (density === 'editorial' ? 4 : 2) : 0;
        const leftExpanded =
          hasBrand || hasSwitcher ? brandW + switcherW + switcherGap + islandChrome : 0;

        const navW = linksNavRef.current ? linksNavRef.current.offsetWidth : 0;
        const actionsW = hasActions
          ? actionsRef.current
            ? actionsRef.current.scrollWidth
            : lastActionsWidthRef.current
          : 0;
        const navActionsGap = hasLinks && hasActions ? (density === 'editorial' ? 8 : 6) : 0;
        const rightExpanded =
          hasLinks || hasActions || hasChildren
            ? navW + actionsW + navActionsGap + islandChrome
            : 0;

        expandedNeedRef.current =
          leftExpanded + rightExpanded + (leftExpanded > 0 && rightExpanded > 0 ? gap : 0);
      }
      setLinksOverflow(expandedNeedRef.current > width + 0.5);

      if (!linksFoldedRef.current || !hasLinks || !hasActions) {
        compactActionsNeedRef.current = 0;
        setActionsOverflow(false);
        return;
      }

      if (!actionsFoldedRef.current || recomputeFolded) {
        const leftWidth = leftNodeRef.current ? leftNodeRef.current.scrollWidth : 0;
        const menuWidth = menuBtnRef.current ? menuBtnRef.current.offsetWidth : 0;
        const actionsWidth = actionsRef.current
          ? actionsRef.current.scrollWidth
          : lastActionsWidthRef.current;
        const rightChrome = islandChrome + (density === 'editorial' ? 8 : 4);
        const rightCompactWidth = menuWidth + actionsWidth + rightChrome;
        compactActionsNeedRef.current =
          leftWidth + rightCompactWidth + (leftWidth > 0 ? gap : 0);
      }
      setActionsOverflow(compactActionsNeedRef.current > width + 0.5);
    },
    [
      linksCompact,
      actionsCompact,
      hasBrand,
      hasSwitcher,
      hasLinks,
      hasActions,
      hasChildren,
      shellPad,
      density,
    ],
  );

  const evaluateRef = useRef(evaluate);
  useIsoLayoutEffect(() => {
    evaluateRef.current = evaluate;
  });

  useResizeSubscription(() => evaluateRef.current(false), {
    targets: [splitContainerRef],
    enabled: isSplit,
    immediate: false,
    deps: [
      isSplit,
      linksCompact,
      actionsCompact,
      hasBrand,
      hasSwitcher,
      hasLinks,
      hasActions,
      hasChildren,
      shellPad,
      density,
    ],
  });

  useIsoLayoutEffect(() => {
    if (!isSplit) return;
    const el = splitContainerRef.current;
    if (!el) return;
    evaluateRef.current(true);
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      evaluateRef.current(true);
    });
    observer.observe(el, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [isSplit, density, shellPad, hasBrand, hasSwitcher, hasLinks, hasActions, hasChildren]);

  const compactStateRef = useRef(isCompact);
  useIsoLayoutEffect(() => {
    compactStateRef.current = isCompact;
  }, [isCompact]);

  const updateCompact = useCallback(
    (next: boolean) => {
      if (compactStateRef.current === next) return;
      compactStateRef.current = next;
      if (!isControlled) {
        setUncontrolledCompact(next);
      }
      onCompactChange?.(next);
    },
    [isControlled, onCompactChange],
  );

  useEffect(() => {
    if (!isSplit || !collapseOnScroll || isControlled || typeof window === 'undefined') {
      return;
    }

    lastScrollYRef.current = window.scrollY;
    const HYSTERESIS_PX = 10;

    const handleScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollYRef.current;

      if (y <= scrollThreshold) {
        updateCompact(false);
        lastScrollYRef.current = y;
        return;
      }

      if (delta >= HYSTERESIS_PX) {
        updateCompact(true);
        lastScrollYRef.current = y;
      } else if (delta <= -HYSTERESIS_PX) {
        updateCompact(false);
        lastScrollYRef.current = y;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isSplit, collapseOnScroll, isControlled, scrollThreshold, updateCompact]);

  const closeMenu = useCallback((restoreMode: FocusRestoreMode = 'none') => {
    if (restoreMode !== 'none') {
      restoreFocusModeRef.current = restoreMode;
    }
    menuFocusedLinkRef.current = null;
    setMenuOpen(false);
    setActiveGroupId(null);
  }, []);

  const toggleGroup = useCallback((id: string) => {
    setActiveGroupId((prev) => (prev === id ? null : id));
  }, []);

  const menuContextValue = useMemo<FloatingNavMenuContextValue>(
    () => ({
      inMenu: true,
      inSubGrid: false,
      closeMenu,
      activeGroupId,
      toggleGroup,
    }),
    [closeMenu, activeGroupId, toggleGroup],
  );

  const focusDesktopTarget = useCallback((target: { href: string | null; text: string }) => {
    const rootEl = splitContainerRef.current;
    if (!rootEl) return;
    const navEl = rootEl.querySelector('nav');
    const navFocusables = navEl
      ? Array.from(navEl.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')).filter(
          (el) => el.getAttribute('aria-disabled') !== 'true' && el.tabIndex !== -1,
        )
      : [];
    const byHref =
      target.href !== null
        ? navFocusables.find((el) => el.getAttribute('href') === target.href)
        : undefined;
    const byText =
      !byHref && target.text
        ? navFocusables.find((el) => (el.textContent ?? '').trim() === target.text)
        : undefined;
    const fallbackInContainer = Array.from(
      rootEl.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).find(
      (el) =>
        !el.closest('[inert]') &&
        el.getAttribute('aria-disabled') !== 'true' &&
        el.tabIndex !== -1 &&
        el.offsetWidth > 0 &&
        el.offsetHeight > 0,
    );
    const match = byHref ?? byText ?? navFocusables[0] ?? fallbackInContainer;
    match?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (overlayOpen) {
      if (prefersReducedMotion) {
        closeBtnRef.current?.focus({ preventScroll: true });
        return;
      }
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => {
          setOverlayActive(true);
          closeBtnRef.current?.focus({ preventScroll: true });
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }

    setOverlayActive(false);
  }, [overlayOpen, prefersReducedMotion]);

  useModalScrollLock(overlayOpen);
  useModalBackgroundInert(overlayOpen);

  // Restore focus to the menu trigger after `useModalBackgroundInert` cleanup releases `inert`
  // on the background root; focusing while the root is still `inert` is silently ignored.
  // When the viewport widens while the menu is open, transfer focus to the matching desktop link
  // (or first desktop nav control) because `overlayOpen` drops to false before `menuOpen` resets.
  useEffect(() => {
    if (!linksCompact && menuOpen) {
      const target = menuFocusedLinkRef.current ?? { href: null, text: '' };
      menuFocusedLinkRef.current = null;
      setMenuOpen(false);
      setActiveGroupId(null);
      if (restoreFocusModeRef.current === 'none' && typeof document !== 'undefined') {
        const active = document.activeElement;
        const focusNeedsTransfer =
          !active ||
          active === document.body ||
          active === document.documentElement ||
          !active.isConnected ||
          active === menuBtnRef.current ||
          Boolean(splitContainerRef.current?.contains(active));
        if (focusNeedsTransfer) {
          focusDesktopTarget(target);
        }
      }
      return;
    }
    if (!overlayOpen && restoreFocusModeRef.current !== 'none') {
      const mode = restoreFocusModeRef.current;
      restoreFocusModeRef.current = 'none';
      if (mode === 'always') {
        menuBtnRef.current?.focus();
        return;
      }
      if (typeof document !== 'undefined') {
        const active = document.activeElement;
        const focusLost =
          !active ||
          active === document.body ||
          active === document.documentElement ||
          !active.isConnected;
        if (focusLost) {
          menuBtnRef.current?.focus();
        }
      }
    }
  }, [overlayOpen, linksCompact, menuOpen, focusDesktopTarget]);

  const handleMenuEscape = useCallback(() => {
    closeMenu('always');
  }, [closeMenu]);

  useModalFocusTrap(overlayOpen, overlayNodeRef, handleMenuEscape);

  const [sampledTheme, setSampledTheme] = useState<'dark' | 'light' | null>(null);

  const syncAdaptivePolarity = useCallback(() => {
    const navEl = isSplit ? splitContainerRef.current : unifiedHeaderRef.current;
    if (!navEl) return;
    const next = sampleBandTheme(navEl);
    setSampledTheme((prev) => (prev === next ? prev : next));
  }, [isSplit]);

  const schedulePolaritySync = useRafSchedule(syncAdaptivePolarity);

  useIsoLayoutEffect(() => {
    if (!adaptivePolarity || typeof window === 'undefined') {
      setSampledTheme(null);
      return;
    }
    syncAdaptivePolarity();
    window.addEventListener('scroll', schedulePolaritySync, { passive: true, capture: true });
    window.addEventListener('resize', schedulePolaritySync, { passive: true });
    return () => {
      schedulePolaritySync.cancel();
      window.removeEventListener('scroll', schedulePolaritySync, true);
      window.removeEventListener('resize', schedulePolaritySync);
    };
  }, [adaptivePolarity, syncAdaptivePolarity, schedulePolaritySync]);

  const adaptiveThemeAttr = adaptivePolarity && sampledTheme ? sampledTheme : undefined;

  const isFrostedBar = glass && surface === 'frosted';
  const { isSteppedDown: barSteppedDown, surfaceClass: barSurfaceClass } = useFrostedSurface({
    globalCheck: isFrostedBar,
  });

  const surfaceClasses = glass
    ? surface === 'frosted'
      ? barSurfaceClass
      : 'glass-meniscus'
    : 'border border-[var(--border-subtle)] bg-[var(--surface-2)] shadow-[var(--shadow-2)]';

  const headerZStyle: CSSProperties = sticky ? { zIndex: zLayer('header') } : {};

  if (!isSplit) {
    const unifiedInner = (
      <ConcentricProvider
        outerShortSide={unifiedShortSide}
        accumulatedPadding={shellPad}
        borderWidth={1}
      >
        <div
          className={cn(
            'flex w-full flex-wrap items-center justify-between',
            density === 'editorial' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-micro)]',
          )}
        >
          {(hasBrand || hasSwitcher) && (
            <div
              className={cn(
                'flex shrink-0 items-center gap-[var(--space-tight)] font-medium text-[var(--ink-primary)]',
                density === 'editorial' ? 'ps-[var(--space-snug)]' : 'ps-[var(--space-tight)]',
              )}
              style={{ minHeight: `${itemHeight}px` }}
            >
              {brand}
              {switcher}
            </div>
          )}

          {hasLinks && (
            <nav
              aria-label={navAriaLabel}
              className={cn(
                'flex min-w-0 flex-1 items-center justify-center overflow-x-auto',
                density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
              )}
            >
              {links}
            </nav>
          )}

          {children}

          {hasActions && (
            <div
              className={cn(
                'flex shrink-0 items-center',
                density === 'editorial' ? 'gap-[var(--space-micro)]' : 'gap-[var(--space-inline)]',
              )}
            >
              {actions}
            </div>
          )}
        </div>
      </ConcentricProvider>
    );

    return (
      <RootTag
        data-slot="floating-nav"
        {...props}
        ref={unifiedRef as never}
        data-layout="unified"
        data-density={density}
        data-frosted-stepped-down={isFrostedBar && barSteppedDown ? 'true' : undefined}
        data-stepped-down={isFrostedBar && barSteppedDown ? 'true' : undefined}
        {...(adaptiveThemeAttr ? { 'data-theme': adaptiveThemeAttr } : undefined)}
        data-glass-refract={glass ? 'off' : undefined}
        className={cn(
          'monolith-shape box-border w-full max-w-full text-[var(--ink-primary)]',
          'transition-[background-color,border-color,box-shadow] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          sticky ? 'sticky top-[var(--space-sibling)]' : 'relative',
          surfaceClasses,
          className,
        )}
        style={
          {
            '--r': `${unifiedRadius.toFixed(2)}px`,
            minHeight: `${shellOuterHeight}px`,
            padding: `${shellPad}px`,
            ...headerZStyle,
            ...style,
          } as CSSProperties
        }
      >
        {isFrostedBar ? (
          <FrostedOverlayScope steppedDown={barSteppedDown}>
            {unifiedInner}
          </FrostedOverlayScope>
        ) : (
          unifiedInner
        )}
      </RootTag>
    );
  }

  const hamburgerRadius = innerCornerRadius(rightShortSide, shellPad, density, 1);
  const overlayPad = getSafePadding(overlayRadius);
  const closeSize = itemHeight;
  const closeRadius = cornerRadius(closeSize, 0, density);
  const closeInset = concentricShellPadding(overlayRadius, closeRadius, 1);

  const hasLeftIsland = hasBrand || hasSwitcher;
  const hasRightIsland = hasActions || hasLinks || hasChildren;

  const fullscreenOverlay =
    overlayOpen && typeof document !== 'undefined'
      ? createPortal(
          <MonolithPortalScope dir={portalDir}>
            <ModalLayerContext.Provider value={modalLayerValue}>
              <div
                data-monolith-portal=""
                data-density={density}
                data-theme={theme}
                className="fixed inset-0"
                style={{ zIndex: overlayStack.zIndex }}
              >
                <div
                  aria-hidden="true"
                  ref={setBackdropRef}
                  onClick={() => {
                    closeMenu('always');
                  }}
                  className={cn(
                    'fixed inset-0 transition-opacity duration-[var(--dur-md)] ease-[var(--ease-c2)]',
                    isOverlayActive ? 'opacity-70' : 'pointer-events-none opacity-0',
                  )}
                  style={
                    mergeBackdropStyle(undefined, overlayStack.zIndex, {
                      radialScrim: resolvedRadialScrim,
                    }) as CSSProperties
                  }
                />
                <div
                  data-slot="floating-nav-menu"
                  id={menuId}
                  ref={setOverlayRef}
                  role="dialog"
                  aria-modal="true"
                  aria-label={navAriaLabel}
                  onFocusCapture={(event) => {
                    const target = event.target;
                    if (!(target instanceof HTMLElement)) return;
                    const link = target.closest('a[href], a');
                    if (link) {
                      menuFocusedLinkRef.current = {
                        href: link.getAttribute('href'),
                        text: (link.textContent ?? '').trim(),
                      };
                      return;
                    }
                    if (target !== (closeBtnRef.current as EventTarget | null)) {
                      menuFocusedLinkRef.current = {
                        href: null,
                        text: (target.textContent ?? '').trim(),
                      };
                    }
                  }}
                  className={cn(
                    'monolith-shape [--glass-elevation:var(--shadow-4)] fixed flex flex-col justify-between overflow-y-auto',
                    overlaySurfaceClass,
                    'transition-[transform,translate] duration-[var(--dur-md)] ease-[var(--ease-n3)]',
                    density === 'editorial' ? 'inset-[var(--space-loose)]' : 'inset-[var(--space-sibling)]',
                    !isOverlayActive && 'pointer-events-none',
                  )}
                  style={
                    {
                      '--r': `${overlayRadius.toFixed(2)}px`,
                      padding: `${overlayPad.block}px`,
                      zIndex: overlayStack.zIndex,
                      transform: isOverlayActive
                        ? 'translate3d(0, 0, 0)'
                        : 'translate3d(0, calc(-100% - 2 * var(--space-loose)), 0)',
                    } as CSSProperties
                  }
                >
                  <FrostedPrimaryBoundary active={overlayOpen}>
                    <ConcentricReset>
                      <div className="flex min-w-0 items-center justify-between gap-[var(--space-loose)]">
                        <div className="flex min-w-0 flex-1 items-center gap-[var(--space-sibling)] pe-[var(--space-loose)] font-semibold text-[var(--ink-primary)] [overflow-wrap:anywhere]">
                          {brand}
                        </div>
                        <button
                          ref={closeBtnRef}
                          type="button"
                          aria-label={closeMenuLabel}
                          onClick={() => {
                            closeMenu('always');
                          }}
                          className={withHitArea(
                            'monolith-shape monolith-focusable absolute inline-flex cursor-pointer items-center justify-center',
                            'text-[var(--ink-muted)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                            'hover:bg-[var(--surface-3)] hover:text-[var(--ink-primary)]',
                          )}
                          style={
                            {
                              top: `${closeInset}px`,
                              insetInlineEnd: `${closeInset}px`,
                              width: `${closeSize}px`,
                              height: `${closeSize}px`,
                              '--r': `${closeRadius.toFixed(2)}px`,
                            } as CSSProperties
                          }
                        >
                          <X size={density === 'editorial' ? 20 : 15} aria-hidden="true" />
                        </button>
                      </div>

                      <FloatingNavMenuContext.Provider value={menuContextValue}>
                        <nav
                          aria-label={navAriaLabel}
                          className={cn(
                            'my-auto flex w-full max-w-[var(--measure-max)] flex-col py-[var(--space-block)] transition-[transform,translate] duration-[var(--dur-md)] ease-[var(--ease-n3)]',
                            density === 'editorial' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-micro)]',
                            isOverlayActive ? 'translate-y-0' : '-translate-y-3',
                          )}
                        >
                          {links}
                        </nav>
                      </FloatingNavMenuContext.Provider>

                      {(hasSwitcher || hasActions) && (
                        <div
                          className={cn(
                            'flex flex-wrap items-center justify-between gap-[var(--space-loose)] border-t border-[var(--border-subtle)]',
                            density === 'editorial' ? 'pt-[var(--space-block)]' : 'pt-[var(--space-sibling)]',
                            hasMenuFooter && 'pb-[var(--space-sibling)]',
                          )}
                        >
                          <div className="flex items-center gap-[var(--space-tight)]">{switcher}</div>
                          <div className="flex items-center gap-[var(--space-tight)]">{actions}</div>
                        </div>
                      )}

                      {hasMenuFooter && (
                        <div
                          data-slot="floating-nav-menu-footer"
                          className="mt-auto border-t border-[var(--border-subtle)] pt-[var(--space-sibling)]"
                        >
                          {menuFooter}
                        </div>
                      )}
                    </ConcentricReset>
                  </FrostedPrimaryBoundary>
                </div>
              </div>
            </ModalLayerContext.Provider>
          </MonolithPortalScope>,
          document.body,
        )
      : null;

  return (
    <>
      <RootTag
        {...props}
        ref={splitContainerRef as never}
        data-slot="floating-nav"
        data-layout="split"
        data-density={density}
        data-compact={isCompact ? '' : undefined}
        className={cn(
          'pointer-events-none box-border flex w-full max-w-full items-center justify-between gap-[var(--space-sibling)] px-[var(--space-gutter)]',
          sticky ? 'sticky top-[var(--space-sibling)]' : 'relative',
          className,
        )}
        style={{ ...headerZStyle, ...style }}
      >
        {hasLeftIsland && (() => {
          const leftInner = (
            <ConcentricProvider
              outerShortSide={leftShortSide}
              accumulatedPadding={shellPad}
              borderWidth={1}
            >
              {hasBrand && (
                <div
                  ref={brandRef}
                  className={cn(
                    'flex min-w-0 items-center gap-[var(--space-tight)] overflow-hidden whitespace-nowrap font-medium text-[var(--ink-primary)]',
                    !linksCompact && 'shrink-0',
                    density === 'editorial' ? 'px-[var(--space-snug)]' : 'px-[var(--space-tight)]',
                  )}
                  style={{ minHeight: `${itemHeight}px` }}
                >
                  {brand}
                </div>
              )}

              {hasSwitcher && (
                <CollapsibleSlot
                  open={!linksCompact}
                  className={cn(
                    !linksCompact && hasBrand
                      ? density === 'editorial'
                        ? 'ms-[var(--space-inline)]'
                        : 'ms-[var(--space-hairline)]'
                      : 'ms-0',
                  )}
                >
                  <div ref={switcherInnerRef} className="flex shrink-0 items-center">
                    {hasBrand && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'shrink-0 bg-[var(--border-subtle)]',
                          density === 'editorial' ? 'me-[var(--space-tight)] h-4 w-px' : 'me-[var(--space-micro)] h-3.5 w-px',
                        )}
                      />
                    )}
                    <div className="flex shrink-0 items-center">{switcher}</div>
                  </div>
                </CollapsibleSlot>
              )}
            </ConcentricProvider>
          );
          return (
            <div
              ref={leftRef}
              data-theme={adaptiveThemeAttr}
              data-frosted-stepped-down={isFrostedBar && barSteppedDown ? 'true' : undefined}
              data-stepped-down={isFrostedBar && barSteppedDown ? 'true' : undefined}
              className={cn(
                'monolith-shape pointer-events-auto inline-flex min-w-0 max-w-full items-center text-[var(--ink-primary)]',
                'transition-[background-color,border-color,box-shadow] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                surfaceClasses,
              )}
              style={
                {
                  '--r': `${leftRadius.toFixed(2)}px`,
                  minHeight: `${shellOuterHeight}px`,
                  padding: `${shellPad}px`,
                } as CSSProperties
              }
            >
              {isFrostedBar ? (
                <FrostedOverlayScope steppedDown={barSteppedDown}>
                  {leftInner}
                </FrostedOverlayScope>
              ) : (
                leftInner
              )}
            </div>
          );
        })()}

        {hasRightIsland && (() => {
          const rightInner = (
            <ConcentricProvider
              outerShortSide={rightShortSide}
              accumulatedPadding={shellPad}
              borderWidth={1}
            >
              {hasLinks && (
                <>
                  <CollapsibleSlot
                    open={linksCompact}
                    className={cn(
                      linksCompact && hasActions && !actionsCompact
                        ? density === 'editorial'
                          ? 'me-[var(--space-micro)] pointer-coarse:me-[var(--space-tight)]'
                          : 'me-[var(--space-inline)] pointer-coarse:me-[var(--space-tight)]'
                        : 'me-0',
                    )}
                  >
                    <button
                      ref={menuBtnRef}
                      type="button"
                      aria-label={menuButtonLabel}
                      aria-expanded={overlayOpen}
                      aria-controls={overlayOpen ? menuId : undefined}
                      tabIndex={linksCompact ? 0 : -1}
                      onClick={() => {
                        if (menuOpen) {
                          closeMenu('always');
                        } else {
                          setMenuOpen(true);
                        }
                      }}
                      className={withHitArea(
                        'monolith-shape monolith-focusable inline-flex shrink-0 cursor-pointer items-center justify-center',
                        'text-[var(--ink-secondary)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                        'hover:bg-[var(--surface-3)]/80 hover:text-[var(--ink-primary)]',
                        menuOpen && 'bg-[var(--surface-3)] text-[var(--ink-primary)]',
                      )}
                      style={
                        {
                          '--r': `${hamburgerRadius.toFixed(2)}px`,
                          width: `${itemHeight}px`,
                          height: `${itemHeight}px`,
                        } as CSSProperties
                      }
                    >
                      {menuOpen ? (
                        <X size={density === 'editorial' ? 15 : 12} aria-hidden="true" />
                      ) : (
                        <Menu size={density === 'editorial' ? 15 : 12} aria-hidden="true" />
                      )}
                    </button>
                  </CollapsibleSlot>

                  <CollapsibleSlot
                    open={!linksCompact}
                    className={cn(
                      !hasMeasuredWidth && !isControlled && 'max-[599px]:hidden',
                      !linksCompact && hasActions && !actionsCompact
                        ? density === 'editorial'
                          ? 'me-[var(--space-tight)]'
                          : 'me-[var(--space-micro)]'
                        : 'me-0',
                    )}
                  >
                    <nav
                      ref={linksNavRef}
                      aria-label={navAriaLabel}
                      className={cn(
                        'flex items-center',
                        density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
                      )}
                    >
                      {links}
                    </nav>
                  </CollapsibleSlot>
                </>
              )}

              {children}

              {hasActions && !actionsCompact && (
                <div
                  ref={actionsRef}
                  className={cn(
                    'flex shrink-0 items-center',
                    density === 'editorial' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-micro)]',
                  )}
                >
                  {actions}
                </div>
              )}
            </ConcentricProvider>
          );
          return (
            <div
              ref={rightRef}
              data-theme={adaptiveThemeAttr}
              data-frosted-stepped-down={isFrostedBar && barSteppedDown ? 'true' : undefined}
              data-stepped-down={isFrostedBar && barSteppedDown ? 'true' : undefined}
              className={cn(
                'monolith-shape pointer-events-auto inline-flex max-w-full items-center text-[var(--ink-primary)]',
                'transition-[background-color,border-color,box-shadow] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                surfaceClasses,
              )}
              style={
                {
                  '--r': `${rightRadius.toFixed(2)}px`,
                  minHeight: `${shellOuterHeight}px`,
                  padding: `${shellPad}px`,
                } as CSSProperties
              }
            >
              {isFrostedBar ? (
                <FrostedOverlayScope steppedDown={barSteppedDown}>
                  {rightInner}
                </FrostedOverlayScope>
              ) : (
                rightInner
              )}
            </div>
          );
        })()}
      </RootTag>

      {fullscreenOverlay}
    </>
  );
}

export interface FloatingNavLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  active?: boolean;
  disabled?: boolean;
  /** Destination hash or URL. Required so the item is a real link rather than a click-only element. */
  href: string;
}

export function FloatingNavLink({
  active = false,
  disabled = false,
  href,
  role,
  className,
  style,
  tabIndex,
  onClick,
  children,
  ...props
}: FloatingNavLinkProps) {
  const { density } = useMonolith();
  const { inMenu, inSubGrid, closeMenu } = useContext(FloatingNavMenuContext);
  const itemHeight =
    inMenu && !inSubGrid
      ? CONTROL_HEIGHTS[density].lg
      : CONTROL_HEIGHTS[density].sm;
  const radius = useConcentricRadius(itemHeight, 0, { standalone: inMenu });

  return (
    <a
      data-slot="floating-nav-link"
      {...props}
      href={disabled ? undefined : href}
      role={disabled ? (role ?? 'link') : role}
      aria-current={active ? 'page' : undefined}
      aria-disabled={disabled ? 'true' : undefined}
      data-active={active ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      tabIndex={disabled ? -1 : tabIndex}
      onClick={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
        if (inMenu) {
          closeMenu('if-lost');
        }
      }}
      className={withHitArea(
        'monolith-shape inline-flex items-center font-medium',
        !inMenu && !inSubGrid && 'whitespace-nowrap',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        inMenu
          ? inSubGrid
            ? cn(
                'monolith-focus-directional w-full min-w-0 justify-start text-start leading-tight [overflow-wrap:anywhere]',
                controlType[density].primary,
              )
            : cn(
                'monolith-focus-directional w-full min-w-0 justify-start text-start font-semibold leading-tight [overflow-wrap:anywhere]',
              )
          : cn(
              'monolith-focusable justify-center leading-none',
              controlType[density].primary,
            ),
        disabled
          ? 'cursor-not-allowed text-[var(--ink-secondary)] opacity-[var(--disabled-opacity)]'
          : active
            ? inMenu
              ? 'text-[var(--ink-primary)]'
              : 'bg-[var(--surface-3)] text-[var(--ink-primary)]'
            : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/70 hover:text-[var(--ink-primary)]',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          height: inMenu || inSubGrid ? undefined : `${itemHeight}px`,
          minHeight: inMenu || inSubGrid ? `${itemHeight}px` : undefined,
          ...interiorPaddingStyle(radius),
          ...(inMenu && !inSubGrid
            ? flowingTextStyle('calc(var(--type-base-px) * pow(var(--type-ratio), 2))')
            : {}),
          ...style,
        } as CSSProperties
      }
    >
      {children}
    </a>
  );
}

export interface FloatingNavGroupProps {
  /** Optional stable identifier for mutually exclusive accordion expansion inside the fullscreen menu. */
  id?: string;
  /** Group label shown as a desktop bar link (when href is set) and fullscreen menu accordion header. */
  label: ReactNode;
  /** Optional destination for the top navigation bar; omit to display the group only inside the fullscreen menu. */
  href?: string;
  /** Maximum columns for the expanded sub-grid inside the fullscreen menu (defaults to 3). */
  columns?: 2 | 3;
  className?: string;
  children?: ReactNode;
}

export function FloatingNavGroup({
  id,
  label,
  href,
  columns = 3,
  className,
  children,
}: FloatingNavGroupProps) {
  const { density } = useMonolith();
  const { inMenu, closeMenu, activeGroupId, toggleGroup } = useContext(FloatingNavMenuContext);
  const fallbackId = useId();
  const itemHeight = CONTROL_HEIGHTS[density].lg;
  const radius = useConcentricRadius(itemHeight, 0, { standalone: true });
  const subGridContext = useMemo<FloatingNavMenuContextValue>(
    () => ({
      inMenu: true,
      inSubGrid: true,
      closeMenu,
      activeGroupId,
      toggleGroup,
    }),
    [closeMenu, activeGroupId, toggleGroup],
  );

  if (!inMenu) {
    if (href === undefined) {
      return null;
    }
    return (
      <FloatingNavLink href={href} className={className}>
        {label}
      </FloatingNavLink>
    );
  }

  const groupId = id ?? fallbackId;
  const panelId = `${groupId}-panel`;
  const isExpanded = activeGroupId === groupId;

  return (
    <div
      data-slot="floating-nav-group"
      data-expanded={isExpanded ? '' : undefined}
      className={cn('flex w-full flex-col', className)}
    >
      <button
        type="button"
        aria-expanded={isExpanded}
        aria-controls={isExpanded ? panelId : undefined}
        onClick={() => toggleGroup(groupId)}
        className={withHitArea(
          'monolith-shape monolith-focusable flex w-full min-w-0 cursor-pointer items-center justify-between gap-[var(--space-tight)] text-start font-semibold leading-tight [overflow-wrap:anywhere]',
          'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          isExpanded
            ? 'bg-[var(--surface-3)]/60 text-[var(--ink-primary)]'
            : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/70 hover:text-[var(--ink-primary)]',
        )}
        style={
          {
            '--r': `${radius.toFixed(2)}px`,
            minHeight: `${itemHeight}px`,
            ...interiorPaddingStyle(radius),
            ...flowingTextStyle('calc(var(--type-base-px) * pow(var(--type-ratio), 2))'),
          } as CSSProperties
        }
      >
        <span className="min-w-0">{label}</span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={cn(
            'shrink-0 transition-transform duration-[var(--dur-sm)] ease-[var(--ease-n3)]',
            isExpanded && 'rotate-180',
          )}
        />
      </button>

      {isExpanded && (
        <div
          id={panelId}
          data-slot="floating-nav-group-panel"
          className={cn(
            'grid gap-[var(--space-tight)] pt-[var(--space-tight)] pb-[var(--space-micro)]',
            columns === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3',
          )}
        >
          <FloatingNavMenuContext.Provider value={subGridContext}>
            {children}
          </FloatingNavMenuContext.Provider>
        </div>
      )}
    </div>
  );
}
