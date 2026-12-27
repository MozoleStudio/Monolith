import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from 'lucide-react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType } from '../../utils/typography.ts';
import { zLayer } from '../wave5-overlays/helpers.ts';

export type BannerVariant = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export interface BannerProps {
  variant?: BannerVariant;
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
  action?: ReactNode;
  icon?: ReactNode;
  sticky?: boolean;
  id?: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

const VARIANT_ICONS: Record<BannerVariant, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
  neutral: Info,
};

const VARIANT_STYLES: Record<'dark' | 'light', Record<BannerVariant, string>> = {
  dark: {
    info: 'border-[color-mix(in_oklab,var(--accent)_36%,transparent)] bg-[color-mix(in_oklab,var(--accent)_14%,var(--surface-2))] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--accent-focus)]',
    success:
      'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--status-success-ink)]',
    warning:
      'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--status-warning-ink)]',
    danger:
      'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--status-danger-ink)]',
    neutral:
      'border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--ink-secondary)]',
  },
  light: {
    info: 'border-[color-mix(in_oklab,var(--accent)_32%,transparent)] bg-[color-mix(in_oklab,var(--accent)_10%,var(--surface-1))] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--accent-focus)]',
    success:
      'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--status-success-ink)]',
    warning:
      'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--status-warning-ink)]',
    danger:
      'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--status-danger-ink)]',
    neutral:
      'border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)] [&_[data-banner-icon]]:text-[var(--ink-secondary)]',
  },
};

const DISMISS_BTN_SIZE_PX = 24;

export function Banner({
  variant = 'info',
  dismissible = false,
  onDismiss,
  dismissLabel = 'Dismiss banner',
  action,
  icon,
  sticky = false,
  id,
  className,
  style,
  children,
}: BannerProps) {
  const { density, theme } = useMonolith();
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) {
    return null;
  }

  const isDense = density === 'dense';
  const DefaultIcon = VARIANT_ICONS[variant];
  const closeBtnRadius = cornerRadius(DISMISS_BTN_SIZE_PX, 0, density);

  const handleDismiss = () => {
    if (!onDismiss) {
      setDismissed(true);
    }
    onDismiss?.();
  };

  return (
    <div
      id={id}
      data-slot="banner"
      data-variant={variant}
      data-sticky={sticky ? '' : undefined}
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      style={
        {
          ...(sticky ? { zIndex: zLayer('sticky') } : undefined),
          ...style,
        } as CSSProperties
      }
      className={cn(
        'flex w-full items-center justify-between gap-[var(--space-sibling)] border-b',
        sticky && 'sticky top-0 z-[var(--z-sticky)]',
        isDense
          ? 'px-[var(--space-sibling)] py-[var(--space-tight)]'
          : 'px-[var(--space-loose)] py-[var(--space-snug)]',
        controlType[density].primary,
        VARIANT_STYLES[theme][variant],
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[var(--space-snug)]">
        <span data-banner-icon="" aria-hidden="true" className="inline-flex shrink-0">
          {icon ?? <DefaultIcon size={isDense ? 15 : 20} />}
        </span>
        <div className="min-w-0 flex-1 leading-snug">{children}</div>
      </div>

      {(action !== undefined || dismissible) && (
        <div className="flex shrink-0 items-center gap-[var(--space-tight)]">
          {action}
          {dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={dismissLabel}
              style={
                {
                  '--r': `${closeBtnRadius.toFixed(2)}px`,
                  width: `${DISMISS_BTN_SIZE_PX}px`,
                  height: `${DISMISS_BTN_SIZE_PX}px`,
                } as CSSProperties
              }
              className={withHitArea(
                'monolith-shape monolith-focusable inline-flex shrink-0 items-center justify-center',
                'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/70 hover:text-[var(--ink-primary)]',
                'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] cursor-pointer',
              )}
            >
              <X size={isDense ? 12 : 15} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
