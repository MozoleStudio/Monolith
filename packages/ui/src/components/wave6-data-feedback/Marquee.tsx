import { useState } from 'react';
import type { HTMLAttributes, ReactNode, Ref } from 'react';
import { Pause, Play } from 'lucide-react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import {
  useConcentricRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useReducedMotion } from '../../utils/reduced-motion.ts';
import { controlType } from '../../utils/typography.ts';
import { interiorPaddingStyle } from '../interior-padding.ts';
import type { MonolithCSSProperties } from '../wave1-surfaces-actions/_internal.ts';

export type MarqueeDirection = 'forward' | 'reverse';
export type MarqueeGap = 'tight' | 'snug' | 'sibling' | 'loose';

const MARQUEE_GAP_TOKENS: Record<MarqueeGap, string> = {
  tight: 'var(--space-tight)',
  snug: 'var(--space-snug)',
  sibling: 'var(--space-sibling)',
  loose: 'var(--space-loose)',
};

export interface MarqueeProps extends HTMLAttributes<HTMLDivElement> {
  /** Scroll direction of the continuous stream (defaults to 'forward'). */
  direction?: MarqueeDirection;
  /** Full loop duration in seconds (defaults to 45). */
  durationSec?: number;
  /** Applies soft horizontal edge fade masks (defaults to true). */
  fadeEdges?: boolean;
  /** Pauses the animation while hovering the stream (defaults to true). */
  pauseOnHover?: boolean;
  /** Renders an accessible WCAG 2.2.2 Pause/Resume button (defaults to true). */
  showControls?: boolean;
  /** Visible label shown while running to pause motion (defaults to 'Pause'). */
  pauseLabel?: string;
  /** Visible label shown while paused to resume motion (defaults to 'Resume'). */
  resumeLabel?: string;
  /** Controlled paused state; when provided, clicking the control invokes `onPausedChange` without mutating internal state. */
  paused?: boolean;
  /** Callback invoked when the Pause/Resume control is toggled. */
  onPausedChange?: (paused: boolean) => void;
  /** Gap spacing step between marquee items (defaults to 'sibling'). */
  gap?: MarqueeGap;
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

export function Marquee({
  direction = 'forward',
  durationSec = 45,
  fadeEdges = true,
  pauseOnHover = true,
  showControls = true,
  pauseLabel = 'Pause',
  resumeLabel = 'Resume',
  paused: controlledPaused,
  onPausedChange,
  gap = 'sibling',
  className,
  style,
  ref,
  children,
  ...rest
}: MarqueeProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const prefersReducedMotion = useReducedMotion();
  const [uncontrolledPaused, setUncontrolledPaused] = useState(false);
  const isControlled = controlledPaused !== undefined;
  const paused = isControlled ? controlledPaused : uncontrolledPaused;

  const handleTogglePaused = () => {
    const next = !paused;
    if (!isControlled) {
      setUncontrolledPaused(next);
    }
    onPausedChange?.(next);
  };

  const toggleHeight = CONTROL_HEIGHTS[density].sm;
  const toggleRadius = useConcentricRadius(toggleHeight, 0);
  const safeDurationSec = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 45;
  const iconSize = isDense ? 12 : 15;

  const rootStyle: MonolithCSSProperties = {
    '--marquee-gap': MARQUEE_GAP_TOKENS[gap],
    ...style,
  };

  const trackStyle: MonolithCSSProperties = {
    '--marquee-dur': `${safeDurationSec}s`,
    ...(paused ? { animationPlayState: 'paused' } : undefined),
  };

  const toggleStyle: MonolithCSSProperties = {
    '--r': `${toggleRadius.toFixed(2)}px`,
    height: `${toggleHeight}px`,
    ...interiorPaddingStyle(toggleRadius),
  };

  const trackContent = (
    <div
      data-slot="marquee-track"
      data-direction={direction}
      className="monolith-marquee-track"
      style={trackStyle}
    >
      <div data-slot="marquee-group" className="monolith-marquee-group">
        {children}
      </div>
      {!prefersReducedMotion && (
        <div
          data-slot="marquee-group"
          className="monolith-marquee-group monolith-marquee-clone"
          aria-hidden="true"
          inert
        >
          {children}
        </div>
      )}
    </div>
  );

  return (
    <div
      data-slot="marquee"
      data-direction={direction}
      data-paused={paused ? 'true' : 'false'}
      ref={ref}
      className={cn(
        'flex w-full max-w-full min-w-0 flex-col gap-[var(--space-snug)]',
        className,
      )}
      style={rootStyle}
      {...rest}
    >
      {/* Keep the pause/resume control outside .monolith-marquee-wrap so clicking Resume
          does not hold the track paused via :hover or :focus-within on the button. */}
      <div
        className="monolith-marquee-wrap w-full max-w-full min-w-0"
        data-pause-on-hover={pauseOnHover ? 'true' : 'false'}
        data-paused={paused ? 'true' : 'false'}
      >
        {prefersReducedMotion ? (
          <div
            data-slot="marquee-viewport"
            role="region"
            aria-label={rest['aria-label'] ?? 'Scrolling content'}
            tabIndex={0}
            className={cn(
              'monolith-marquee-viewport monolith-focusable-inset w-full max-w-full min-w-0',
              fadeEdges && 'monolith-marquee-fade',
            )}
          >
            {trackContent}
          </div>
        ) : (
          <div
            data-slot="marquee-viewport"
            className={cn(
              'monolith-marquee-viewport w-full max-w-full min-w-0',
              fadeEdges && 'monolith-marquee-fade',
            )}
          >
            {trackContent}
          </div>
        )}
      </div>

      {showControls && !prefersReducedMotion && (
        <div data-slot="marquee-controls" className="flex w-full items-center justify-end">
          <button
            type="button"
            data-slot="marquee-toggle"
            data-paused={paused ? 'true' : 'false'}
            onClick={handleTogglePaused}
            className={withHitArea(
              'monolith-shape monolith-focusable inline-flex max-w-full min-w-0 shrink-0 cursor-pointer items-center justify-center gap-[var(--space-micro)] font-medium whitespace-nowrap select-none',
              'border border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-primary)]',
              'transition-[background-color,border-color,color] duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0',
              'hover:bg-[var(--surface-2-hover)] active:bg-[var(--surface-2-active)]',
              controlType[density].primary,
              'leading-none',
            )}
            style={toggleStyle}
          >
            {paused ? (
              <Play size={iconSize} className="shrink-0" aria-hidden="true" />
            ) : (
              <Pause size={iconSize} className="shrink-0" aria-hidden="true" />
            )}
            <span className="min-w-0 truncate leading-tight">
              {paused ? resumeLabel : pauseLabel}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
