import { createContext, isValidElement, useCallback, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import { zLayer } from '../wave5-overlays/helpers.ts';
import {
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useMediaQuery } from '../../utils/media-query.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { controlType } from '../../utils/typography.ts';
import { inlineInteriorPadding } from '../interior-padding.ts';
import { hasSlotContent } from './helpers.ts';

export interface AppShellLayoutContextValue {
  width: number | null;
  registerDrawerBelow: (value: number | null) => void;
}

export const AppShellLayoutContext = createContext<AppShellLayoutContextValue | null>(null);

/** Indicates that a child header control is already wrapped by `AppShell`'s `<header>` landmark. */
export const AppShellHeaderContext = createContext<boolean>(false);

export interface AppShellProps extends HTMLAttributes<HTMLDivElement> {
  header?: ReactNode;
  sidebar?: ReactNode;
  aside?: ReactNode;
  footer?: ReactNode;
  skipToContentLabel?: string;
  mainId?: string;
  /** Sizes the shell to its parent container (`min-h-full h-full`) instead of forcing `min-h-dvh`. */
  contained?: boolean;
  children: ReactNode;
}

/**
 * Primary application frame with skip link, sticky header slot, responsive sidebar/aside slots,
 * and footer. Renders its own `<main>` landmark (`data-slot="app-shell-main"`); do not nest
 * another `<main>` inside `children`.
 */
export function AppShell({
  header,
  sidebar,
  aside,
  footer,
  skipToContentLabel = 'Skip to main content',
  mainId,
  contained = false,
  className,
  children,
  ...rest
}: AppShellProps) {
  const { density } = useMonolith();
  const generatedId = useId();
  const resolvedMainId = mainId ?? `${generatedId}-main`;
  const skipHeight = CONTROL_HEIGHTS[density].sm;
  const skipRadius = useConcentricRadius(skipHeight, 0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number | null>(null);
  const [drawerBelow, setDrawerBelow] = useState<number | null | undefined>(undefined);
  const [stickyHeaderTop, setStickyHeaderTop] = useState<string | null>(null);

  const hasHeader = hasSlotContent(header);
  const hasSidebar = hasSlotContent(sidebar);
  const hasAside = hasSlotContent(aside);
  const hasFooter = hasSlotContent(footer);
  const headerIsNativeLandmark = isValidElement(header) && header.type === 'header';
  const HeaderSlotTag = headerIsNativeLandmark ? 'div' : 'header';

  const resolveStickyTop = useCallback((): string | null => {
    const headerEl = headerRef.current;
    if (!headerEl || !hasHeader) {
      return null;
    }

    const findStickyElement = (parent: Element): HTMLElement | null => {
      for (const child of Array.from(parent.children)) {
        if (!(child instanceof HTMLElement)) continue;
        const computed = getComputedStyle(child);
        if (computed.position === 'sticky') return child;
        if (computed.display === 'contents') {
          const nested = findStickyElement(child);
          if (nested) return nested;
        }
      }
      return headerEl.querySelector<HTMLElement>('[data-slot="floating-nav"]');
    };

    const stickyChild = findStickyElement(headerEl);
    if (!stickyChild) {
      return null;
    }
    const computed = getComputedStyle(stickyChild);
    if (computed.position !== 'sticky') {
      return null;
    }
    if (stickyChild.style.top) {
      return stickyChild.style.top;
    }
    if (stickyChild.dataset.slot === 'floating-nav') {
      return 'var(--space-sibling)';
    }
    return computed.top && computed.top !== 'auto' ? computed.top : '0px';
  }, [hasHeader]);

  useIsoLayoutEffect(() => {
    const nextTop = resolveStickyTop();
    setStickyHeaderTop((prev) => (prev === nextTop ? prev : nextTop));
  }, [header, density, resolveStickyTop]);

  const registerDrawerBelow = useCallback((value: number | null) => {
    setDrawerBelow((prev) => (prev === value ? prev : value));
  }, []);

  const readContentWidth = useCallback((el: HTMLElement): number => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return (
      rect.width -
      (Number.parseFloat(style.paddingLeft) || 0) -
      (Number.parseFloat(style.paddingRight) || 0) -
      (Number.parseFloat(style.borderLeftWidth) || 0) -
      (Number.parseFloat(style.borderRightWidth) || 0)
    );
  }, []);

  useIsoLayoutEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;
    const initialWidth = readContentWidth(rootEl);
    if (initialWidth > 0) {
      setContainerWidth((prev) => (prev === initialWidth ? prev : initialWidth));
    }
  }, [readContentWidth]);

  // Content-box width updates through the shared subscription, matching the initial layout-effect
  // read above. Ignore 0px measurements from display:none ancestors and re-sync computed sticky tops.
  useResizeSubscription(
    () => {
      const rootEl = rootRef.current;
      if (!rootEl) return;
      const width = readContentWidth(rootEl);
      if (width > 0) {
        setContainerWidth((prev) => (prev === width ? prev : width));
      }
      const nextTop = resolveStickyTop();
      setStickyHeaderTop((prev) => (prev === nextTop ? prev : nextTop));
    },
    { targets: [rootRef], effect: 'passive', immediate: false },
  );

  const layoutValue = useMemo<AppShellLayoutContextValue>(
    () => ({ width: containerWidth, registerDrawerBelow }),
    [containerWidth, registerDrawerBelow],
  );

  const effectiveDrawerBelow =
    drawerBelow !== undefined ? drawerBelow : hasSidebar ? 720 : null;
  const viewportNarrow = useMediaQuery(
    effectiveDrawerBelow === null || effectiveDrawerBelow < 0
      ? 'not all'
      : `(max-width: ${effectiveDrawerBelow}px)`,
  );
  const stacked =
    hasSidebar &&
    effectiveDrawerBelow !== null &&
    (containerWidth !== null ? containerWidth <= effectiveDrawerBelow : viewportNarrow);

  return (
    <div
      ref={rootRef}
      data-slot="app-shell"
      className={cn(
        'flex w-full flex-col gap-[var(--space-sibling)] bg-[var(--surface-1)] text-[var(--ink-primary)]',
        contained ? 'min-h-full h-full' : 'min-h-dvh',
        className,
      )}
      {...rest}
    >
      <AppShellLayoutContext.Provider value={layoutValue}>
      <a
        href={`#${resolvedMainId}`}
        style={
          {
            '--r': `${skipRadius.toFixed(2)}px`,
            '--skip-h': `${skipHeight}px`,
            '--skip-px': `${inlineInteriorPadding(skipRadius)}px`,
          } as CSSProperties
        }
        className={cn(
          'sr-only focus:not-sr-only focus:fixed focus:start-[var(--space-sibling)] focus:top-[var(--space-sibling)] focus:z-[var(--z-toast)]',
          'focus:inline-flex focus:h-[var(--skip-h)] focus:pointer-coarse:min-h-[var(--touch-min)] focus:items-center focus:px-[var(--skip-px)]',
          'monolith-shape monolith-focusable bg-[var(--accent)] font-medium text-[var(--on-accent)] no-underline shadow-[var(--shadow-2)]',
          controlType[density].primary,
        )}
      >
        {skipToContentLabel}
      </a>

      {hasHeader && (
        <HeaderSlotTag
          ref={headerRef as never}
          data-slot="app-shell-header"
          className={cn('shrink-0', stickyHeaderTop !== null && 'sticky')}
          style={
            stickyHeaderTop !== null
              ? { top: stickyHeaderTop, zIndex: zLayer('header') }
              : undefined
          }
        >
          <AppShellHeaderContext.Provider value={!headerIsNativeLandmark}>
            {header}
          </AppShellHeaderContext.Provider>
        </HeaderSlotTag>
      )}

      <div
        data-slot="app-shell-body"
        data-stacked={stacked ? 'true' : undefined}
        className={cn(
          'flex min-h-0 w-full flex-1 gap-[var(--space-sibling)]',
          stacked && 'flex-col',
        )}
      >
        {hasSidebar && (
          <div data-slot="app-shell-sidebar" className="shrink-0">
            {sidebar}
          </div>
        )}

        <main
          id={resolvedMainId}
          tabIndex={-1}
          data-slot="app-shell-main"
          className="flex min-w-0 flex-1 flex-col outline-none"
        >
          {children}
        </main>

        {hasAside && (
          <aside data-slot="app-shell-aside" className="flex shrink-0 flex-col">
            {aside}
          </aside>
        )}
      </div>

      {hasFooter && (
        <footer data-slot="app-shell-footer" className="shrink-0">
          {footer}
        </footer>
      )}
      </AppShellLayoutContext.Provider>
    </div>
  );
}
