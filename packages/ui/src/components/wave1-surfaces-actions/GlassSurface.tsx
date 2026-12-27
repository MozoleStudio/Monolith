import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { isTightShellPadding } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  ConcentricReset,
  FrostedOverlayScope,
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
  const { isSteppedDown, surfaceClass } = useFrostedAncestorSurface();
  const fallbackShortSide = shortSide ?? (density === 'editorial' ? 64 : 48);
  const {
    radius,
    shortSide: resolvedShortSide,
    measureRef,
  } = useMeasuredRadius<HTMLDivElement>(ref ?? null, fallbackShortSide);

  const resolvedPadding = resolveCardPadding(padding, radius);

  const isTightShell = isTightShellPadding(resolvedPadding, radius, 1);

  const mergedStyle: MonolithCSSProperties = {
    '--r': `${radius.toFixed(2)}px`,
    // `none` cannot sit inside a shadow list, so it invalidates the whole composite and takes the
    // specular rims with it. A transparent shadow keeps the declaration valid and the rims intact.
    '--glass-elevation': elevation === 0 ? '0 0 #0000' : `var(--shadow-${elevation})`,
    padding: resolvedPadding > 0 ? `${resolvedPadding.toFixed(2)}px` : undefined,
    ...(zLayer ? { zIndex: resolveZLayer(zLayer) } : undefined),
    ...style,
  };

  const innerContent = isTightShell ? (
    <ConcentricProvider
      outerShortSide={resolvedShortSide}
      accumulatedPadding={resolvedPadding}
      borderWidth={1}
    >
      {children}
    </ConcentricProvider>
  ) : resolvedPadding > 0 ? (
    <ConcentricReset>{children}</ConcentricReset>
  ) : (
    children
  );

  return (
    <div
      data-slot="glass-surface"
      ref={measureRef}
      data-elevation={elevation}
      data-glass-variant={variant}
      data-frosted-stepped-down={isSteppedDown ? 'true' : undefined}
      data-stepped-down={isSteppedDown ? 'true' : undefined}
      className={cn(
        isSteppedDown ? surfaceClass : variant === 'clear' ? 'glass-meniscus' : surfaceClass,
        'monolith-shape text-[var(--ink-primary)]',
        zLayer && Z_LAYER_CLASSES[zLayer],
        className,
      )}
      style={mergedStyle}
      {...rest}
    >
      <FrostedOverlayScope steppedDown={isSteppedDown}>
        {innerContent}
      </FrostedOverlayScope>
    </div>
  );
}
