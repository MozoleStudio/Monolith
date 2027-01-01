import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties, FocusEvent, KeyboardEvent, Ref } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  CONTROL_HEIGHTS,
  GAMMA,
  ROW_HEIGHTS,
  concentricShellPadding,
  cornerRadius,
  innerCornerRadius,
  stripShellPadding,
} from '@mozole/monolith-core';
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
import { INDICATOR_COLUMN_INSET, inlineInteriorPadding, interiorPaddingStyle } from '../interior-padding.ts';
import { useModalLayerState, usePopupClearancePx, zLayer } from '../wave5-overlays/helpers.ts';
import { SCROLLBAR_MIN_EDGE, SCROLLBAR_TRACK_PX, ScrollArea } from '../wave6-data-feedback/ScrollArea.tsx';
import { useFieldScope } from './Field.tsx';
import {
  filterComboboxOptions,
  getControlFontSize,
  getControlHeight,
  withRadiusStyle,
} from './form-utils.ts';
import type { ComboboxOption, ControlSize } from './form-utils.ts';

export interface MultiSelectProps {
  ref?: Ref<HTMLButtonElement>;
  id?: string;
  name?: string;
  options: readonly ComboboxOption[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (values: string[]) => void;
  placeholder?: string;
  emptyMessage?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  maxDisplayedTags?: number;
  size?: ControlSize;
  disabled?: boolean;
  invalid?: boolean;
  ariaLabel?: string;
  'aria-describedby'?: string;
  className?: string;
  style?: CSSProperties;
}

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
  extraChromeHeight: number;
}): number {
  const {
    triggerWidth,
    optionCount,
    itemHeight,
    itemRadius,
    density,
    maxAvailableHeight,
    extraChromeHeight,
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
  let shortSide = Math.max(80, Math.min(estWidth, rawListHeight + extraChromeHeight + 24));
  for (let i = 0; i < 3; i++) {
    const r = cornerRadius(shortSide, 0, density);
    const pad = concentricShellPadding(r, itemRadius, 1);
    const chrome = extraChromeHeight + pad * 2 + 2;
    const availList = Math.max(0, maxAvailableHeight - chrome);
    const clampedList = Math.min(rawListHeight, listMaxCssPx, availList);
    shortSide = Math.min(estWidth, Math.min(maxAvailableHeight, clampedList + chrome));
  }
  return Math.max(40, Math.round(shortSide));
}

interface SelectedChipProps {
  label: string;
  chipHeight: number;
  disabled: boolean;
  dense: boolean;
  onRemove: () => void;
}

function SelectedChip({
  label,
  chipHeight,
  disabled,
  dense,
  onRemove,
}: SelectedChipProps) {
  const { density } = useMonolith();
  const chipRadius = useConcentricRadius(chipHeight, 0);
  const removeBtnSize = dense ? 20 : 24;
  const chipPadV = Math.max(0, (chipHeight - 2 - removeBtnSize) / 2);
  const chipPadX = inlineInteriorPadding(chipRadius);
  const chipPad = Math.min(chipPadV, chipPadX);
  const removeBtnRadius = Math.min(
    cornerRadius(removeBtnSize, 0, density),
    Math.max(0, chipRadius - 1 - GAMMA * chipPad),
  );

  return (
    <span
      data-slot="multi-select-chip"
      style={withRadiusStyle(chipRadius, {
        '--ms-chip-h': `${chipHeight}px`,
        ...interiorPaddingStyle(chipRadius),
      } as CSSProperties)}
      className={cn(
        'monolith-shape inline-flex max-w-full items-center gap-[var(--space-inline)]',
        'h-[var(--ms-chip-h)] pointer-coarse:h-[var(--touch-min)]',
        'border border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--ink-primary)]',
        controlType[density].primary,
        'leading-tight',
      )}
    >
      <span className="max-w-[20ch] truncate" title={label}>
        {label}
      </span>
      {!disabled && (
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove ${label}`}
          style={withRadiusStyle(removeBtnRadius)}
          className={withHitArea(
            'monolith-shape monolith-focusable inline-flex shrink-0 items-center justify-center',
            'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
            'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] cursor-pointer',
            dense ? 'size-5' : 'size-6',
            'pointer-coarse:size-[var(--touch-min)]',
          )}
        >
          <X size={12} aria-hidden="true" />
        </button>
      )}
    </span>
  );
}

export function MultiSelect({
  ref,
  id,
  name,
  options,
  value,
  defaultValue = [],
  onValueChange,
  placeholder = 'Select options...',
  emptyMessage = 'No matching options',
  searchable = false,
  searchPlaceholder = 'Search...',
  maxDisplayedTags,
  size = 'md',
  disabled = false,
  invalid = false,
  ariaLabel,
  'aria-describedby': ariaDescribedBy,
  className,
  style,
}: MultiSelectProps) {
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  const { invalid: fieldInvalid, disabled: fieldDisabled, name: fieldName } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const resolvedName = name ?? fieldName;
  const { open: insideModal } = useModalLayerState();
  const isDense = density === 'dense';
  const listboxId = useId();

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const popupElRef = useRef<HTMLDivElement>(null);
  const sizeFrameRef = useRef<HTMLDivElement | null>(null);
  const didInitHeightRef = useRef(false);
  const listContentRef = useRef<HTMLUListElement | null>(null);
  const optionRefs = useRef<Array<HTMLLIElement | null>>([]);
  const { dir: portalDir } = useLocalDirection(undefined, containerRef);

  const assignTriggerRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerRef.current = node;
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLButtonElement | null }).current = node;
      }
    },
    [ref],
  );

  const isControlled = value !== undefined;
  const [internalValues, setInternalValues] = useState<string[]>(defaultValue);
  const selectedValues = isControlled ? value : internalValues;
  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [popupPos, setPopupPos] = useState<PopupPosition | null>(null);
  const isOpen = !isDisabled && open;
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

  const filteredOptions = useMemo(
    () => (searchable && searchQuery.trim() ? filterComboboxOptions(options, searchQuery) : [...options]),
    [options, searchable, searchQuery],
  );

  const selectedOptions = useMemo(() => {
    const byValue = new Map(options.map((opt) => [opt.value, opt]));
    return selectedValues
      .map((val) => byValue.get(val))
      .filter((opt): opt is ComboboxOption => opt !== undefined);
  }, [options, selectedValues]);

  const findFirstEnabledIndex = useCallback((list: readonly ComboboxOption[]): number => {
    return list.findIndex((opt) => !opt.disabled);
  }, []);

  const findLastEnabledIndex = useCallback((list: readonly ComboboxOption[]): number => {
    for (let i = list.length - 1; i >= 0; i--) {
      if (!list[i]?.disabled) return i;
    }
    return -1;
  }, []);

  const commitValues = useCallback(
    (next: string[]) => {
      if (!isControlled) {
        setInternalValues(next);
      }
      onValueChange?.(next);
    },
    [isControlled, onValueChange],
  );

  const toggleValue = useCallback(
    (optionValue: string) => {
      if (isDisabled) return;
      const next = selectedSet.has(optionValue)
        ? selectedValues.filter((val) => val !== optionValue)
        : [...selectedValues, optionValue];
      commitValues(next);
    },
    [commitValues, isDisabled, selectedSet, selectedValues],
  );

  const removeValue = useCallback(
    (optionValue: string, removedChipIndex?: number) => {
      if (isDisabled) return;
      const container = containerRef.current;
      const allRemoveBtns = container
        ? Array.from(
            container.querySelectorAll<HTMLButtonElement>('[data-slot="multi-select-chip"] button'),
          )
        : [];
      const survivingBtns =
        removedChipIndex !== undefined
          ? allRemoveBtns.filter((_, idx) => idx !== removedChipIndex)
          : allRemoveBtns.filter((btn) => btn !== document.activeElement);
      const targetIdx =
        survivingBtns.length > 0
          ? Math.min(removedChipIndex ?? 0, survivingBtns.length - 1)
          : -1;
      const immediateTarget = targetIdx >= 0 ? survivingBtns[targetIdx] : null;
      if (immediateTarget) {
        immediateTarget.focus({ preventScroll: true });
      }
      commitValues(selectedValues.filter((val) => val !== optionValue));
      const restore = () => {
        const root = containerRef.current;
        if (!root) return;
        const active = document.activeElement;
        if (active && active !== document.body && root.contains(active)) return;
        const remainingRemoveBtns = Array.from(
          root.querySelectorAll<HTMLButtonElement>('[data-slot="multi-select-chip"] button'),
        );
        if (remainingRemoveBtns.length > 0 && removedChipIndex !== undefined) {
          const idx = Math.min(removedChipIndex, remainingRemoveBtns.length - 1);
          remainingRemoveBtns[idx]?.focus({ preventScroll: true });
        } else {
          triggerRef.current?.focus({ preventScroll: true });
        }
      };
      queueMicrotask(restore);
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(restore);
      }
    },
    [commitValues, isDisabled, selectedValues],
  );

  const hasDescriptions = options.some((opt) => Boolean(opt.description));
  const itemHeight = hasDescriptions
    ? isDense
      ? 46
      : 52
    : ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const searchInputHeight = CONTROL_HEIGHTS[density].sm;
  const extraSearchHeight = searchable ? searchInputHeight + (isDense ? 4 : 6) : 0;

  const computePopupPosition = useCallback((): PopupPosition | null => {
    if (typeof window === 'undefined') return null;
    const container = containerRef.current;
    if (!container) return null;
    const triggerRect = container.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const estRowsHeight =
      (filteredOptions.length > 0
        ? filteredOptions.length * itemHeight + Math.max(0, filteredOptions.length - 1) * 2
        : 72) +
      extraSearchHeight +
      32;
    const popupHeight = popupElRef.current?.scrollHeight ?? estRowsHeight;
    const spaceBelow = vh - triggerRect.bottom - clearance;
    const spaceAbove = triggerRect.top - clearance;
    const neededHeight = Math.min(280, popupHeight || 220);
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
  }, [clearance, extraSearchHeight, filteredOptions.length, itemHeight, portalDir]);

  const closePopup = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPopupPos(null);
    didInitHeightRef.current = false;
    setSearchQuery('');
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const openPopup = useCallback(() => {
    if (isDisabled) return;
    setPopupPos(computePopupPosition());
    setOpen(true);
    setHighlightedIndex(findFirstEnabledIndex(options));
  }, [computePopupPosition, isDisabled, findFirstEnabledIndex, options]);

  const moveHighlight = useCallback(
    (step: 1 | -1) => {
      if (filteredOptions.length === 0) return;
      setHighlightedIndex((current) => {
        let next = current;
        if (next < 0 || next >= filteredOptions.length) {
          next = step === 1 ? -1 : 0;
        }
        for (let i = 0; i < filteredOptions.length; i++) {
          next = (next + step + filteredOptions.length) % filteredOptions.length;
          if (!filteredOptions[next]?.disabled) {
            return next;
          }
        }
        return -1;
      });
    },
    [filteredOptions],
  );

  const activeHighlightedIndex =
    highlightedIndex >= 0 &&
    highlightedIndex < filteredOptions.length &&
    !filteredOptions[highlightedIndex]?.disabled
      ? highlightedIndex
      : findFirstEnabledIndex(filteredOptions);

  const activeOption =
    isOpen && activeHighlightedIndex >= 0
      ? filteredOptions[activeHighlightedIndex]
      : undefined;
  const activeDescendantId = activeOption
    ? `${listboxId}-opt-${activeHighlightedIndex}`
    : undefined;

  useEffect(() => {
    if (!isOpen || !searchable || typeof window === 'undefined') {
      return;
    }
    const rafId = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, searchable]);

  useEffect(() => {
    if (isOpen && activeHighlightedIndex >= 0) {
      optionRefs.current[activeHighlightedIndex]?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [isOpen, activeHighlightedIndex]);

  const handleBoundaryBlur = useCallback(
    (event: FocusEvent<HTMLDivElement>) => {
      if (!isOpen) return;
      const related = event.relatedTarget as Node | null;
      const inContainer = Boolean(containerRef.current?.contains(related));
      const inPopup = Boolean(popupElRef.current?.contains(related));
      if (!inContainer && !inPopup) {
        closePopup(false);
      }
    },
    [isOpen, closePopup],
  );

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideMouseDown(event: MouseEvent) {
      const target = event.target as Node | null;
      const inContainer = Boolean(containerRef.current?.contains(target));
      const inPopup = Boolean(popupElRef.current?.contains(target));
      if (!inContainer && !inPopup) {
        closePopup(false);
      }
    }

    function handleDocumentKeyDown(event: globalThis.KeyboardEvent) {
      const target = event.target as Node | null;
      const inContainer = Boolean(containerRef.current?.contains(target));
      const inPopup = Boolean(popupElRef.current?.contains(target));

      if (event.key === 'Escape') {
        const shouldClose =
          inContainer || inPopup || target === document.body || target === document.documentElement;
        if (shouldClose) {
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation?.();
          closePopup(true);
        }
        return;
      }

      // Only handle option navigation and Enter selection when focus sits on the trigger,
      // the popup search input, or inside the popup itself (never on chip Remove buttons
      // or unrelated controls elsewhere on the page).
      const isControlTarget =
        target === triggerRef.current || target === searchInputRef.current || inPopup;
      if (!isControlTarget) {
        return;
      }

      switch (event.key) {
        case 'ArrowDown':
          event.preventDefault();
          moveHighlight(1);
          break;
        case 'ArrowUp':
          event.preventDefault();
          moveHighlight(-1);
          break;
        case 'Home':
          if (target !== searchInputRef.current) {
            event.preventDefault();
            setHighlightedIndex(findFirstEnabledIndex(filteredOptions));
          }
          break;
        case 'End':
          if (target !== searchInputRef.current) {
            event.preventDefault();
            setHighlightedIndex(findLastEnabledIndex(filteredOptions));
          }
          break;
        case 'Enter': {
          const candidate =
            activeHighlightedIndex >= 0 ? filteredOptions[activeHighlightedIndex] : undefined;
          if (candidate && !candidate.disabled) {
            event.preventDefault();
            toggleValue(candidate.value);
          }
          break;
        }
        default:
          break;
      }
    }

    const containerEl = containerRef.current;
    const popupEl = popupElRef.current;
    const handleLocalEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
        closePopup(true);
      }
    };

    document.addEventListener('mousedown', handleOutsideMouseDown);
    document.addEventListener('keydown', handleDocumentKeyDown);
    containerEl?.addEventListener('keydown', handleLocalEscape);
    popupEl?.addEventListener('keydown', handleLocalEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideMouseDown);
      document.removeEventListener('keydown', handleDocumentKeyDown);
      containerEl?.removeEventListener('keydown', handleLocalEscape);
      popupEl?.removeEventListener('keydown', handleLocalEscape);
    };
  }, [
    activeHighlightedIndex,
    closePopup,
    filteredOptions,
    findFirstEnabledIndex,
    findLastEnabledIndex,
    isOpen,
    moveHighlight,
    toggleValue,
  ]);

  const updatePopupPosition = useCallback(() => {
    const next = computePopupPosition();
    if (next) setPopupPos(next);
  }, [computePopupPosition]);

  const schedulePopupPosition = useRafSchedule(updatePopupPosition);
  useIsoLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      didInitHeightRef.current = false;
      return;
    }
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
  }, [isOpen, filteredOptions.length, selectedValues.length, updatePopupPosition, schedulePopupPosition]);

  useResizeSubscription(updatePopupPosition, {
    targets: [popupElRef],
    enabled: isOpen,
    deps: [filteredOptions.length, portalDir],
  });

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled) return;
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      openPopup();
    }
  };

  const containerMinHeight = getControlHeight(size, density);
  const chipHeight = isDense
    ? CONTROL_HEIGHTS.dense.sm
    : CONTROL_HEIGHTS.editorial.chip;
  const chipRadius = cornerRadius(chipHeight, 0, density);
  const {
    measureRef: shellMeasureRef,
    radius: outerRadius,
    shortSide: shellShortSide,
  } = useMeasuredRadius<HTMLDivElement>(null, containerMinHeight, 0);
  const containerPad = Math.max(
    stripShellPadding(chipHeight, density, 1),
    concentricShellPadding(outerRadius, chipRadius, 1),
  );
  // Match uniform shell padding to vertical centering so straight-wall and top/bottom gaps agree
  // on single-row controls (e.g. 6.5px for a 30px chip inside a 45px editorial bordered shell).
  const effectiveShellPad = Math.max(
    containerPad,
    Math.max(0, (containerMinHeight - 2 - chipHeight) / 2),
  );

  const estPopupShortSide = useMemo(
    () =>
      estimateListPopupShortSide({
        triggerWidth: popupPos?.minWidth ?? (isDense ? 220 : 260),
        optionCount: filteredOptions.length,
        itemHeight,
        itemRadius,
        density,
        maxAvailableHeight: popupPos?.maxHeight ?? 360,
        extraChromeHeight: extraSearchHeight,
      }),
    [density, extraSearchHeight, filteredOptions.length, isDense, itemHeight, itemRadius, popupPos?.maxHeight, popupPos?.minWidth],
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
  const nestedItemR = innerCornerRadius(popupShortSide, popupPad, density, 1);
  const computedItemRadius = nestedItemR > 0 ? Math.min(itemRadius, nestedItemR) : itemRadius;
  const searchInputRadius = Math.min(
    cornerRadius(searchInputHeight, 0, density),
    computedItemRadius,
  );
  const iconSize = isDense ? 12 : 15;
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();

  const chromeHeight = extraSearchHeight + popupPad * 2 + 2;
  const availListHeight = popupPos
    ? Math.max(0, popupPos.maxHeight - chromeHeight)
    : undefined;
  const listMaxHeightCss =
    availListHeight !== undefined
      ? `min(var(--panel-list-max), ${availListHeight}px)`
      : 'var(--panel-list-max)';

  const syncHeight = useCallback(() => {
    const frameEl = sizeFrameRef.current;
    const listEl = listContentRef.current;
    if (!frameEl || !listEl) return;
    const naturalHeight = Math.ceil(listEl.getBoundingClientRect().height);
    const computedMax = parseFloat(getComputedStyle(frameEl).maxHeight);
    const clamped =
      Number.isFinite(computedMax) && computedMax > 0
        ? Math.min(naturalHeight, computedMax)
        : naturalHeight;
    if (!didInitHeightRef.current) {
      didInitHeightRef.current = true;
      frameEl.style.transition = 'none';
      frameEl.style.height = `${clamped}px`;
      void frameEl.offsetHeight;
      frameEl.style.transition = '';
      return;
    }
    frameEl.style.height = `${clamped}px`;
  }, []);

  useIsoLayoutEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      didInitHeightRef.current = false;
    }
  }, [isOpen]);

  useResizeSubscription(syncHeight, {
    targets: [listContentRef],
    enabled: isOpen,
    deps: [listMaxHeightCss, density],
  });

  const displayedOptions =
    maxDisplayedTags !== undefined && maxDisplayedTags >= 0
      ? selectedOptions.slice(0, maxDisplayedTags)
      : selectedOptions;
  const overflowCount = selectedOptions.length - displayedOptions.length;
  const summaryText =
    selectedOptions.length === 0
      ? placeholder
      : `${selectedOptions.length} selected`;
  const nestedShellInnerR = innerCornerRadius(shellShortSide, effectiveShellPad, density, 1);
  const triggerRadius =
    nestedShellInnerR > 0
      ? Math.min(cornerRadius(chipHeight, 0, density), nestedShellInnerR)
      : cornerRadius(chipHeight, 0, density);

  return (
    <div
      data-slot="multi-select"
      data-invalid={isInvalid ? '' : undefined}
      data-disabled={isDisabled ? 'true' : undefined}
      data-size={size}
      data-density={density}
      ref={containerRef}
      onBlur={handleBoundaryBlur}
      className={cn('relative w-full', className)}
      style={style}
    >
      {resolvedName ? (
        <input
          type="hidden"
          name={resolvedName}
          disabled={isDisabled}
          value={selectedValues.join(',')}
        />
      ) : null}

      <div
        ref={shellMeasureRef}
        data-invalid={isInvalid ? '' : undefined}
        style={withRadiusStyle(outerRadius, {
          minHeight: `${containerMinHeight}px`,
          padding: `${effectiveShellPad}px`,
        })}
        className={cn(
          'monolith-shape flex w-full items-center',
          isDense ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-micro)]',
          'border bg-[var(--surface-2)] text-[var(--ink-primary)]',
          'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] has-[:focus-visible]:[transition:none]',
          isInvalid
            ? 'border-[var(--status-danger-border)] [transition:none]'
            : isOpen
              ? 'border-[var(--accent-focus)] [transition:none]'
              : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] has-[:focus-visible]:border-[var(--accent-focus)] has-[[aria-invalid=true]]:border-[var(--status-danger-border)] has-[[data-invalid]]:border-[var(--status-danger-border)] has-[[aria-invalid=true]]:[transition:none] has-[[data-invalid]]:[transition:none]',
          'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)] has-[:focus-visible]:outline-[var(--accent-focus)] data-[invalid]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[aria-invalid=true]]:has-[:focus-visible]:outline-[var(--status-danger-ink)] has-[[data-invalid]]:has-[:focus-visible]:outline-[var(--status-danger-ink)]',
          isDisabled && 'opacity-[var(--disabled-opacity)] cursor-not-allowed',
        )}
      >
        {selectedOptions.length > 0 ? (
          <div
            data-slot="multi-select-chips"
            className={cn(
              'flex min-w-0 flex-1 flex-wrap items-center',
              isDense ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-micro)]',
            )}
          >
            <ConcentricProvider
              outerShortSide={shellShortSide}
              accumulatedPadding={effectiveShellPad}
              borderWidth={1}
            >
              {displayedOptions.map((opt, chipIdx) => (
                <SelectedChip
                  key={opt.value}
                  label={opt.label}
                  chipHeight={chipHeight}
                  disabled={isDisabled}
                  dense={isDense}
                  onRemove={() => removeValue(opt.value, chipIdx)}
                />
              ))}

              {overflowCount > 0 && (
                <span
                  data-slot="multi-select-overflow"
                  style={withRadiusStyle(triggerRadius, {
                    '--ms-chip-h': `${chipHeight}px`,
                    ...interiorPaddingStyle(triggerRadius),
                  } as CSSProperties)}
                  className={cn(
                    'monolith-shape inline-flex items-center border border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--ink-secondary)] tabular-nums',
                    'h-[var(--ms-chip-h)] pointer-coarse:h-[var(--touch-min)]',
                    controlType[density].secondary,
                    'leading-tight',
                  )}
                >
                  +{overflowCount}
                </span>
              )}
            </ConcentricProvider>
          </div>
        ) : null}

        <BaseField.Control
          {...(id !== undefined ? { id } : {})}
          disabled={isDisabled}
          aria-invalid={isInvalid || undefined}
          data-invalid={isInvalid ? '' : undefined}
          aria-describedby={ariaDescribedBy}
          render={
            <button
              ref={assignTriggerRef}
              type="button"
              name={undefined}
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              aria-controls={isOpen ? listboxId : undefined}
              aria-activedescendant={!searchable ? activeDescendantId : undefined}
              aria-label={ariaLabel ? `${ariaLabel}: ${summaryText}` : undefined}
              onClick={() => {
                if (isDisabled) return;
                if (isOpen) {
                  closePopup(false);
                } else {
                  openPopup();
                }
              }}
              onKeyDown={handleTriggerKeyDown}
              style={withRadiusStyle(triggerRadius, {
                '--ms-trigger-s': `${chipHeight}px`,
                ...(selectedOptions.length === 0 ? interiorPaddingStyle(triggerRadius) : {}),
              } as CSSProperties)}
              className={withHitArea(
                'monolith-shape monolith-focusable flex items-center bg-transparent text-start outline-none',
                selectedOptions.length === 0
                  ? 'min-w-[min(100%,4rem)] flex-1 justify-between gap-[var(--space-tight)] min-h-[var(--ms-trigger-s)] pointer-coarse:min-h-[var(--touch-min)]'
                  : 'shrink-0 justify-center size-[var(--ms-trigger-s)] pointer-coarse:size-[var(--touch-min)]',
                'cursor-pointer disabled:cursor-not-allowed',
                getControlFontSize(size, density),
                'leading-tight',
              )}
            >
              <span
                className={cn(
                  'truncate',
                  selectedOptions.length === 0 ? 'text-[var(--ink-muted)]' : 'sr-only',
                )}
              >
                {summaryText}
              </span>
              <ChevronDown
                size={iconSize}
                strokeWidth={2}
                aria-hidden="true"
                className={cn(
                  'shrink-0 text-[var(--ink-muted)] transition-transform duration-[var(--dur-micro)] ease-[var(--ease-c2)]',
                  selectedOptions.length === 0 && 'ms-auto',
                  isOpen && 'rotate-180',
                )}
              />
            </button>
          }
        />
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
                    data-slot="multi-select-content"
                    data-monolith-portal=""
                    data-placement={popupPos?.placement ?? 'bottom'}
                    data-starting-style={!prefersReducedMotion && !hasSettledFrame ? '' : undefined}
                    ref={popupMeasureRef}
                    onBlur={handleBoundaryBlur}
                    style={withRadiusStyle(popupRadius, {
                      position: 'fixed',
                      left: `${popupPos?.left ?? 0}px`,
                      ...(popupPos?.placement === 'top'
                        ? { bottom: `${popupPos.bottom ?? 8}px` }
                        : { top: `${popupPos?.top ?? 0}px` }),
                      minWidth: `${popupPos?.minWidth ?? 0}px`,
                      maxWidth: 'calc(100vw - 2 * max(8px, var(--space-tight)))',
                      maxHeight: popupPos ? `${popupPos.maxHeight}px` : undefined,
                      zIndex: zLayer('modal', insideModal),
                      paddingBlock: `${popupPad}px`,
                    })}
                    className={cn(
                      'monolith-shape [--glass-elevation:var(--shadow-2)] z-[var(--z-modal)]',
                      surfaceClass,
                      'flex flex-col gap-[var(--space-micro)] overflow-hidden',
                      'monolith-popup-motion',
                    )}
                  >
                    {searchable && (
                      <div
                        className="relative flex shrink-0 items-center"
                        style={{ paddingInline: `${popupPad}px` }}
                      >
                        <Search
                          size={iconSize}
                          strokeWidth={2}
                          aria-hidden="true"
                          style={{ insetInlineStart: `calc(${popupPad}px + var(--space-tight))` }}
                          className="pointer-events-none absolute text-[var(--ink-muted)]"
                        />
                        <input
                          ref={searchInputRef}
                          type="search"
                          role="combobox"
                          aria-expanded={isOpen}
                          aria-controls={listboxId}
                          aria-autocomplete="list"
                          aria-activedescendant={activeDescendantId}
                          value={searchQuery}
                          onChange={(event) => {
                            const nextQuery = event.target.value;
                            setSearchQuery(nextQuery);
                            const nextFiltered = nextQuery.trim()
                              ? filterComboboxOptions(options, nextQuery)
                              : options;
                            setHighlightedIndex(findFirstEnabledIndex(nextFiltered));
                          }}
                          placeholder={searchPlaceholder}
                          aria-label={searchPlaceholder}
                          style={withRadiusStyle(searchInputRadius, {
                            '--ms-search-h': `${searchInputHeight}px`,
                            paddingInlineStart: INDICATOR_COLUMN_INSET,
                            paddingInlineEnd: `${Math.max(8, Math.round(searchInputRadius))}px`,
                          } as CSSProperties)}
                          className={cn(
                            'monolith-shape monolith-focusable w-full border border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-visible:border-[var(--accent-focus)] transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] focus-visible:[transition:none] bg-[var(--surface-1)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]',
                            'min-h-[var(--ms-search-h)] pointer-coarse:min-h-[var(--touch-min)]',
                            controlType[density].primary,
                            'leading-tight',
                          )}
                        />
                      </div>
                    )}

                    <div
                      ref={sizeFrameRef}
                      data-slot="multi-select-size-frame"
                      style={{ maxHeight: listMaxHeightCss }}
                      className="flex min-h-0 flex-col overflow-hidden transition-[height] duration-[var(--dur-sm)] ease-[var(--ease-n3)] motion-reduce:transition-none"
                    >
                      <ScrollArea
                        flush
                        viewportTabIndex={-1}
                        cornerInset={Math.max(4, Math.ceil(popupPad))}
                        trackEdgeOffset={Math.max(SCROLLBAR_MIN_EDGE, Math.floor((popupPad - SCROLLBAR_TRACK_PX) / 2))}
                        className="min-h-0 flex-1 w-full"
                        viewportStyle={{ paddingInline: `${popupPad}px` }}
                        contentClassName="w-full min-w-0"
                        contentStyle={{ minWidth: '100%', maxWidth: '100%' }}
                      >
                        <ul
                          ref={listContentRef}
                          id={listboxId}
                          role="listbox"
                          aria-multiselectable="true"
                          aria-label={ariaLabel}
                          className="m-0 flex w-full min-w-0 list-none flex-col gap-[var(--space-hairline)] p-0"
                        >
                          {filteredOptions.length === 0 ? (
                            <li
                              role="presentation"
                              style={flowingTextStyle(controlType[density].secondaryPx)}
                              className={cn(
                                controlType[density].secondary,
                                'select-none text-center text-[var(--ink-secondary)]',
                                isDense
                                  ? 'px-[var(--space-tight)] py-[var(--space-sibling)]'
                                  : 'px-[var(--space-sibling)] py-[var(--space-loose)]',
                              )}
                            >
                              {emptyMessage}
                            </li>
                          ) : (
                            filteredOptions.map((option, index) => {
                              const isSelected = selectedSet.has(option.value);
                              const isHighlighted = index === activeHighlightedIndex;
                              return (
                                // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- keyboard navigation and Enter selection are handled via the active popup keydown controller
                                <li
                                  key={option.value}
                                  id={`${listboxId}-opt-${index}`}
                                  ref={(el) => {
                                    optionRefs.current[index] = el;
                                  }}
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
                                  onClick={() => {
                                    if (!option.disabled) {
                                      toggleValue(option.value);
                                    }
                                  }}
                                  style={withRadiusStyle(computedItemRadius, {
                                    '--ms-item-h': `${itemHeight}px`,
                                    ...interiorPaddingStyle(computedItemRadius),
                                  } as CSSProperties)}
                                  className={cn(
                                    'monolith-shape monolith-focus-directional flex w-full min-w-0 items-center justify-between gap-[var(--space-tight)] select-none',
                                    'min-h-[var(--ms-item-h)] pointer-coarse:min-h-[var(--touch-min)]',
                                    'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)]',
                                    isHighlighted && 'text-[var(--ink-primary)]',
                                    isSelected && 'font-medium text-[var(--ink-primary)]',
                                    option.disabled
                                      ? 'cursor-not-allowed opacity-[var(--disabled-opacity)]'
                                      : 'cursor-pointer',
                                    controlType[density].primary,
                                    'leading-tight',
                                  )}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="truncate">{option.label}</div>
                                    {option.description ? (
                                      <div
                                        className={cn(
                                          controlType[density].secondary,
                                          'truncate font-normal text-[var(--ink-secondary)]',
                                        )}
                                      >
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
