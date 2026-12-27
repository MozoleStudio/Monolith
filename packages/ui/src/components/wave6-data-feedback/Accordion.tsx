import { Accordion as BaseAccordion } from '@base-ui/react/accordion';
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { concentricShellPadding, cornerRadius } from '@mozole/monolith-core';
import {
  ConcentricProvider,
  useConcentricRadius,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';
import { interiorPaddingStyleXY } from '../interior-padding.ts';

export interface AccordionProps {
  children: ReactNode;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Accordion({
  children,
  value,
  defaultValue,
  onValueChange,
  multiple = false,
  disabled = false,
  className,
  style,
}: AccordionProps) {
  const { density } = useMonolith();
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(null, 200, 0);
  const triggerOwnRadius = cornerRadius(density === 'dense' ? 32 : 44, 0, density);
  const shellPad = concentricShellPadding(radius, triggerOwnRadius, 1);

  return (
    <BaseAccordion.Root
      data-slot="accordion"
      ref={measureRef}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange ? (next) => onValueChange(next) : undefined}
      multiple={multiple}
      disabled={disabled}
      className={cn(
        'monolith-shape flex flex-col gap-[var(--space-inline)] overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)] transition-[border-radius,padding] duration-[var(--dur-md)] ease-[var(--ease-n3)]',
        className,
      )}
      style={
        {
          '--r': `${radius.toFixed(2)}px`,
          padding: `${shellPad}px`,
          ...style,
        } as CSSProperties
      }
    >
      <ConcentricProvider outerShortSide={shortSide} accumulatedPadding={shellPad} borderWidth={1}>
        {children}
      </ConcentricProvider>
    </BaseAccordion.Root>
  );
}

export interface AccordionItemProps {
  value: string;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

export function AccordionItem({
  value,
  disabled = false,
  children,
  className,
}: AccordionItemProps) {
  return (
    <BaseAccordion.Item
      data-slot="accordion-item"
      value={value}
      disabled={disabled}
      className={cn('group', className)}
    >
      {children}
    </BaseAccordion.Item>
  );
}

export interface AccordionTriggerProps
  extends Omit<ComponentPropsWithoutRef<typeof BaseAccordion.Trigger>, 'children' | 'className' | 'style'> {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

function useAccordionInsetRadius(): number {
  const { density } = useMonolith();
  // Deriving child padding from own row height breaks negative feedback with outer shell rounding.
  return cornerRadius(density === 'dense' ? 32 : 44, 0, density);
}

export function AccordionTrigger({ children, className, style, ...rest }: AccordionTriggerProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const triggerR = useConcentricRadius(isDense ? 32 : 44, 0);
  const insetRadius = useAccordionInsetRadius();

  return (
    <BaseAccordion.Header data-slot="accordion-trigger" className="m-0">
      <BaseAccordion.Trigger
        {...rest}
        className={withHitArea(
          'monolith-shape monolith-focusable-inset flex w-full cursor-pointer items-center justify-between gap-[var(--space-sibling)] text-start font-medium text-[var(--ink-primary)] transition-colors duration-[var(--dur-micro)] hover:bg-[var(--surface-3)]/75 disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)] leading-none pointer-coarse:min-h-[var(--touch-min)]',
          controlType[density].primary,
          className,
        )}
        style={
          {
            '--r': `${triggerR.toFixed(2)}px`,
            transitionProperty: 'border-radius, background-color, border-color, color',
            transitionDuration: 'var(--dur-md), var(--dur-micro), var(--dur-micro), var(--dur-micro)',
            transitionTimingFunction: 'var(--ease-n3)',
            ...interiorPaddingStyleXY(insetRadius),
            ...style,
          } as CSSProperties
        }
      >
        <span className="min-w-0 flex-1">{children}</span>
        <ChevronDown
          size={isDense ? 12 : 15}
          aria-hidden="true"
          className="shrink-0 text-[var(--ink-muted)] transition-transform duration-[var(--dur-md)] ease-[var(--ease-n3)] [[data-panel-open]_&]:rotate-180"
        />
      </BaseAccordion.Trigger>
    </BaseAccordion.Header>
  );
}

export interface AccordionPanelProps {
  children: ReactNode;
  className?: string;
}

export function AccordionPanel({ children, className }: AccordionPanelProps) {
  const { density } = useMonolith();
  const insetRadius = useAccordionInsetRadius();

  return (
    <BaseAccordion.Panel
      data-slot="accordion-panel"
      className={cn(
        'h-[var(--accordion-panel-height)] overflow-hidden text-[var(--ink-secondary)] transition-[height,opacity] duration-[var(--dur-md)] ease-[var(--ease-n3)] data-[ending-style]:h-0 data-[ending-style]:opacity-0 data-[starting-style]:h-0 data-[starting-style]:opacity-0',
        className,
      )}
    >
      <div
        className={controlType[density].primary}
        style={{
          ...interiorPaddingStyleXY(insetRadius),
          ...flowingTextStyle(controlType[density].primaryPx),
        } as CSSProperties}
      >
        {children}
      </div>
    </BaseAccordion.Panel>
  );
}
