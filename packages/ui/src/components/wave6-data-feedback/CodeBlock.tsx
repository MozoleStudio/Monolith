import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Check, Copy } from 'lucide-react';
import { CONTROL_HEIGHTS, cornerClearance } from '@mozole/monolith-core';
import {
  getSafePadding,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { interiorPaddingStyleXY } from '../interior-padding.ts';
import { SCROLLBAR_MIN_EDGE, SCROLLBAR_TRACK_PX, ScrollArea } from './ScrollArea.tsx';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export interface CodeBlockProps {
  code: string;
  title?: string;
  language?: string;
  showLineNumbers?: boolean;
  copyable?: boolean;
  wrap?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function CodeBlock({
  code,
  title,
  language,
  showLineNumbers = false,
  copyable = true,
  wrap = false,
  className,
  style,
}: CodeBlockProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const normalizedCode = code.endsWith('\n') ? code.slice(0, -1) : code;
  const lines = normalizedCode.split('\n');
  const estimatedShortSide =
    lines.length <= 2 ? (isDense ? 104 : 120) : lines.length <= 6 ? (isDense ? 140 : 160) : 220;
  const { radius, measureRef } = useMeasuredRadius<HTMLDivElement>(null, estimatedShortSide, 0);
  const { radius: btnRadius, measureRef: btnRef } = useMeasuredRadius<HTMLButtonElement>(null, CONTROL_HEIGHTS[density].sm, 0);
  const { radius: langBadgeRadius, measureRef: langBadgeRef } = useMeasuredRadius<HTMLSpanElement>(null, CONTROL_HEIGHTS[density].xs, 0);
  const [copied, setCopied] = useState(false);
  const [overflow, setOverflow] = useState({ start: false, end: false });
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const pre = preRef.current;
    if (!pre || wrap) return;

    const syncOverflow = () => {
      const start = pre.scrollLeft > 1;
      const end = pre.scrollLeft + pre.clientWidth < pre.scrollWidth - 1;
      setOverflow((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    };

    syncOverflow();
    pre.addEventListener('scroll', syncOverflow, { passive: true });
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncOverflow) : null;
    if (ro) {
      ro.observe(pre);
      if (pre.firstElementChild) {
        ro.observe(pre.firstElementChild);
      }
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) syncOverflow();
      });
    }

    return () => {
      cancelled = true;
      pre.removeEventListener('scroll', syncOverflow);
      ro?.disconnect();
    };
  }, [code, wrap, showLineNumbers, density]);

  const overflowStart = !wrap && overflow.start;
  const overflowEnd = !wrap && overflow.end;

  const handleCopy = async () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
      if (!mountedRef.current) return;
      setCopied(true);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopied(false);
        timerRef.current = null;
      }, 1600);
    } catch {
      if (mountedRef.current) {
        setCopied(false);
      }
    }
  };

  const hasHeader = Boolean(title || language || copyable);
  const pad = getSafePadding(radius);
  const scrollCornerInset = Math.max(Math.ceil(cornerClearance(radius)), pad.x);
  const trackEdgeOffset = Math.max(SCROLLBAR_MIN_EDGE, Math.floor((pad.y - SCROLLBAR_TRACK_PX) / 2));
  const preBottomPad = Math.max(pad.y + 4, trackEdgeOffset + 10);

  return (
    <div
      data-slot="code-block"
      data-overflow-start={overflowStart ? 'true' : undefined}
      data-overflow-end={overflowEnd ? 'true' : undefined}
      ref={measureRef}
      className={cn(
        'monolith-shape flex w-full min-w-0 flex-col overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)]',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...style } as CSSProperties}
    >
      {hasHeader && (
        <div
          className="flex items-center justify-between gap-[var(--space-tight)] border-b border-[var(--border-subtle)] bg-[var(--surface-3)]/50"
          style={{
            paddingLeft: `${pad.x}px`,
            paddingRight: `${pad.x}px`,
            paddingTop: `${pad.clearance}px`,
            paddingBottom: `${pad.clearance}px`,
          }}
        >
          <div className="flex min-w-0 items-center gap-[var(--space-tight)]">
            {title && (
              <span className={`truncate font-mono ${controlType[density].secondary} font-medium text-[var(--ink-primary)]`}>
                {title}
              </span>
            )}
            {language && (
              <span
                ref={langBadgeRef}
                className={`monolith-shape bg-[var(--surface-1)] font-mono ${pinnedControl.denseSecondary} uppercase tracking-wider text-[var(--ink-muted)]`}
                style={
                  {
                    '--r': `${langBadgeRadius.toFixed(2)}px`,
                    ...interiorPaddingStyleXY(langBadgeRadius),
                  } as CSSProperties
                }
              >
                {language}
              </span>
            )}
          </div>

          {copyable && (
            <button
              ref={btnRef}
              type="button"
              onClick={handleCopy}
              aria-label={copied ? 'Copied to clipboard' : 'Copy code'}
              className={withHitArea(
                'monolith-shape monolith-focusable-inset inline-flex items-center gap-[var(--space-micro)] border border-[var(--border-strong)] bg-[var(--surface-1)] leading-none text-[var(--ink-secondary)] transition-colors duration-[var(--dur-micro)] active:duration-0 hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)] pointer-coarse:min-h-[var(--touch-min)]',
                controlType[density].secondary,
              )}
              style={
                {
                  '--r': `${btnRadius.toFixed(2)}px`,
                  '--focus-inset-border': '1px',
                  ...interiorPaddingStyleXY(btnRadius),
                } as CSSProperties
              }
            >
              {copied ? (
                <>
                  <Check size={isDense ? 12 : 15} className="text-[var(--status-success-ink)]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy size={isDense ? 12 : 15} aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          )}
          <span className="sr-only" aria-live="polite">
            {copied ? 'Code copied to clipboard' : ''}
          </span>
        </div>
      )}

      <div className="relative flex min-h-0 min-w-0 flex-1" dir="ltr">
        <ScrollArea
          flush
          orientation="both"
          scrollbarVisibility="present"
          cornerInset={scrollCornerInset}
          trackEdgeOffset={trackEdgeOffset}
          reserveGutter={false}
          className="min-h-0 min-w-0 flex-1"
          viewportRef={preRef}
          viewportTabIndex={0}
          viewportProps={{
            dir: 'ltr',
            role: 'region',
            'aria-label': title ? `${title} code block` : 'Code block',
          }}
          viewportRender={<pre />}
          viewportClassName={cn(
            'monolith-focusable-inset m-0 min-w-0 flex-1 font-mono text-[var(--ink-primary)] outline-none',
            wrap && 'whitespace-pre-wrap break-words',
            isDense
              ? `${controlType.dense.secondary} leading-relaxed`
              : `${controlType.editorial.secondary} leading-relaxed`,
          )}
          viewportStyle={{
            paddingLeft: `${pad.x}px`,
            paddingRight: `${pad.x}px`,
            paddingTop: `${pad.y}px`,
            paddingBottom: `${preBottomPad}px`,
          }}
          contentRender={<span className="block" />}
          contentStyle={wrap ? { minWidth: 0, width: '100%' } : undefined}
        >
          <code className={cn(wrap && 'whitespace-pre-wrap break-words')}>
            {showLineNumbers
              ? lines.map((line, i) => (
                  <span key={i} className="table-row">
                    <span className="table-cell select-none pe-[var(--space-loose)] text-right tabular-nums text-[var(--ink-muted)]">
                      {i + 1}
                    </span>
                    <span
                      className={cn(
                        'table-cell',
                        wrap ? 'whitespace-pre-wrap break-words' : 'whitespace-pre',
                      )}
                    >
                      {line}
                    </span>
                  </span>
                ))
              : code}
          </code>
        </ScrollArea>

        {overflowStart && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-0 w-[var(--space-block)]"
            style={{ backgroundImage: 'linear-gradient(to right, var(--surface-2), transparent)' }}
          />
        )}
        {overflowEnd && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 end-0 w-[var(--space-block)]"
            style={{ backgroundImage: 'linear-gradient(to left, var(--surface-2), transparent)' }}
          />
        )}
      </div>
    </div>
  );
}
