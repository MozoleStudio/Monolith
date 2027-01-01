import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { CONTROL_HEIGHTS, cornerClearance, cornerRadius } from '@mozole/monolith-core';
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

export type CodeBlockCopyVariant = 'ghost' | 'button';

export interface CodeBlockProps {
  code: string;
  title?: string;
  language?: string;
  /** Optional leading icon placed alongside or in place of the compact language badge before the title. */
  icon?: ReactNode;
  showLineNumbers?: boolean;
  copyable?: boolean;
  /** Visual style for the copy action: borderless color-shift icon ('ghost', default) or framed 'button'. */
  copyVariant?: CodeBlockCopyVariant;
  /** Custom idle icon for the copy action. */
  copyIcon?: ReactNode;
  /** Custom confirmed icon for the copied state. */
  copiedIcon?: ReactNode;
  /** Text label used when `copyVariant="button"`. */
  copyLabel?: ReactNode;
  /** Confirmed text label used when `copyVariant="button"`. */
  copiedLabel?: ReactNode;
  wrap?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function CodeBlock({
  code,
  title,
  language,
  icon,
  showLineNumbers = false,
  copyable = true,
  copyVariant = 'ghost',
  copyIcon,
  copiedIcon,
  copyLabel = 'Copy',
  copiedLabel = 'Copied',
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
  const { radius: btnRadius, measureRef: btnRef } = useMeasuredRadius<HTMLButtonElement>(
    null,
    CONTROL_HEIGHTS[density].sm,
    0,
  );
  const { radius: langBadgeRadius, measureRef: langBadgeRef } = useMeasuredRadius<HTMLSpanElement>(
    null,
    24,
    0,
  );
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

  const hasHeader = Boolean(icon || title || language || copyable);
  const pad = getSafePadding(radius);
  const scrollCornerInset = Math.max(Math.ceil(cornerClearance(radius)), pad.x);
  const trackEdgeOffset = Math.max(SCROLLBAR_MIN_EDGE, Math.floor((pad.y - SCROLLBAR_TRACK_PX) / 2));
  const preBottomPad = Math.max(pad.y + 4, trackEdgeOffset + 10);
  const ghostIconSize = isDense ? 12 : 15;
  const ghostFocusRadius = cornerRadius(24, 0, density);

  const renderedCopyIcon = copied
    ? (copiedIcon ?? (
        <Check
          size={ghostIconSize}
          className="text-[var(--status-success-ink)]"
          aria-hidden="true"
        />
      ))
    : (copyIcon ?? <Copy size={ghostIconSize} aria-hidden="true" />);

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
            paddingTop: `${Math.max(pad.clearance, 5)}px`,
            paddingBottom: `${Math.max(pad.clearance, 5)}px`,
          }}
        >
          <div className="flex min-w-0 items-center gap-[var(--space-micro)]">
            {(icon || language) && (
              <span
                ref={language ? langBadgeRef : undefined}
                data-slot="code-block-language"
                className={cn(
                  'inline-flex shrink-0 items-center gap-[var(--space-hairline)] leading-none text-[var(--ink-muted)]',
                  language
                    ? `monolith-shape h-[var(--precision-min)] border border-[var(--border-subtle)] bg-[var(--surface-1)]/80 px-[var(--space-micro)] font-mono ${pinnedControl.denseSecondary} uppercase tracking-wider`
                    : 'text-[var(--ink-secondary)]',
                )}
                style={language ? ({ '--r': `${langBadgeRadius.toFixed(2)}px` } as CSSProperties) : undefined}
              >
                {icon && <span className="inline-flex shrink-0 items-center">{icon}</span>}
                {language && <span>{language}</span>}
              </span>
            )}
            {title && (
              <span className={`truncate font-mono ${controlType[density].secondary} font-medium text-[var(--ink-primary)]`}>
                {title}
              </span>
            )}
          </div>

          {copyable &&
            (copyVariant === 'ghost' ? (
              <button
                type="button"
                data-slot="code-block-copy"
                data-copy-variant="ghost"
                onClick={handleCopy}
                aria-label={copied ? 'Copied to clipboard' : 'Copy code'}
                title={copied ? 'Copied' : 'Copy code'}
                className={withHitArea(
                  'monolith-shape monolith-focusable inline-flex h-[var(--precision-min)] w-[var(--precision-min)] shrink-0 cursor-pointer items-center justify-center border-0 bg-transparent p-0 text-[var(--ink-muted)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0 hover:text-[var(--ink-primary)] pointer-coarse:h-[var(--touch-min)] pointer-coarse:w-[var(--touch-min)]',
                )}
                style={{ '--r': `${ghostFocusRadius.toFixed(2)}px` } as CSSProperties}
              >
                {renderedCopyIcon}
              </button>
            ) : (
              <button
                ref={btnRef}
                type="button"
                data-slot="code-block-copy"
                data-copy-variant="button"
                onClick={handleCopy}
                aria-label={copied ? 'Copied to clipboard' : 'Copy code'}
                className={withHitArea(
                  'monolith-shape monolith-focusable-inset inline-flex shrink-0 cursor-pointer items-center gap-[var(--space-micro)] border border-[var(--border-strong)] bg-[var(--surface-1)] leading-none text-[var(--ink-secondary)] transition-colors duration-[var(--dur-micro)] active:duration-0 hover:border-[var(--border-hover)] hover:text-[var(--ink-primary)] pointer-coarse:min-h-[var(--touch-min)]',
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
                {renderedCopyIcon}
                <span>{copied ? copiedLabel : copyLabel}</span>
              </button>
            ))}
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
