import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { isTightShellPadding } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  ConcentricReset,
  FlushClipProvider,
  FrostedOverlayScope,
  useFlushClip,
  useFrostedAncestorSurface,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { zLayer as resolveZLayer } from '../wave5-overlays/helpers.ts';
import { resolveCardPadding } from './_internal.ts';
import type {
  CardPaddingPreset,
  ElevationStep,
  MonolithCSSProperties,
} from './_internal.ts';

export type GlassZLayer = 'sticky' | 'header' | 'drawer' | 'modal' | 'toast';

export type GlassSurfaceVariant = 'frosted' | 'clear';

const Z_LAYER_CLASSES: Record<GlassZLayer, string> = {
  sticky: 'relative z-[var(--z-sticky)]',
  header: 'relative z-[var(--z-header)]',
  drawer: 'relative z-[var(--z-drawer)]',
  modal: 'relative z-[var(--z-modal)]',
  toast: 'relative z-[var(--z-toast)]',
};

export interface GlassSurfaceProps extends HTMLAttributes<HTMLDivElement> {
  /** Short side in px for hyperbolic superellipse corner radius. */
  shortSide?: number;
  /** Optical glass mode: 'frosted' (default paper/ink readability frost) or 'clear' (pure zero-tint glass). */
  variant?: GlassSurfaceVariant;
  /** Physical elevation shadow level (defaults to 2). */
  elevation?: ElevationStep;
  /** Corner-derived padding preset; tight shells propagate concentric radius, spacious presets reset context. */
  padding?: CardPaddingPreset;
  /** Optional z-index contract layer. */
  zLayer?: GlassZLayer;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

function wrapGlassSurfaceContent({
  children,
  inFlushClip,
  isFlush,
  isTightShell,
  resolvedPadding,
  resolvedShortSide,
  flushRadius,
}: {
  children: ReactNode;
  inFlushClip: boolean;
  isFlush: boolean;
  isTightShell: boolean;
  resolvedPadding: number;
  resolvedShortSide: number;
  flushRadius: number;
}): ReactNode {
  let content: ReactNode;
  if (isFlush && !inFlushClip) {
    // Clip full-bleed content inside an inner wrapper (R_inner = max(0, R - b)) so outward
    // focus rings and elevation shadows on the outer glass shell remain unclipped.
    content = (
      <div
        data-slot="glass-surface-flush-clip"
        className="monolith-shape flex min-h-0 flex-1 flex-col overflow-hidden"
        style={{ '--r': `${flushRadius.toFixed(2)}px` } as MonolithCSSProperties}
      >
        <FlushClipProvider value>
          <ConcentricReset>{children}</ConcentricReset>
        </FlushClipProvider>
      </div>
    );
  } else if (!inFlushClip && isTightShell) {
    content = (
      <ConcentricProvider
        outerShortSide={resolvedShortSide}
        accumulatedPadding={resolvedPadding}
        borderWidth={1}
      >
        {children}
      </ConcentricProvider>
    );
  } else if (resolvedPadding > 0) {
    content = <ConcentricReset>{children}</ConcentricReset>;
  } else {
    content = children;
  }

  if (inFlushClip && !isFlush) {
    content = <FlushClipProvider value={false}>{content}</FlushClipProvider>;
  }
  return content;
}

export function GlassSurface({
  shortSide,
  variant = 'frosted',
  elevation = 2,
  padding = 'md',
  zLayer,
  className,
  style,
  ref,
  children,
  ...rest
}: GlassSurfaceProps) {
  const { density } = useMonolith();
  const inFlushClip = useFlushClip();
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const fallbackShortSide = shortSide ?? (density === 'editorial' ? 64 : 48);
  const {
    radius,
    shortSide: resolvedShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLDivElement>(ref ?? null, fallbackShortSide);

  const resolvedPadding = resolveCardPadding(padding, radius);
  const isFlush = resolvedPadding <= 0;
  const flushRadius = Math.max(0, radius - 1);
  const isTightShell = isTightShellPadding(resolvedPadding, radius, 1);
  const materialClass = !isSteppedDown && variant === 'clear' ? 'glass-meniscus' : surfaceClass;

  const mergedStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    // `none` cannot sit inside a shadow list, so it invalidates the whole composite and takes the
    // specular rims with it. A transparent shadow keeps the declaration valid and the rims intact.
    '--glass-elevation': elevation === 0 ? '0 0 #0000' : `var(--shadow-${elevation})`,
    padding: resolvedPadding > 0 ? `${resolvedPadding.toFixed(2)}px` : undefined,
    ...(zLayer ? { zIndex: resolveZLayer(zLayer) } : undefined),
    ...style,
  };

  const innerContent = wrapGlassSurfaceContent({
    children,
    inFlushClip,
    isFlush,
    isTightShell,
    resolvedPadding,
    resolvedShortSide,
    flushRadius,
  });

  return (
    <div
      data-slot="glass-surface"
      ref={measureRef}
      data-elevation={elevation}
      data-glass-variant={variant}
      data-frosted-stepped-down={isSteppedDown ? 'true' : undefined}
      data-stepped-down={isSteppedDown ? 'true' : undefined}
      className={cn(
        materialClass,
        isFlush && !inFlushClip && 'flex flex-col',
        'monolith-shape text-[var(--ink-primary)]',
        zLayer && Z_LAYER_CLASSES[zLayer],
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      {/* Both frosted and clear GlassSurface carry live backdrop-filter refraction/blur, so physically
          nested glass children always step down to opaque Surface 3 to prevent double optical refraction. */}
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        {innerContent}
      </FrostedOverlayScope>
    </div>
  );
}
