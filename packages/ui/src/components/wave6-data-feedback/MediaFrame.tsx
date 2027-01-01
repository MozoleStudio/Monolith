import { useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import {
  FlushClipProvider,
  getSafePadding,
  useFlushClip,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType } from '../../utils/typography.ts';
import { buildScrimGradient } from './helpers.ts';

export interface MediaFrameProps {
  children: ReactNode;
  caption?: ReactNode;
  overlay?: ReactNode;
  scrim?: boolean;
  aspectRatio?: '16/9' | '4/3' | '1/1' | '3/2' | 'auto';
  shortSide?: number;
  className?: string;
  style?: CSSProperties;
}

const ASPECT_CLASSES: Record<NonNullable<MediaFrameProps['aspectRatio']>, string> = {
  '16/9': 'aspect-video',
  '4/3': 'aspect-4/3',
  '1/1': 'aspect-square',
  '3/2': 'aspect-3/2',
  auto: '',
};

export function MediaFrame({
  children,
  caption,
  overlay,
  scrim = false,
  aspectRatio = '16/9',
  shortSide = 280,
  className,
  style,
}: MediaFrameProps) {
  const { density, theme } = useMonolith();
  const inFlushClip = useFlushClip();
  const figureRef = useRef<HTMLElement>(null);
  const { radius } = useMeasuredRadius(figureRef, shortSide, 0);
  const pad = getSafePadding(radius);

  return (
    <figure
      data-slot="media-frame"
      ref={figureRef}
      className={cn(
        'isolate relative overflow-hidden bg-[var(--surface-2)]',
        !inFlushClip && 'monolith-shape border border-[var(--border-subtle)]',
        ASPECT_CLASSES[aspectRatio],
        className,
      )}
      style={
        (inFlushClip
          ? style
          : { '--r': `${radius.toFixed(2)}px`, ...style }) as CSSProperties
      }
    >
      <div className="h-full w-full [&>img]:h-full [&>img]:w-full [&>img]:object-cover [&>video]:h-full [&>video]:w-full [&>video]:object-cover">
        {inFlushClip ? (
          <FlushClipProvider value={false}>{children}</FlushClipProvider>
        ) : (
          children
        )}
      </div>

      {(scrim || caption) && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-px -bottom-px h-1/2"
          style={{ background: buildScrimGradient('top', theme) }}
        />
      )}

      {overlay && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-px -top-px h-1/2"
            style={{ background: buildScrimGradient('bottom', theme) }}
          />
          <div
            className="absolute inset-x-0 top-0 z-10 text-[var(--ink-primary)]"
            style={{
              paddingLeft: `${pad.x}px`,
              paddingRight: `${pad.x}px`,
              paddingTop: `${pad.y}px`,
              paddingBottom: `${pad.y}px`,
            }}
          >
            {overlay}
          </div>
        </>
      )}

      {caption && (
        <figcaption
          className={cn(
            'absolute inset-x-0 bottom-0 z-10 text-[var(--ink-primary)]',
            controlType[density].primary,
          )}
          style={{
            paddingLeft: `${pad.x}px`,
            paddingRight: `${pad.x}px`,
            paddingTop: `${pad.y}px`,
            paddingBottom: `${Math.max(pad.y, pad.clearance + 4)}px`,
          }}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
