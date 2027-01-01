import { cornerClearance, cornerRadius } from '@mozole/monolith-core';
import { Field as BaseField } from '@base-ui/react/field';
import type { FieldControlProps as BaseFieldControlProps } from '@base-ui/react/field';
import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  type TextareaHTMLAttributes,
} from 'react';
import {
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { mergeAriaIds } from '../../utils/aria.ts';
import { cn } from '../../utils/cn.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { useFieldScope } from './Field.tsx';
import {
  getControlHeight,
  getControlPaddingX,
  withRadiusStyle,
} from './form-utils.ts';

export type TextareaResize = 'none' | 'vertical' | 'horizontal' | 'both';

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
  invalid?: boolean;
  resize?: TextareaResize;
}

const RESIZE_CLASSES: Record<TextareaResize, string> = {
  none: 'resize-none',
  vertical: 'resize-y',
  horizontal: 'resize-x',
  both: 'resize',
};

export function Textarea({
  ref,
  invalid = false,
  disabled,
  resize = 'vertical',
  rows = 4,
  cols,
  wrap,
  className,
  style,
  'aria-describedby': ariaDescribedBy,
  ...props
}: TextareaProps) {
  const { density } = useMonolith();
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const mergedDescribedBy = mergeAriaIds(ariaDescribedBy, fieldDescribedBy);
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);
  const baseHeight = getControlHeight('lg', density);
  const fallbackShortSide = Math.max(
    baseHeight,
    rows * (density === 'dense' ? 20 : 24) + (density === 'dense' ? 16 : 22),
  );
  const { radius, measureRef } = useMeasuredRadius<HTMLTextAreaElement>(
    internalRef,
    fallbackShortSide,
  );
  const setRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      internalRef.current = node;
      measureRef(node);
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLTextAreaElement | null }).current = node;
      }
    },
    [measureRef, ref],
  );

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
      resizeCleanupRef.current = null;
    };
  }, []);

  const baseRadius = cornerRadius(baseHeight, 0, density);
  const deltaClear = Math.max(
    0,
    cornerClearance(radius) - cornerClearance(baseRadius),
  );
  const padX = Number((getControlPaddingX('md', density) + deltaClear).toFixed(2));
  const padY = Number(((density === 'dense' ? 8 : 11) + deltaClear).toFixed(2));
  const resizerInset = Math.max(4, Math.ceil(cornerClearance(radius)) + 2);
  const canResize = resize !== 'none' && !isDisabled && !props.readOnly;

  const handleResizePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLSpanElement>) => {
      const target = internalRef.current;
      if (!target || !canResize) return;
      event.preventDefault();
      event.stopPropagation();
      resizeCleanupRef.current?.();
      const startX = event.clientX;
      const startY = event.clientY;
      const startRect = target.getBoundingClientRect();
      const isRtl = getComputedStyle(target).direction === 'rtl';

      const onMove = (moveEvent: PointerEvent) => {
        if (resize === 'vertical' || resize === 'both') {
          const nextH = Math.max(baseHeight, startRect.height + (moveEvent.clientY - startY));
          target.style.height = `${nextH}px`;
        }
        if (resize === 'horizontal' || resize === 'both') {
          const dx = isRtl ? startX - moveEvent.clientX : moveEvent.clientX - startX;
          const nextW = Math.max(baseHeight, startRect.width + dx);
          target.style.width = `${nextW}px`;
          if (wrapperRef.current) {
            wrapperRef.current.style.width = `${nextW}px`;
          }
        }
      };

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
        window.removeEventListener('pointercancel', cleanup);
        if (resizeCleanupRef.current === cleanup) {
          resizeCleanupRef.current = null;
        }
      };

      resizeCleanupRef.current = cleanup;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', cleanup);
      window.addEventListener('pointercancel', cleanup);
    },
    [baseHeight, canResize, resize],
  );

  return (
    <div ref={wrapperRef} className="relative w-full min-w-0">
      <BaseField.Control
        {...(props as unknown as Omit<BaseFieldControlProps, 'className' | 'style' | 'render'>)}
        data-slot="textarea"
        render={<textarea rows={rows} cols={cols} wrap={wrap} />}
        ref={setRef}
        disabled={disabled || fieldDisabled || undefined}
        aria-invalid={isInvalid || undefined}
        aria-describedby={mergedDescribedBy}
        data-invalid={isInvalid ? '' : undefined}
        data-density={density}
        style={withRadiusStyle(radius, {
          paddingInlineStart: `${padX}px`,
          paddingInlineEnd: `${padX}px`,
          paddingTop: `${padY}px`,
          paddingBottom: `${padY}px`,
          ...flowingTextStyle(controlType[density].primaryPx),
          ...style,
        })}
        className={cn(
          'monolith-shape monolith-focusable block w-full [&::-webkit-resizer]:hidden [@supports_not_selector(::-webkit-resizer)]:resize-none',
          'bg-[var(--surface-2)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]',
          'read-only:bg-[var(--surface-1)] read-only:text-[var(--ink-secondary)]',
          'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] focus-visible:[transition:none]',
          isInvalid
            ? 'border-[var(--status-danger-border)] [transition:none]'
            : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-visible:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
          'disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed disabled:shadow-none',
          controlType[density].primary,
          RESIZE_CLASSES[resize],
          className,
        )}
      />
      {canResize ? (
        <span
          data-slot="textarea-resizer"
          aria-hidden="true"
          onPointerDown={handleResizePointerDown}
          style={{
            bottom: `${resizerInset}px`,
            insetInlineEnd: `${resizerInset}px`,
          }}
          className={cn(
            'absolute inline-flex size-3 touch-none items-end justify-end text-[var(--ink-muted)] hover:text-[var(--ink-primary)] select-none',
            resize === 'vertical'
              ? 'cursor-ns-resize'
              : resize === 'horizontal'
                ? 'cursor-ew-resize'
                : 'cursor-nwse-resize rtl:cursor-nesw-resize',
          )}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            className="pointer-events-none rtl:-scale-x-100"
          >
            <path d="M10.5 1.5L1.5 10.5M10.5 6L6 10.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        </span>
      ) : null}
    </div>
  );
}
