import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { flowingTextStyle } from '../../utils/typography.ts';
import { cn } from '../../utils/cn.ts';
import { getHeadingMetrics } from './_internal.ts';
import type { HeadingStep } from './_internal.ts';

export { getHeadingMetrics };
export type { HeadingStep };
export type HeadingTag = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

const STEP_TO_TAG: Record<HeadingStep, HeadingTag> = {
  6: 'h1',
  5: 'h1',
  4: 'h2',
  3: 'h3',
  2: 'h4',
  1: 'h5',
};

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
  /** Geometric typographic scale step `1..6` via `@mozole/monolith-core`. */
  step?: HeadingStep;
  /**
   * Semantic HTML heading tag (`'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'`), auto-inferred from `step` if omitted.
   * Use `Text` for non-heading elements (`<p>`, `<span>`, `<div>`, `<label>`).
   */
  as?: HeadingTag;
  /** Optional explicit viewport width (px) for deterministic metrics. */
  viewportWidth?: number;
  /** Weight override (defaults to semibold for k>=4, medium for k<=3). */
  weight?: 'medium' | 'semibold' | 'bold';
  ref?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}

const WEIGHT_CLASSES = {
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
} as const;

/**
 * Fluid semantic heading scaled along Monolith's cubic ladder (`step: 1..6`, `as: 'h1'..'h6'`).
 * Use `Text` for non-heading prose, labels, and inline spans.
 *
 * @example
 * ```tsx
 * <Heading step={3} as="h2">Architecture</Heading>
 * ```
 */
export function Heading({
  step = 3,
  as,
  viewportWidth,
  weight,
  className,
  style,
  ref,
  children,
  ...rest
}: HeadingProps) {
  const { density } = useMonolith();
  const Tag = as ?? STEP_TO_TAG[step];
  const resolvedWeight = weight ?? (step >= 4 ? 'semibold' : 'medium');

  const activeMetrics =
    viewportWidth !== undefined
      ? getHeadingMetrics(step, density, viewportWidth)
      : null;

  const typographyStyle = activeMetrics
    ? {
        fontSize: `${activeMetrics.fontSizePx.toFixed(2)}px`,
        lineHeight: Number(activeMetrics.lineHeight.toFixed(3)),
        letterSpacing: `${activeMetrics.letterSpacingEm.toFixed(4)}em`,
      }
    : flowingTextStyle(
        `calc(var(--type-base-px) * pow(var(--type-ratio), ${step}))`,
      );

  return (
    <Tag
      data-slot="heading"
      ref={ref}
      data-heading-step={step}
      className={cn(
        'font-[family-name:var(--font-display)] text-[var(--ink-primary)] text-balance',
        WEIGHT_CLASSES[resolvedWeight],
        className,
      )}
      style={{
        ...typographyStyle,
        ...style,
      }}
      {...rest}
    >
      {children}
    </Tag>
  );
}
