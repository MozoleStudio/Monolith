import { createContext, isValidElement, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  ButtonHTMLAttributes,
  CSSProperties,
  HTMLAttributes,
  MouseEvent,
  ReactNode,
} from 'react';
import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import {
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react';
import { CONTROL_HEIGHTS, concentricShellPadding, cornerRadius } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useMediaQuery } from '../../utils/media-query.ts';
import { OverflowMarqueeText } from '../overflow-marquee-text.tsx';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from '../wave5-overlays/Drawer.tsx';
import { Button } from '../wave1-surfaces-actions/Button.tsx';
import {
  ConcentricProvider,
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { controlType, pinnedControl } from '../../utils/typography.ts';
import { AppShellLayoutContext } from './AppShell.tsx';
import { hasSlotContent } from './helpers.ts';

export interface SidebarContextValue {
  collapsed: boolean;
  asDrawer: boolean;
  disabled: boolean;
  toggle: () => void;
  setCollapsed: (next: boolean) => void;
  closeDrawer: () => void;
  side: 'left' | 'right';
  collapsedWidth: number;
  railShortSide: number;
  expandedShellPad: number;
  collapsedShellPad: number;
}

const SidebarContext = createContext<SidebarContextValue>({
  collapsed: false,
  asDrawer: false,
  disabled: false,
  toggle: () => {},
  setCollapsed: () => {},
  closeDrawer: () => {},
  side: 'left',
  collapsedWidth: 64,
  railShortSide: 256,
  expandedShellPad: 18,
  collapsedShellPad: 5,
});

/**
 * Rail geometry shared by header, sections, items and footer. Every row keeps the same inline
 * padding and the icon stays in one fixed column in both widths, so collapsing only moves the
 * clipping edge of the rail and never relocates an icon.
 */
function sidebarLayoutVars(
  density: 'editorial' | 'dense',
  collapsedWidth: number,
  expandedShellPad: number,
): CSSProperties {
  return {
    '--sidebar-rail': `${collapsedWidth}px`,
    '--sidebar-pad-x': `${expandedShellPad}px`,
    '--sidebar-icon': density === 'editorial' ? '15px' : '12px',
  } as CSSProperties;
}

/** True when `node` is already an element of `type`, so it is not wrapped in the same slot twice. */
function isElementOfType(node: ReactNode, type: unknown): boolean {
  return isValidElement(node) && node.type === type;
}

/** Extracts plain accessible/tooltip text from arbitrary ReactNode labels. */
function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) {
    let out = '';
    for (const item of node) {
      const part = extractNodeText(item);
      if (!part) continue;
      if (out && !/\s$/.test(out) && !/^\s/.test(part)) {
        out += ' ';
      }
      out += part;
    }
    return out;
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

export function useSidebar(): SidebarContextValue {
  return useContext(SidebarContext);
}

/**
 * Whether the rail yields to a drawer. The document scopes this to the *container* (`W <= 12M`),
 * so a measured host width decides; the viewport only answers the very first paint, before a
 * `ResizeObserver` has reported.
 */
export function resolveSidebarMode(
  hostWidth: number | null,
  drawerBelow: number | null,
  viewportNarrow: boolean,
): boolean {
  if (drawerBelow === null) return false;
  if (hostWidth === null) return viewportNarrow;
  return hostWidth <= drawerBelow;
}

export interface SidebarProps extends HTMLAttributes<HTMLElement> {
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  width?: number;
  collapsedWidth?: number;
  side?: 'left' | 'right';
  header?: ReactNode;
  footer?: ReactNode;
  /**
   * Below this viewport width the rail turns into a drawer behind a trigger, because a fixed rail
   * at `W <= 12 M` leaves no room for content (`docs/06-patterns/navigation-and-orientation.md`).
   * Pass `null` to keep the rail at every width.
   */
  drawerBelow?: number | null;
  /** Accessible name of the trigger that opens the drawer form. */
  drawerLabel?: string;
  /** Pins the wide rail to the viewport with internal scrolling while adjacent content scrolls. */
  sticky?: boolean;
  /** Top offset when `sticky` is enabled (defaults to `'0px'`). */
  stickyTop?: string;
  /** Bottom viewport offset subtracted from sticky `maxHeight` (defaults to `'0px'`; numeric values emit px). */
  stickyBottomOffset?: number | string;
  /** Maximum height of the rail (numeric values emit px, strings are used directly). */
  maxHeight?: number | string;
  /** Disables the narrow drawer trigger and marks the wide rail disabled. */
  disabled?: boolean;
}

export function Sidebar({
  collapsed: controlledCollapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  width = 256,
  collapsedWidth = 64,
  side = 'left',
  header,
  footer,
  drawerBelow = 720,
  drawerLabel = 'Open navigation',
  sticky = false,
  stickyTop = '0px',
  stickyBottomOffset = '0px',
  maxHeight,
  disabled = false,
  className,
  style,
  children,
  ...props
}: SidebarProps) {
  const [uncontrolledCollapsed, setUncontrolledCollapsed] =
    useState(defaultCollapsed);
  const isControlled = controlledCollapsed !== undefined;
  const collapsed = isControlled ? controlledCollapsed : uncontrolledCollapsed;

  const setCollapsed = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledCollapsed(next);
      }
      onCollapsedChange?.(next);
    },
    [isControlled, onCollapsedChange],
  );

  const toggle = useCallback(() => {
    if (disabled) return;
    setCollapsed(!collapsed);
  }, [collapsed, disabled, setCollapsed]);

  const currentWidth = collapsed ? collapsedWidth : width;
  // The document ties the collapse to the *container* (`W <= 12M`), not to the window: a 500 px
  // column inside a 1400 px window still has no room for a rail. The viewport query survives only
  // as the first-paint guess, before the parent has been measured.
  const viewportNarrow = useMediaQuery(
    drawerBelow === null || drawerBelow < 0 ? 'not all' : `(max-width: ${drawerBelow}px)`,
  );
  const [hostWidth, setHostWidth] = useState<number | null>(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const assignHost = useCallback((node: HTMLElement | null) => {
    hostRef.current = node;
    setHost(node);
  }, []);

  const shellLayout = useContext(AppShellLayoutContext);
  const insideAppShell = shellLayout !== null;

  useEffect(() => {
    if (insideAppShell) return;
    const parent = host?.closest('[data-slot="app-shell"]') ?? host?.parentElement;
    if (!parent || typeof ResizeObserver === 'undefined') return;
    const readContentBoxWidth = (el: Element): number => {
      const rect = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return (
        rect.width -
        (Number.parseFloat(cs.paddingLeft) || 0) -
        (Number.parseFloat(cs.paddingRight) || 0) -
        (Number.parseFloat(cs.borderLeftWidth) || 0) -
        (Number.parseFloat(cs.borderRightWidth) || 0)
      );
    };
    const observer = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.width;
      if (typeof measured === 'number' && measured > 0) {
        setHostWidth((prev) => (prev === measured ? prev : measured));
      }
    });
    observer.observe(parent);
    const initial = readContentBoxWidth(parent);
    if (initial > 0) {
      setHostWidth((prev) => (prev === initial ? prev : initial));
    }
    return () => observer.disconnect();
  }, [host, insideAppShell]);

  const registerDrawerBelow = shellLayout?.registerDrawerBelow;
  useIsoLayoutEffect(() => {
    registerDrawerBelow?.(drawerBelow);
    return () => registerDrawerBelow?.(null);
  }, [drawerBelow, registerDrawerBelow]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [prevDisabled, setPrevDisabled] = useState(disabled);
  if (disabled !== prevDisabled) {
    setPrevDisabled(disabled);
    if (disabled && drawerOpen) {
      setDrawerOpen(false);
    }
  }

  const handleDrawerOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (disabled && nextOpen) return;
      setDrawerOpen(nextOpen);
    },
    [disabled],
  );

  const closeDrawer = useCallback(() => {
    if (!disabled) setDrawerOpen(false);
  }, [disabled]);

  // Derive the rail's radius directly from the endpoint width and settled height so `--r` moves
  // once per toggle instead of thrashing on intermediate frames of the `dur-md` width transition.
  const [settledRailHeight, setSettledRailHeight] = useState<number | null>(null);
  const [railNode, setRailNode] = useState<HTMLElement | null>(null);

  useIsoLayoutEffect(() => {
    if (!railNode) {
      setSettledRailHeight(null);
      return;
    }
    const predictSettledHeight = (node: HTMLElement, rawBlock: number): number => {
      let childDelta = 0;
      if (typeof node.getAnimations === 'function' && typeof CSSTransition !== 'undefined') {
        for (const anim of node.getAnimations({ subtree: true })) {
          if (!(anim instanceof CSSTransition) || anim.transitionProperty !== 'height') continue;
          const effect = anim.effect as KeyframeEffect | null;
          const target = effect?.target as HTMLElement | null | undefined;
          if (!effect || !target || target === node) continue;
          const frames = effect.getKeyframes();
          const end = Number.parseFloat(String(frames[frames.length - 1]?.height ?? ''));
          if (Number.isFinite(end)) childDelta += end - target.getBoundingClientRect().height;
        }
      }
      return Math.max(0, rawBlock + childDelta);
    };
    const syncHeight = () => {
      const h = predictSettledHeight(railNode, railNode.offsetHeight);
      if (h > 0) {
        setSettledRailHeight((prev) => (prev !== null && Math.abs(prev - h) < 1 ? prev : h));
      }
    };
    syncHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const rawBlock = entries[0]?.borderBoxSize?.[0]?.blockSize ?? railNode.offsetHeight;
      const block = predictSettledHeight(railNode, rawBlock);
      if (block > 0) {
        setSettledRailHeight((prev) => (prev !== null && Math.abs(prev - block) < 1 ? prev : block));
      }
    });
    observer.observe(railNode);
    return () => observer.disconnect();
  }, [railNode]);

  const railShortSide =
    settledRailHeight !== null && settledRailHeight > 0
      ? Math.min(currentWidth, settledRailHeight)
      : currentWidth;
  const railRadius = useConcentricRadius(railShortSide, 0);

  const assignRailRef = useCallback(
    (node: HTMLElement | null) => {
      assignHost(node);
      setRailNode(node);
    },
    [assignHost],
  );

  const asDrawer = resolveSidebarMode(
    insideAppShell ? shellLayout.width : hostWidth,
    drawerBelow,
    viewportNarrow,
  );
  // Leaving drawer mode for desktop rail resets drawerOpen so returning to a narrow container never auto-reopens it.
  const [prevAsDrawer, setPrevAsDrawer] = useState(asDrawer);
  if (asDrawer !== prevAsDrawer) {
    setPrevAsDrawer(asDrawer);
    if (!asDrawer && drawerOpen) {
      setDrawerOpen(false);
    }
  }

  const { density: sidebarDensity } = useMonolith();
  const itemHeight =
    sidebarDensity === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.lg;
  const itemOwnRadius = cornerRadius(itemHeight, 0, sidebarDensity);
  const expandedShellPad = concentricShellPadding(
    cornerRadius(width, 0, sidebarDensity),
    itemOwnRadius,
    1,
  );
  const collapsedShellPad = concentricShellPadding(
    cornerRadius(collapsedWidth, 0, sidebarDensity),
    itemOwnRadius,
    1,
  );
  const activeShellPad = collapsed ? collapsedShellPad : expandedShellPad;

  const drawerContextValue = useMemo<SidebarContextValue>(
    () => ({
      collapsed: false,
      asDrawer: true,
      disabled,
      toggle,
      setCollapsed,
      closeDrawer,
      side,
      collapsedWidth,
      railShortSide,
      expandedShellPad,
      collapsedShellPad,
    }),
    [disabled, toggle, setCollapsed, closeDrawer, side, collapsedWidth, railShortSide, expandedShellPad, collapsedShellPad],
  );

  const railContextValue = useMemo<SidebarContextValue>(
    () => ({
      collapsed,
      asDrawer: false,
      disabled,
      toggle,
      setCollapsed,
      closeDrawer,
      side,
      collapsedWidth,
      railShortSide,
      expandedShellPad,
      collapsedShellPad,
    }),
    [collapsed, disabled, toggle, setCollapsed, closeDrawer, side, collapsedWidth, railShortSide, expandedShellPad, collapsedShellPad],
  );

  const hasHeader = hasSlotContent(header);
  const hasFooter = hasSlotContent(footer);

  const panel = (
    <div
      className="contents"
      style={sidebarLayoutVars(sidebarDensity, collapsedWidth, expandedShellPad)}
    >
      {hasHeader && (isElementOfType(header, SidebarHeader) ? header : <SidebarHeader>{header}</SidebarHeader>)}
      <div className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden py-[var(--space-tight)]">
        {children}
      </div>
      {hasFooter && (isElementOfType(footer, SidebarFooter) ? footer : <SidebarFooter>{footer}</SidebarFooter>)}
    </div>
  );

  if (asDrawer) {
    const { draggable: _htmlDraggable, ...drawerContentProps } = props;
    const drawerDir =
      props.dir === 'ltr' || props.dir === 'rtl' || props.dir === 'auto'
        ? props.dir
        : undefined;
    return (
      <SidebarContext.Provider value={drawerContextValue}>
        {/* The probe sits in the column the rail would occupy, so switching between the two forms
            never changes what is being measured. */}
        <span ref={assignHost} hidden />
        <Drawer open={disabled ? false : drawerOpen} onOpenChange={handleDrawerOpenChange} dir={drawerDir}>
          <DrawerTrigger
            disabled={disabled}
            render={
              <Button
                variant="secondary"
                fullWidth
                disabled={disabled}
                data-slot="sidebar-trigger"
              />
            }
          >
            {drawerLabel}
          </DrawerTrigger>
          <DrawerContent
            {...(drawerContentProps as Omit<HTMLAttributes<HTMLDivElement>, 'draggable'>)}
            side={side}
            className={className}
            style={style}
          >
            <DrawerHeader className="sr-only">
              <DrawerTitle>{drawerLabel}</DrawerTitle>
            </DrawerHeader>
            {panel}
          </DrawerContent>
        </Drawer>
      </SidebarContext.Provider>
    );
  }

  const resolvedTop = stickyTop || '0px';
  const resolvedBottom =
    typeof stickyBottomOffset === 'number' ? `${stickyBottomOffset}px` : stickyBottomOffset || '0px';
  const resolvedMaxHeight =
    maxHeight !== undefined
      ? typeof maxHeight === 'number'
        ? `${maxHeight}px`
        : maxHeight
      : undefined;
  const stickyStyle: CSSProperties | undefined = sticky
    ? {
        position: 'sticky',
        top: resolvedTop,
        maxHeight:
          resolvedMaxHeight ?? `calc(100dvh - (${resolvedTop}) - (${resolvedBottom}))`,
        alignSelf: 'flex-start',
      }
    : resolvedMaxHeight !== undefined
      ? { maxHeight: resolvedMaxHeight }
      : undefined;

  return (
    <SidebarContext.Provider value={railContextValue}>
      <aside
        {...props}
        ref={assignRailRef}
        data-slot="sidebar"
        data-collapsed={collapsed ? '' : undefined}
        data-side={side}
        data-sticky={sticky ? '' : undefined}
        {...(disabled ? { 'aria-disabled': 'true' as const, 'data-disabled': '' } : undefined)}
        className={cn(
          'flex shrink-0 flex-col bg-[var(--surface-2)] text-[var(--ink-primary)]',
          sticky ? 'self-start' : 'h-full',
          'monolith-shape border border-[var(--border-subtle)]',
          'transition-[width,border-radius] duration-[var(--dur-md)] ease-[var(--ease-c2)] overflow-hidden',
          className,
        )}
        style={
          {
            width: `${currentWidth}px`,
            '--r': `${railRadius.toFixed(2)}px`,
            contain: 'layout style',
            ...stickyStyle,
            ...style,
          } as CSSProperties
        }
      >
        <ConcentricProvider outerShortSide={railShortSide} accumulatedPadding={activeShellPad} borderWidth={1}>
          {panel}
        </ConcentricProvider>
      </aside>
    </SidebarContext.Provider>
  );
}

export interface SidebarHeaderProps extends HTMLAttributes<HTMLDivElement> {
  /**
   * Leading title. It stays mounted and fades with the rail instead of being unmounted, so the
   * header keeps one layout while the sidebar collapses; the children (for example the toggle)
   * stay at the trailing edge.
   */
  heading?: ReactNode;
}

export function SidebarHeader({
  heading,
  className,
  style,
  children,
  ...props
}: SidebarHeaderProps) {
  const { density } = useMonolith();
  const { collapsed, asDrawer, collapsedWidth, railShortSide, expandedShellPad } = useSidebar();
  const toggleSize =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.chip
      : CONTROL_HEIGHTS.dense.md;
  const collapsedPad = Math.max(0, (collapsedWidth - 2 - toggleSize) / 2);
  const headerPadValue = collapsed ? `${collapsedPad}px` : `${expandedShellPad}px`;
  const hasHeading = hasSlotContent(heading);
  const inner = (
    <>
      {hasHeading && (
        <span
          data-slot="sidebar-heading"
          aria-hidden={collapsed || undefined}
          inert={collapsed || undefined}
          className={cn(
            'min-w-0 flex-1 overflow-hidden transition-opacity duration-[var(--dur-md)] ease-[var(--ease-n3)]',
            collapsed ? 'opacity-0 pointer-events-none' : 'pe-[var(--space-tight)]',
          )}
        >
          <OverflowMarqueeText enabled={!collapsed}>{heading}</OverflowMarqueeText>
        </span>
      )}
      {children}
    </>
  );
  return (
    <div
      data-slot="sidebar-header"
      {...props}
      className={cn(
        'flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)]',
        'px-[var(--sidebar-header-pad)] transition-[padding-inline] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
        'pointer-coarse:min-h-[var(--touch-min)]',
        className,
      )}
      style={
        {
          '--sidebar-header-pad': headerPadValue,
          paddingBlock: `${expandedShellPad}px`,
          ...style,
        } as CSSProperties
      }
    >
      {asDrawer ? (
        inner
      ) : (
        <ConcentricProvider
          standalone
          outerShortSide={railShortSide}
          accumulatedPadding={collapsed ? collapsedPad : expandedShellPad}
          borderWidth={1}
        >
          {inner}
        </ConcentricProvider>
      )}
    </div>
  );
}

export interface SidebarFooterProps extends HTMLAttributes<HTMLDivElement> {}

export function SidebarFooter({
  className,
  style,
  children,
  ...props
}: SidebarFooterProps) {
  const { collapsed, expandedShellPad, collapsedShellPad } = useSidebar();
  const footerPad = collapsed ? collapsedShellPad : expandedShellPad;
  const footerTitle = collapsed ? extractNodeText(children).replaceAll(/\s+/g, ' ').trim() || undefined : undefined;
  return (
    <div
      data-slot="sidebar-footer"
      title={footerTitle}
      {...props}
      style={
        {
          '--sidebar-section-pad': `${footerPad}px`,
          paddingInline: `${footerPad}px`,
          paddingBlock: `${footerPad}px`,
          ...style,
        } as CSSProperties
      }
      className={cn(
        'flex shrink-0 items-center border-t border-[var(--border-subtle)] min-w-0 max-w-full',
        'transition-[padding-block] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
        collapsed
          ? 'flex-wrap justify-center gap-[var(--space-micro)] [&>*]:max-w-full [&>*]:min-w-0 [&>*]:[overflow-wrap:anywhere]'
          : 'justify-between',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface SidebarSectionProps extends HTMLAttributes<HTMLDivElement> {
  title?: string;
}

export function SidebarSection({
  title,
  className,
  style,
  children,
  ...props
}: SidebarSectionProps) {
  const { density } = useMonolith();
  const { collapsed, expandedShellPad, collapsedShellPad } = useSidebar();
  const sectionPad = collapsed ? collapsedShellPad : expandedShellPad;
  return (
    <div
      data-slot="sidebar-section"
      {...props}
      role="group"
      aria-label={title}
      style={
        {
          '--sidebar-section-pad': `${sectionPad}px`,
          paddingInline: `${sectionPad}px`,
          ...style,
        } as CSSProperties
      }
      className={cn(
        'min-w-0 w-full',
        density === 'editorial' ? 'py-[var(--space-tight)]' : 'py-[var(--space-micro)]',
        className,
      )}
    >
      {title && (
        <div
          aria-hidden={collapsed || undefined}
          style={{
            paddingInline:
              'calc((var(--sidebar-rail, 64px) - 2px - 2 * var(--sidebar-section-pad, 0px) - var(--sidebar-icon, 15px)) / 2)',
          }}
          className={cn(
            `mb-[var(--space-micro)] min-w-0 font-mono ${pinnedControl.denseSecondary} tracking-wider text-[var(--ink-muted)] uppercase`,
            'transition-opacity duration-[var(--dur-md)] ease-[var(--ease-n3)]',
            collapsed && 'opacity-0',
          )}
        >
          <OverflowMarqueeText enabled={!collapsed}>{title}</OverflowMarqueeText>
        </div>
      )}
      <div className={cn('flex min-w-0 w-full flex-col', density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]')}>
        {children}
      </div>
    </div>
  );
}

export interface SidebarGroupProps {
  /** Topic heading rendered on the collapsible trigger row. */
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/**
 * Collapsible topic group inside `SidebarSection` for nested sub-items.
 * Shares `Accordion`/`Collapsible` measured height transitions, stays contained within the rail,
 * hides sub-items cleanly when the sidebar collapses, and slides overflowing headings on hover.
 */
export function SidebarGroup({
  label,
  icon,
  badge,
  open: controlledOpen,
  defaultOpen = true,
  onOpenChange,
  disabled = false,
  className,
  style,
  children,
}: SidebarGroupProps) {
  const { density } = useMonolith();
  const { collapsed, disabled: sidebarDisabled } = useSidebar();
  const panelId = useId();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const [engaged, setEngaged] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const effectiveOpen = collapsed ? false : isOpen;
  const isDisabled = disabled || sidebarDisabled;
  const isDense = density === 'dense';
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.lg;
  const radius = useConcentricRadius(height, 0);

  const handleOpenChange = (next: boolean) => {
    if (isDisabled || collapsed) return;
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const labelText = useMemo(
    () => extractNodeText(label).replaceAll(/\s+/g, ' ').trim(),
    [label],
  );
  const hasIcon = icon !== undefined && icon !== null;
  const rowPadX =
    'calc((var(--sidebar-rail, 64px) - 2px - 2 * var(--sidebar-section-pad, 0px) - var(--sidebar-icon, 15px)) / 2)';

  return (
    <BaseCollapsible.Root
      data-slot="sidebar-group"
      open={effectiveOpen}
      onOpenChange={handleOpenChange}
      disabled={isDisabled}
      className={cn('min-w-0 w-full', className)}
      style={style}
    >
      <BaseCollapsible.Trigger
        data-slot="sidebar-group-trigger"
        aria-controls={panelId}
        title={labelText || undefined}
        aria-label={collapsed && labelText ? labelText : undefined}
        onMouseEnter={() => setEngaged(true)}
        onMouseLeave={() => setEngaged(false)}
        onFocus={() => setEngaged(true)}
        onBlur={() => setEngaged(false)}
        className={withHitArea(
          'group monolith-shape monolith-focus-directional relative flex w-full min-w-0 cursor-pointer items-center justify-between gap-[var(--space-micro)] text-start outline-none select-none',
          'pointer-coarse:min-h-[var(--touch-min)]',
          'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          controlType[density].primary,
          'leading-tight font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/70 hover:text-[var(--ink-primary)] focus-visible:bg-[var(--surface-3)]/80 focus-visible:text-[var(--ink-primary)]',
          isDisabled && 'cursor-not-allowed opacity-[var(--disabled-opacity,0.35)] hover:bg-transparent',
        )}
        style={
          {
            '--r': `${radius.toFixed(2)}px`,
            minHeight: `${height}px`,
            paddingInline: rowPadX,
          } as CSSProperties
        }
      >
        <span className="flex min-w-0 flex-1 items-center">
          {hasIcon && (
            <span className="inline-flex h-[var(--sidebar-icon,15px)] w-[var(--sidebar-icon,15px)] shrink-0 items-center justify-center text-[var(--ink-secondary)]">
              {icon}
            </span>
          )}
          <OverflowMarqueeText
            active={engaged}
            enabled={!collapsed}
            aria-hidden={collapsed || undefined}
            className={cn(
              hasIcon && 'ms-[var(--space-snug)]',
              'transition-opacity duration-[var(--dur-md)] ease-[var(--ease-n3)]',
              collapsed && 'opacity-0',
            )}
          >
            {label}
          </OverflowMarqueeText>
        </span>

        <span
          aria-hidden={collapsed || undefined}
          className={cn(
            'inline-flex shrink-0 items-center gap-[var(--space-micro)] transition-opacity duration-[var(--dur-md)] ease-[var(--ease-n3)]',
            collapsed && 'opacity-0',
          )}
        >
          {badge !== undefined && (
            <span className={`font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
              {badge}
            </span>
          )}
          <ChevronDown
            size={isDense ? 12 : 14}
            aria-hidden="true"
            className={cn(
              'shrink-0 text-[var(--ink-muted)] transition-transform duration-[var(--dur-md)] ease-[var(--ease-n3)]',
              !effectiveOpen && '-rotate-90 rtl:rotate-90',
            )}
          />
        </span>
      </BaseCollapsible.Trigger>

      <BaseCollapsible.Panel
        id={panelId}
        data-slot="sidebar-group-panel"
        aria-hidden={collapsed || !effectiveOpen || undefined}
        inert={collapsed || !effectiveOpen || undefined}
        className="h-[var(--collapsible-panel-height)] min-w-0 w-full overflow-hidden transition-[height,opacity] duration-[var(--dur-md)] ease-[var(--ease-n3)] data-[ending-style]:h-0 data-[ending-style]:opacity-0 data-[starting-style]:h-0 data-[starting-style]:opacity-0"
      >
        <div
          className={cn(
            'mt-[var(--space-hairline)] flex min-w-0 flex-col border-s border-[var(--border-subtle)] ps-[var(--space-tight)]',
            density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
          )}
          style={
            {
              marginInlineStart: hasIcon
                ? `calc(${rowPadX} + var(--sidebar-icon, 15px) / 2)`
                : rowPadX,
              '--sidebar-item-pad-x': 'var(--space-tight)',
            } as CSSProperties
          }
        >
          {children}
        </div>
      </BaseCollapsible.Panel>
    </BaseCollapsible.Root>
  );
}

export interface SidebarItemProps {
  id?: string;
  icon?: ReactNode;
  label: ReactNode;
  badge?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  href?: string;
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  className?: string;
  style?: CSSProperties;
}

export function SidebarItem({
  id,
  icon,
  label,
  badge,
  active = false,
  disabled = false,
  href,
  onClick,
  className,
  style,
}: SidebarItemProps) {
  const { density } = useMonolith();
  const { collapsed, disabled: sidebarDisabled, closeDrawer } = useSidebar();
  const [engaged, setEngaged] = useState(false);
  const isDisabled = disabled || sidebarDisabled;
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.lg;
  const radius = useConcentricRadius(height, 0);
  const hasIcon = icon !== undefined && icon !== null;

  const sharedClasses = withHitArea(
    'group monolith-shape monolith-focus-directional relative flex w-full min-w-0 items-center text-start outline-none select-none',
    'pointer-coarse:min-h-[var(--touch-min)]',
    'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
    'justify-between',
    controlType[density].primary,
    'leading-tight',
    active
      ? 'font-medium text-[var(--ink-primary)]'
      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/70 hover:text-[var(--ink-primary)] focus-visible:bg-[var(--surface-3)]/80 focus-visible:text-[var(--ink-primary)]',
    isDisabled && 'cursor-not-allowed opacity-[var(--disabled-opacity,0.35)] hover:bg-transparent',
    className,
  );

  const content = (
    <>
      <span className="flex min-w-0 flex-1 items-center">
        {hasIcon && (
          <span
            className={cn(
              'inline-flex h-[var(--sidebar-icon,15px)] w-[var(--sidebar-icon,15px)] shrink-0 items-center justify-center',
              active ? 'text-[var(--accent-focus)]' : 'text-[var(--ink-secondary)]',
            )}
          >
            {icon}
          </span>
        )}
        <OverflowMarqueeText
          active={engaged}
          enabled={!collapsed}
          aria-hidden={collapsed || undefined}
          className={cn(
            hasIcon && 'ms-[var(--space-snug)]',
            'transition-opacity duration-[var(--dur-md)] ease-[var(--ease-n3)]',
            collapsed && 'opacity-0',
          )}
        >
          {label}
        </OverflowMarqueeText>
      </span>
      {badge !== undefined && (
        <span
          aria-hidden={collapsed || undefined}
          className={cn(
            `ms-[var(--space-tight)] shrink-0 font-mono ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`,
            'transition-opacity duration-[var(--dur-md)] ease-[var(--ease-n3)]',
            collapsed && 'opacity-0',
          )}
        >
          {badge}
        </span>
      )}
    </>
  );

  const labelText = useMemo(
    () => extractNodeText(label).replaceAll(/\s+/g, ' ').trim(),
    [label],
  );
  const titleAttr = labelText || undefined;
  const ariaLabel = collapsed && labelText ? labelText : undefined;
  const itemStyle = {
    '--r': `${radius.toFixed(2)}px`,
    minHeight: `${height}px`,
    // Top-level items keep the icon centered in the collapsed rail; items nested inside
    // SidebarGroup override `--sidebar-item-pad-x` to sit cleanly beside the vertical guide line.
    paddingInline:
      'var(--sidebar-item-pad-x, calc((var(--sidebar-rail, 64px) - 2px - 2 * var(--sidebar-section-pad, 0px) - var(--sidebar-icon, 15px)) / 2))',
    ...style,
  } as CSSProperties;

  const handleClick = (event: MouseEvent<HTMLElement>) => {
    if (isDisabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
    if (!event.defaultPrevented) closeDrawer();
  };

  if (href && !isDisabled) {
    return (
      <a
        id={id}
        data-slot="sidebar-item"
        href={href}
        onClick={handleClick}
        onMouseEnter={() => setEngaged(true)}
        onMouseLeave={() => setEngaged(false)}
        onFocus={() => setEngaged(true)}
        onBlur={() => setEngaged(false)}
        aria-current={active ? 'page' : undefined}
        data-active={active ? '' : undefined}
        title={titleAttr}
        aria-label={ariaLabel}
        className={sharedClasses}
        style={itemStyle}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      id={id}
      data-slot="sidebar-item"
      type="button"
      disabled={isDisabled}
      aria-disabled={isDisabled ? 'true' : undefined}
      onClick={handleClick}
      onMouseEnter={() => setEngaged(true)}
      onMouseLeave={() => setEngaged(false)}
      onFocus={() => setEngaged(true)}
      onBlur={() => setEngaged(false)}
      aria-current={active ? 'page' : undefined}
      data-active={active ? '' : undefined}
      title={titleAttr}
      aria-label={ariaLabel}
      className={sharedClasses}
      style={itemStyle}
    >
      {content}
    </button>
  );
}

export interface SidebarToggleProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {}

export function SidebarToggle({
  className,
  style,
  disabled = false,
  onClick,
  ...props
}: SidebarToggleProps) {
  const { density } = useMonolith();
  const { collapsed, asDrawer, disabled: sidebarDisabled, toggle, side } = useSidebar();
  const isDisabled = disabled || sidebarDisabled;
  const size =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.chip
      : CONTROL_HEIGHTS.dense.md;
  const radius = useConcentricRadius(size, 0);
  if (asDrawer) return null;

  return (
    <button
      data-slot="sidebar-toggle"
      type="button"
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      aria-expanded={!collapsed}
      {...props}
      disabled={isDisabled}
      aria-disabled={isDisabled ? 'true' : undefined}
      onClick={(e) => {
        if (isDisabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
        if (!e.defaultPrevented) {
          toggle();
        }
      }}
      className={withHitArea(
        'monolith-shape monolith-focusable ms-auto inline-flex shrink-0 items-center justify-center text-[var(--ink-secondary)]',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        'hover:bg-[var(--surface-3)] hover:text-[var(--ink-primary)]',
        'disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity,0.35)] disabled:hover:bg-transparent',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          width: `${size}px`,
          height: `${size}px`,
          ...style,
        } as CSSProperties
      }
    >
      {side === 'right' ? (
        collapsed ? (
          <PanelRightOpen size={15} className="rtl:-scale-x-100" aria-hidden="true" />
        ) : (
          <PanelRightClose size={15} className="rtl:-scale-x-100" aria-hidden="true" />
        )
      ) : collapsed ? (
        <PanelLeftOpen size={15} className="rtl:-scale-x-100" aria-hidden="true" />
      ) : (
        <PanelLeftClose size={15} className="rtl:-scale-x-100" aria-hidden="true" />
      )}
    </button>
  );
}
