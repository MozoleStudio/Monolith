import { memo, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { GLASS_CONFIG, STATIC_MENISCUS_MAP_96 } from '@mozole/monolith-core';
import { useIsoLayoutEffect } from '../utils/iso-layout-effect.ts';

export const MENISCUS_GLASS_FILTER_ID = 'monolith-meniscus-refract';
const GLASS_FILTER_READY_ATTR = 'data-monolith-glass-filter';
const noopSubscribe = () => () => {};

interface FilterEntry {
  id: string;
  filterRef: { current: SVGFilterElement | null };
  setOwns: (owns: boolean) => void;
}

const mountedEntries: FilterEntry[] = [];
let activeOwnerId: string | null = null;

function syncFilterOwnership() {
  if (typeof document === 'undefined') return;

  const wasOwnedByUs = activeOwnerId !== null;
  if (mountedEntries.length === 0) {
    activeOwnerId = null;
    if (wasOwnedByUs || !document.querySelector(`#${MENISCUS_GLASS_FILTER_ID}`)) {
      document.documentElement.removeAttribute(GLASS_FILTER_READY_ATTR);
    }
    return;
  }

  const stillOwnedByUs =
    activeOwnerId !== null && mountedEntries.some((entry) => entry.id === activeOwnerId);

  if (!stillOwnedByUs) {
    const existingEl = document.querySelector(`#${MENISCUS_GLASS_FILTER_ID}`);
    const ownedByMountedEntry =
      existingEl !== null && mountedEntries.some((entry) => entry.filterRef.current === existingEl);

    if (!wasOwnedByUs && existingEl && !ownedByMountedEntry) {
      // Another independent bundle already mounted #monolith-meniscus-refract in this document.
      activeOwnerId = null;
    } else {
      activeOwnerId = mountedEntries[0]!.id;
    }
  }

  for (const entry of mountedEntries) {
    entry.setOwns(entry.id === activeOwnerId);
  }
  document.documentElement.setAttribute(GLASS_FILTER_READY_ATTR, 'ready');
}

/**
 * Monolith v1.0 optimized cubic meniscus-glass SVG filter:
 * - 96x96 compile-time static BMP meniscus map (0ms runtime CPU)
 * - preBlur(1.6) anti-aliasing + single feDisplacementMap (scale = M/n = 20px)
 * - Document-wide singleton across independent React roots and islands
 * - memoized: provider re-renders never rebuild the SVG filter tree or the portal
 */
export const MeniscusGlassFilter = memo(function MeniscusGlassFilter() {
  const id = useId();
  const filterRef = useRef<SVGFilterElement | null>(null);
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const [ownsFilter, setOwnsFilter] = useState<boolean>(
    () => !isClient || activeOwnerId === null,
  );

  useIsoLayoutEffect(() => {
    if (!isClient) return;
    const entry: FilterEntry = { id, filterRef, setOwns: setOwnsFilter };
    mountedEntries.push(entry);
    syncFilterOwnership();

    return () => {
      const idx = mountedEntries.indexOf(entry);
      if (idx !== -1) mountedEntries.splice(idx, 1);
      syncFilterOwnership();
    };
  }, [id, isClient]);

  if (!ownsFilter) {
    return null;
  }

  const svgElement = (
    <svg
      data-slot="meniscus-glass-filter"
      data-monolith-glass-filter-svg=""
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
      style={{
        position: 'fixed',
        width: 0,
        height: 0,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <defs>
        <filter
          ref={filterRef}
          id={MENISCUS_GLASS_FILTER_ID}
          x="-10%"
          y="-10%"
          width="120%"
          height="120%"
          colorInterpolationFilters="sRGB"
        >
          <feGaussianBlur
            in="SourceGraphic"
            stdDeviation={GLASS_CONFIG.preBlurPx}
            result="softBg"
          />
          <feImage
            href={STATIC_MENISCUS_MAP_96}
            preserveAspectRatio="none"
            result="meniscusMap"
          />
          <feDisplacementMap
            in="softBg"
            in2="meniscusMap"
            scale={GLASS_CONFIG.displacementScalePx}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );

  return isClient && typeof document !== 'undefined'
    ? createPortal(svgElement, document.body)
    : svgElement;
});
