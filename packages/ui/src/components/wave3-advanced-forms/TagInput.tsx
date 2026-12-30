import { useRef, useState, useCallback } from 'react';
import type { CSSProperties, ClipboardEvent, InputHTMLAttributes, KeyboardEvent, Ref } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import { X } from 'lucide-react';
import { CONTROL_HEIGHTS, GAMMA, concentricShellPadding, cornerRadius, stripShellPadding } from '@mozole/monolith-core';
import { mergeAriaIds } from '../../utils/aria.ts';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType } from '../../utils/typography.ts';
import { inlineInteriorPadding, interiorPaddingStyle } from '../interior-padding.ts';
import { useFieldScope } from '../wave2-core-forms/Field.tsx';
import {
  ConcentricProvider,
  useMonolith,
  useConcentricRadius,
  useMeasuredRadius,
} from '../../context/MonolithProvider.tsx';
import { canAddTag, normalizeTag, shapeStyle } from './helpers.ts';

export interface TagInputProps {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  placeholder?: string;
  maxTags?: number;
  allowDuplicates?: boolean;
  separators?: string[];
  disabled?: boolean;
  invalid?: boolean;
  name?: string;
  id?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  className?: string;
}

interface TagChipProps {
  label: string;
  chipHeight: number;
  disabled: boolean;
  dense: boolean;
  onRemove: () => void;
}

function TagChip({
  label,
  chipHeight,
  disabled,
  dense,
  onRemove,
}: TagChipProps) {
  const { density } = useMonolith();
  const chipRadius = useConcentricRadius(chipHeight, 0);
  const removeBtnSize = dense ? 20 : 24;
  const chipPadV = Math.max(0, (chipHeight - 2 - removeBtnSize) / 2);
  const chipPadX = inlineInteriorPadding(chipRadius);
  const chipPad = Math.min(chipPadV, chipPadX);
  const removeBtnRadius = Math.min(
    cornerRadius(removeBtnSize, 0, density),
    Math.max(0, chipRadius - 1 - GAMMA * chipPad),
  );

  return (
    <span
      style={shapeStyle(chipRadius, {
        '--tag-chip-h': `${chipHeight}px`,
        ...interiorPaddingStyle(chipRadius),
      } as CSSProperties)}
      className={cn(
        'monolith-shape inline-flex items-center gap-[var(--space-inline)]',
        'h-[var(--tag-chip-h)] pointer-coarse:h-[var(--touch-min)]',
        'bg-[var(--surface-3)] text-[var(--ink-primary)] border border-[var(--border-subtle)]',
        controlType[density].primary,
        'leading-tight',
        'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
      )}
    >
      <span className="truncate max-w-[20ch]" title={label}>
        {label}
      </span>
      {!disabled ? (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`Remove ${label}`}
          style={shapeStyle(removeBtnRadius)}
          className={withHitArea(
            'monolith-shape monolith-focusable inline-flex shrink-0 items-center justify-center',
            'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]',
            'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
            dense ? 'size-5' : 'size-6',
            'pointer-coarse:size-[var(--touch-min)]',
          )}
        >
          <X size={12} aria-hidden="true" />
        </button>
      ) : null}
    </span>
  );
}

export function TagInput({
  value,
  defaultValue = [],
  onChange,
  placeholder = 'Add tag…',
  maxTags,
  allowDuplicates = false,
  separators = [','],
  disabled = false,
  invalid = false,
  name,
  id,
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
  className,
}: TagInputProps) {
  const { density } = useMonolith();
  const {
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    name: fieldName,
    labelId: fieldLabelId,
    describedBy: fieldDescribedBy,
  } = useFieldScope();
  const isInvalid = Boolean(invalid || fieldInvalid);
  const isDisabled = Boolean(disabled || fieldDisabled);
  const resolvedName = name ?? fieldName;
  const isDense = density === 'dense';
  const [internalTags, setInternalTags] = useState<string[]>(defaultValue);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);

  const isControlled = value !== undefined;
  const tags = isControlled ? value : internalTags;

  const containerMinHeight = isDense
    ? CONTROL_HEIGHTS.dense.md
    : CONTROL_HEIGHTS.editorial.md;
  const chipHeight = isDense
    ? CONTROL_HEIGHTS.dense.sm
    : CONTROL_HEIGHTS.editorial.chip;
  const chipRadius = cornerRadius(chipHeight, 0, density);
  const {
    measureRef,
    radius: outerRadius,
    shortSide: measuredShortSide,
  } = useMeasuredRadius<HTMLDivElement>(null, containerMinHeight, 0);
  const containerPad = Math.max(
    stripShellPadding(chipHeight, density, 1),
    concentricShellPadding(outerRadius, chipRadius, 1),
  );
  // Match uniform shell padding to vertical centering so straight-wall and top/bottom gaps agree
  // on single-row controls (e.g. 6.5px for a 30px chip inside a 45px editorial bordered shell).
  const effectiveShellPad = Math.max(
    containerPad,
    Math.max(0, (containerMinHeight - 2 - chipHeight) / 2),
  );

  const commitTags = useCallback(
    (next: string[]) => {
      if (!isControlled) {
        setInternalTags(next);
      }
      onChange?.(next);
    },
    [isControlled, onChange],
  );

  const tryAddTags = useCallback(
    (rawItems: string[]) => {
      const next = [...tags];
      let added = false;
      for (const raw of rawItems) {
        const normalized = normalizeTag(raw);
        if (canAddTag(next, normalized, { allowDuplicates, maxTags })) {
          next.push(normalized);
          added = true;
        }
      }
      if (added) {
        commitTags(next);
      }
      return added;
    },
    [allowDuplicates, commitTags, maxTags, tags],
  );

  const tryAddTag = useCallback(
    (raw: string) => {
      if (tryAddTags([raw])) {
        setDraft('');
      }
    },
    [tryAddTags],
  );

  const removeTagAt = useCallback(
    (index: number) => {
      const next = tags.filter((_, idx) => idx !== index);
      commitTags(next);
    },
    [commitTags, tags],
  );

  const limitReached = maxTags !== undefined && tags.length >= maxTags;

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (
      isDisabled ||
      isComposingRef.current ||
      e.nativeEvent.isComposing ||
      e.key === 'Process'
    ) {
      return;
    }

    if (e.key === 'Backspace' && draft.length === 0 && tags.length > 0) {
      e.preventDefault();
      removeTagAt(tags.length - 1);
      return;
    }

    if (e.key === 'Enter' || separators.some((sep) => sep.length > 0 && sep === e.key)) {
      e.preventDefault();
      if (!limitReached && draft.trim().length > 0) {
        tryAddTag(draft);
      }
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    if (isDisabled || limitReached) return;
    const validSeparators = separators.filter((sep) => sep.length > 0);
    if (validSeparators.length === 0) return;

    const text = e.clipboardData.getData('text');
    const hasSeparator = validSeparators.some((sep) => text.includes(sep));
    if (!hasSeparator) return;

    e.preventDefault();
    const escaped = validSeparators
      .map((s) => s.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    const parts = text.split(new RegExp(escaped, 'g'));
    tryAddTags(parts);
  };

  const resolvedAriaLabel =
    ariaLabel !== undefined ? ariaLabel : fieldLabelId ? undefined : 'Tag input';

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- click only forwards focus to the nested text input, which is keyboard reachable with Tab
    <div
      data-slot="tag-input"
      data-invalid={isInvalid ? '' : undefined}
      ref={measureRef}
      onClick={() => {
        if (!isDisabled) inputRef.current?.focus();
      }}
      style={shapeStyle(outerRadius, {
        minHeight: `${containerMinHeight}px`,
        padding: `${effectiveShellPad}px`,
      })}
      className={cn(
        'monolith-shape flex flex-wrap items-center w-full',
        isDense ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-micro)]',
        'bg-[var(--surface-2)] border transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)] has-[:focus-visible]:[transition:none]',
        isInvalid
          ? 'border-[var(--status-danger-border)] [transition:none]'
          : 'border-[var(--border-strong)] hover:border-[var(--border-hover)] focus-within:border-[var(--border-strong)] has-[:focus-visible]:border-[var(--accent-focus)]',
        'has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-ring-width)] has-[:focus-visible]:outline-offset-[var(--focus-ring-offset)] has-[:focus-visible]:outline-[var(--accent-focus)] has-[[aria-invalid=true]:focus-visible]:outline-[var(--status-danger-ink)]',
        isDisabled && 'opacity-[var(--disabled-opacity)] cursor-not-allowed',
        !isDisabled && 'cursor-text',
        className,
      )}
    >
      {resolvedName ? <input type="hidden" name={resolvedName} value={tags.join(',')} /> : null}
      <ConcentricProvider
        outerShortSide={measuredShortSide}
        accumulatedPadding={effectiveShellPad}
        borderWidth={1}
      >
        {tags.map((tag, index) => (
          <TagChip
            key={`${tag}-${index}`}
            label={tag}
            chipHeight={chipHeight}
            disabled={isDisabled}
            dense={isDense}
            onRemove={() => removeTagAt(index)}
          />
        ))}
      </ConcentricProvider>

      <BaseField.Control
        {...(id !== undefined ? { id } : {})}
        disabled={isDisabled}
        render={(controlProps) => {
          const inputControlProps = controlProps as InputHTMLAttributes<HTMLInputElement> & {
            ref?: Ref<HTMLInputElement>;
          };
          const controlInvalid =
            inputControlProps['aria-invalid'] === true ||
            inputControlProps['aria-invalid'] === 'true';
          const resolvedInvalid = isInvalid || controlInvalid || undefined;
          const resolvedDisabled = isDisabled || Boolean(inputControlProps.disabled);
          const resolvedDescribedBy = mergeAriaIds(
            inputControlProps['aria-describedby'],
            fieldDescribedBy,
            ariaDescribedBy,
          );
          const resolvedLabelledBy =
            resolvedAriaLabel !== undefined
              ? undefined
              : inputControlProps['aria-labelledby'] ?? fieldLabelId ?? undefined;

          return (
            <input
              {...inputControlProps}
              ref={(node) => {
                inputRef.current = node;
                const ctrlRef = inputControlProps.ref;
                if (typeof ctrlRef === 'function') ctrlRef(node);
                else if (ctrlRef && typeof ctrlRef === 'object' && 'current' in ctrlRef) {
                  (ctrlRef as { current: HTMLInputElement | null }).current = node;
                }
              }}
              name={undefined}
              defaultValue={undefined}
              type="text"
              value={draft}
              disabled={resolvedDisabled}
              readOnly={limitReached}
              aria-label={resolvedAriaLabel}
              aria-labelledby={resolvedLabelledBy}
              aria-invalid={resolvedInvalid}
              aria-describedby={resolvedDescribedBy}
              placeholder={
                limitReached
                  ? ''
                  : tags.length === 0
                    ? placeholder
                    : ''
              }
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={() => {
                isComposingRef.current = false;
              }}
              onChange={(e) => {
                inputControlProps.onChange?.(e);
                if (!limitReached) setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                inputControlProps.onKeyDown?.(e);
                handleKeyDown(e);
              }}
              onPaste={handlePaste}
              onBlur={(e) => {
                inputControlProps.onBlur?.(e);
                if (!limitReached && draft.trim().length > 0) {
                  tryAddTag(draft);
                }
              }}
              style={{ '--tag-chip-h': `${chipHeight}px` } as CSSProperties}
              className={cn(
                'flex-1 min-w-[min(100%,6ch)] bg-transparent outline-none',
                'min-h-[var(--tag-chip-h)] pointer-coarse:min-h-[var(--touch-min)]',
                'text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)]',
                isDense ? 'px-[var(--space-micro)]' : 'px-[var(--space-tight)]',
                controlType[density].primary,
                'leading-tight',
                'disabled:cursor-not-allowed',
              )}
            />
          );
        }}
      />
    </div>
  );
}
