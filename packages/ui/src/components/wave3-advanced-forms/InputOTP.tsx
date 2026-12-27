import { useRef, useState, useCallback, Fragment } from 'react';
import type {
  ChangeEvent,
  ClipboardEvent,
  InputHTMLAttributes,
  KeyboardEvent,
  ReactNode,
  Ref,
} from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { CONTROL_HEIGHTS, GAMMA, SQRT_GAMMA, TOUCH_MIN_PX } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { mergeAriaIds } from '../../utils/aria.ts';
import { flowingTextStyle } from '../../utils/typography.ts';
import { useMonolith, useConcentricRadius } from '../../context/MonolithProvider.tsx';
import { useFieldScope } from '../wave2-core-forms/Field.tsx';
import { sanitizeOtpInput, shapeStyle } from './helpers.ts';

type OtpDensity = 'editorial' | 'dense';
type OtpGapStep = 'snug' | 'tight' | 'micro';

const OTP_GAP_CLASS: Record<OtpGapStep, string> = {
  snug: 'gap-[var(--space-snug)]',
  tight: 'gap-[var(--space-tight)]',
  micro: 'gap-[var(--space-micro)]',
};

function resolveGapPx(
  step: OtpGapStep,
  density: OtpDensity,
  typeBasePx: number,
): number {
  if (step === 'snug') return typeBasePx / (density === 'editorial' ? GAMMA : SQRT_GAMMA);
  if (step === 'tight') return typeBasePx * 0.5;
  return typeBasePx * 0.375;
}

function findLayoutHost(groupEl: HTMLElement): HTMLElement | null {
  let host = groupEl.parentElement;
  while (host) {
    const display = getComputedStyle(host).display;
    if (display !== 'contents' && display !== 'inline') {
      return host;
    }
    host = host.parentElement;
  }
  return null;
}

function measureAvailableWidth(groupEl: HTMLElement, host: HTMLElement | null): number {
  const hostWidth = (() => {
    if (!host) return document.documentElement.clientWidth;
    const cs = getComputedStyle(host);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    return Math.max(0, host.clientWidth - padX);
  })();
  const maxWidthRaw = getComputedStyle(groupEl).maxWidth;
  if (maxWidthRaw.endsWith('px')) {
    const maxWidthCss = parseFloat(maxWidthRaw);
    if (Number.isFinite(maxWidthCss) && maxWidthCss > 0) {
      return Math.min(hostWidth, maxWidthCss);
    }
  }
  return hostWidth;
}

function resolveOtpLayout(params: {
  density: OtpDensity;
  isCoarse: boolean;
  length: number;
  groupSize?: number;
  availableWidth: number | null;
  typeBasePx: number;
}): { slotSize: number; gapStep: OtpGapStep; columns: number | null } {
  const { density, isCoarse, length, groupSize, availableWidth, typeBasePx } = params;
  const defaultSize = isCoarse
    ? Math.max(CONTROL_HEIGHTS[density].lg, TOUCH_MIN_PX)
    : CONTROL_HEIGHTS[density].lg;
  const defaultGap: OtpGapStep =
    density === 'editorial' ? 'snug' : isCoarse ? 'tight' : 'micro';

  if (availableWidth === null || availableWidth <= 0 || length <= 1) {
    return { slotSize: defaultSize, gapStep: defaultGap, columns: null };
  }

  const separatorCount =
    groupSize !== undefined && groupSize > 0 ? Math.floor((length - 1) / groupSize) : 0;

  const fitsSingleRow = (size: number, gapStep: OtpGapStep): boolean => {
    const gapPx = resolveGapPx(gapStep, density, typeBasePx);
    const sepWidth = separatorCount * (typeBasePx + 6 + gapPx);
    const total = length * size + (length - 1) * gapPx + sepWidth;
    return total <= availableWidth + 0.5;
  };

  const candidates: Array<{ size: number; gapStep: OtpGapStep }> =
    density === 'editorial'
      ? isCoarse
        ? [
            { size: CONTROL_HEIGHTS.editorial.lg, gapStep: 'snug' },
            { size: TOUCH_MIN_PX, gapStep: 'snug' },
            { size: TOUCH_MIN_PX, gapStep: 'tight' },
            { size: TOUCH_MIN_PX, gapStep: 'micro' },
          ]
        : [
            { size: CONTROL_HEIGHTS.editorial.lg, gapStep: 'snug' },
            { size: CONTROL_HEIGHTS.editorial.md, gapStep: 'snug' },
            { size: CONTROL_HEIGHTS.editorial.sm, gapStep: 'snug' },
            { size: CONTROL_HEIGHTS.editorial.sm, gapStep: 'tight' },
            { size: CONTROL_HEIGHTS.editorial.sm, gapStep: 'micro' },
            { size: CONTROL_HEIGHTS.editorial.row, gapStep: 'micro' },
            { size: CONTROL_HEIGHTS.editorial.chip, gapStep: 'micro' },
          ]
      : isCoarse
        ? [
            { size: TOUCH_MIN_PX, gapStep: 'tight' },
            { size: TOUCH_MIN_PX, gapStep: 'micro' },
          ]
        : [
            { size: CONTROL_HEIGHTS.dense.lg, gapStep: 'micro' },
            { size: CONTROL_HEIGHTS.dense.md, gapStep: 'micro' },
            { size: CONTROL_HEIGHTS.dense.sm, gapStep: 'micro' },
          ];

  for (const candidate of candidates) {
    if (fitsSingleRow(candidate.size, candidate.gapStep)) {
      return { slotSize: candidate.size, gapStep: candidate.gapStep, columns: null };
    }
  }

  // When a single row cannot hold every slot without violating touch/precision floors,
  // wrap into balanced multi-slot rows (e.g. 3+3) so the final slot is never stranded alone.
  const minFallbackSize = isCoarse ? TOUCH_MIN_PX : CONTROL_HEIGHTS[density].sm;
  const preferredPairCols = Math.min(length, Math.ceil(length / 2));
  const fallbackSize =
    preferredPairCols * defaultSize + (preferredPairCols - 1) * resolveGapPx(defaultGap, density, typeBasePx) <=
    availableWidth + 0.5
      ? defaultSize
      : minFallbackSize;

  const gapOrder: OtpGapStep[] =
    density === 'editorial' ? ['snug', 'tight', 'micro'] : ['tight', 'micro'];
  const fallbackGap =
    gapOrder.find(
      (step) =>
        preferredPairCols * fallbackSize +
          (preferredPairCols - 1) * resolveGapPx(step, density, typeBasePx) <=
        availableWidth + 0.5,
    ) ?? 'micro';

  const gapPx = resolveGapPx(fallbackGap, density, typeBasePx);
  const maxCols = Math.max(1, Math.floor((availableWidth + gapPx + 0.5) / (fallbackSize + gapPx)));
  const rows = Math.ceil(length / maxCols);
  const columns = Math.ceil(length / rows);

  return { slotSize: fallbackSize, gapStep: fallbackGap, columns };
}

export interface InputOTPProps {
  length?: number;
  groupSize?: number;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  pattern?: 'numeric' | 'alphanumeric';
  mask?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  name?: string;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  className?: string;
}

/**
 * Draws a masked digit as a centered asterisk. The real input stays `type="password"` so the value is
 * never exposed to assistive tech or copy; its own glyph is transparent because the platform bullet
 * sits on the font baseline instead of the cell center.
 */
function MaskSlot({
  mask,
  filled,
  density,
  children,
}: {
  mask: boolean;
  filled: boolean;
  density: 'editorial' | 'dense';
  children: ReactNode;
}) {
  if (!mask) return <>{children}</>;
  return (
    <span data-slot="input-otp-mask" className="relative inline-flex shrink-0">
      {children}
      {filled ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={cn(
            'pointer-events-none absolute inset-0 m-auto fill-none stroke-[var(--ink-primary)]',
            density === 'editorial' ? 'size-[1.125rem]' : 'size-3.5',
          )}
          strokeWidth={1.75}
          strokeLinecap="round"
        >
          <path d="M8 2.5v11M3.24 5.25l9.52 5.5M3.24 10.75l9.52-5.5" />
        </svg>
      ) : null}
    </span>
  );
}

export function InputOTP({
  length = 6,
  groupSize,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  pattern = 'numeric',
  mask = false,
  disabled = false,
  invalid = false,
  autoFocus = false,
  name,
  id,
  'aria-label': ariaLabel = 'Verification code',
  'aria-describedby': ariaDescribedBy,
  className,
}: InputOTPProps) {
  const { density } = useMonolith();
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    name: fieldName,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const resolvedName = name ?? fieldName;
  const [internalSlots, setInternalSlots] = useState<string[]>(() => {
    const initial = sanitizeOtpInput(defaultValue, pattern, length);
    return Array.from({ length }, (_, idx) => initial[idx] ?? '');
  });
  const groupRef = useRef<HTMLDivElement | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const composingSlotRef = useRef<number | null>(null);
  const [composingDraft, setComposingDraft] = useState<{ index: number; text: string } | null>(
    null,
  );

  const isControlled = value !== undefined;
  const controlledSanitized = isControlled
    ? sanitizeOtpInput(value, pattern, length)
    : '';

  const [prevControlledValue, setPrevControlledValue] = useState<string | undefined>(
    isControlled ? controlledSanitized : undefined,
  );
  const [controlledSlots, setControlledSlots] = useState<string[]>(() =>
    isControlled
      ? Array.from({ length }, (_, idx) => controlledSanitized[idx] ?? '')
      : Array.from({ length }, () => ''),
  );
  const [pendingLocalEdit, setPendingLocalEdit] = useState<{
    value: string;
    slots: string[];
  } | null>(null);

  let activeControlledSlots = controlledSlots;
  if (
    isControlled &&
    (controlledSanitized !== prevControlledValue || controlledSlots.length !== length)
  ) {
    const nextControlled =
      pendingLocalEdit &&
      pendingLocalEdit.value === controlledSanitized &&
      pendingLocalEdit.slots.length === length
        ? pendingLocalEdit.slots
        : Array.from({ length }, (_, idx) => controlledSanitized[idx] ?? '');
    setPrevControlledValue(controlledSanitized);
    setControlledSlots(nextControlled);
    if (pendingLocalEdit !== null) {
      setPendingLocalEdit(null);
    }
    activeControlledSlots = nextControlled;
  } else if (!isControlled && prevControlledValue !== undefined) {
    setPrevControlledValue(undefined);
    if (pendingLocalEdit !== null) {
      setPendingLocalEdit(null);
    }
  }

  const slotChars = isControlled
    ? activeControlledSlots
    : Array.from({ length }, (_, idx) => internalSlots[idx] ?? '');
  const currentValue = slotChars.join('');

  const [layoutMetrics, setLayoutMetrics] = useState<{
    isCoarse: boolean;
    availableWidth: number | null;
    typeBasePx: number;
  }>(() => ({
    isCoarse: false,
    availableWidth: null,
    typeBasePx: density === 'editorial' ? 15 : 12.59,
  }));

  useIsoLayoutEffect(() => {
    const groupEl = groupRef.current;
    if (!groupEl || typeof window === 'undefined') return;

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    const host = findLayoutHost(groupEl);

    const syncMetrics = () => {
      const coarse = Boolean(mql?.matches);
      const width = measureAvailableWidth(groupEl, host);
      const fontPx = parseFloat(getComputedStyle(groupEl).fontSize);
      const typeBasePx =
        Number.isFinite(fontPx) && fontPx > 0
          ? fontPx
          : density === 'editorial'
            ? 15
            : 12.59;
      setLayoutMetrics((prev) =>
        prev.isCoarse === coarse &&
        prev.availableWidth !== null &&
        Math.abs(prev.availableWidth - width) < 0.5 &&
        Math.abs(prev.typeBasePx - typeBasePx) < 0.1
          ? prev
          : { isCoarse: coarse, availableWidth: width, typeBasePx },
      );
    };

    syncMetrics();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncMetrics);
      if (host) ro.observe(host);
      ro.observe(document.documentElement);
    }

    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', syncMetrics);
      } else {
        mql.addListener(syncMetrics);
      }
    }

    return () => {
      ro?.disconnect();
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', syncMetrics);
        } else {
          mql.removeListener(syncMetrics);
        }
      }
    };
  }, [density]);

  const { slotSize, gapStep, columns } = resolveOtpLayout({
    density,
    isCoarse: layoutMetrics.isCoarse,
    length,
    groupSize,
    availableWidth: layoutMetrics.availableWidth,
    typeBasePx: layoutMetrics.typeBasePx,
  });
  const radius = useConcentricRadius(slotSize, 0);

  const commitSlots = useCallback(
    (nextSlots: string[]) => {
      const normalizedSlots = Array.from({ length }, (_, idx) =>
        sanitizeOtpInput(nextSlots[idx] ?? '', pattern, 1),
      );
      const joined = normalizedSlots.join('');
      if (isControlled) {
        setPendingLocalEdit({ value: joined, slots: normalizedSlots });
      } else {
        setInternalSlots(normalizedSlots);
      }
      onChange?.(joined);
      if (normalizedSlots.every((c) => c.length === 1)) {
        onComplete?.(joined);
      }
    },
    [isControlled, length, onChange, onComplete, pattern],
  );

  const focusSlot = useCallback(
    (index: number) => {
      const clamped = Math.min(Math.max(0, index), length - 1);
      const target = inputRefs.current[clamped];
      if (target) {
        target.focus();
        target.select();
      }
    },
    [length],
  );

  const applySlotValue = (index: number, raw: string) => {
    if (isDisabled) return;
    if (!raw) {
      const next = [...slotChars];
      next[index] = '';
      commitSlots(next);
      return;
    }

    const cleaned = sanitizeOtpInput(raw, pattern, length);
    if (!cleaned) return;

    const prevChar = slotChars[index] ?? '';
    if (cleaned.length === 2 && prevChar && cleaned.includes(prevChar)) {
      const typedChar = cleaned[0] === prevChar ? cleaned[1]! : cleaned[0]!;
      const next = [...slotChars];
      next[index] = typedChar;
      commitSlots(next);
      if (index < length - 1) {
        focusSlot(index + 1);
      }
      return;
    }

    if (cleaned.length > 1) {
      const next = [...slotChars];
      const insertAt = cleaned.length >= length ? 0 : index;
      for (let i = 0; i < cleaned.length && insertAt + i < length; i++) {
        next[insertAt + i] = cleaned[i] ?? '';
      }
      commitSlots(next);
      focusSlot(Math.min(insertAt + cleaned.length, length - 1));
      return;
    }

    const next = [...slotChars];
    next[index] = cleaned;
    commitSlots(next);
    if (index < length - 1) {
      focusSlot(index + 1);
    }
  };

  const handleChange = (index: number, e: ChangeEvent<HTMLInputElement>) => {
    if (isDisabled) return;
    const isComposing =
      composingSlotRef.current === index ||
      Boolean((e.nativeEvent as InputEvent | undefined)?.isComposing);
    if (isComposing) {
      setComposingDraft({ index, text: e.target.value });
      return;
    }
    if (composingDraft !== null) {
      setComposingDraft(null);
    }
    applySlotValue(index, e.target.value);
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (
      isDisabled ||
      composingSlotRef.current === index ||
      e.nativeEvent.isComposing ||
      e.key === 'Process'
    ) {
      return;
    }

    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...slotChars];
      if (next[index]) {
        next[index] = '';
        commitSlots(next);
      } else if (index > 0) {
        next[index - 1] = '';
        commitSlots(next);
        focusSlot(index - 1);
      }
      return;
    }

    if (e.key === 'Delete') {
      e.preventDefault();
      if (slotChars[index]) {
        const next = [...slotChars];
        next[index] = '';
        commitSlots(next);
      }
      return;
    }

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (index > 0) focusSlot(index - 1);
      return;
    }

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (index < length - 1) focusSlot(index + 1);
      return;
    }

    if (e.key === 'Home') {
      e.preventDefault();
      focusSlot(0);
      return;
    }

    if (e.key === 'End') {
      e.preventDefault();
      focusSlot(length - 1);
    }
  };

  const handlePaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    if (isDisabled) return;
    e.preventDefault();
    const text = e.clipboardData.getData('text');
    const cleaned = sanitizeOtpInput(text, pattern, length);
    if (!cleaned) return;
    const next = [...slotChars];
    const insertAt = cleaned.length >= length ? 0 : index;
    for (let i = 0; i < cleaned.length && insertAt + i < length; i++) {
      next[insertAt + i] = cleaned[i] ?? '';
    }
    commitSlots(next);
    focusSlot(Math.min(insertAt + cleaned.length, length - 1));
  };

  const slots = Array.from({ length }, (_, i) => i);
  const slotInputClassName = cn(
    'monolith-shape monolith-focusable',
    'pointer-coarse:min-w-[var(--touch-min)] pointer-coarse:min-h-[var(--touch-min)]',
    'bg-[var(--surface-2)] text-[var(--ink-primary)] text-center font-mono font-medium tabular-nums',
    mask && 'text-transparent caret-[var(--ink-primary)] selection:bg-transparent',
    'border transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] focus:[transition:none]',
    isInvalid
      ? 'border-[var(--status-danger-border)] [transition:none]'
      : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus:border-[var(--accent-focus)] focus:bg-[var(--surface-3)]',
    'disabled:cursor-not-allowed disabled:shadow-none',
  );
  const slotInputStyle = shapeStyle(radius, {
    ...flowingTextStyle(density === 'editorial' ? '20' : '15'),
    lineHeight: 1,
    width: `${slotSize}px`,
    height: `${slotSize}px`,
  });

  return (
    <div
      ref={groupRef}
      data-slot="input-otp"
      data-invalid={isInvalid ? '' : undefined}
      dir="ltr"
      role="group"
      aria-label={ariaLabel}
      aria-describedby={mergeAriaIds(ariaDescribedBy, fieldDescribedBy)}
      className={cn(
        columns !== null
          ? 'max-w-full items-center'
          : 'inline-flex flex-wrap items-center max-w-full',
        OTP_GAP_CLASS[gapStep],
        isDisabled && 'opacity-[var(--disabled-opacity)] cursor-not-allowed',
        className,
      )}
      style={
        columns !== null
          ? { display: 'inline-grid', gridTemplateColumns: `repeat(${columns}, max-content)` }
          : undefined
      }
    >
      {resolvedName ? <input type="hidden" name={resolvedName} value={currentValue} /> : null}
      {slots.map((slotIndex) => {
        const char = slotChars[slotIndex] ?? '';
        const slotValue = composingDraft?.index === slotIndex ? composingDraft.text : char;
        const showSeparator =
          columns === null &&
          groupSize !== undefined &&
          groupSize > 0 &&
          slotIndex > 0 &&
          slotIndex % groupSize === 0;

        const renderSlotInput = (
          controlProps?: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> },
        ) => {
          const controlDescribedBy = controlProps?.['aria-describedby'];
          const controlInvalid =
            controlProps?.['aria-invalid'] === true ||
            controlProps?.['aria-invalid'] === 'true';
          const resolvedInvalid = isInvalid || controlInvalid || undefined;
          const resolvedDisabled = isDisabled || Boolean(controlProps?.disabled);
          const resolvedDescribedBy = mergeAriaIds(
            controlDescribedBy,
            fieldDescribedBy,
            ariaDescribedBy,
          );

          return (
            <input
              {...controlProps}
              ref={(node) => {
                inputRefs.current[slotIndex] = node;
                const ctrlRef = controlProps?.ref;
                if (typeof ctrlRef === 'function') ctrlRef(node);
                else if (ctrlRef && typeof ctrlRef === 'object') {
                  (ctrlRef as { current: HTMLInputElement | null }).current = node;
                }
              }}
              name={undefined}
              defaultValue={undefined}
              type={mask ? 'password' : 'text'}
              inputMode={pattern === 'numeric' ? 'numeric' : 'text'}
              autoComplete={slotIndex === 0 ? 'one-time-code' : 'off'}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- opt-in via the autoFocus prop for single-purpose OTP screens
              autoFocus={slotIndex === 0 && autoFocus}
              disabled={resolvedDisabled}
              value={slotValue}
              aria-label={`Character ${slotIndex + 1} of ${length}`}
              aria-invalid={resolvedInvalid}
              aria-describedby={resolvedDescribedBy}
              onCompositionStart={() => {
                composingSlotRef.current = slotIndex;
              }}
              onCompositionEnd={(e) => {
                composingSlotRef.current = null;
                setComposingDraft(null);
                applySlotValue(slotIndex, e.currentTarget.value);
              }}
              onChange={(e) => {
                controlProps?.onChange?.(e);
                handleChange(slotIndex, e);
              }}
              onKeyDown={(e) => {
                controlProps?.onKeyDown?.(e);
                handleKeyDown(slotIndex, e);
              }}
              onPaste={(e) => handlePaste(slotIndex, e)}
              onFocus={(e) => {
                controlProps?.onFocus?.(e);
                e.currentTarget.select();
              }}
              onBlur={(e) => controlProps?.onBlur?.(e)}
              style={slotInputStyle}
              className={slotInputClassName}
            />
          );
        };

        return (
          <Fragment key={slotIndex}>
            {showSeparator ? (
              <span
                aria-hidden="true"
                className="px-0.5 text-[var(--ink-muted)] select-none"
              >
                —
              </span>
            ) : null}
            <MaskSlot mask={mask} filled={char !== ''} density={density}>
              {slotIndex === 0 ? (
                <BaseField.Control
                  {...(id !== undefined ? { id } : {})}
                  disabled={isDisabled}
                  render={(controlProps) => renderSlotInput(controlProps)}
                />
              ) : (
                renderSlotInput()
              )}
            </MaskSlot>
          </Fragment>
        );
      })}
    </div>
  );
}
