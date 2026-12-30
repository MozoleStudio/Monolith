import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { Popover } from '@base-ui/react/popover';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import { mergeAriaIds } from '../utils/aria.ts';
import { cn } from '../utils/cn.ts';
import { withHitArea } from '../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../utils/iso-layout-effect.ts';
import { controlType } from '../utils/typography.ts';
import { inlineInteriorPadding, interiorPaddingStyle } from './interior-padding.ts';
import { useFieldScope } from './wave2-core-forms/Field.tsx';
import { useModalLayerState, usePopupClearancePx, zLayer } from './wave5-overlays/helpers.ts';
import {
  MonolithPortalScope,
  useFrostedAncestorSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../context/MonolithProvider.tsx';
import { shapeStyle } from './wave3-advanced-forms/helpers.ts';
import type { CalendarLocale } from './wave3-advanced-forms/helpers.ts';

function CalendarPopoverPopup({
  slot,
  renderCalendar,
}: {
  slot: string;
  renderCalendar: (constrained: boolean) => ReactNode;
}) {
  const { surfaceClass } = useFrostedAncestorSurface();
  const [popupNode, setPopupNode] = useState<HTMLDivElement | null>(null);
  const [constrained, setConstrained] = useState(false);

  useIsoLayoutEffect(() => {
    if (!popupNode || typeof window === 'undefined') return;
    const calEl = popupNode.querySelector<HTMLElement>('[data-slot="calendar"]');
    const syncConstraint = () => {
      const maxH = Number.parseFloat(getComputedStyle(popupNode).maxHeight);
      const borderAdjust = popupNode.classList.contains('monolith-shape') ? 2 : 0;
      const contentH = calEl ? calEl.offsetHeight + borderAdjust : popupNode.scrollHeight;
      const needsScroll = Number.isFinite(maxH) && maxH > 0 && contentH > maxH + 1;
      setConstrained((prev) => (prev === needsScroll ? prev : needsScroll));
      if (needsScroll && calEl) {
        const calR =
          calEl.style.getPropertyValue('--r') || getComputedStyle(calEl).getPropertyValue('--r');
        if (calR.trim()) popupNode.style.setProperty('--r', calR.trim());
      } else {
        popupNode.style.removeProperty('--r');
      }
    };
    syncConstraint();
    window.addEventListener('resize', syncConstraint, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncConstraint) : null;
    if (ro) {
      ro.observe(popupNode);
      if (calEl) ro.observe(calEl);
    }
    return () => {
      window.removeEventListener('resize', syncConstraint);
      ro?.disconnect();
    };
  }, [popupNode]);

  return (
    <Popover.Popup
      ref={setPopupNode}
      data-slot={slot}
      style={{
        maxHeight: 'min(calc(100vh - 2 * max(8px, var(--space-tight))), var(--available-height, 100vh))',
      }}
      className={cn(
        'max-w-[min(calc(100vw-2*max(8px,var(--space-tight))),var(--available-width,100vw))] outline-none',
        constrained
          ? cn(
              'monolith-shape [--glass-elevation:var(--shadow-2)] overflow-y-auto overscroll-contain',
              surfaceClass,
            )
          : 'overflow-visible',
        'monolith-popup-motion',
      )}
    >
      {renderCalendar(constrained)}
    </Popover.Popup>
  );
}

export const CONSTRAINED_CALENDAR_CLASS =
  'border-0 bg-transparent shadow-none [backdrop-filter:none] [-webkit-backdrop-filter:none]';

export interface DatePickerShellProps {
  rootSlot: 'date-picker' | 'date-range-picker';
  popupSlot: 'date-picker-content' | 'date-range-picker-content';
  minWidthClass: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  locale: CalendarLocale;
  displayValue: string;
  hasSelection: boolean;
  placeholderLabel: string;
  clearLabel: string;
  clearable: boolean;
  onClear: () => void;
  disabled: boolean;
  invalid: boolean;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  className?: string;
  renderCalendar: (args: {
    constrained: boolean;
    closePopup: () => void;
  }) => ReactNode;
}

/** Shared trigger, clear control, and popover shell for `DatePicker` and `DateRangePicker`. */
export function DatePickerShell({
  rootSlot,
  popupSlot,
  minWidthClass,
  open,
  defaultOpen = false,
  onOpenChange,
  displayValue,
  hasSelection,
  placeholderLabel,
  clearLabel,
  clearable,
  onClear,
  disabled,
  invalid,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  className,
  renderCalendar,
}: DatePickerShellProps) {
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    labelId: fieldLabelId,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const valueId = useId();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const mergedDescribedBy = mergeAriaIds(ariaDescribedBy, fieldDescribedBy);
  const { open: insideModal } = useModalLayerState();
  const isDense = density === 'dense';
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { dir: portalDir } = useLocalDirection(undefined, rootRef);

  const [internalOpen, setInternalOpen] = useState<boolean>(defaultOpen);
  const isOpenControlled = open !== undefined;
  const isOpen = isOpenControlled ? open : internalOpen;

  const triggerHeight = isDense
    ? CONTROL_HEIGHTS.dense.md
    : CONTROL_HEIGHTS.editorial.md;
  const { radius: triggerRadius, measureRef: triggerMeasureRef } =
    useMeasuredRadius<HTMLDivElement>(rootRef, triggerHeight, 0);
  const { radius: clearBtnRadius, measureRef: clearBtnRef } = useMeasuredRadius<HTMLButtonElement>(
    null,
    CONTROL_HEIGHTS[density].xs,
    0,
  );

  const setOpenState = useCallback(
    (nextOpen: boolean) => {
      if (!isOpenControlled) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isOpenControlled, onOpenChange],
  );

  const closePopup = useCallback(() => {
    setOpenState(false);
  }, [setOpenState]);

  useEffect(() => {
    if (isDisabled && isOpen) {
      setOpenState(false);
    }
  }, [isDisabled, isOpen, setOpenState]);

  const visibleText = displayValue || placeholderLabel;
  const triggerLabelledBy = fieldLabelId ? `${valueId} ${fieldLabelId}` : undefined;
  const triggerAriaLabel =
    !fieldLabelId && ariaLabel ? `${visibleText}: ${ariaLabel}` : undefined;
  const showClear = Boolean(clearable && hasSelection && !isDisabled);

  return (
    <Popover.Root
      open={isDisabled ? false : isOpen}
      onOpenChange={(nextOpen) => {
        if (!isDisabled) setOpenState(nextOpen);
      }}
    >
      <div
        ref={triggerMeasureRef}
        data-slot={rootSlot}
        className={cn(
          'relative inline-flex max-w-full items-center',
          minWidthClass,
          controlType[density].primary,
          className,
        )}
      >
        <BaseField.Control
          {...(id !== undefined ? { id } : {})}
          disabled={isDisabled}
          aria-invalid={isInvalid || undefined}
          data-invalid={isInvalid ? '' : undefined}
          aria-describedby={mergedDescribedBy}
          render={
            <Popover.Trigger
              disabled={isDisabled}
              aria-label={triggerAriaLabel}
              {...(triggerLabelledBy ? { 'aria-labelledby': triggerLabelledBy } : {})}
              style={
                {
                  '--dp-h': `${triggerHeight}px`,
                  ...shapeStyle(triggerRadius, {
                    ...(showClear
                      ? {
                          paddingInlineStart: inlineInteriorPadding(triggerRadius),
                          paddingInlineEnd: 'var(--ctrl-sm)',
                        }
                      : interiorPaddingStyle(triggerRadius)),
                  }),
                } as CSSProperties
              }
              className={cn(
                'monolith-shape monolith-focusable inline-flex items-center justify-between gap-[var(--space-snug)] w-full',
                minWidthClass,
                'min-h-[var(--dp-h)] pointer-coarse:min-h-[max(var(--dp-h),var(--touch-min))]',
                controlType[density].primary,
                'leading-tight',
                'bg-[var(--surface-2)] border transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                // Opening is a latch: the border arrives with the popup, not 100 ms after it.
                'data-[popup-open]:[transition:none] aria-[expanded=true]:[transition:none]',
                isInvalid
                  ? 'border-[var(--status-danger-border)] [transition:none]'
                  : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] data-[popup-open]:border-[var(--accent-focus)] aria-[expanded=true]:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
                isDisabled
                  ? 'opacity-[var(--disabled-opacity)] cursor-not-allowed'
                  : 'cursor-pointer',
              )}
            >
              <span className="inline-flex min-w-0 items-center gap-[var(--space-tight)]">
                <CalendarIcon
                  size={isDense ? 12 : 15}
                  className="shrink-0 text-[var(--ink-secondary)]"
                  aria-hidden="true"
                />
                <span
                  id={valueId}
                  className={cn(
                    'min-w-0 tabular-nums [overflow-wrap:anywhere]',
                    displayValue
                      ? 'text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]',
                  )}
                >
                  {visibleText}
                </span>
              </span>
            </Popover.Trigger>
          }
        />

        {showClear ? (
          <button
            ref={clearBtnRef}
            type="button"
            onClick={onClear}
            aria-label={clearLabel}
            style={shapeStyle(clearBtnRadius, interiorPaddingStyle(clearBtnRadius, 'block'))}
            className={withHitArea(
              'monolith-shape monolith-focusable absolute end-[var(--space-tight)] inline-flex items-center justify-center',
              'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
              'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
            )}
          >
            <X size={12} aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <Popover.Portal>
        <MonolithPortalScope dir={portalDir}>
          <Popover.Positioner
            sideOffset={6}
            align="start"
            collisionPadding={clearance}
            style={{ zIndex: zLayer('modal', insideModal) }}
            className="z-[var(--z-modal)] max-w-[calc(100vw-2*max(8px,var(--space-tight)))]"
          >
            <CalendarPopoverPopup
              slot={popupSlot}
              renderCalendar={(constrained) =>
                renderCalendar({ constrained, closePopup })
              }
            />
          </Popover.Positioner>
        </MonolithPortalScope>
      </Popover.Portal>
    </Popover.Root>
  );
}
