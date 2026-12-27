import { createContext, useCallback, useContext, useRef } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef, ReactNode } from 'react';
import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar';
import { CONTROL_HEIGHTS, stripShellPadding } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { controlType } from '../../utils/typography.ts';
import {
  ConcentricProvider,
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';

const ToolbarOrientationContext = createContext<'horizontal' | 'vertical'>(
  'horizontal',
);

function resolveBoundaryItem(node: Element | null, fromEnd: boolean): HTMLElement | null {
  let cur = node;
  while (cur) {
    if (cur instanceof HTMLElement) {
      const slot = cur.getAttribute('data-slot');
      if (slot === 'toolbar-group') {
        const children = Array.from(cur.children).filter(
          (c): c is HTMLElement => c instanceof HTMLElement && getComputedStyle(c).display !== 'none',
        );
        if (children.length > 0) {
          return fromEnd ? children[children.length - 1]! : children[0]!;
        }
      } else if (slot !== 'toolbar-separator' && getComputedStyle(cur).display !== 'none') {
        return cur;
      }
    }
    cur = fromEnd ? cur.previousElementSibling : cur.nextElementSibling;
  }
  return null;
}

function sameVisualRow(a: DOMRect, b: DOMRect): boolean {
  const cyA = a.top + a.height / 2;
  const cyB = b.top + b.height / 2;
  return Math.abs(cyA - cyB) <= Math.max(12, Math.min(a.height, b.height) * 0.6);
}

export interface ToolbarProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseToolbar.Root>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function Toolbar({
  orientation = 'horizontal',
  className,
  style,
  children,
  onKeyDown,
  ...props
}: ToolbarProps) {
  const { density } = useMonolith();
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const hiddenAtWidthRef = useRef<WeakMap<HTMLElement, number>>(new WeakMap());
  const controlHeight =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const shellPad = stripShellPadding(controlHeight, density, 1);
  const outerShortSide = controlHeight + (shellPad + 1) * 2;
  const radius = useConcentricRadius(outerShortSide, 0);

  const syncSeparators = useCallback(
    (forceRestore = false) => {
      const toolbarEl = toolbarRef.current;
      if (!toolbarEl || typeof window === 'undefined') return;

      const seps = Array.from(
        toolbarEl.querySelectorAll<HTMLElement>('[data-slot="toolbar-separator"]'),
      );
      if (orientation !== 'horizontal') {
        for (const sep of seps) {
          sep.style.display = '';
        }
        hiddenAtWidthRef.current = new WeakMap();
        return;
      }

      if (forceRestore) {
        hiddenAtWidthRef.current = new WeakMap();
      }

      const currentWidth = toolbarEl.clientWidth;

      // Measurements and decisions are collected read-only first, then every display write is
      // applied in one batch: a write between two separators' reads forced a synchronous layout
      // per separator. A hidden separator measures as a zero rect, so restore candidates are
      // written back before their own measurement pass.
      const restores: HTMLElement[] = [];
      const hides: Array<{ sep: HTMLElement; span: number }> = [];
      const shows: HTMLElement[] = [];

      const measure = (sep: HTMLElement) => {
        const prevItem = resolveBoundaryItem(sep.previousElementSibling, true);
        const nextItem = resolveBoundaryItem(sep.nextElementSibling, false);
        const sepRect = sep.getBoundingClientRect();
        const shouldShow =
          prevItem !== null &&
          nextItem !== null &&
          (() => {
            const prevRect = prevItem.getBoundingClientRect();
            const nextRect = nextItem.getBoundingClientRect();
            return (
              sameVisualRow(prevRect, sepRect) &&
              sameVisualRow(sepRect, nextRect) &&
              sameVisualRow(prevRect, nextRect)
            );
          })();

        if (!shouldShow) {
          const cs = getComputedStyle(sep);
          const sepSpan =
            sepRect.width +
            (parseFloat(cs.marginLeft) || 0) +
            (parseFloat(cs.marginRight) || 0);
          hides.push({ sep, span: sepSpan });
        } else {
          shows.push(sep);
        }
      };

      for (const sep of seps) {
        if (sep.style.display === 'none') {
          if (forceRestore) {
            restores.push(sep);
            continue;
          }
          const collapsedThreshold = hiddenAtWidthRef.current.get(sep) ?? 0;
          if (currentWidth <= collapsedThreshold + 4) {
            continue;
          }
          restores.push(sep);
          continue;
        }
        measure(sep);
      }

      for (const sep of restores) {
        sep.style.display = '';
      }
      for (const sep of restores) {
        measure(sep);
      }

      for (const { sep, span } of hides) {
        sep.style.display = 'none';
        hiddenAtWidthRef.current.set(sep, currentWidth + span);
      }
      for (const sep of shows) {
        hiddenAtWidthRef.current.delete(sep);
      }
    },
    [orientation],
  );

  useResizeSubscription(() => syncSeparators(false), {
    targets: [toolbarRef],
    immediate: false,
    deps: [orientation, density],
  });

  useIsoLayoutEffect(() => {
    const toolbarEl = toolbarRef.current;
    if (!toolbarEl) return;
    // Density or child-list changes can let previously wrapped items fit on one row at the
    // same width, so clear cached collapse thresholds and re-evaluate all separators.
    syncSeparators(true);
    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => {
      syncSeparators(true);
    });
    observer.observe(toolbarEl, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [orientation, density, syncSeparators]);

  const handleKeyDown: NonNullable<ToolbarProps['onKeyDown']> = (event) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key !== 'Home' && event.key !== 'End') return;
    const targetEl = event.target as HTMLElement | null;
    if (targetEl && /^(INPUT|TEXTAREA|SELECT)$/.test(targetEl.tagName)) return;

    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        '[data-slot="toolbar-button"], [data-slot="toolbar-link"], button, a[href]',
      ),
    ).filter(
      (el) =>
        !el.hasAttribute('disabled') &&
        el.getAttribute('aria-disabled') !== 'true' &&
        !el.hasAttribute('data-disabled') &&
        getComputedStyle(el).display !== 'none' &&
        getComputedStyle(el).visibility !== 'hidden',
    );
    if (items.length === 0) return;

    const nextTarget = event.key === 'Home' ? items[0]! : items[items.length - 1]!;
    event.preventDefault();
    nextTarget.focus();
  };

  return (
    <ToolbarOrientationContext.Provider value={orientation}>
      <BaseToolbar.Root
        {...props}
        ref={toolbarRef}
        data-slot="toolbar"
        orientation={orientation}
        onKeyDown={handleKeyDown}
        className={cn(
          'monolith-shape inline-flex max-w-full items-center border border-[var(--border-subtle)] bg-[var(--surface-2)] shadow-[var(--shadow-1)]',
          orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap',
          'pointer-coarse:flex-wrap pointer-coarse:gap-[calc(var(--touch-min)_-_var(--ctrl-xs)_+_var(--space-hairline))]',
          density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
          className,
        )}
        style={{ '--r': `${radius.toFixed(2)}px`, padding: `${shellPad}px`, ...style } as CSSProperties}
      >
        <ConcentricProvider
          outerShortSide={outerShortSide}
          accumulatedPadding={shellPad}
          borderWidth={1}
        >
          {children}
        </ConcentricProvider>
      </BaseToolbar.Root>
    </ToolbarOrientationContext.Provider>
  );
}

export type ToolbarButtonVariant = 'ghost' | 'subtle' | 'accent';

export interface ToolbarButtonProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseToolbar.Button>, 'className' | 'style'> {
  variant?: ToolbarButtonVariant;
  pressed?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function ToolbarButton({
  variant = 'ghost',
  pressed,
  disabled,
  className,
  style,
  children,
  ...props
}: ToolbarButtonProps) {
  const { density } = useMonolith();
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const radius = useConcentricRadius(height, 0);

  return (
    <BaseToolbar.Button
      data-slot="toolbar-button"
      {...props}
      disabled={disabled}
      aria-pressed={pressed}
      data-pressed={pressed ? '' : undefined}
      className={withHitArea(
        'monolith-shape monolith-focusable inline-flex max-w-full min-w-0 shrink-0 items-center justify-center gap-[var(--space-micro)] text-center font-medium select-none [overflow-wrap:anywhere]',
        'transition-[background-color,color,border-color,opacity] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
        controlType[density].primary,
        variant === 'accent' &&
          'bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]',
        variant === 'subtle' &&
          'bg-[var(--surface-3)] text-[var(--ink-primary)] hover:bg-[var(--surface-3-hover)] active:bg-[var(--surface-3-active)]',
        variant === 'ghost' &&
          (pressed
            ? 'bg-[var(--surface-3)] text-[var(--ink-primary)]'
            : 'bg-transparent text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/80 hover:text-[var(--ink-primary)]'),
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)] data-[disabled]:shadow-none',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          minHeight: `${height}px`,
          minWidth: `${height}px`,
          ...interiorPaddingStyle(radius),
          ...style,
        } as CSSProperties
      }
    >
      {children}
    </BaseToolbar.Button>
  );
}

export interface ToolbarGroupProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseToolbar.Group>, 'className'> {
  className?: string;
}

export function ToolbarGroup({
  className,
  children,
  ...props
}: ToolbarGroupProps) {
  const { density } = useMonolith();
  const orientation = useContext(ToolbarOrientationContext);
  return (
    <BaseToolbar.Group
      data-slot="toolbar-group"
      {...props}
      className={cn(
        'inline-flex max-w-full items-center pointer-coarse:flex-wrap pointer-coarse:gap-[calc(var(--touch-min)_-_var(--ctrl-xs)_+_var(--space-hairline))]',
        orientation === 'vertical' ? 'flex-col' : 'flex-row flex-wrap',
        density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
        className,
      )}
    >
      {children}
    </BaseToolbar.Group>
  );
}

export interface ToolbarSeparatorProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseToolbar.Separator>, 'className'> {
  className?: string;
}

export function ToolbarSeparator({
  orientation,
  className,
  ...props
}: ToolbarSeparatorProps) {
  const { density } = useMonolith();
  const toolbarOrientation = useContext(ToolbarOrientationContext);
  const resolvedOrientation =
    orientation ?? (toolbarOrientation === 'vertical' ? 'horizontal' : 'vertical');

  return (
    <BaseToolbar.Separator
      data-slot="toolbar-separator"
      {...props}
      orientation={resolvedOrientation}
      className={cn(
        'shrink-0 bg-[var(--border-subtle)]',
        resolvedOrientation === 'vertical'
          ? density === 'editorial'
            ? 'mx-[var(--space-inline)] h-5 w-px'
            : 'mx-[var(--space-hairline)] h-4 w-px'
          : density === 'editorial'
            ? 'my-[var(--space-inline)] h-px w-5'
            : 'my-[var(--space-hairline)] h-px w-4',
        className,
      )}
    />
  );
}

export interface ToolbarLinkProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseToolbar.Link>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
}

export function ToolbarLink({
  className,
  style,
  children,
  ...props
}: ToolbarLinkProps) {
  const { density } = useMonolith();
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const radius = useConcentricRadius(height, 0);

  return (
    <BaseToolbar.Link
      data-slot="toolbar-link"
      {...props}
      className={withHitArea(
        'monolith-shape monolith-focusable inline-flex max-w-full min-w-0 items-center justify-center gap-[var(--space-micro)] font-medium text-[var(--ink-secondary)] [overflow-wrap:anywhere]',
        'transition-[background-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
        'hover:bg-[var(--surface-3)]/80 hover:text-[var(--ink-primary)]',
        controlType[density].primary,
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          minHeight: `${height}px`,
          ...interiorPaddingStyle(radius),
          ...style,
        } as CSSProperties
      }
    >
      {children}
    </BaseToolbar.Link>
  );
}
