import { useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export type StepStatus = 'completed' | 'current' | 'upcoming' | 'error';

export interface StepperStep {
  id: string;
  label: string;
  description?: string;
  status?: StepStatus;
  icon?: ReactNode;
}

export interface StepperProps {
  steps: readonly StepperStep[];
  activeStep?: number;
  orientation?: 'horizontal' | 'vertical';
  onStepChange?: (index: number) => void;
  className?: string;
  style?: CSSProperties;
}

export function Stepper({
  steps,
  activeStep,
  orientation = 'horizontal',
  onStepChange,
  className,
  style,
}: StepperProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const badgeSize = isDense ? 24 : 32;
  const badgeRadius = cornerRadius(badgeSize, 0, density);
  const navRef = useRef<HTMLElement>(null);
  const olRef = useRef<HTMLOListElement>(null);
  const stepContentRefs = useRef<Array<HTMLElement | null>>([]);
  const [autoVertical, setAutoVertical] = useState(false);
  const interactive = Boolean(onStepChange);

  useIsoLayoutEffect(() => {
    if (orientation !== 'horizontal' || steps.length <= 1) {
      setAutoVertical(false);
      return;
    }

    const evaluateFit = () => {
      const navEl = navRef.current;
      const olEl = olRef.current;
      if (!navEl || !olEl) return;

      const navWidth = navEl.clientWidth;
      if (!(navWidth > 0)) return;

      const olStyle = getComputedStyle(olEl);
      const olGap = parseFloat(olStyle.rowGap || olStyle.gap) || (isDense ? 8 : 12);
      let snugGap = isDense ? 6 : 10;
      let totalContentWidth = 0;

      for (let i = 0; i < steps.length; i++) {
        const el = stepContentRefs.current[i];
        if (!el) continue;
        totalContentWidth += el.getBoundingClientRect().width;
        if (i === 0) {
          const innerFlex = el.tagName === 'BUTTON' ? (el.firstElementChild as HTMLElement | null) : el;
          if (innerFlex) {
            snugGap = parseFloat(getComputedStyle(innerFlex).columnGap) || snugGap;
          }
        }
      }

      // Minimum horizontal connector width is min-w-6 (24px) plus its surrounding li gap.
      const requiredWidth = totalContentWidth + (steps.length - 1) * (24 + snugGap + olGap);
      const lis = [...olEl.children] as HTMLElement[];
      const firstRect = lis[0]?.getBoundingClientRect();
      const currentlyHorizontal = olEl.dataset.orientation === 'horizontal';
      const wrapped =
        currentlyHorizontal &&
        Boolean(firstRect) &&
        lis.some((li, idx) => idx > 0 && li.getBoundingClientRect().top >= firstRect!.bottom - 1);

      const shouldCollapse = wrapped || requiredWidth > navWidth + 1;
      setAutoVertical((prev) => (prev === shouldCollapse ? prev : shouldCollapse));
    };

    evaluateFit();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(evaluateFit);
    if (navRef.current) ro.observe(navRef.current);
    for (let i = 0; i < steps.length; i++) {
      const el = stepContentRefs.current[i];
      if (el) ro.observe(el);
    }
    return () => ro.disconnect();
  }, [orientation, steps.length, isDense, density, interactive]);

  const effectiveOrientation = orientation === 'vertical' || autoVertical ? 'vertical' : 'horizontal';
  const isHorizontal = effectiveOrientation === 'horizontal';
  const activeIndex = activeStep ?? 0;
  const explicitCurrentIndex = steps.findIndex((step) => step.status === 'current');
  let currentStepIndex = activeStep ?? 0;
  if (explicitCurrentIndex !== -1) {
    currentStepIndex = explicitCurrentIndex;
  }

  return (
    <nav
      ref={navRef}
      data-slot="stepper"
      data-orientation={effectiveOrientation}
      aria-label="Progress steps"
      className={className}
      style={style}
    >
      <ol
        ref={olRef}
        data-orientation={effectiveOrientation}
        className={cn(
          'flex',
          isHorizontal ? 'flex-row flex-wrap items-start' : 'flex-col',
          isDense ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-sibling)]',
        )}
      >
        {steps.map((step, index) => {
          const derivedStatus: StepStatus =
            step.status ??
            (index < activeIndex
              ? 'completed'
              : index === activeIndex
                ? 'current'
                : 'upcoming');

          const isCurrent = index === currentStepIndex;
          const isLast = index === steps.length - 1;

          const badgeClasses =
            derivedStatus === 'completed'
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]'
              : derivedStatus === 'current'
                ? 'border-[var(--accent-focus)] bg-[color-mix(in_oklab,var(--accent)_15%,transparent)] text-[var(--accent-focus)]'
                : derivedStatus === 'error'
                  ? 'border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-2)] text-[var(--ink-muted)]';

          const content = (
            <div
              ref={(el) => {
                if (!interactive) stepContentRefs.current[index] = el;
              }}
              className="flex w-fit max-w-full items-start gap-[var(--space-snug)] self-start"
            >
              <span
                className={cn(
                  'monolith-shape flex shrink-0 items-center justify-center border font-mono font-medium leading-none transition-colors duration-[var(--dur-micro)]',
                  controlType[density].primary,
                  badgeClasses,
                )}
                style={
                  {
                    width: `${badgeSize}px`,
                    height: `${badgeSize}px`,
                    '--r': `${badgeRadius.toFixed(2)}px`,
                  } as CSSProperties
                }
              >
                {step.icon ? (
                  step.icon
                ) : derivedStatus === 'completed' ? (
                  <Check size={isDense ? 12 : 15} aria-hidden="true" />
                ) : derivedStatus === 'error' ? (
                  <AlertCircle size={isDense ? 12 : 15} aria-hidden="true" />
                ) : (
                  index + 1
                )}
              </span>

              <div className="min-w-0 text-start">
                <div
                  style={{ minHeight: `${badgeSize}px` }}
                  className={cn(
                    'flex items-center font-medium leading-tight',
                    controlType[density].primary,
                    derivedStatus === 'upcoming'
                      ? 'text-[var(--ink-muted)]'
                      : 'text-[var(--ink-primary)]',
                  )}
                >
                  {step.label}
                  {derivedStatus === 'completed' ? (
                    <span className="sr-only"> (completed)</span>
                  ) : derivedStatus === 'error' ? (
                    <span className="sr-only"> (error)</span>
                  ) : null}
                </div>
                {step.description && (
                  <div
                    className={cn(
                      'mt-[var(--space-hairline)] text-[var(--ink-muted)]',
                      pinnedControl.denseSecondary,
                    )}
                  >
                    {step.description}
                  </div>
                )}
              </div>
            </div>
          );

          return (
            <li
              key={step.id}
              aria-current={!interactive && isCurrent ? 'step' : undefined}
              className={cn(
                'flex',
                isHorizontal ? 'flex-1 items-start gap-[var(--space-snug)] last:flex-none' : 'flex-col',
              )}
            >
              {interactive ? (
                <button
                  ref={(el) => {
                    stepContentRefs.current[index] = el;
                  }}
                  type="button"
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => onStepChange?.(index)}
                  style={{ '--r': `${badgeRadius.toFixed(2)}px` } as CSSProperties}
                  className={withHitArea(
                    'monolith-shape monolith-focusable relative inline-flex w-fit max-w-full items-center self-start text-start outline-none pointer-coarse:min-h-[var(--touch-min)] pointer-coarse:min-w-[var(--touch-min)]',
                  )}
                >
                  {content}
                </button>
              ) : (
                content
              )}

              {!isLast && (
                <div
                  aria-hidden="true"
                  className={cn(
                    'overflow-hidden rounded-full bg-[var(--border-subtle)]',
                    isHorizontal
                      ? 'h-0.5 min-w-6 flex-1'
                      : cn('my-[var(--space-micro)] w-0.5', isDense ? 'h-5' : 'h-7'),
                  )}
                  style={
                    isHorizontal
                      ? { marginTop: `${Math.round(badgeSize / 2 - 1)}px` }
                      : { marginInlineStart: `${Math.round(badgeSize / 2 - 1)}px` }
                  }
                >
                  <div
                    className={cn(
                      'bg-[var(--accent-focus)] transition-[width,height] duration-[var(--dur-md)] ease-[var(--ease-c2)]',
                      isHorizontal ? 'h-full' : 'w-full',
                    )}
                    style={
                      isHorizontal
                        ? { width: derivedStatus === 'completed' ? '100%' : '0%' }
                        : { height: derivedStatus === 'completed' ? '100%' : '0%' }
                    }
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
