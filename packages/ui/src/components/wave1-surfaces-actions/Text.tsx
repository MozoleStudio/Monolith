import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { flowingTextStyle } from '../../utils/typography.ts';
import { cn } from '../../utils/cn.ts';
import { getTextMetrics } from './_internal.ts';
import type { TextVariant } from './_internal.ts';

export { getTextMetrics };
export type { TextVariant };
export type TextElement = 'p' | 'span' | 'div' | 'label' | 'small' | 'strong' | 'em';
export type TextFamily = 'sans' | 'serif' | 'mono';

export interface BdiProps extends HTMLAttributes<HTMLElement> {
  dir?: 'ltr' | 'rtl' | 'auto';
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

/** Isolates bidirectional text runs (numerals, percentages, timestamps, URLs) from surrounding script flow. */
export function Bdi({ dir = 'ltr', ref, children, ...rest }: BdiProps) {
  return (
    <bdi ref={ref} dir={dir} {...rest}>
      {children}
    </bdi>
  );
}

export interface TextProps extends HTMLAttributes<HTMLElement> {
  /** Text semantic role (`'body' | 'muted' | 'label'`); `'label'` locks at `MIN_LABEL_PX` (12 u) floor. Use `mono` or `family="mono"` for monospace telemetry/labels. */
  variant?: TextVariant;
  /**
   * Non-heading semantic HTML element (`'p' | 'span' | 'div' | 'label' | 'small' | 'strong' | 'em'`).
   * Defaults to `'span'` for `variant="label"` and `'p'` for `'body'` / `'muted'`. Use `Heading` for `'h1'..'h6'`.
   */
  as?: TextElement;
  /** Optional htmlFor attribute when rendered with as="label". */
  htmlFor?: string;
  /** Optional typeface family token binding ('sans', 'serif', or 'mono'). */
  family?: TextFamily;
  /** Uses monospace font stack (useful for telemetry or mono labels). */
  mono?: boolean;
  /** Renders italic styling (defaults to regular weight for serif unless overridden via className). */
  italic?: boolean;
  /** Omits font-size/line-height/letter-spacing overrides so inline text inherits surrounding heading scale. */
  inheritScale?: boolean;
  /** Opts into optical cap-height trim via CSS text-box-trim. */
  capTrim?: boolean;
  /** Optional explicit viewport width (px) for deterministic metrics. */
  viewportWidth?: number;
  ref?: Ref<HTMLElement>;
  children?: ReactNode;
}

const VARIANT_CLASSES: Record<TextVariant, string> = {
  body: 'text-[var(--ink-primary)]',
  muted: 'text-[var(--ink-muted)]',
  label: 'text-[var(--ink-secondary)] font-medium',
};

/**
 * Semantic body, muted metadata, and caption/label typography (`variant: 'body' | 'muted' | 'label'`).
 * Restricts `as` to non-heading elements (`'p' | 'span' | 'div' | 'label' | 'small' | 'strong' | 'em'`); use `Heading` for `h1..h6`.
 *
 * @example
 * ```tsx
 * <Text variant="muted" as="p">Zero-literal optical sizing.</Text>
 * ```
 */
export function Text({
  variant = 'body',
  as,
  family,
  mono = false,
  italic = false,
  inheritScale = false,
  capTrim = false,
  viewportWidth,
  className,
  style,
  ref,
  children,
  ...rest
}: TextProps) {
  const { density } = useMonolith();
  const Component = (as ?? (variant === 'label' ? 'span' : 'p')) as 'p';
  const isMono = mono || family === 'mono';

  const activeMetrics =
    !inheritScale && viewportWidth !== undefined
      ? getTextMetrics(variant, density, viewportWidth)
      : null;

  const typographyStyle = inheritScale
    ? undefined
    : activeMetrics
      ? {
          fontSize: `${activeMetrics.fontSizePx.toFixed(2)}px`,
          lineHeight: Number(activeMetrics.lineHeight.toFixed(3)),
          letterSpacing: `${activeMetrics.letterSpacingEm.toFixed(4)}em`,
        }
      : flowingTextStyle(
          variant === 'label'
            ? 'max(12, calc(var(--type-base-px) / var(--type-ratio-neg)))'
            : 'var(--type-base-px)',
        );

  const mergedStyle = typographyStyle || style ? { ...typographyStyle, ...style } : undefined;

  return (
    <Component
      data-slot="text"
      ref={ref as Ref<HTMLParagraphElement>}
      data-text-variant={variant}
      data-cap-trim={capTrim ? '' : undefined}
      className={cn(
        'min-w-0 max-w-full [overflow-wrap:anywhere]',
        VARIANT_CLASSES[variant],
        isMono
          ? 'font-mono tabular-nums'
          : family === 'serif'
            ? 'font-[family-name:var(--font-serif)]'
            : family === 'sans'
              ? 'font-[family-name:var(--font-sans)]'
              : undefined,
        italic && 'italic',
        italic && family === 'serif' && as !== 'strong' && 'font-normal',
        capTrim && 'monolith-cap-trim',
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {isolateBidiChildren(children)}
    </Component>
  );
}
