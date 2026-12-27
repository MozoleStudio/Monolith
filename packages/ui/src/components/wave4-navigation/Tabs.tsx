import { createContext, useContext, useMemo } from 'react';
import type { CSSProperties, ComponentPropsWithoutRef } from 'react';
import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { CONTROL_HEIGHTS, stripShellPadding } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType } from '../../utils/typography.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import {
  ConcentricProvider,
  useConcentricRadius,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';

export type TabsVariant = 'underline' | 'pill';

interface TabsStyleContextValue {
  orientation: 'horizontal' | 'vertical';
  variant: TabsVariant;
}

const TabsStyleContext = createContext<TabsStyleContextValue>({
  orientation: 'horizontal',
  variant: 'pill',
});

export interface TabsProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseTabs.Root>, 'className'> {
  variant?: TabsVariant;
  className?: string;
}

export function Tabs({
  orientation = 'horizontal',
  variant = 'pill',
  className,
  children,
  ...props
}: TabsProps) {
  const contextValue = useMemo<TabsStyleContextValue>(
    () => ({ orientation, variant }),
    [orientation, variant],
  );

  return (
    <TabsStyleContext.Provider value={contextValue}>
      <BaseTabs.Root
        {...props}
        data-slot="tabs"
        orientation={orientation}
        className={cn(
          'flex',
          orientation === 'vertical' ? 'flex-row gap-[var(--space-loose)]' : 'flex-col',
          className,
        )}
      >
        {children}
      </BaseTabs.Root>
    </TabsStyleContext.Provider>
  );
}

export interface TabsListProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseTabs.List>, 'className' | 'style'> {
  hideIndicator?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function TabsList({
  hideIndicator = false,
  className,
  style,
  children,
  ...props
}: TabsListProps) {
  const { density } = useMonolith();
  const { orientation, variant } = useContext(TabsStyleContext);
  const tabHeight =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const shellPad = stripShellPadding(tabHeight, density, 1);
  const pillHeight = tabHeight + (shellPad + 1) * 2;
  const {
    radius,
    shortSide: measuredShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLDivElement>(null, pillHeight, 0);

  return (
    <BaseTabs.List
      data-slot="tabs-list"
      ref={variant === 'pill' ? measureRef : undefined}
      {...props}
      className={cn(
        'relative inline-flex max-w-full shrink-0 pointer-coarse:overflow-visible pointer-coarse:gap-[calc(var(--touch-min)_-_var(--ctrl-xs)_+_var(--space-tight))]',
        // The hit layer reaches 2px past a 40px trigger: clip it on precision pointers instead of exposing a scrollbar.
        orientation === 'vertical'
          ? 'flex-col'
          : 'flex-row items-center overflow-x-auto overflow-y-hidden pointer-coarse:flex-wrap',
        variant === 'underline' &&
          (orientation === 'vertical'
            ? 'border-s border-[var(--border-subtle)]'
            : 'border-b border-[var(--border-subtle)]'),
        variant === 'pill' &&
          'monolith-shape self-start border border-[var(--border-subtle)] bg-[var(--surface-2)]',
        density === 'editorial' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-hairline)]',
        className,
      )}
      style={
        variant === 'pill'
          ? ({ '--r': `${radius.toFixed(2)}px`, padding: `${shellPad}px`, ...style } as CSSProperties)
          : style
      }
    >
      {variant === 'pill' ? (
        <ConcentricProvider
          outerShortSide={measuredShortSide}
          accumulatedPadding={shellPad}
          borderWidth={1}
        >
          {children}
          {!hideIndicator && <TabsIndicator />}
        </ConcentricProvider>
      ) : (
        <>
          {children}
          {!hideIndicator && <TabsIndicator />}
        </>
      )}
    </BaseTabs.List>
  );
}

export interface TabsTriggerProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseTabs.Tab>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
}

export function TabsTrigger({
  className,
  style,
  children,
  ...props
}: TabsTriggerProps) {
  const { density } = useMonolith();
  const { orientation, variant } = useContext(TabsStyleContext);
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const radius = useConcentricRadius(height, 0);

  return (
    <BaseTabs.Tab
      data-slot="tabs-trigger"
      {...props}
      data-focus-side={
        variant === 'underline'
          ? orientation === 'vertical'
            ? 'left'
            : 'bottom'
          : undefined
      }
      className={withHitArea(
        variant === 'underline'
          ? 'monolith-focus-directional outline-none'
          : 'monolith-focusable-inset monolith-shape',
        'relative z-1 inline-flex cursor-pointer items-center justify-center gap-[var(--space-micro)] font-medium whitespace-nowrap select-none',
        'transition-[color,background-color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
        'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] data-[active]:text-[var(--ink-primary)]',
        'forced-colors:border forced-colors:border-transparent forced-colors:data-[active]:bg-[Highlight] forced-colors:data-[active]:text-[HighlightText] forced-colors:data-[active]:border-[Highlight]',
        'data-[disabled]:cursor-not-allowed data-[disabled]:opacity-[var(--disabled-opacity,0.35)] data-[disabled]:shadow-none',
        orientation === 'vertical' && 'justify-start',
        controlType[density].primary,
        'leading-tight',
        variant === 'underline' &&
          (density === 'editorial' ? 'px-[var(--space-sibling)]' : 'px-[var(--space-snug)]'),
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          height: `${height}px`,
          ...(variant === 'pill' ? interiorPaddingStyle(radius) : {}),
          ...style,
        } as CSSProperties
      }
    >
      {children}
    </BaseTabs.Tab>
  );
}

export interface TabsIndicatorProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseTabs.Indicator>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
}

export function TabsIndicator({
  className,
  style,
  ...props
}: TabsIndicatorProps) {
  const { density } = useMonolith();
  const { orientation, variant } = useContext(TabsStyleContext);
  const height =
    density === 'editorial'
      ? CONTROL_HEIGHTS.editorial.sm
      : CONTROL_HEIGHTS.dense.md;
  const pillRadius = useConcentricRadius(height, 0);

  if (variant === 'pill') {
    return (
      <BaseTabs.Indicator
        data-slot="tabs-indicator"
        {...props}
        className={cn(
          'monolith-shape pointer-events-none absolute top-0 z-0 bg-[var(--surface-3)] shadow-[var(--shadow-1)]',
          'forced-colors:border forced-colors:border-[Highlight]',
          'transition-[transform,width,height] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
          className,
        )}
        style={
          {
            '--r': `${pillRadius.toFixed(2)}px`,
            left: 0,
            width: 'var(--active-tab-width)',
            height: 'var(--active-tab-height)',
            transform: 'translate3d(var(--active-tab-left), var(--active-tab-top), 0)',
            ...style,
          } as CSSProperties
        }
      />
    );
  }

  return (
    <BaseTabs.Indicator
      data-slot="tabs-indicator"
      {...props}
      className={cn(
        'pointer-events-none absolute z-2 rounded-full bg-[var(--accent-focus)]',
        'forced-colors:bg-[Highlight]',
        'transition-[transform,width,height] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
        orientation === 'vertical' ? 'top-0 w-[2px]' : 'top-0 h-[2px]',
        className,
      )}
      style={
        orientation === 'vertical'
          ? {
              insetInlineStart: '-1px',
              height: 'var(--active-tab-height)',
              transform: 'translate3d(0, var(--active-tab-top), 0)',
              ...style,
            }
          : {
              left: 0,
              width: 'var(--active-tab-width)',
              transform:
                'translate3d(var(--active-tab-left), calc(var(--active-tab-top) + var(--active-tab-height) - 2px), 0)',
              ...style,
            }
      }
    />
  );
}

export interface TabsContentProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseTabs.Panel>, 'className' | 'style'> {
  className?: string;
  style?: CSSProperties;
}

export function TabsContent({
  className,
  style,
  children,
  ...props
}: TabsContentProps) {
  const { density } = useMonolith();
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 44, 0);
  return (
    <BaseTabs.Panel
      data-slot="tabs-content"
      {...props}
      ref={measureRef}
      className={cn(
        'monolith-shape monolith-focusable w-full min-w-0 outline-none text-[var(--ink-primary)]',
        density === 'editorial' ? 'pt-[var(--space-loose)]' : 'pt-[var(--space-snug)]',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...style } as CSSProperties}
    >
      {children}
    </BaseTabs.Panel>
  );
}
