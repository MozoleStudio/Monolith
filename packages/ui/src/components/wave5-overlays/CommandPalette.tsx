import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { CONTROL_HEIGHTS, concentricShellPadding, cornerRadius, innerCornerRadius } from '@mozole/monolith-core';
import { CornerDownLeft, Search } from 'lucide-react';
import {
  ConcentricProvider,
  FrostedPrimaryBoundary,
  MonolithPortalScope,
  getSafePadding,
  useFrostedSurface,
  useLocalDirection,
  useMeasuredRadius,
  useMonolith,
} from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { blockInteriorPadding, interiorPaddingStyle, interiorPaddingStyleXY } from '../interior-padding.ts';
import {
  ModalLayerContext,
  captureOpenerFallback,
  filterCommandItems,
  getTopmostModalContainer,
  groupCommandItems,
  isOpenerElementUsable,
  mergeBackdropStyle,
  nextEnabledIndex,
  useModalBackgroundInert,
  useModalFocusTrap,
  useModalOpenerFallback,
  useModalScrollLock,
  useOverlayStackLayer,
  useScrimOriginController,
} from './helpers.ts';
import type { CommandGroupBase, CommandItemBase, ModalLayerState, OpenerFallbackSnapshot } from './helpers.ts';
import { controlType, pinnedControl } from '../../utils/typography.ts';
import { ScrollArea } from '../wave6-data-feedback/ScrollArea.tsx';

export { filterCommandItems, groupCommandItems, nextEnabledIndex };

function subscribeNoop(): () => void {
  return () => {};
}

function getIsApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function getServerIsApplePlatform(): boolean {
  return false;
}

function resolveLiveStatusText(
  isEmpty: boolean,
  emptyContent: ReactNode,
  emptyMessage: ReactNode,
): string {
  if (!isEmpty) return '';
  if (typeof emptyContent === 'string' || typeof emptyContent === 'number') {
    return String(emptyContent);
  }
  if (typeof emptyMessage === 'string' || typeof emptyMessage === 'number') {
    return String(emptyMessage);
  }
  return 'No matching commands.';
}

export interface CommandItem extends CommandItemBase {
  shortcut?: string[];
  icon?: ReactNode;
  onSelect?: (item: CommandItem) => void;
}

export type CommandGroup = CommandGroupBase<CommandItem>;

export interface CommandPaletteProps {
  items: CommandItem[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (item: CommandItem) => void;
  placeholder?: string;
  emptyMessage?: ReactNode;
  renderEmpty?: (query: string) => ReactNode;
  defaultGroupName?: string;
  enableShortcut?: boolean;
  closeOnSelect?: boolean;
  /** Overrides `MonolithProvider`'s `radialScrim` setting for this command palette. */
  radialScrim?: boolean;
  dir?: string;
  className?: string;
  footer?: ReactNode;
}

/**
 * Self-contained modal command search overlay. Manages its own `Portal`, `Backdrop`, focus trap,
 * `Cmd/Ctrl+K` shortcut, and short-viewport height clamping directly — no wrapper parts needed.
 *
 * @example
 * ```tsx
 * <CommandPalette items={commands} open={open} onOpenChange={setOpen} onSelect={runCommand} />
 * ```
 */
export function CommandPalette({
  items,
  open,
  defaultOpen = false,
  onOpenChange,
  onSelect,
  placeholder = 'Type a command or search...',
  emptyMessage = 'No matching commands.',
  renderEmpty,
  defaultGroupName = 'Commands',
  enableShortcut = true,
  closeOnSelect = true,
  radialScrim,
  dir,
  className,
  footer,
}: CommandPaletteProps) {
  const { density, radialScrim: providerRadialScrim } = useMonolith();
  const isApplePlatform = useSyncExternalStore(
    subscribeNoop,
    getIsApplePlatform,
    getServerIsApplePlatform,
  );
  const resolvedRadialScrim = radialScrim ?? providerRadialScrim;
  const scrimController = useScrimOriginController(resolvedRadialScrim);
  const setBackdropRef = useCallback(
    (node: HTMLDivElement | null) => {
      scrimController.registerBackdrop(resolvedRadialScrim ? node : null);
    },
    [scrimController, resolvedRadialScrim],
  );
  const { dir: portalDir, anchor: dirAnchor } = useLocalDirection(dir);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const openerSnapshotRef = useRef<OpenerFallbackSnapshot | null>(null);

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : uncontrolledOpen;
  const stack = useOverlayStackLayer(isOpen, 'modal');

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const setOpenState = useCallback(
    (next: boolean) => {
      if (next && typeof document !== 'undefined') {
        const candidate = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        openerSnapshotRef.current = captureOpenerFallback(candidate);
      }
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  // Reset query and active item index whenever the palette actually transitions closed.
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (prevIsOpen !== isOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setQuery('');
      setActiveIndex(0);
    }
  }

  const popupRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!enableShortcut || typeof window === 'undefined') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.shiftKey ||
        !(event.metaKey || event.ctrlKey) ||
        event.key.toLowerCase() !== 'k'
      ) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          Boolean(
            target.closest(
              '[contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]',
            ),
          ))
      ) {
        return;
      }
      if (!isOpen && getTopmostModalContainer() !== null) {
        return;
      }
      event.preventDefault();
      setOpenState(!isOpen);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableShortcut, isOpen, setOpenState]);

  const filteredItems = useMemo(() => filterCommandItems(items, query), [items, query]);
  const groups = useMemo(
    () => groupCommandItems(filteredItems, defaultGroupName),
    [filteredItems, defaultGroupName],
  );
  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const itemsSignature = useMemo(
    () => flatItems.map((item) => `${item.id}:${item.disabled ? '1' : '0'}`).join('\0'),
    [flatItems],
  );

  // Reset the active index during render only when the query changes or the structural item
  // signature changes (preserving selection across fresh parent array references).
  const [resetQuery, setResetQuery] = useState<string | null>(null);
  const [resetSignature, setResetSignature] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  if (resetQuery !== query || resetSignature !== itemsSignature) {
    const queryChanged = resetQuery !== query;
    setResetQuery(query);
    setResetSignature(itemsSignature);
    if (queryChanged) {
      const firstEnabled = flatItems.findIndex((item) => !item.disabled);
      setActiveIndex(firstEnabled);
      setActiveItemId(firstEnabled !== -1 ? (flatItems[firstEnabled]?.id ?? null) : null);
    } else {
      const preservedIndex =
        activeItemId !== null
          ? flatItems.findIndex((item) => item.id === activeItemId && !item.disabled)
          : -1;
      const nextIdx =
        preservedIndex !== -1 ? preservedIndex : flatItems.findIndex((item) => !item.disabled);
      setActiveIndex(nextIdx);
      setActiveItemId(nextIdx !== -1 ? (flatItems[nextIdx]?.id ?? null) : null);
    }
  }

  const setActiveSelection = useCallback(
    (nextIndex: number) => {
      setActiveIndex(nextIndex);
      setActiveItemId(nextIndex >= 0 ? (flatItems[nextIndex]?.id ?? null) : null);
    },
    [flatItems],
  );

  const activeItem = activeIndex >= 0 ? flatItems[activeIndex] : undefined;

  useEffect(() => {
    if (!activeItem) return;
    const el = optionRefs.current.get(activeItem.id);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [activeItem]);

  const selectItem = (item: CommandItem) => {
    if (item.disabled) return;
    item.onSelect?.(item);
    onSelect?.(item);
    if (closeOnSelect) {
      setOpenState(false);
    }
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.key === 'Process') {
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSelection(nextEnabledIndex(flatItems, Math.max(-1, activeIndex), 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveSelection(nextEnabledIndex(flatItems, Math.max(0, activeIndex), -1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setActiveSelection(flatItems.findIndex((item) => !item.disabled));
    } else if (event.key === 'End') {
      event.preventDefault();
      for (let i = flatItems.length - 1; i >= 0; i--) {
        if (!flatItems[i]?.disabled) {
          setActiveSelection(i);
          break;
        }
      }
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      const target = flatItems[activeIndex];
      if (target && !target.disabled) {
        event.preventDefault();
        selectItem(target);
      }
    }
  };

  const itemHeight = CONTROL_HEIGHTS[density].md;
  const itemRadius = cornerRadius(itemHeight, 0, density);
  const searchHeight = CONTROL_HEIGHTS[density].md;
  const searchRadius = cornerRadius(searchHeight, 0, density);
  // The keycap's short side is the constant its corner radius solves, so the box never outgrows it.
  const kbdShortSide = 20;
  const kbdRadius = cornerRadius(kbdShortSide, 0, density);
  const kbdStyle = {
    '--r': `${kbdRadius.toFixed(2)}px`,
    height: `${kbdShortSide}px`,
    ...interiorPaddingStyle(kbdRadius),
  } as CSSProperties;
  const { radius, shortSide, measureRef } = useMeasuredRadius<HTMLDivElement>(
    null,
    density === 'dense' ? 280 : 340,
    0,
    { standalone: true },
  );
  // The palette root mounts with the app shell, not with its dialog, so it only claims the top of
  // the frosted stack while it is open.
  const { surfaceClass } = useFrostedSurface({ primary: isOpen });
  const safePad = getSafePadding(radius);
  const chromePadX = safePad.x;
  const chromePadY = blockInteriorPadding(radius);
  const listPad = Math.min(chromePadX, concentricShellPadding(radius, itemRadius, 0));
  const nestedItemR = innerCornerRadius(shortSide, listPad, density, 1);
  const computedItemRadius = nestedItemR > 0 ? Math.min(itemRadius, nestedItemR) : itemRadius;
  const computedSearchRadius = nestedItemR > 0 ? Math.min(searchRadius, nestedItemR) : searchRadius;

  // The palette is a modal layer too: it locks the canvas and closes the page behind it while it
  // is open, and it keeps focusing its own filter input as the entry point.
  const modalLayer = useMemo<ModalLayerState>(
    () => ({
      open: isOpen,
      modal: true,
      trapFocus: true,
      stackTier: stack.tier,
      stackOffset: stack.offset,
      depth: stack.depth,
      zIndex: stack.zIndex,
      popupZIndex: stack.popupZIndex,
    }),
    [isOpen, stack],
  );
  const setPopupRef = useCallback(
    (node: HTMLDivElement | null) => {
      popupRef.current = node;
      measureRef(node);
      scrimController.registerPopup(node);
    },
    [measureRef, scrimController],
  );
  useModalScrollLock(isOpen);
  useModalBackgroundInert(isOpen);
  useModalFocusTrap(isOpen, popupRef);
  useModalOpenerFallback(isOpen, true, popupRef, openerSnapshotRef);

  let runningIndex = -1;
  let emptyContent: ReactNode = null;
  if (groups.length === 0) {
    emptyContent = renderEmpty ? renderEmpty(query) : emptyMessage;
  }
  const isSimpleEmptyText =
    typeof emptyContent === 'string' || typeof emptyContent === 'number';
  const liveStatusText = resolveLiveStatusText(groups.length === 0, emptyContent, emptyMessage);
  const resolveFinalFocus = useCallback(() => {
    const snapshot = openerSnapshotRef.current;
    return !snapshot || isOpenerElementUsable(snapshot.opener);
  }, []);

  return (
    <>
      {dirAnchor}
      <ModalLayerContext.Provider value={modalLayer}>
        <BaseDialog.Root
          open={isOpen}
          onOpenChange={(next) => setOpenState(next)}
        >
          <BaseDialog.Portal>
            <MonolithPortalScope dir={portalDir}>
              <BaseDialog.Backdrop
                ref={setBackdropRef}
                style={mergeBackdropStyle(undefined, stack.zIndex, { radialScrim: resolvedRadialScrim })}
                className={cn(
                  'fixed inset-0 z-[var(--z-modal)] opacity-75',
                  'transition-opacity duration-[var(--dur-lg)] ease-[var(--ease-c2)]',
                  'data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:pointer-events-none',
                )}
              />
              <BaseDialog.Viewport
                style={{ zIndex: stack.zIndex }}
                className="fixed inset-0 z-[var(--z-modal)] flex items-start justify-center overflow-y-auto px-[var(--space-loose)] py-[var(--space-block)] [@media(min-width:640px)_and_(min-height:540px)]:pt-[12vh]"
              >
          <BaseDialog.Popup
            data-slot="command-palette"
            data-origin="top"
            aria-modal="true"
            ref={setPopupRef}
            initialFocus={inputRef}
            finalFocus={resolveFinalFocus}
            aria-label="Command Palette"
            style={{ '--r': `${radius.toFixed(2)}px` } as CSSProperties}
            className={cn(
              'monolith-shape [--glass-elevation:var(--shadow-4)] relative flex max-h-full w-full max-w-[var(--panel-command)] flex-col overflow-hidden',
              surfaceClass,
              'monolith-modal-motion',
              className,
            )}
          >
            <FrostedPrimaryBoundary active={isOpen}>
            <ConcentricProvider standalone outerShortSide={shortSide} accumulatedPadding={listPad} borderWidth={1}>
              <div
                style={{ padding: `${listPad}px` }}
                className="shrink-0 border-b border-[var(--border-subtle)]"
              >
                <div
                  style={{
                    '--r': `${computedSearchRadius.toFixed(2)}px`,
                    minHeight: `${searchHeight}px`,
                    ...interiorPaddingStyle(computedSearchRadius),
                  } as CSSProperties}
                  className={cn(
                    'monolith-shape relative flex items-center gap-[var(--space-sibling)] pointer-coarse:min-h-[var(--touch-min)]',
                    'has-[:focus-visible]:after:pointer-events-none has-[:focus-visible]:after:absolute has-[:focus-visible]:after:inset-0 has-[:focus-visible]:after:z-1 has-[:focus-visible]:after:content-[""]',
                    'has-[:focus-visible]:after:border-[length:var(--focus-ring-width)] has-[:focus-visible]:after:border-solid has-[:focus-visible]:after:border-[var(--accent-focus)]',
                    'has-[:focus-visible]:after:[border-radius:inherit] has-[:focus-visible]:after:[corner-shape:inherit]',
                    'forced-colors:has-[:focus-visible]:after:border-[Highlight]',
                  )}
                >
                  <Search size={15} className="shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    data-slot="command-palette-input"
                    type="text"
                    role="combobox"
                    aria-label={placeholder}
                    aria-autocomplete="list"
                    aria-expanded={isOpen}
                    aria-controls={listId}
                    aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    placeholder={placeholder}
                    className={cn(
                      'w-full bg-transparent text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] outline-none',
                      controlType[density].primary,
                    )}
                  />
                  <kbd
                    style={kbdStyle}
                    className={cn(
                      'monolith-shape inline-flex shrink-0 items-center justify-center border border-[var(--border-subtle)] bg-[var(--surface-3)]',
                      `font-mono ${pinnedControl.denseSecondary} leading-tight text-[var(--ink-muted)]`,
                    )}
                  >
                    ESC
                  </kbd>
                </div>
              </div>

              <div role="status" aria-live="polite" className="sr-only">
                {liveStatusText}
              </div>

              <ScrollArea
                flush
                viewportTabIndex={-1}
                cornerInset={Math.max(4, Math.ceil(listPad))}
                className="min-h-0 flex-1 max-h-[min(var(--panel-list-max),50vh)] w-full"
                viewportClassName="min-h-0 flex-1 max-h-[min(var(--panel-list-max),50vh)]"
                viewportProps={
                  groups.length > 0
                    ? {
                        id: listId,
                        role: 'listbox',
                        'aria-label': 'Commands',
                      }
                    : {
                        id: listId,
                      }
                }
                viewportStyle={{ padding: `${listPad}px` }}
                contentStyle={{ minWidth: '100%' }}
              >
                {groups.length === 0 ? (
                  <div
                    className={
                      isSimpleEmptyText
                        ? cn(
                            'text-center text-[var(--ink-muted)]',
                            density === 'dense' ? 'py-[var(--space-block)]' : 'py-[var(--space-gutter)]',
                            controlType[density].primary,
                          )
                        : undefined
                    }
                  >
                    {emptyContent}
                  </div>
                ) : (
                  groups.map((group, groupIdx) => {
                    const groupLabelId = `${listId}-group-${groupIdx}`;
                    return (
                    <div key={group.name} role="group" aria-labelledby={groupLabelId} className="mb-[var(--space-tight)] last:mb-0">
                      <div
                        id={groupLabelId}
                        style={interiorPaddingStyle(computedItemRadius)}
                        className={cn(
                          `font-mono uppercase tracking-wider ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`,
                          density === 'dense' ? 'py-[var(--space-inline)]' : 'py-[var(--space-micro)]',
                        )}
                      >
                        {group.name}
                      </div>
                      <div className="flex flex-col gap-[var(--space-hairline)]">
                        {group.items.map((item) => {
                          runningIndex += 1;
                          const itemIdx = runningIndex;
                          const isActive = itemIdx === activeIndex;

                          return (
                            <button
                              key={item.id}
                              ref={(el) => {
                                if (el) optionRefs.current.set(item.id, el);
                                else optionRefs.current.delete(item.id);
                              }}
                              id={`${listId}-${item.id}`}
                              type="button"
                              tabIndex={-1}
                              role="option"
                              aria-selected={isActive}
                              aria-disabled={item.disabled || undefined}
                              data-highlighted={isActive ? '' : undefined}
                              disabled={item.disabled}
                              onMouseEnter={() => {
                                if (!item.disabled) setActiveSelection(itemIdx);
                              }}
                              onClick={() => selectItem(item)}
                              style={{
                                '--r': `${computedItemRadius.toFixed(2)}px`,
                                ...interiorPaddingStyleXY(computedItemRadius),
                              } as CSSProperties}
                              className={cn(
                                'monolith-shape monolith-focus-directional relative flex w-full cursor-pointer items-center justify-between gap-[var(--space-sibling)] text-start outline-none',
                                'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
                                'disabled:opacity-[var(--disabled-opacity)] disabled:cursor-not-allowed disabled:shadow-none',
                                'min-h-[var(--ctrl-row)] pointer-coarse:min-h-[var(--touch-min)]',
                                controlType[density].primary,
                                isActive
                                  ? 'text-[var(--ink-primary)]'
                                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-3)]/60',
                              )}
                            >
                              <span className="flex min-w-0 items-center gap-[var(--space-snug)]">
                                {item.icon && (
                                  <span
                                    className={cn(
                                      'shrink-0',
                                      isActive ? 'text-[var(--accent-focus)]' : 'text-[var(--ink-muted)]',
                                    )}
                                    aria-hidden="true"
                                  >
                                    {item.icon}
                                  </span>
                                )}
                                <span className="flex min-w-0 flex-col">
                                  <span className="truncate font-medium">{item.label}</span>
                                  {item.description && (
                                    <span className={`truncate ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}>
                                      {item.description}
                                    </span>
                                  )}
                                </span>
                              </span>

                              <span className="flex shrink-0 items-center gap-[var(--space-inline)]">
                                {item.shortcut?.map((key, keyIdx) => (
                                  <kbd
                                    key={`${key}-${keyIdx}`}
                                    style={kbdStyle}
                                    className={`monolith-shape inline-flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--surface-2)] font-mono ${pinnedControl.denseSecondary} leading-tight text-[var(--ink-muted)]`}
                                  >
                                    {key}
                                  </kbd>
                                ))}
                                {isActive && !item.shortcut?.length && (
                                  <CornerDownLeft size={15} className="text-[var(--accent-focus)]" aria-hidden="true" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    );
                  })
                )}
              </ScrollArea>

              <div
                style={{
                  paddingLeft: `${chromePadX}px`,
                  paddingRight: `${chromePadX}px`,
                  paddingTop: `${chromePadY}px`,
                  paddingBottom: `${chromePadY}px`,
                }}
                className={`flex shrink-0 items-center justify-between border-t border-[var(--border-subtle)] ${pinnedControl.denseSecondary} text-[var(--ink-muted)]`}
              >
                {footer ?? (
                  <>
                    <span className="flex items-center gap-[var(--space-sibling)]">
                      <span>↑↓ Navigate</span>
                      <span>↵ Select</span>
                    </span>
                    {enableShortcut && (
                      <span className="font-mono">{isApplePlatform ? '⌘K' : 'Ctrl+K'}</span>
                    )}
                  </>
                )}
              </div>
            </ConcentricProvider>
            </FrostedPrimaryBoundary>
          </BaseDialog.Popup>
            </BaseDialog.Viewport>
            </MonolithPortalScope>
          </BaseDialog.Portal>
        </BaseDialog.Root>
      </ModalLayerContext.Provider>
    </>
  );
}
