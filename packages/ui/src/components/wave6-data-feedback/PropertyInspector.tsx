import { useId, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import { ChevronDown } from 'lucide-react';
import { ROW_HEIGHTS, concentricShellPadding, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import {
  getSafePadding,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { isolateBidiChildren } from '../../utils/bidi.tsx';
import { interiorPaddingStyleXY } from '../interior-padding.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';

export interface PropertyInspectorItem {
  id: string;
  label: string;
  value: ReactNode;
  unit?: string;
  mono?: boolean;
  description?: string;
  htmlFor?: string;
  labelId?: string;
}

export interface PropertyInspectorSection {
  id: string;
  title: string;
  defaultOpen?: boolean;
  items: readonly PropertyInspectorItem[];
}

export interface PropertyInspectorProps {
  title?: string;
  sections: readonly PropertyInspectorSection[];
  className?: string;
  style?: CSSProperties;
}

export function PropertyInspector({
  title,
  sections,
  className,
  style,
}: PropertyInspectorProps) {
  const { density } = useMonolith();
  const instanceId = useId();
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLElement>(null, 220, 0);
  const isDense = density === 'dense';

  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const section of sections) {
      initial[section.id] = section.defaultOpen ?? true;
    }
    return initial;
  });

  const setSectionOpen = (id: string, nextOpen: boolean) => {
    setOpenMap((prev) => ({ ...prev, [id]: nextOpen }));
  };

  const pad = getSafePadding(radius);
  const triggerOwnRadius = cornerRadius(ROW_HEIGHTS[density], 0, density);
  const bodyPad = concentricShellPadding(radius, triggerOwnRadius, 1);
  const nestedTriggerR = innerCornerRadius(shortSide, bodyPad, density, 1);
  const triggerRadius = nestedTriggerR > 0 ? Math.min(triggerOwnRadius, nestedTriggerR) : triggerOwnRadius;

  return (
    <aside
      data-slot="property-inspector"
      ref={measureRef}
      aria-label={title ?? 'Property inspector'}
      className={cn(
        'monolith-shape overflow-hidden border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--ink-primary)] transition-[border-radius,padding] duration-[var(--dur-md)] ease-[var(--ease-n3)]',
        className,
      )}
      style={{ '--r': `${radius.toFixed(2)}px`, ...style } as CSSProperties}
    >
      {title && (
        <div
          className={cn(
            'border-b border-[var(--border-subtle)] bg-[var(--surface-3)]/50 font-medium text-[var(--ink-primary)]',
            controlType[density].primary,
          )}
          style={{
            paddingLeft: `${pad.x}px`,
            paddingRight: `${pad.x}px`,
            paddingTop: `${pad.y}px`,
            paddingBottom: `${pad.y}px`,
          }}
        >
          {title}
        </div>
      )}

      <div
        className="flex flex-col gap-[var(--space-inline)]"
        style={{ padding: `${bodyPad}px` }}
      >
        {sections.map((section) => {
          const defaultOpen = section.defaultOpen ?? true;
          const isOpen = openMap[section.id] ?? defaultOpen;
          const headingId = `${instanceId}-sec-${section.id}`;
          const panelId = `${instanceId}-panel-${section.id}`;
          return (
            <BaseCollapsible.Root
              key={section.id}
              open={isOpen}
              onOpenChange={(next) => setSectionOpen(section.id, next)}
              render={<section aria-labelledby={headingId} />}
            >
              <BaseCollapsible.Trigger
                id={headingId}
                aria-controls={panelId}
                className={cn(
                  'monolith-shape monolith-focus-directional flex w-full cursor-pointer items-center justify-between text-start font-medium uppercase tracking-wider text-[var(--ink-secondary)] outline-none transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] hover:bg-[var(--surface-3)]/75 hover:text-[var(--ink-primary)] pointer-coarse:min-h-[var(--touch-min)]',
                  pinnedControl.denseSecondary,
                )}
                style={
                  {
                    '--r': `${triggerRadius.toFixed(2)}px`,
                    ...interiorPaddingStyleXY(triggerOwnRadius),
                  } as CSSProperties
                }
              >
                <span>{section.title}</span>
                <ChevronDown
                  size={isDense ? 12 : 15}
                  aria-hidden="true"
                  className={cn(
                    'transition-transform duration-[var(--dur-md)] ease-[var(--ease-n3)]',
                    !isOpen && '-rotate-90 rtl:rotate-90',
                  )}
                />
              </BaseCollapsible.Trigger>

              <BaseCollapsible.Panel
                id={panelId}
                keepMounted
                data-panel-open={isOpen ? '' : undefined}
                className="h-[var(--collapsible-panel-height)] overflow-hidden transition-[height,opacity] duration-[var(--dur-md)] ease-[var(--ease-n3)] data-[ending-style]:h-0 data-[ending-style]:opacity-0 data-[starting-style]:h-0 data-[starting-style]:opacity-0"
              >
                <dl
                  className={cn(isDense ? 'space-y-[var(--space-inline)]' : 'space-y-[var(--space-tight)]')}
                  style={interiorPaddingStyleXY(triggerOwnRadius)}
                >
                  {section.items.map((item) => {
                    const isPrimitiveValue =
                      typeof item.value === 'string' ||
                      typeof item.value === 'number';
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          'grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-[var(--space-tight)]',
                          controlType[density].primary,
                        )}
                      >
                        <dt
                          id={!item.htmlFor ? item.labelId : undefined}
                          title={item.description}
                          className="truncate text-[var(--ink-muted)]"
                        >
                          {item.htmlFor ? (
                            <label htmlFor={item.htmlFor} id={item.labelId} className="cursor-pointer">
                              {item.label}
                            </label>
                          ) : (
                            item.label
                          )}
                        </dt>
                        <dd
                          className={cn(
                            'flex min-w-0 items-center justify-end gap-[var(--space-inline)] text-end text-[var(--ink-primary)]',
                            item.mono !== false && 'font-mono tabular-nums',
                          )}
                        >
                          {item.unit ? (
                            <span
                              dir="ltr"
                              className="inline-flex min-w-0 items-center gap-[var(--space-inline)]"
                            >
                              <span className={cn(isPrimitiveValue ? 'truncate' : 'min-w-0')}>
                                {isolateBidiChildren(item.value, `prop-${item.id}`)}
                              </span>
                              <span className={`shrink-0 ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
                                {item.unit}
                              </span>
                            </span>
                          ) : (
                            <span className={cn(isPrimitiveValue ? 'truncate' : 'min-w-0')}>
                              {isolateBidiChildren(item.value, `prop-${item.id}`)}
                            </span>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </BaseCollapsible.Panel>
            </BaseCollapsible.Root>
          );
        })}
      </div>
    </aside>
  );
}
