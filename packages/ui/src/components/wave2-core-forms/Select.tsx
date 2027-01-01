import { controlType } from '../../utils/typography.ts';
import { Children, Fragment, createContext, isValidElement, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Select as BaseSelect } from '@base-ui/react/select';
import type {
  SelectGroupLabelProps as BaseSelectGroupLabelProps,
  SelectGroupProps as BaseSelectGroupProps,
  SelectItemProps as BaseSelectItemProps,
  SelectPopupProps as BaseSelectPopupProps,
  SelectRootProps as BaseSelectRootProps,
  SelectSeparatorProps as BaseSelectSeparatorProps,
  SelectTriggerProps as BaseSelectTriggerProps,
  SelectValueProps as BaseSelectValueProps,
} from '@base-ui/react/select';
import { Check, ChevronDown } from 'lucide-react';
import { ROW_HEIGHTS, concentricShellPadding, cornerRadius } from '@mozole/monolith-core';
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
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { useResizeSubscription } from '../../utils/resize-subscription.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { mergeRadiusStyle, useModalLayerState, usePopupClearancePx, zLayer } from '../wave5-overlays/helpers.ts';
import { SCROLLBAR_MIN_EDGE, SCROLLBAR_TRACK_PX, ScrollArea } from '../wave6-data-feedback/ScrollArea.tsx';
import { useFieldScope } from './Field.tsx';
import {
  getControlFontSize,
  getControlHeight,
  getControlPaddingX,
} from './form-utils.ts';
import type { ControlSize } from './form-utils.ts';

interface SelectAnchorContextValue {
  anchorWidth: number;
  setAnchorWidth: (width: number) => void;
  popupMounted: boolean;
}

const SelectAnchorContext = createContext<SelectAnchorContextValue | null>(null);

export type SelectProps<
  Value = string,
  Multiple extends boolean | undefined = false,
> = BaseSelectRootProps<Value, Multiple>;

/**
 * Single- or multi-choice select control (`SelectTrigger` + `SelectContent` + `SelectItem`).
 * `SelectContent` bundles `Portal` and `Positioner` internally — do not wrap it manually.
 *
 * @example
 * ```tsx
 * const items = [
 *   { value: 'editorial', label: 'Editorial' },
 *   { value: 'dense', label: 'Dense' },
 * ];
 *
 * <Select defaultValue="editorial" items={items}>
 *   <SelectTrigger>
 *     <SelectValue />
 *   </SelectTrigger>
 *   <SelectContent>
 *     {items.map((item) => (
 *       <SelectItem key={item.value} value={item.value}>
 *         {item.label}
 *       </SelectItem>
 *     ))}
 *   </SelectContent>
 * </Select>
 * ```
 */
export function Select<
  Value = string,
  Multiple extends boolean | undefined = false,
>({
  modal = false,
  open,
  defaultOpen = false,
  onOpenChange,
  onOpenChangeComplete,
  ...props
}: SelectProps<Value, Multiple>) {
  const [anchorWidth, setAnchorWidth] = useState(0);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(Boolean(defaultOpen));
  const isOpen = open !== undefined ? Boolean(open) : uncontrolledOpen;
  const [isMounted, setIsMounted] = useState(isOpen);
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setIsMounted(true);
    }
  }
  const popupMounted = isOpen || isMounted;

  const handleOpenChange: NonNullable<SelectProps<Value, Multiple>['onOpenChange']> = (
    nextOpen,
    eventDetails,
  ) => {
    onOpenChange?.(nextOpen, eventDetails);
    if (eventDetails.isCanceled) {
      return;
    }
    if (open === undefined) {
      setUncontrolledOpen(nextOpen);
    }
    if (nextOpen) {
      setIsMounted(true);
    }
  };

  const handleOpenChangeComplete: NonNullable<
    SelectProps<Value, Multiple>['onOpenChangeComplete']
  > = (nextOpen) => {
    if (!nextOpen) {
      setIsMounted(false);
    }
    onOpenChangeComplete?.(nextOpen);
  };

  const anchorContextValue = useMemo(
    () => ({ anchorWidth, setAnchorWidth, popupMounted }),
    [anchorWidth, popupMounted],
  );

  return (
    <SelectAnchorContext.Provider value={anchorContextValue}>
      <BaseSelect.Root
        modal={modal}
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={handleOpenChange}
        onOpenChangeComplete={handleOpenChangeComplete}
        {...props}
      />
    </SelectAnchorContext.Provider>
  );
}

export interface SelectTriggerProps
  extends Omit<BaseSelectTriggerProps, 'className'> {
  size?: ControlSize;
  invalid?: boolean;
  className?: string;
}

export function SelectTrigger({
  size = 'md',
  invalid = false,
  className,
  style,
  children,
  ref,
  onPointerDown,
  onKeyDown,
  ...props
}: SelectTriggerProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid, labelId: fieldLabelId } = useFieldScope();
  const hasExplicitLabel =
    props['aria-label'] !== undefined || props['aria-labelledby'] !== undefined;
  const resolvedAriaLabelledBy = hasExplicitLabel
    ? props['aria-labelledby']
    : (fieldLabelId ?? undefined);
  const anchorCtx = useContext(SelectAnchorContext);
  const triggerElRef = useRef<HTMLElement | null>(null);
  const setAnchorWidth = anchorCtx?.setAnchorWidth;

  const syncAnchorWidth = useCallback(() => {
    const el = triggerElRef.current;
    if (!el || !setAnchorWidth) return;
    const width = Math.round(el.getBoundingClientRect().width);
    if (width > 0) {
      setAnchorWidth(width);
    }
  }, [setAnchorWidth]);

  useResizeSubscription(syncAnchorWidth, {
    targets: [triggerElRef],
    enabled: Boolean(setAnchorWidth),
    deps: [setAnchorWidth, syncAnchorWidth],
  });

  const assignRef = useCallback(
    (node: HTMLElement | null) => {
      triggerElRef.current = node;
      if (typeof ref === 'function') {
        ref(node as never);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLElement | null }).current = node;
      }
    },
    [ref],
  );

  const isInvalid = Boolean(invalid || fieldInvalid);
  const height = getControlHeight(size, density);
  const paddingX = getControlPaddingX(size, density);
  const radius = useConcentricRadius(height);
  const iconSize = density === 'dense' ? 12 : 15;

  return (
    <BaseSelect.Trigger
      ref={assignRef}
      data-slot="select-trigger"
      aria-invalid={isInvalid || undefined}
      data-invalid={isInvalid ? '' : undefined}
      data-size={size}
      data-density={density}
      onPointerDown={(event) => {
        syncAnchorWidth();
        onPointerDown?.(event);
      }}
      onKeyDown={(event) => {
        syncAnchorWidth();
        onKeyDown?.(event);
      }}
      style={mergeRadiusStyle(
        radius,
        style,
        {
          '--sel-h': `${height}px`,
          paddingInlineStart: `${paddingX}px`,
          paddingInlineEnd: `${paddingX}px`,
        } as CSSProperties,
      )}
      className={cn(
        'monolith-shape monolith-focusable group inline-flex w-full items-center justify-between gap-[var(--space-tight)] min-h-[var(--sel-h)] pointer-coarse:min-h-[max(var(--sel-h),var(--touch-min))]',
        'bg-[var(--surface-2)] text-[var(--ink-primary)]',
        'border transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)] focus-visible:[transition:none] data-[popup-open]:[transition:none] aria-[expanded=true]:[transition:none]',
        isInvalid
          ? 'border-[var(--status-danger-border)] focus-visible:border-[var(--status-danger-border)] [transition:none]'
          : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-visible:border-[var(--accent-focus)] data-[popup-open]:border-[var(--accent-focus)] aria-[expanded=true]:border-[var(--accent-focus)] data-[invalid]:border-[var(--status-danger-border)] data-[invalid]:[transition:none] aria-[invalid=true]:border-[var(--status-danger-border)] aria-[invalid=true]:[transition:none]',
        'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed data-[disabled]:shadow-none',
        'cursor-pointer select-none',
        getControlFontSize(size, density),
        'leading-tight',
        className,
      )}
      {...props}
      {...(resolvedAriaLabelledBy !== undefined ? { 'aria-labelledby': resolvedAriaLabelledBy } : undefined)}
    >
      <span className="min-w-0 truncate">{children}</span>
      <BaseSelect.Icon className="shrink-0 text-[var(--ink-muted)] transition-transform duration-[var(--dur-micro)] [transition-timing-function:var(--ease-c2)] data-[popup-open]:rotate-180">
        <ChevronDown size={iconSize} strokeWidth={2} aria-hidden="true" />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
}

export interface SelectValueProps extends Omit<BaseSelectValueProps, 'className'> {
  className?: string;
}

export function SelectValue({ className, ...props }: SelectValueProps) {
  return (
    <BaseSelect.Value
      data-slot="select-value"
      className={cn('data-[placeholder]:text-[var(--ink-muted)]', className)}
      {...props}
    />
  );
}

function countSelectItems(children: ReactNode): number {
  let count = 0;
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === Fragment || child.type === SelectGroup) {
      count += countSelectItems((child.props as { children?: ReactNode }).children);
      return;
    }
    if (child.type === SelectItem) {
      count += 1;
    }
  });
  return count;
}

function estimateSelectPopupShortSide(
  itemCount: number,
  density: 'editorial' | 'dense',
  anchorWidth = 0,
): number {
  const itemHeight = ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const rowGap = density === 'dense' ? 1.5 : 2;
  const listMaxCssPx = 9 * itemHeight;
  const rawListHeight =
    itemCount > 0
      ? itemCount * itemHeight + Math.max(0, itemCount - 1) * rowGap
      : itemHeight * 2;
  const estWidth = Math.max(anchorWidth, density === 'dense' ? 180 : 240);
  let shortSide = Math.max(72, Math.min(estWidth, rawListHeight + 24));
  for (let i = 0; i < 4; i++) {
    const r = cornerRadius(shortSide, 0, density);
    const pad = concentricShellPadding(r, itemRadius, 1);
    const clampedList = Math.min(rawListHeight, listMaxCssPx);
    shortSide = Math.min(estWidth, clampedList + pad * 2 + 2);
  }
  return Math.max(64, Math.round(shortSide));
}

interface SelectPopupShellProps extends Omit<SelectContentProps, 'side' | 'align' | 'sideOffset' | 'alignItemWithTrigger'> {
  anchorWidth: number;
  estShortSide: number;
  itemRadius: number;
  popupMounted: boolean;
}

function SelectPopupShell({
  anchorWidth,
  estShortSide,
  itemRadius,
  popupMounted,
  ref,
  className,
  style,
  children,
  ...props
}: SelectPopupShellProps) {
  const { density } = useMonolith();
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const popupElRef = useRef<HTMLDivElement | null>(null);
  const viewportElRef = useRef<HTMLElement | null>(null);
  const { radius, shortSide: popupShortSide, measureRef } =
    useMeasuredRadius<HTMLDivElement>(
      popupElRef,
      estShortSide,
      0,
      { standalone: true },
    );
  const popupPad = concentricShellPadding(radius, itemRadius, 1);

  const assignPopupRef = useCallback(
    (node: HTMLDivElement | null) => {
      measureRef(node);
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref && 'current' in ref) {
        ref.current = node;
      }
    },
    [measureRef, ref],
  );

  useIsoLayoutEffect(() => {
    if (!popupMounted) return;
    const popupEl = popupElRef.current;
    if (!popupEl) return;
    let prevShort = 0;
    for (let pass = 0; pass < 4; pass += 1) {
      const w = popupEl.offsetWidth;
      const h = popupEl.offsetHeight;
      if (!(w > 0 && h > 0)) break;
      const shortSide = Math.min(w, h);
      const nextR = cornerRadius(shortSide, 0, density);
      const nextPad = concentricShellPadding(nextR, itemRadius, 1);
      popupEl.style.setProperty('--r', `${nextR.toFixed(2)}px`);
      popupEl.style.setProperty('--monolith-popup-pad', `${nextPad}px`);
      if (Math.abs(shortSide - prevShort) <= 0.5) break;
      prevShort = shortSide;
    }
  }, [density, estShortSide, itemRadius, popupMounted, popupPad]);

  const hasPaddingStyleProp = (obj: CSSProperties | undefined): boolean =>
    Boolean(
      obj &&
        (obj.padding !== undefined ||
          obj.paddingTop !== undefined ||
          obj.paddingBottom !== undefined ||
          obj.paddingLeft !== undefined ||
          obj.paddingRight !== undefined ||
          obj.paddingInline !== undefined ||
          obj.paddingBlock !== undefined),
    );
  const hasCustomClassPad =
    typeof className === 'string' && /(?:^|\s)p[xytrblse]?-/.test(className);
  const resolvedPopupStyle: BaseSelectPopupProps['style'] =
    typeof style === 'function'
      ? (state) => {
          const userStyle = style(state);
          const customPad = hasCustomClassPad || hasPaddingStyleProp(userStyle);
          return {
            '--r': `${radius.toFixed(2)}px`,
            '--monolith-popup-pad': `${popupPad}px`,
            ...(anchorWidth > 0 ? { '--anchor-width': `${anchorWidth}px` } : undefined),
            ...(customPad ? { '--monolith-select-vp-pad': '0px' } : undefined),
            ...userStyle,
          } as CSSProperties;
        }
      : mergeRadiusStyle(
          radius,
          style,
          {
            '--monolith-popup-pad': `${popupPad}px`,
            ...(anchorWidth > 0 ? { '--anchor-width': `${anchorWidth}px` } : undefined),
            ...(hasCustomClassPad || hasPaddingStyleProp(style)
              ? { '--monolith-select-vp-pad': '0px' }
              : undefined),
          } as CSSProperties,
        );

  return (
    <FrostedOverlayScope steppedDown={isSteppedDown}>
      <ConcentricProvider
        standalone
        outerShortSide={popupShortSide}
        accumulatedPadding={popupPad}
        borderWidth={1}
      >
        <BaseSelect.Popup
          data-slot={popupMounted ? 'select-content' : undefined}
          {...props}
          ref={assignPopupRef}
          style={resolvedPopupStyle}
          className={cn(
            'monolith-shape [--glass-elevation:var(--shadow-2)] flex flex-col min-w-[min(max(var(--anchor-width,0px),var(--panel-menu-min)),var(--panel-dialog-lg),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))),calc(100vw-2*max(8px,var(--space-tight))))] max-w-[min(var(--panel-dialog-lg),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))),calc(100vw-2*max(8px,var(--space-tight))))] max-h-[min(var(--panel-list-max),var(--available-height))] overflow-hidden',
            surfaceClass,
            'monolith-popup-motion',
            className,
          )}
        >
          <ScrollArea
            flush
            viewportRef={viewportElRef}
            viewportTabIndex={-1}
            cornerInset={Math.max(4, Math.ceil(popupPad))}
            trackEdgeOffset={Math.max(SCROLLBAR_MIN_EDGE, Math.floor((popupPad - SCROLLBAR_TRACK_PX) / 2))}
            className="min-h-0 flex-1 w-full"
            viewportClassName="min-h-0 flex-1"
            viewportStyle={{ padding: 'var(--monolith-select-vp-pad, var(--monolith-popup-pad))' }}
            contentClassName="w-full min-w-0"
            contentStyle={{ minWidth: '100%', maxWidth: '100%' }}
          >
            <BaseSelect.List
              role={popupMounted ? 'listbox' : undefined}
              className="flex w-full min-w-0 flex-col gap-[var(--space-hairline)] outline-none"
            >
              {children}
            </BaseSelect.List>
          </ScrollArea>
        </BaseSelect.Popup>
      </ConcentricProvider>
    </FrostedOverlayScope>
  );
}

export interface SelectContentProps
  extends Omit<BaseSelectPopupProps, 'className'> {
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  alignItemWithTrigger?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Self-contained select listbox popup. Renders `Portal`, `MonolithPortalScope`, `Positioner`,
 * concentric row context, and frosted step-down internally.
 */
export function SelectContent({
  dir,
  side = 'bottom',
  align = 'start',
  sideOffset = 6,
  alignItemWithTrigger = false,
  className,
  style,
  children,
  ...props
}: SelectContentProps) {
  const { density } = useMonolith();
  const clearance = usePopupClearancePx(density);
  const anchorCtx = useContext(SelectAnchorContext);
  const anchorWidth = anchorCtx?.anchorWidth ?? 0;
  const popupMounted = anchorCtx?.popupMounted ?? true;
  const { open: insideModal } = useModalLayerState();
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const itemHeight = ROW_HEIGHTS[density];
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const estShortSide = estimateSelectPopupShortSide(
    countSelectItems(children),
    density,
    anchorWidth,
  );

  return (
    <>
      {dirAnchor}
      <BaseSelect.Portal>
        <MonolithPortalScope dir={portalDir}>
          <BaseSelect.Positioner
            side={side}
            align={align}
            sideOffset={sideOffset}
            alignItemWithTrigger={alignItemWithTrigger}
            collisionPadding={clearance}
            style={{ zIndex: zLayer('modal', insideModal) }}
            className="z-[var(--z-modal)] max-w-[min(var(--panel-dialog-lg),var(--available-width,calc(100vw-2*max(8px,var(--space-tight)))),calc(100vw-2*max(8px,var(--space-tight))))] outline-none"
          >
            <SelectPopupShell
              anchorWidth={anchorWidth}
              estShortSide={estShortSide}
              itemRadius={itemRadius}
              popupMounted={popupMounted}
              className={className}
              style={style}
              {...props}
            >
              {children}
            </SelectPopupShell>
          </BaseSelect.Positioner>
        </MonolithPortalScope>
      </BaseSelect.Portal>
    </>
  );
}

export interface SelectItemProps extends Omit<BaseSelectItemProps, 'className'> {
  className?: string;
  children?: ReactNode;
}

export function SelectItem({
  className,
  style,
  children,
  ...props
}: SelectItemProps) {
  const { density } = useMonolith();
  const itemHeight = ROW_HEIGHTS[density];
  const radius = useConcentricRadius(itemHeight);
  const iconSize = density === 'dense' ? 12 : 15;

  return (
    <BaseSelect.Item
      data-slot="select-item"
      style={mergeRadiusStyle(
        radius,
        style,
        interiorPaddingStyle(radius),
      )}
      className={cn(
        'monolith-shape monolith-focus-directional relative flex w-full items-center justify-between gap-[var(--space-tight)] select-none outline-none cursor-pointer',
        'transition-colors duration-[var(--dur-micro)] [transition-timing-function:var(--ease-n3)]',
        'data-[highlighted]:text-[var(--ink-primary)]',
        'data-[selected]:text-[var(--ink-primary)] data-[selected]:font-medium',
        'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed',
        controlType[density].primary,
        'leading-tight',
        'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
        className,
      )}
      {...props}
    >
      <BaseSelect.ItemText className="min-w-0 truncate">{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className="shrink-0 text-[var(--accent-focus)]">
        <Check size={iconSize} strokeWidth={2.25} aria-hidden="true" />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}

export interface SelectGroupProps extends Omit<BaseSelectGroupProps, 'className'> {
  className?: string;
}

export function SelectGroup({ className, ...props }: SelectGroupProps) {
  return <BaseSelect.Group data-slot="select-group" className={cn('flex flex-col gap-[var(--space-hairline)]', className)} {...props} />;
}

export interface SelectGroupLabelProps
  extends Omit<BaseSelectGroupLabelProps, 'className'> {
  className?: string;
}

export function SelectGroupLabel({ className, ...props }: SelectGroupLabelProps) {
  const { density } = useMonolith();
  return (
    <BaseSelect.GroupLabel
      data-slot="select-group-label"
      className={cn(
        controlType[density].secondary,
        'leading-tight font-medium text-[var(--ink-muted)] select-none',
        density === 'dense' ? 'px-[var(--space-tight)] py-[var(--space-inline)]' : 'px-[var(--space-sibling)] py-[var(--space-micro)]',
        className,
      )}
      {...props}
    />
  );
}

export interface SelectSeparatorProps
  extends Omit<BaseSelectSeparatorProps, 'className'> {
  className?: string;
}

export function SelectSeparator({ className, ...props }: SelectSeparatorProps) {
  return (
    <BaseSelect.Separator
      data-slot="select-separator"
      className={cn('my-[var(--space-inline)] h-px bg-[var(--border-subtle)]', className)}
      {...props}
    />
  );
}
