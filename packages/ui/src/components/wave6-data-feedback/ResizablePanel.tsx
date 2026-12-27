import { Children, cloneElement, createContext, isValidElement, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { GripHorizontal, GripVertical } from 'lucide-react';
import { M, cornerRadius } from '@mozole/monolith-core';
import {
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { clampPanelSizes } from './helpers.ts';
import type { PanelSizeBounds } from './helpers.ts';

/** Dead zone before a drag arms: the document puts it at `M / 15` (4 u). */
const DEAD_ZONE_PX = M / 15;

export type ResizableOrientation = 'horizontal' | 'vertical';

interface ResizableContextValue {
  orientation: ResizableOrientation;
  sizes: number[];
  minSize: number;
  maxSize: number;
  panelBounds: ReadonlyArray<PanelSizeBounds | undefined>;
  resizeBy: (handleIndex: number, deltaPercent: number) => void;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

const ResizableContext = createContext<ResizableContextValue | null>(null);

function buildBalancedSizes(count: number): number[] {
  if (count <= 0) return [];
  const base = Number((100 / count).toFixed(3));
  const result = Array.from({ length: count }, () => base);
  const remainder = Number((100 - base * count).toFixed(3));
  result[count - 1] = Number((result[count - 1]! + remainder).toFixed(3));
  return result;
}

export interface ResizableGroupProps {
  orientation?: ResizableOrientation;
  sizes?: readonly number[];
  defaultSizes?: readonly number[];
  minSize?: number;
  maxSize?: number;
  onSizesChange?: (sizes: number[]) => void;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function ResizableGroup({
  orientation = 'horizontal',
  sizes: controlledSizes,
  defaultSizes,
  minSize = 15,
  maxSize = 85,
  onSizesChange,
  children,
  className,
  style,
}: ResizableGroupProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(
    containerRef,
    240,
    0,
  );

  let panelCursor = 0;
  let handleCursor = 0;
  const panelBounds: Array<PanelSizeBounds | undefined> = [];
  const indexedChildren = Children.map(children, (child) => {
    if (!isValidElement<{ index?: number; minSize?: number; maxSize?: number }>(child)) return child;
    if (child.type === ResizablePanel) {
      const assigned = child.props.index ?? panelCursor;
      panelCursor = Math.max(panelCursor + 1, assigned + 1);
      panelBounds[assigned] =
        child.props.minSize !== undefined || child.props.maxSize !== undefined
          ? { min: child.props.minSize, max: child.props.maxSize }
          : undefined;
      return child.props.index === undefined ? cloneElement(child, { index: assigned }) : child;
    }
    if (child.type === ResizableHandle) {
      const assigned = handleCursor++;
      return child.props.index === undefined ? cloneElement(child, { index: assigned }) : child;
    }
    return child;
  });

  const panelCount = Math.max(panelCursor, defaultSizes?.length ?? 0, 2);
  const [internalSizes, setInternalSizes] = useState<number[]>(() =>
    defaultSizes && defaultSizes.length === panelCount
      ? [...defaultSizes]
      : buildBalancedSizes(panelCount),
  );
  const isControlled = controlledSizes !== undefined;
  const sizes = useMemo<number[]>(() => {
    const raw = isControlled ? [...controlledSizes] : internalSizes;
    if (raw.length === panelCount) return raw;
    return buildBalancedSizes(panelCount);
  }, [isControlled, controlledSizes, internalSizes, panelCount]);
  const boundsKey = panelBounds
    .map((b) => `${b?.min ?? ''}:${b?.max ?? ''}`)
    .join('|');
  const stablePanelBounds = useMemo<ReadonlyArray<PanelSizeBounds | undefined>>(
    () =>
      boundsKey
        ? boundsKey.split('|').map((entry) => {
            if (!entry || entry === ':') return undefined;
            const [minStr, maxStr] = entry.split(':');
            return {
              min: minStr ? Number(minStr) : undefined,
              max: maxStr ? Number(maxStr) : undefined,
            };
          })
        : [],
    [boundsKey],
  );
  const sizesRef = useRef<number[]>(sizes);
  const panelBoundsRef = useRef<ReadonlyArray<PanelSizeBounds | undefined>>(stablePanelBounds);

  useIsoLayoutEffect(() => {
    sizesRef.current = sizes;
    panelBoundsRef.current = stablePanelBounds;
  }, [sizes, stablePanelBounds]);

  const resizeBy = useCallback(
    (handleIndex: number, deltaPercent: number) => {
      const next = clampPanelSizes(
        sizesRef.current,
        handleIndex,
        deltaPercent,
        minSize,
        maxSize,
        panelBoundsRef.current,
      );
      sizesRef.current = next;
      if (!isControlled) {
        setInternalSizes(next);
      }
      onSizesChange?.(next);
    },
    [isControlled, maxSize, minSize, onSizesChange],
  );

  const contextValue = useMemo<ResizableContextValue>(
    () => ({
      orientation,
      sizes,
      minSize,
      maxSize,
      panelBounds: stablePanelBounds,
      resizeBy,
      containerRef,
    }),
    [orientation, sizes, minSize, maxSize, stablePanelBounds, resizeBy, containerRef],
  );

  return (
    <ResizableContext.Provider value={contextValue}>
      <div
        data-slot="resizable-group"
        ref={measureRef}
        data-orientation={orientation}
        className={cn(
          'monolith-shape flex overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)]',
          orientation === 'horizontal' ? 'flex-row' : 'flex-col',
          className,
        )}
        style={{ '--r': `${radius.toFixed(2)}px`, ...style } as CSSProperties}
      >
        {indexedChildren}
      </div>
    </ResizableContext.Provider>
  );
}

export interface ResizablePanelProps {
  index?: number;
  minSize?: number;
  maxSize?: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function ResizablePanel({ index = 0, children, className, style }: ResizablePanelProps) {
  const ctx = useContext(ResizableContext);
  const size = ctx?.sizes[index] ?? 50;

  return (
    <div
      data-slot="resizable-panel"
      data-panel-index={index}
      className={cn('min-h-0 min-w-0 overflow-auto', className)}
      style={{ flex: `${size} 1 0%`, ...style }}
    >
      {children}
    </div>
  );
}

export interface ResizableHandleProps {
  id?: string;
  index?: number;
  withHandle?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  className?: string;
  style?: CSSProperties;
}

function isElementRtl(el: HTMLElement | null): boolean {
  return (
    el !== null &&
    typeof getComputedStyle === 'function' &&
    getComputedStyle(el).direction === 'rtl'
  );
}

export function ResizableHandle({
  id,
  index = 0,
  withHandle = true,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  className,
  style,
}: ResizableHandleProps) {
  const { density } = useMonolith();
  const ctx = useContext(ResizableContext);
  const activePointerIdRef = useRef<number | null>(null);
  const lastPosRef = useRef<number | null>(null);
  const dragOriginRef = useRef<number | null>(null);
  const dragArmedRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const orientation = ctx?.orientation ?? 'horizontal';
  const leftSize = ctx?.sizes[index] ?? 50;
  const rightSize = ctx?.sizes[index + 1] ?? 50;
  const combinedSize = leftSize + rightSize;
  const currentValue = Math.round(leftSize);
  const leftMinBound = ctx?.panelBounds[index]?.min ?? ctx?.minSize ?? 0;
  const leftMaxBound = ctx?.panelBounds[index]?.max ?? ctx?.maxSize ?? 100;
  const rightMinBound = ctx?.panelBounds[index + 1]?.min ?? ctx?.minSize ?? 0;
  const rightMaxBound = ctx?.panelBounds[index + 1]?.max ?? ctx?.maxSize ?? 100;
  const minVal = Math.round(Math.max(0, Math.max(leftMinBound, combinedSize - rightMaxBound)));
  const maxVal = Math.round(
    Math.max(minVal, Math.min(leftMaxBound, combinedSize - rightMinBound)),
  );
  const gripRadius = cornerRadius(12, 0, density);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || activePointerIdRef.current !== null) return;
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    // 4 u of dead zone: below the tremor threshold a drag is a tap, not a resize.
    lastPosRef.current = orientation === 'horizontal' ? e.clientX : e.clientY;
    dragOriginRef.current = lastPosRef.current;
    dragArmedRef.current = false;
    setDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (
      activePointerIdRef.current !== e.pointerId ||
      lastPosRef.current === null ||
      !ctx?.containerRef.current
    ) {
      return;
    }
    const rect = ctx.containerRef.current.getBoundingClientRect();
    const totalPx = orientation === 'horizontal' ? rect.width : rect.height;
    if (totalPx <= 0) return;

    const currentPos = orientation === 'horizontal' ? e.clientX : e.clientY;
    if (!dragArmedRef.current) {
      const origin = dragOriginRef.current ?? currentPos;
      if (Math.abs(currentPos - origin) <= DEAD_ZONE_PX) return;
      dragArmedRef.current = true;
      lastPosRef.current = origin;
    }
    const deltaPx = currentPos - lastPosRef.current;
    lastPosRef.current = currentPos;

    const rtlSign =
      orientation === 'horizontal' && isElementRtl(ctx.containerRef.current) ? -1 : 1;
    const deltaPercent = ((deltaPx * rtlSign) / totalPx) * 100;
    ctx.resizeBy(index, deltaPercent);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    activePointerIdRef.current = null;
    dragOriginRef.current = null;
    dragArmedRef.current = false;
    lastPosRef.current = null;
    setDragging(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!ctx) return;
    const step = e.shiftKey ? 10 : 2;
    if (orientation === 'horizontal') {
      const rtlSign = isElementRtl(e.currentTarget) ? -1 : 1;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        ctx.resizeBy(index, -step * rtlSign);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        ctx.resizeBy(index, step * rtlSign);
      }
    } else {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        ctx.resizeBy(index, -step);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        ctx.resizeBy(index, step);
      }
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- pointer drag is the ARIA separator pattern; onKeyDown provides the keyboard path
    <div
      id={id}
      data-slot="resizable-handle"
      role="separator"
      tabIndex={0}
      aria-orientation={orientation === 'horizontal' ? 'vertical' : 'horizontal'}
      aria-label={ariaLabel ?? (!ariaLabelledBy ? 'Resize panels' : undefined)}
      aria-labelledby={ariaLabelledBy}
      aria-valuenow={currentValue}
      aria-valuemin={minVal}
      aria-valuemax={maxVal}
      data-dragging={dragging ? '' : undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={handlePointerUp}
      onKeyDown={handleKeyDown}
      style={style}
      className={withHitArea(
        'monolith-focusable relative z-1 flex shrink-0 touch-none select-none items-center justify-center bg-[var(--border-subtle)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--accent-focus)]/60',
        dragging && 'bg-[var(--accent-focus)]',
        orientation === 'horizontal'
          ? 'w-1.5 cursor-col-resize'
          : 'h-1.5 cursor-row-resize',
        className,
      )}
    >
      {withHandle && (
        <span
          aria-hidden="true"
          style={{ '--r': `${gripRadius.toFixed(2)}px` } as CSSProperties}
          className={cn(
            'monolith-shape flex items-center justify-center bg-[var(--surface-3)] text-[var(--ink-muted)] shadow-[var(--shadow-1)]',
            orientation === 'horizontal' ? 'h-6 w-3' : 'h-3 w-6',
          )}
        >
          {orientation === 'horizontal' ? (
            <GripVertical className="h-3 w-3" />
          ) : (
            <GripHorizontal className="h-3 w-3" />
          )}
        </span>
      )}
    </div>
  );
}
