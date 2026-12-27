import type { CSSProperties, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import {
  getSafePadding,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType } from '../../utils/typography.ts';
import { interiorPaddingStyleXY } from '../interior-padding.ts';

export type AlertVariant = 'info' | 'success' | 'warning' | 'danger';

export interface AlertProps {
  variant?: AlertVariant;
  title?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  onDismiss?: () => void;
  className?: string;
  style?: CSSProperties;
}

const VARIANT_ICONS: Record<AlertVariant, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
};

const VARIANT_STYLES: Record<'dark' | 'light', Record<AlertVariant, string>> = {
  dark: {
    info: 'border-[color-mix(in_oklab,var(--accent)_36%,transparent)] bg-[color-mix(in_oklab,var(--accent)_14%,var(--surface-2))] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--accent-focus)]',
    success:
      'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--status-success-ink)]',
    warning:
      'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--status-warning-ink)]',
    danger:
      'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--status-danger-ink)]',
  },
  light: {
    info: 'border-[color-mix(in_oklab,var(--accent)_32%,transparent)] bg-[color-mix(in_oklab,var(--accent)_10%,var(--surface-1))] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--accent-focus)]',
    success:
      'border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--status-success-ink)]',
    warning:
      'border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--status-warning-ink)]',
    danger:
      'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--ink-primary)] [&_[data-alert-icon]]:text-[var(--status-danger-ink)]',
  },
};

export function Alert({
  variant = 'info',
  title,
  description,
  children,
  icon,
  action,
  onDismiss,
  className,
  style,
}: AlertProps) {
  const { density, theme } = useMonolith();
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 80, 0);
  const isDense = density === 'dense';
  const { radius: closeBtnRadius, measureRef: closeBtnRef } = useMeasuredRadius<HTMLButtonElement>(null, CONTROL_HEIGHTS[density].chip, 0);
  const DefaultIcon = VARIANT_ICONS[variant];

  const pad = getSafePadding(radius);

  return (
    <div
      data-slot="alert"
      ref={measureRef}
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      data-variant={variant}
      className={cn(
        'monolith-shape flex items-start gap-[var(--space-sibling)] border',
        controlType[density].primary,
        VARIANT_STYLES[theme][variant],
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          paddingLeft: `${pad.x}px`,
          paddingRight: `${pad.x}px`,
          paddingTop: `${pad.y + 4}px`,
          paddingBottom: `${pad.y + 4}px`,
          ...style,
        } as CSSProperties
      }
    >
      <span data-alert-icon="" aria-hidden="true" className="mt-[var(--space-hairline)] shrink-0">
        {icon ?? <DefaultIcon size={isDense ? 15 : 20} />}
      </span>

      <div className="min-w-0 flex-1 space-y-[var(--space-inline)]">
        {title && <div className="font-semibold leading-snug">{title}</div>}
        {description && <div className="opacity-90 leading-relaxed">{description}</div>}
        {children}
        {action && <div className="pt-[var(--space-micro)]">{action}</div>}
      </div>

      {onDismiss && (
        <button
          ref={closeBtnRef}
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className={withHitArea(
            'monolith-shape monolith-focusable shrink-0 cursor-pointer opacity-75 transition-opacity duration-[var(--dur-micro)] hover:opacity-100',
          )}
          style={
            {
              '--r': `${closeBtnRadius.toFixed(2)}px`,
              ...interiorPaddingStyleXY(closeBtnRadius),
            } as CSSProperties
          }
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
