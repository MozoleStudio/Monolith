import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import type { CSSProperties, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cornerRadius } from '@mozole/monolith-core';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { controlType } from '../../utils/typography.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { interiorPaddingStyleXY } from '../interior-padding.ts';

export interface CollapsibleProps {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

export function Collapsible({
  children,
  open,
  defaultOpen,
  onOpenChange,
  disabled = false,
  className,
  style,
}: CollapsibleProps) {
  return (
    <BaseCollapsible.Root
      data-slot="collapsible"
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}
      disabled={disabled}
      className={cn('w-full', className)}
      style={style}
    >
      {children}
    </BaseCollapsible.Root>
  );
}

export interface CollapsibleTriggerProps {
  children: ReactNode;
  showChevron?: boolean;
  className?: string;
}

export function CollapsibleTrigger({
  children,
  showChevron = true,
  className,
}: CollapsibleTriggerProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const triggerRadius = cornerRadius(isDense ? 28 : 40, 0, density);

  return (
    <BaseCollapsible.Trigger
      data-slot="collapsible-trigger"
      className={withHitArea(
        'monolith-shape monolith-focusable inline-flex w-full cursor-pointer items-center justify-between gap-[var(--space-tight)] font-medium text-[var(--ink-primary)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] active:duration-0 hover:bg-[var(--surface-3)]/70 disabled:cursor-not-allowed disabled:opacity-[var(--disabled-opacity)]',
        controlType[density].primary,
        className,
      )}
      style={
        {
          '--r': `${triggerRadius.toFixed(2)}px`,
          ...interiorPaddingStyleXY(triggerRadius),
        } as CSSProperties
      }
    >
      <span>{children}</span>
      {showChevron && (
        <ChevronDown
          size={isDense ? 12 : 15}
          aria-hidden="true"
          className="shrink-0 text-[var(--ink-muted)] transition-transform duration-[var(--dur-md)] ease-[var(--ease-n3)] [[data-panel-open]_&]:rotate-180"
        />
      )}
    </BaseCollapsible.Trigger>
  );
}

export interface CollapsiblePanelProps {
  children: ReactNode;
  className?: string;
}

export function CollapsiblePanel({ children, className }: CollapsiblePanelProps) {
  const { density } = useMonolith();
  const isDense = density === 'dense';
  const panelRadius = cornerRadius(isDense ? 28 : 40, 0, density);

  return (
    <BaseCollapsible.Panel
      data-slot="collapsible-panel"
      className={cn(
        'h-[var(--collapsible-panel-height)] overflow-hidden text-[var(--ink-secondary)] transition-[height,opacity] duration-[var(--dur-md)] ease-[var(--ease-n3)] data-[ending-style]:h-0 data-[ending-style]:opacity-0 data-[starting-style]:h-0 data-[starting-style]:opacity-0',
        className,
      )}
    >
      <div
        className={controlType[density].primary}
        style={interiorPaddingStyleXY(panelRadius)}
      >
        {children}
      </div>
    </BaseCollapsible.Panel>
  );
}
