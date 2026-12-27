import type { AnchorHTMLAttributes, MouseEvent, Ref } from 'react';
import { ExternalLink } from 'lucide-react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import {
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { withHitArea } from '../../utils/hit-area.ts';
import type { MonolithCSSProperties } from './_internal.ts';

export type LinkVariant = 'default' | 'subtle' | 'muted';
export type LinkUnderline = 'always' | 'hover' | 'none';

export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: LinkVariant;
  underline?: LinkUnderline;
  external?: boolean;
  disabled?: boolean;
  ref?: Ref<HTMLAnchorElement>;
}

const VARIANT_CLASSES: Record<LinkVariant, string> = {
  default: 'text-[var(--accent-focus)] hover:text-[var(--ink-primary)]',
  subtle: 'text-[var(--ink-primary)] hover:text-[var(--accent-focus)]',
  muted: 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]',
};

const UNDERLINE_CLASSES: Record<LinkUnderline, string> = {
  always: 'underline underline-offset-[0.2em]',
  hover: 'no-underline hover:underline underline-offset-[0.2em]',
  none: 'no-underline',
};

export function Link({
  variant = 'default',
  underline = 'hover',
  external = false,
  disabled = false,
  href,
  target,
  rel,
  role,
  tabIndex,
  onClick,
  className,
  style,
  ref,
  children,
  ...rest
}: LinkProps) {
  const { density } = useMonolith();
  const { measureRef, radius } = useMeasuredRadius<HTMLAnchorElement>(
    ref ?? null,
    CONTROL_HEIGHTS[density].xs,
    0,
  );

  const resolvedTarget = external ? (target ?? '_blank') : target;
  const resolvedRel = external ? (rel ?? 'noopener noreferrer') : rel;

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (disabled) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  return (
    <a
      data-slot="link"
      data-variant={variant}
      data-disabled={disabled ? '' : undefined}
      ref={measureRef}
      href={disabled ? undefined : href}
      target={resolvedTarget}
      rel={resolvedRel}
      role={disabled ? (role ?? 'link') : role}
      aria-disabled={disabled ? 'true' : undefined}
      tabIndex={disabled ? -1 : tabIndex}
      onClick={handleClick}
      style={{ '--r': `${radius.toFixed(2)}px`, ...style } as MonolithCSSProperties}
      className={withHitArea(
        'monolith-shape monolith-focusable inline-flex items-center gap-[var(--space-hairline)]',
        'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
        VARIANT_CLASSES[variant],
        UNDERLINE_CLASSES[underline],
        disabled && 'cursor-not-allowed opacity-[var(--disabled-opacity,0.35)] hover:no-underline',
        className,
      )}
      {...rest}
    >
      <span>{children}</span>
      {external && (
        <ExternalLink
          size={12}
          strokeWidth={2}
          aria-hidden="true"
          className="inline-block shrink-0"
        />
      )}
    </a>
  );
}
