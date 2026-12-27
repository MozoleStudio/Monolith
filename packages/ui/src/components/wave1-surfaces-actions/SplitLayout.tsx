import type { HTMLAttributes, ReactNode, Ref } from 'react';

import { cn } from '../../utils/cn.ts';
import type {
  LayoutIntensity,
  LayoutLevel,
  LayoutStepName,
  MonolithCSSProperties,
} from './_internal.ts';
import { resolveLayoutSpacingCss } from './_internal.ts';

export interface SplitLayoutProps extends HTMLAttributes<HTMLDivElement> {
  /** Primary column content (γ shares of available space). */
  main?: ReactNode;
  /** Secondary column content (one share of available space). */
  side?: ReactNode;
  /** Reverses visual order so the side column leads. */
  reverse?: boolean;
  /** Grouping level governing pane gap (defaults to gamma * --grid-gap when unset). */
  level?: LayoutLevel;
  step?: LayoutStepName;
  intensity?: LayoutIntensity;
  /** Minimum inline basis CSS expression for primary pane (defaults to var(--split-main-min)). */
  mainMinWidth?: string;
  /** Minimum inline basis CSS expression for secondary pane (defaults to var(--split-side-min)). */
  sideMinWidth?: string;
  /** Vertical alignment of the two panes. */
  align?: 'stretch' | 'start' | 'center';
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

const ALIGN_CLASSES = {
  stretch: 'items-stretch',
  start: 'items-start',
  center: 'items-center',
} as const;

export function SplitLayout({
  main,
  side,
  reverse = false,
  level,
  step,
  intensity = 'regular',
  mainMinWidth,
  sideMinWidth,
  align = 'stretch',
  className,
  style,
  ref,
  children,
  ...rest
}: SplitLayoutProps) {
  const gap =
    step !== undefined || level !== undefined
      ? resolveLayoutSpacingCss({ step, level, intensity })
      : undefined;

  const columnGap = style?.columnGap ?? style?.gap ?? gap;
  const containerStyle: MonolithCSSProperties = {
    '--split-gap': typeof columnGap === 'number' ? `${columnGap}px` : columnGap,
    ...style,
  };

  return (
    <div
      data-slot="split-layout"
      ref={ref}
      className={cn(
        'monolith-asymmetric w-full min-w-0',
        reverse && 'flex-row-reverse',
        ALIGN_CLASSES[align],
        className,
      )}
      style={containerStyle}
      {...rest}
    >
      {main !== undefined || side !== undefined ? (
        <>
          <SplitMain minWidth={mainMinWidth}>{main}</SplitMain>
          <SplitSide minWidth={sideMinWidth}>{side}</SplitSide>
        </>
      ) : (
        children
      )}
    </div>
  );
}

export interface SplitPaneProps extends HTMLAttributes<HTMLDivElement> {
  minWidth?: string;
  /** Enables `.monolith-container` `100cqw` scaling on this pane (defaults to true). */
  contained?: boolean;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function SplitMain({
  minWidth = 'var(--split-main-min)',
  contained = true,
  className,
  style,
  ref,
  children,
  ...rest
}: SplitPaneProps) {
  return (
    <div
      data-slot="split-main"
      ref={ref}
      className={cn('monolith-asymmetric-main', contained && 'monolith-container', className)}
      style={{ '--pane-min': minWidth, ...style } as MonolithCSSProperties}
      {...rest}
    >
      {contained ? (
        <div className="monolith-container-inner w-full min-w-0">{children}</div>
      ) : (
        children
      )}
    </div>
  );
}

export function SplitSide({
  minWidth = 'var(--split-side-min)',
  contained = true,
  className,
  style,
  ref,
  children,
  ...rest
}: SplitPaneProps) {
  return (
    <div
      data-slot="split-side"
      ref={ref}
      className={cn('monolith-asymmetric-side', contained && 'monolith-container', className)}
      style={{ '--pane-min': minWidth, ...style } as MonolithCSSProperties}
      {...rest}
    >
      {contained ? (
        <div className="monolith-container-inner w-full min-w-0">{children}</div>
      ) : (
        children
      )}
    </div>
  );
}
