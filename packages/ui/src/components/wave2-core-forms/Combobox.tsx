import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties, FocusEvent, KeyboardEvent, Ref } from 'react';
import { Input as BaseInput } from '@base-ui/react/input';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { CONTROL_HEIGHTS, GAMMA, ROW_HEIGHTS, concentricShellPadding, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  FrostedOverlayScope,
  MonolithPortalScope,
  useConcentricRadius,
  useFrostedAncestorSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useRafSchedule } from '../../utils/raf-schedule.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { inlineInteriorPadding, interiorPaddingStyle } from '../interior-padding.ts';
import { useModalLayerState, usePopupClearancePx, zLayer } from '../wave5-overlays/helpers.ts';
import { SCROLLBAR_MIN_EDGE, SCROLLBAR_TRACK_PX, ScrollArea } from '../wave6-data-feedback/ScrollArea.tsx';
import { Spinner } from '../wave6-data-feedback/Spinner.tsx';
import { useFieldScope } from './Field.tsx';
import {
  filterComboboxOptions,
  getControlFontSize,
  getControlHeight,
  getControlPaddingX,
  withRadiusStyle,
} from './form-utils.ts';
import type { ComboboxOption, ControlSize } from './form-utils.ts';

export { filterComboboxOptions };
export type { ComboboxOption };

export interface ComboboxProps {
  ref?: Ref<HTMLInputElement>;
  id?: string;
  name?: string;
  required?: boolean;
  readOnly?: boolean;
  'aria-describedby'?: string;
  options: readonly ComboboxOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null) => void;
  multiple?: boolean;
  values?: readonly string[];
  defaultValues?: readonly string[];
  onValuesChange?: (values: string[]) => void;
  loading?: boolean;
  onQueryChange?: (query: string) => void;
  loadingMessage?: string;
  placeholder?: string;
  emptyMessage?: string;
  size?: ControlSize;
  disabled?: boolean;
  invalid?: boolean;
  clearable?: boolean;
  ariaLabel?: string;
  className?: string;
}

const OPTION_DRAG_TOLERANCE_PX = 8;

interface PopupPosition {
  placement: 'bottom' | 'top';
  top?: number;
  bottom?: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

function estimateListPopupShortSide(params: {
  triggerWidth: number;
  optionCount: number;
  itemHeight: number;
  itemRadius: number;
  density: 'editorial' | 'dense';
  maxAvailableHeight: number;
}): number {
  const {
    triggerWidth,
    optionCount,
    itemHeight,
    itemRadius,
    density,
    maxAvailableHeight,
  } = params;
  const rowGap = density === 'dense' ? 1.5 : 2;
  const listMaxCssPx = 9 * ROW_HEIGHTS[density];
  const rawListHeight =
    optionCount > 0
      ? optionCount * itemHeight + Math.max(0, optionCount - 1) * rowGap
      : density === 'dense'
        ? 48
        : 72;
  const estWidth = Math.max(triggerWidth, density === 'dense' ? 160 : 200);
  let shortSide = Math.max(80, Math.min(estWidth, rawListHeight + 24));
  for (let i = 0; i < 3; i++) {
    const r = cornerRadius(shortSide, 0, density);
    const pad = concentricShellPadding(r, itemRadius, 1);
    const chrome = pad * 2 + 2;
    const availList = Math.max(80, maxAvailableHeight - chrome);
    const clampedList = Math.min(rawListHeight, listMaxCssPx, availList);
    shortSide = Math.min(estWidth, Math.min(maxAvailableHeight, clampedList + chrome));
  }
  return Math.max(80, Math.round(shortSide));
}

export function Combobox({
  ref,
  id,
  name,
  required,
  readOnly = false,
  'aria-describedby': ariaDescribedBy,
  options,
  value,
  defaultValue = null,
  onValueChange,
  multiple = false,
  values,
  defaultValues = [],
  onValuesChange,
  loading = false,
  onQueryChange,
  loadingMessage = 'Loading...',
  placeholder = 'Search...',
  emptyMessage = 'No matching options',
  size = 'md',
  disabled = false,
  invalid = false,
  clearable = true,
  ariaLabel,
  className,
}: ComboboxProps) {
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  const { invalid: fieldInvalid, disabled: fieldDisabled, name: fieldName } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const isBlocked = isDisabled || readOnly;
  const resolvedName = name ?? fieldName;
  const { open: insideModal } = useModalLayerState();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const { dir: portalDir } = useLocalDirection(undefined, containerRef);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const suppressFocusOpenRef = useRef(false);
  const popupElRef = useRef<HTMLDivElement | null>(null);
  const sizeFrameRef = useRef<HTMLDivElement | null>(null);
  const didInitHeightRef = useRef(false);
  const hasPaintedRef = useRef(false);
  const listContentRef = useRef<HTMLUListElement | null>(null);
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);
  const optionPointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const optionPointerDraggedRef = useRef(false);
  const [popupPos, setPopupPos] = useState<PopupPosition | null>(null);

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLInputElement | null }).current = node;
      }
    },
    [ref],
  );

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string | null>(defaultValue);
  const selectedValue = isControlled ? value : internalValue;

  const isMultiControlled = values !== undefined;
  const [internalValues, setInternalValues] = useState<string[]>(() => [...defaultValues]);
  const selectedValues = useMemo(
    () => (isMultiControlled ? [...values] : internalValues),
    [isMultiControlled, values, internalValues],
  );
  const selectedValueSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === selectedValue) ?? null,
    [options, selectedValue],
  );

  const selectedOptions = useMemo(() => {
    if (!multiple) return [];
    const byValue = new Map(options.map((opt) => [opt.value, opt]));
    return selectedValues
      .map((val) => byValue.get(val))
      .filter((opt): opt is ComboboxOption => opt !== undefined);
  }, [multiple, options, selectedValues]);

  const [open, setOpen] = useState(false);
  const [prevIsBlocked, setPrevIsBlocked] = useState(isBlocked);
  if (prevIsBlocked !== isBlocked) {
    setPrevIsBlocked(isBlocked);
    if (isBlocked && open) {
      setOpen(false);
      setPopupPos(null);
    }
  }
  const isOpen = !isBlocked && open;
  const prefersReducedMotion = useReducedMotion();
  const [hasSettledFrame, setHasSettledFrame] = useState(false);
  // Reset on close so the next open mounts with the starting style already applied;
  // resetting here (post-commit) keeps the open render pass free of render-phase setState.
  useIsoLayoutEffect(() => {
    if (!isOpen && hasSettledFrame) {
      setHasSettledFrame(false);
    }
  }, [isOpen, hasSettledFrame]);
  const settleFrame = useRafSchedule(() => {
    setHasSettledFrame(true);
  });
  useIsoLayoutEffect(() => {
    if (!isOpen || prefersReducedMotion || typeof window === 'undefined') {
      return;
    }
    const el = popupElRef.current;
    if (el) {
      void el.offsetHeight;
    }
    settleFrame();
    return settleFrame.cancel;
  }, [isOpen, prefersReducedMotion, settleFrame]);
  const [query, setQuery] = useState(() => (multiple ? '' : (selectedOption?.label ?? '')));
  const [isTyping, setIsTyping] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const closedQuery = multiple ? '' : (selectedOption?.label ?? '');
  const [prevClosedSync, setPrevClosedSync] = useState({ isOpen, closedQuery });
  if (prevClosedSync.isOpen !== isOpen || prevClosedSync.closedQuery !== closedQuery) {
    setPrevClosedSync({ isOpen, closedQuery });
    if (!isOpen) {
      setQuery(closedQuery);
      setIsTyping(false);
    }
  }

  const filteredOptions = useMemo(
    () => (isOpen && isTyping ? filterComboboxOptions(options, query) : [...options]),
    [options, query, isOpen, isTyping],
  );

  const findFirstEnabledIndex = useCallback(
    (list: readonly ComboboxOption[]): number => {
      return list.findIndex((o) => !o.disabled);
    },
    [],
  );

  const findLastEnabledIndex = useCallback(
    (list: readonly ComboboxOption[]): number => {
      for (let i = list.length - 1; i >= 0; i--) {
        if (!list[i]?.disabled) return i;
      }
      return -1;
    },
    [],
  );

  const [prevFilteredLen, setPrevFilteredLen] = useState(filteredOptions.length);
  if (prevFilteredLen !== filteredOptions.length) {
    setPrevFilteredLen(filteredOptions.length);
    if (
      highlightedIndex < 0 ||
      highlightedIndex >= filteredOptions.length ||
      filteredOptions[highlightedIndex]?.disabled
    ) {
      setHighlightedIndex(findFirstEnabledIndex(filteredOptions));
    }
  }

  const activeHighlightedIndex =
    highlightedIndex >= 0 &&
    highlightedIndex < filteredOptions.length &&
    !filteredOptions[highlightedIndex]?.disabled
      ? highlightedIndex
      : findFirstEnabledIndex(filteredOptions);

  useEffect(() => {
    if (isOpen && activeHighlightedIndex >= 0) {
      optionRefs.current[activeHighlightedIndex]?.scrollIntoView?.({
        block: 'nearest',
      });
    }
  }, [isOpen, activeHighlightedIndex]);

  const height = getControlHeight(size, density);
  const paddingX = getControlPaddingX(size, density);
  const inputRadius = useConcentricRadius(height);
  const hasDescriptions = options.some((opt) => Boolean(opt.description));
  const itemHeight = hasDescriptions
    ? density === 'dense'
      ? 46
      : 52
    : ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);

  const computePopupPosition = useCallback((): PopupPosition | null => {
    if (typeof window === 'undefined') return null;
    const container = containerRef.current;
    if (!container) return null;
    const triggerRect = container.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const estRowsHeight =
      filteredOptions.length > 0
        ? filteredOptions.length * itemHeight + Math.max(0, filteredOptions.length - 1) * 2 + 32
        : 96;
    const popupHeight =
      listContentRef.current?.scrollHeight ??
      popupElRef.current?.scrollHeight ??
      estRowsHeight;
    const spaceBelow = vh - triggerRect.bottom - clearance;
    const spaceAbove = triggerRect.top - clearance;
    const neededHeight = Math.min(260, popupHeight || 220);
    const placeAbove = spaceBelow < neededHeight && spaceAbove > spaceBelow;
    const maxWidth = Math.max(0, vw - 2 * clearance);
    const minWidth = Math.min(triggerRect.width, maxWidth);
    const isRtl = portalDir === 'rtl' || getComputedStyle(container).direction === 'rtl';
    const measuredWidth = popupElRef.current?.offsetWidth ?? minWidth;
    const popupWidth = Math.min(Math.max(minWidth, measuredWidth), maxWidth);
    const desiredLeft = isRtl ? triggerRect.right - popupWidth : triggerRect.left;
    const left = Math.max(clearance, Math.min(desiredLeft, Math.max(clearance, vw - clearance - popupWidth)));

    if (placeAbove) {
      const bottom = Math.max(clearance, vh - triggerRect.top + 6);
      const availAbove = Math.max(0, triggerRect.top - clearance - 6);
      return {
        placement: 'top',
        bottom,
        left,
        minWidth,
        maxHeight: availAbove,
      };
    }
    const top = triggerRect.bottom + 6;
    const availBelow = Math.max(0, vh - triggerRect.bottom - clearance - 6);
    return {
      placement: 'bottom',
      top,
      left,
      minWidth,
      maxHeight: availBelow,
    };
  }, [clearance, filteredOptions.length, itemHeight, portalDir]);

  const updatePopupPosition = useCallback(() => {
    const next = computePopupPosition();
    if (next) setPopupPos(next);
  }, [computePopupPosition]);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setPopupPos(null);
    didInitHeightRef.current = false;
  }, []);

  const focusInputWithoutOpening = useCallback(() => {
    suppressFocusOpenRef.current = true;
    inputRef.current?.focus();
    queueMicrotask(() => {
      suppressFocusOpenRef.current = false;
    });
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as Node | null;
      const inContainer = Boolean(containerRef.current?.contains(target));
      const inPopup = Boolean(popupElRef.current?.contains(target));
      if (!inContainer && !inPopup) {
        closeMenu();
      }
    }
    function handleLocalEscape(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        closeMenu();
        focusInputWithoutOpening();
      }
    }
    const containerEl = containerRef.current;
    const popupEl = popupElRef.current;
    document.addEventListener('mousedown', handleOutsideClick);
    containerEl?.addEventListener('keydown', handleLocalEscape);
    popupEl?.addEventListener('keydown', handleLocalEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      containerEl?.removeEventListener('keydown', handleLocalEscape);
      popupEl?.removeEventListener('keydown', handleLocalEscape);
    };
  }, [isOpen, closeMenu, focusInputWithoutOpening]);

  const schedulePopupPosition = useRafSchedule(updatePopupPosition);
  useIsoLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    updatePopupPosition();
    const handleScroll = (event: Event) => {
      if (popupElRef.current?.contains(event.target as Node | null)) return;
      schedulePopupPosition();
    };
    window.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('resize', updatePopupPosition, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll, { capture: true });
      window.removeEventListener('resize', updatePopupPosition);
      schedulePopupPosition.cancel();
    };
  }, [isOpen, filteredOptions.length, updatePopupPosition, schedulePopupPosition]);

  useResizeSubscription(updatePopupPosition, {
    targets: [popupElRef],
    enabled: isOpen,
    deps: [filteredOptions.length, portalDir],
  });

  function openMenu(preferIndex?: 'selected' | 'first' | 'last') {
    if (isBlocked) return;
    setPopupPos(computePopupPosition());
    setOpen(true);
    setIsTyping(false);
    if (preferIndex === 'last') {
      setHighlightedIndex(findLastEnabledIndex(options));
    } else if (preferIndex === 'first') {
      setHighlightedIndex(findFirstEnabledIndex(options));
    } else {
      const selIdx = options.findIndex(
        (opt) =>
          (multiple ? selectedValueSet.has(opt.value) : opt.value === selectedValue) &&
          !opt.disabled,
      );
      setHighlightedIndex(selIdx !== -1 ? selIdx : findFirstEnabledIndex(options));
    }
  }

  function commitMultiple(nextValues: string[]) {
    if (isBlocked) return;
    if (!isMultiControlled) {
      setInternalValues(nextValues);
    }
    onValuesChange?.(nextValues);
  }

  function commitSelection(nextValue: string | null) {
    if (isBlocked) return;
    if (multiple) {
      if (nextValue === null) {
        commitMultiple([]);
        setQuery('');
        setIsTyping(false);
        return;
      }
      const nextValues = selectedValueSet.has(nextValue)
        ? selectedValues.filter((val) => val !== nextValue)
        : [...selectedValues, nextValue];
      commitMultiple(nextValues);
      setQuery('');
      setIsTyping(false);
      setOpen(true);
      focusInputWithoutOpening();
      return;
    }
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    onValueChange?.(nextValue);
    const nextOption = options.find((opt) => opt.value === nextValue) ?? null;
    setQuery(nextOption?.label ?? '');
    setIsTyping(false);
    closeMenu();
  }

  function moveHighlight(step: 1 | -1) {
    if (filteredOptions.length === 0) {
      return;
    }
    let next = activeHighlightedIndex;
    if (next < 0) {
      next = step === 1 ? -1 : 0;
    }
    for (let i = 0; i < filteredOptions.length; i++) {
      next = (next + step + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next]?.disabled) {
        setHighlightedIndex(next);
        return;
      }
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (isBlocked) {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        openMenu('selected');
      } else {
        moveHighlight(1);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        openMenu('last');
      } else {
        moveHighlight(-1);
      }
    } else if (event.key === 'Enter' && isOpen) {
      event.preventDefault();
      const candidate = activeHighlightedIndex >= 0 ? filteredOptions[activeHighlightedIndex] : undefined;
      if (candidate && !candidate.disabled) {
        commitSelection(candidate.value);
      }
    } else if (event.key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation?.();
        closeMenu();
      }
    } else if (event.key === 'Tab' && isOpen) {
      closeMenu();
    } else if (
      event.key === 'Backspace' &&
      multiple &&
      query === '' &&
      selectedValues.length > 0
    ) {
      event.preventDefault();
      commitMultiple(selectedValues.slice(0, -1));
    }
  }

  function handleContainerBlur(event: FocusEvent<HTMLDivElement>) {
    const related = event.relatedTarget as Node | null;
    const inContainer = Boolean(containerRef.current?.contains(related));
    const inPopup = Boolean(popupElRef.current?.contains(related));
    if (isOpen && !inContainer && !inPopup) {
      closeMenu();
    }
  }

  const { radius: clearBtnRadius, measureRef: clearBtnRef } = useMeasuredRadius<HTMLButtonElement>(null, 24, 0);
  const clearBtnSize = 24;
  const clearBtnPadV = Math.max(0, (height - 2 - clearBtnSize) / 2);
  const clearBtnMaxInnerR = innerCornerRadius(height, clearBtnPadV, density, 1);
  const effectiveClearBtnRadius = Math.min(clearBtnRadius, Math.max(0, clearBtnMaxInnerR));
  const sizeFrameMaxHeightCss = popupPos
    ? `min(var(--panel-list-max), ${Math.max(0, popupPos.maxHeight - 2)}px)`
    : 'var(--panel-list-max)';

  const estPopupShortSide = useMemo(
    () =>
      estimateListPopupShortSide({
        triggerWidth: popupPos?.minWidth ?? (density === 'dense' ? 220 : 260),
        optionCount: filteredOptions.length + (loading ? 1 : 0),
        itemHeight,
        itemRadius,
        density,
        maxAvailableHeight: popupPos?.maxHeight ?? 360,
      }),
    [density, filteredOptions.length, itemHeight, itemRadius, loading, popupPos?.maxHeight, popupPos?.minWidth],
  );

  const {
    radius: popupRadius,
    shortSide: popupShortSide,
    measureRef: popupMeasureRef,
  } = useMeasuredRadius<HTMLDivElement>(
    popupElRef,
    estPopupShortSide,
    0,
    { standalone: true },
  );
  const popupPad = concentricShellPadding(popupRadius, itemRadius, 1);

  const applyFrameHeight = useCallback((animate: boolean) => {
    const frameEl = sizeFrameRef.current;
    const listEl = listContentRef.current;
    if (!frameEl || !listEl) return;
    const naturalHeight = listEl.getBoundingClientRect().height;
    const computedMax = parseFloat(getComputedStyle(frameEl).maxHeight);
    const clamped =
      Number.isFinite(computedMax) && computedMax > 0
        ? Math.min(naturalHeight, computedMax)
        : naturalHeight;
    if (!animate) {
      frameEl.style.transition = 'none';
      frameEl.style.height = `${clamped}px`;
      void frameEl.offsetHeight;
      frameEl.style.transition = '';
      return;
    }
    frameEl.style.height = `${clamped}px`;
  }, []);

  const paintFrame = useRafSchedule(() => {
    didInitHeightRef.current = true;
    applyFrameHeight(false);
    hasPaintedRef.current = true;
  });
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      didInitHeightRef.current = false;
      hasPaintedRef.current = false;
      return;
    }
    paintFrame();
    return paintFrame.cancel;
  }, [isOpen, paintFrame]);

  const syncHeight = useCallback(() => {
    if (!didInitHeightRef.current) return;
    applyFrameHeight(hasPaintedRef.current);
  }, [applyFrameHeight]);

  useIsoLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      didInitHeightRef.current = false;
    }
  }, [isOpen]);

  useResizeSubscription(syncHeight, {
    targets: [listContentRef],
    enabled: isOpen,
    deps: [sizeFrameMaxHeightCss, density, popupPad, filteredOptions.length],
  });
  const nestedItemR = innerCornerRadius(popupShortSide, popupPad, density, 1);
  const computedItemRadius = nestedItemR > 0 ? Math.min(itemRadius, nestedItemR) : itemRadius;
  const iconSize = density === 'dense' ? 12 : 15;
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const activeOption =
    isOpen && activeHighlightedIndex >= 0
      ? filteredOptions[activeHighlightedIndex]
      : undefined;
  const hasSelection = multiple ? selectedValues.length > 0 : Boolean(selectedValue);
  const chipHeight = Math.max(
    20,
    Math.min(
      height - 8,
      density === 'dense' ? CONTROL_HEIGHTS.dense.sm : CONTROL_HEIGHTS.editorial.chip,
    ),
  );
  const chipRadius = cornerRadius(chipHeight, 0, density);
  const chipInset = Math.max(0, (height - chipHeight) / 2);
  const effectiveChipRadius = Math.min(
    chipRadius,
    innerCornerRadius(height, chipInset, density, 1),
  );
  const chipRemoveSize = 16;
  const chipPadV = Math.max(0, (chipHeight - 2 - chipRemoveSize) / 2);
  const chipPadX = inlineInteriorPadding(effectiveChipRadius);
  const chipPad = Math.min(chipPadV, chipPadX);
  const chipRemoveRadius = Math.min(
    cornerRadius(chipRemoveSize, 0, density),
    Math.max(0, effectiveChipRadius - 1 - GAMMA * chipPad),
  );

  return (
    <div
      data-slot="combobox"
      ref={containerRef}
      onBlur={handleContainerBlur}
      className={cn('relative w-full', className)}
    >
      {resolvedName ? (
        <input
          type="hidden"
          name={resolvedName}
          disabled={isDisabled}
          value={multiple ? selectedValues.join(',') : (selectedValue ?? '')}
        />
      ) : null}
      <div
        data-invalid={isInvalid ? '' : undefined}
        data-disabled={isDisabled ? 'true' : undefined}
        data-readonly={readOnly ? 'true' : undefined}
        data-size={size}
        data-density={density}
        style={withRadiusStyle(inputRadius, {
          '--cb-h': `${height}px`,
          '--cb-ps': `${paddingX}px`,
          '--cb-pe': `${Math.max(8, paddingX - 4)}px`,
          // Chip rows keep the single-row inset above and below however many rows wrap.
          ...(multiple ? { paddingTop: `${chipInset}px`, paddingBottom: `${chipInset}px` } : null),
        } as CSSProperties)}
        className={cn(
          'monolith-shape flex w-full items-center gap-[var(--space-tight)] ps-[var(--cb-ps)] pe-[var(--cb-pe)]',
          multiple
            ? 'min-h-[var(--cb-h)] flex-wrap pointer-coarse:min-h-[max(var(--cb-h),calc(var(--touch-min)_+_2px))] pointer-coarse:pe-0'
            : 'min-h-[var(--cb-h)] pointer-coarse:min-h-[max(var(--cb-h),calc(var(--touch-min)_+_2px))] pointer-coarse:pe-0',
          readOnly
            ? 'bg-[var(--surface-1)] text-[var(--ink-secondary)]'
            : 'bg-[var(--surface-2)] text-[var(--ink-primary)]',
          'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] has-[:focus-visible]:[transition:none]',
          isInvalid
            ? 'border-[var(--status-danger-border)] focus-within:border-[var(--status-danger-border)] [transition:none]'
            : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-within:border-[var(--border-strong)] has-[:focus-visible]:border-[var(--accent-focus)] has-[[aria-invalid=true]]:border-[var(--status-danger-border)] has-[[data-invalid]]:border-[var(--status-danger-border)] has-[[aria-invalid=true]]:[transition:none] has-[[data-invalid]]:[transition:none]',
          'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)] has-[:focus-visible]:outline-[var(--accent-focus)] data-[invalid]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[aria-invalid=true]]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[data-invalid]]:has-[:focus-visible]:outline-[var(--status-danger-ink)]',
          isDisabled && 'opacity-[var(--disabled-opacity)] cursor-not-allowed',
        )}
      >
        <Search
          size={iconSize}
          strokeWidth={2}
          aria-hidden="true"
          className="shrink-0 text-[var(--ink-muted)]"
        />

        {multiple && (
          <ConcentricProvider
            outerShortSide={height}
            accumulatedPadding={chipInset}
            borderWidth={1}
          >
            {selectedOptions.map((opt) => (
              <span
                key={opt.value}
                data-slot="combobox-chip"
                style={withRadiusStyle(effectiveChipRadius, {
                  height: `${chipHeight}px`,
                  ...interiorPaddingStyle(chipRadius),
                })}
                className={cn(
                  'monolith-shape inline-flex max-w-full shrink-0 items-center gap-[var(--space-hairline)] border border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--ink-primary)]',
                  controlType[density].secondary,
                  'leading-tight',
                )}
              >
                <span className="max-w-[16ch] truncate">{opt.label}</span>
                {!isBlocked && (
                  <button
                    type="button"
                    aria-label={`Remove ${opt.label}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      commitMultiple(selectedValues.filter((val) => val !== opt.value));
                      focusInputWithoutOpening();
                    }}
                    style={withRadiusStyle(chipRemoveRadius)}
                    className={withHitArea(
                      'monolith-shape monolith-focusable inline-flex size-4 shrink-0 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer',
                    )}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </ConcentricProvider>
        )}

        <BaseInput
          render={<input name={undefined} />}
          ref={setInputRef}
          id={id}
          type="text"
          role="combobox"
          required={multiple ? Boolean(required && selectedValues.length === 0) : required}
          aria-required={required || undefined}
          readOnly={readOnly}
          aria-label={ariaLabel}
          aria-describedby={ariaDescribedBy}
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-autocomplete="list"
          aria-invalid={isInvalid || undefined}
          aria-activedescendant={
            activeOption ? `${listboxId}-opt-${activeHighlightedIndex}` : undefined
          }
          disabled={isDisabled}
          value={query}
          placeholder={multiple && selectedOptions.length > 0 ? '' : placeholder}
          onFocus={() => {
            if (suppressFocusOpenRef.current) {
              suppressFocusOpenRef.current = false;
              return;
            }
            if (!isBlocked) {
              openMenu('selected');
            }
          }}
          onClick={() => {
            if (!isBlocked && !isOpen) {
              openMenu('selected');
            }
          }}
          onChange={(event) => {
            if (isBlocked) return;
            const nextQuery = event.target.value;
            setQuery(nextQuery);
            setIsTyping(true);
            onQueryChange?.(nextQuery);
            if (!isOpen) {
              setPopupPos(computePopupPosition());
              setOpen(true);
            }
            const nextFiltered = filterComboboxOptions(options, nextQuery);
            setHighlightedIndex(findFirstEnabledIndex(nextFiltered));
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'min-w-[min(100%,4rem)] flex-1 bg-transparent outline-none',
            multiple
              ? 'self-stretch min-h-[var(--precision-min)] pointer-coarse:min-h-[var(--touch-min)]'
              : 'self-stretch',
            'text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]',
            'disabled:cursor-not-allowed',
            getControlFontSize(size, density),
            'leading-tight',
          )}
        />

        {clearable && hasSelection && !isBlocked ? (
          <button
            ref={clearBtnRef}
            type="button"
            aria-label="Clear selection"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              commitSelection(null);
              focusInputWithoutOpening();
            }}
            style={withRadiusStyle(effectiveClearBtnRadius)}
            className="monolith-shape monolith-focusable flex size-[var(--precision-min)] pointer-coarse:size-[var(--touch-min)] shrink-0 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] cursor-pointer"
          >
            <X size={iconSize} strokeWidth={2} aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="button"
          tabIndex={-1}
          disabled={isBlocked}
          aria-label={isOpen ? 'Close options' : 'Open options'}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (!isBlocked) {
              if (isOpen) {
                closeMenu();
              } else {
                openMenu('selected');
              }
              focusInputWithoutOpening();
            }
          }}
          className="flex size-[var(--precision-min)] pointer-coarse:size-[var(--touch-min)] shrink-0 items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronDown
            size={iconSize}
            strokeWidth={2}
            aria-hidden="true"
            className={cn(
              'transition-transform duration-[var(--dur-micro)] ease-[var(--ease-c2)]',
              isOpen && 'rotate-180',
            )}
          />
        </button>
      </div>

      {isOpen && typeof document !== 'undefined'
        ? createPortal(
            <MonolithPortalScope dir={portalDir}>
              <FrostedOverlayScope steppedDown={isSteppedDown}>
                <ConcentricProvider
                  standalone
                  outerShortSide={popupShortSide}
                  accumulatedPadding={popupPad}
                  borderWidth={1}
                >
                  <div
                    data-slot="combobox-content"
                    data-monolith-portal=""
                    data-placement={popupPos?.placement ?? 'bottom'}
                    data-starting-style={!prefersReducedMotion && !hasSettledFrame ? '' : undefined}
                    ref={popupMeasureRef}
                    onPointerMove={(event) => {
                      const start = optionPointerStartRef.current;
                      if (!start || optionPointerDraggedRef.current) return;
                      if (
                        Math.hypot(event.clientX - start.x, event.clientY - start.y) >
                        OPTION_DRAG_TOLERANCE_PX
                      ) {
                        optionPointerDraggedRef.current = true;
                      }
                    }}
                    onPointerUp={() => {
                      window.setTimeout(() => {
                        optionPointerStartRef.current = null;
                        optionPointerDraggedRef.current = false;
                      }, 0);
                    }}
                    onPointerCancel={() => {
                      optionPointerStartRef.current = null;
                      optionPointerDraggedRef.current = false;
                    }}
                    style={withRadiusStyle(popupRadius, {
                      position: 'fixed',
                      left: `${popupPos?.left ?? 0}px`,
                      ...(popupPos?.placement === 'top'
                        ? { bottom: `${popupPos.bottom ?? 8}px` }
                        : { top: `${popupPos?.top ?? 0}px` }),
                      minWidth: `${popupPos?.minWidth ?? 0}px`,
                      maxWidth: 'calc(100vw - 2 * max(8px, var(--space-tight)))',
                      zIndex: zLayer('modal', insideModal),
                    })}
                    className={cn(
                      'monolith-shape [--glass-elevation:var(--shadow-2)] z-[var(--z-modal)] overflow-hidden',
                      surfaceClass,
                      'monolith-popup-motion',
                    )}
                  >
                    <div
                      ref={sizeFrameRef}
                      data-slot="combobox-size-frame"
                      style={{ maxHeight: sizeFrameMaxHeightCss }}
                      className="flex flex-col overflow-hidden transition-[height] duration-[var(--dur-sm)] ease-[var(--ease-n3)] motion-reduce:transition-none"
                    >
                      <ScrollArea
                        flush
                        viewportTabIndex={-1}
                        cornerInset={Math.max(4, Math.ceil(popupPad))}
                        trackEdgeOffset={Math.max(SCROLLBAR_MIN_EDGE, Math.floor((popupPad - SCROLLBAR_TRACK_PX) / 2))}
                        className="min-h-0 flex-1 w-full"
                        contentClassName="w-full min-w-0"
                        contentStyle={{ minWidth: '100%', maxWidth: '100%' }}
                      >
                        {/* REG-02: radius and target padding stay settled-derived constants
                            (geometry-and-continuity: never re-derive per frame); only the
                            visual padding interpolates prev -> settled, synced with the
                            size-frame height transition (same duration/easing tokens). */}
                        <ul
                          ref={listContentRef}
                          id={listboxId}
                          role="listbox"
                          aria-label={ariaLabel}
                          aria-multiselectable={multiple || undefined}
                          style={{ padding: `${popupPad}px` }}
                          className={cn(
                            'm-0 flex w-full min-w-0 list-none flex-col gap-[var(--space-hairline)]',
                            hasSettledFrame
                              ? 'transition-[padding] duration-[var(--dur-sm)] ease-[var(--ease-n3)] motion-reduce:transition-none'
                              : undefined,
                          )}
                        >
                          {loading ? (
                            <li
                              role="status"
                              aria-live="polite"
                              style={withRadiusStyle(computedItemRadius, {
                                minHeight: `${itemHeight}px`,
                                ...interiorPaddingStyle(computedItemRadius),
                              })}
                              className={cn(
                                'flex items-center gap-[var(--space-tight)] select-none text-[var(--ink-secondary)]',
                                controlType[density].secondary,
                                'leading-tight',
                              )}
                            >
                              <span aria-hidden="true" className="inline-flex shrink-0">
                                <Spinner size="xs" label="" />
                              </span>
                              <span>{loadingMessage}</span>
                            </li>
                          ) : null}
                          {filteredOptions.length === 0 && !loading ? (
                            <li
                              role="presentation"
                              style={flowingTextStyle(controlType[density].secondaryPx)}
                              className={cn(
                                controlType[density].secondary,
                                'text-[var(--ink-secondary)] text-center select-none',
                                density === 'dense' ? 'px-[var(--space-tight)] py-[var(--space-sibling)]' : 'px-[var(--space-sibling)] py-[var(--space-loose)]',
                              )}
                            >
                              {emptyMessage}
                            </li>
                          ) : (
                            filteredOptions.map((option, index) => {
                              const isSelected = multiple
                                ? selectedValueSet.has(option.value)
                                : option.value === selectedValue;
                              const isHighlighted = index === activeHighlightedIndex;
                              return (
                                // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard navigation and Enter selection live on the combobox input via aria-activedescendant
                                <li
                                  key={option.value}
                                  ref={(el) => {
                                    optionRefs.current[index] = el;
                                  }}
                                  id={`${listboxId}-opt-${index}`}
                                  role="option"
                                  aria-selected={isSelected}
                                  aria-disabled={option.disabled || undefined}
                                  data-highlighted={isHighlighted ? '' : undefined}
                                  onMouseEnter={() => {
                                    if (!option.disabled) {
                                      setHighlightedIndex(index);
                                    }
                                  }}
                                  onMouseDown={(event) => {
                                    event.preventDefault();
                                  }}
                                  onPointerDown={(event) => {
                                    optionPointerStartRef.current = {
                                      x: event.clientX,
                                      y: event.clientY,
                                    };
                                    optionPointerDraggedRef.current = false;
                                  }}
                                  onClick={(event) => {
                                    const start = optionPointerStartRef.current;
                                    const wasDragged = optionPointerDraggedRef.current;
                                    optionPointerStartRef.current = null;
                                    optionPointerDraggedRef.current = false;
                                    if (
                                      wasDragged ||
                                      (start &&
                                        Math.hypot(event.clientX - start.x, event.clientY - start.y) >
                                          OPTION_DRAG_TOLERANCE_PX)
                                    ) {
                                      return;
                                    }
                                    if (!option.disabled) {
                                      commitSelection(option.value);
                                    }
                                  }}
                                  style={withRadiusStyle(computedItemRadius, {
                                    ...(hasDescriptions ? { minHeight: `${itemHeight}px` } : undefined),
                                    ...interiorPaddingStyle(computedItemRadius),
                                  })}
                                  className={cn(
                                    'monolith-shape monolith-focus-directional flex w-full min-w-0 items-center justify-between gap-[var(--space-tight)] select-none',
                                    'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
                                    'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)]',
                                    isHighlighted && 'text-[var(--ink-primary)]',
                                    isSelected && 'font-medium text-[var(--ink-primary)]',
                                    option.disabled
                                      ? 'opacity-[var(--disabled-opacity)] cursor-not-allowed'
                                      : 'cursor-pointer',
                                    controlType[density].primary,
                                    'leading-tight',
                                  )}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate">{option.label}</div>
                                    {option.description ? (
                                      <div className={cn(controlType[density].secondary, 'truncate text-[var(--ink-secondary)] font-normal')}>
                                        {option.description}
                                      </div>
                                    ) : null}
                                  </div>
                                  {isSelected ? (
                                    <Check
                                      size={iconSize}
                                      strokeWidth={2.25}
                                      aria-hidden="true"
                                      className="shrink-0 text-[var(--accent-focus)]"
                                    />
                                  ) : null}
                                </li>
                              );
                            })
                          )}
                        </ul>
                      </ScrollArea>
                    </div>
                  </div>
                </ConcentricProvider>
              </FrostedOverlayScope>
            </MonolithPortalScope>,
            document.body,
          )
        : null}
    </div>
  );
}
