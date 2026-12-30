import { useEffect, useId, useRef, useState, useCallback } from 'react';
import type { ChangeEvent, DragEvent, KeyboardEvent } from 'react';
import { AlertCircle, FileText, Trash2, Upload } from 'lucide-react';
import { CONTROL_HEIGHTS } from '@mozole/monolith-core';
import { mergeAriaIds } from '../../utils/aria.ts';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType } from '../../utils/typography.ts';
import { blockInteriorPadding, interiorPaddingStyle } from '../interior-padding.ts';
import { useFieldScope } from '../wave2-core-forms/Field.tsx';
import {
  useMonolith,
  useConcentricRadius,
  useMeasuredRadius,
} from '../../context/MonolithProvider.tsx';
import { formatFileSize, shapeStyle, validateFiles } from './helpers.ts';
import type { FileValidationMessages } from './helpers.ts';

export interface FileDropzoneLabels extends FileValidationMessages {
  accepted?: (accept: string) => string;
  maxSize?: (formattedMaxSize: string) => string;
  maxFiles?: (maxFiles: number) => string;
  selectedFiles?: string;
  removeFile?: (fileName: string) => string;
}

export interface FileDropzoneProps {
  files?: File[];
  defaultFiles?: File[];
  onFilesChange?: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  maxSizeBytes?: number;
  maxFiles?: number;
  disabled?: boolean;
  label?: string;
  description?: string;
  labels?: FileDropzoneLabels;
  invalid?: boolean;
  errorMessage?: string;
  onError?: (errors: string[]) => void;
  id?: string;
  'aria-describedby'?: string;
  className?: string;
}

interface FileRowProps {
  file: File;
  rowHeight: number;
  dense: boolean;
  disabled: boolean;
  removeLabel: string;
  onRemove: () => void;
}

function FileRow({ file, rowHeight, dense, disabled, removeLabel, onRemove }: FileRowProps) {
  const { density } = useMonolith();
  const rowRadius = useConcentricRadius(rowHeight, 0);
  const { radius: removeBtnRadius, measureRef: removeBtnRef } = useMeasuredRadius<HTMLButtonElement>(null, CONTROL_HEIGHTS[density].chip, 0);

  return (
    <li
      style={shapeStyle(rowRadius, {
        minHeight: `${rowHeight}px`,
        ...interiorPaddingStyle(rowRadius),
      })}
      className={cn(
        'monolith-shape flex items-center justify-between gap-[var(--space-sibling)]',
        'bg-[var(--surface-2)] border border-[var(--border-subtle)]',
        controlType[density].primary,
        'leading-none',
      )}
    >
      <div className="flex items-center gap-[var(--space-snug)] min-w-0">
        <FileText
          size={dense ? 12 : 15}
          className="shrink-0 text-[var(--ink-secondary)]"
          aria-hidden="true"
        />
        <span className="truncate text-[var(--ink-primary)] font-medium">
          {file.name}
        </span>
        <span className={cn('shrink-0 font-mono text-[var(--ink-muted)]', controlType[density].secondary)}>
          {formatFileSize(file.size)}
        </span>
      </div>
      {!disabled ? (
        <button
          ref={removeBtnRef}
          type="button"
          onClick={onRemove}
          aria-label={removeLabel}
          style={shapeStyle(removeBtnRadius, interiorPaddingStyle(removeBtnRadius, 'block'))}
          className={withHitArea(
            'monolith-shape monolith-focusable inline-flex items-center justify-center',
            'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--surface-3)]',
            'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          )}
        >
          <Trash2 size={dense ? 12 : 15} aria-hidden="true" />
        </button>
      ) : null}
    </li>
  );
}

export function FileDropzone({
  files,
  defaultFiles = [],
  onFilesChange,
  accept,
  multiple = true,
  maxSizeBytes,
  maxFiles,
  disabled = false,
  label = 'Drop files here or click to browse',
  description,
  labels,
  invalid = false,
  errorMessage,
  onError,
  id,
  'aria-describedby': ariaDescribedBy,
  className,
}: FileDropzoneProps) {
  const { density } = useMonolith();
  const {
    inField,
    invalid: fieldInvalid,
    disabled: fieldDisabled,
    describedBy: fieldDescribedBy,
    labelId: fieldLabelId,
    registerGroupControl,
  } = useFieldScope();
  const isDisabled = Boolean(disabled || fieldDisabled);
  const isDense = density === 'dense';
  const errorId = useId();
  const dropzoneLabelId = useId();
  const [internalFiles, setInternalFiles] = useState<File[]>(defaultFiles);
  const [isDragging, setIsDragging] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!inField) return;
    return registerGroupControl();
  }, [inField, registerGroupControl]);

  const isControlled = files !== undefined;
  const currentFiles = isControlled ? files : internalFiles;

  const zoneHeight = isDense ? 112 : 156;
  const rowHeight = isDense
    ? CONTROL_HEIGHTS.dense.lg
    : CONTROL_HEIGHTS.editorial.sm;
  const { measureRef, radius: outerRadius } =
    useMeasuredRadius<HTMLDivElement>(null, zoneHeight, 0);
  const zonePad = blockInteriorPadding(outerRadius);
  const alertRadius = useConcentricRadius(rowHeight, 0);

  const commitFiles = useCallback(
    (next: File[]) => {
      if (!isControlled) {
        setInternalFiles(next);
      }
      onFilesChange?.(next);
    },
    [isControlled, onFilesChange],
  );

  const ingestFileList = useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      if (list.length === 0) return;

      const { acceptedIndices, errors } = validateFiles(list, {
        accept,
        maxSizeBytes,
        maxFiles: multiple ? maxFiles : 1,
        existingCount: multiple ? currentFiles.length : 0,
        messages: labels,
      });

      setValidationErrors(errors);
      if (errors.length > 0) {
        onError?.(errors);
      }

      if (acceptedIndices.length > 0) {
        const accepted = acceptedIndices
          .map((idx) => list[idx])
          .filter((f): f is File => f !== undefined);
        const next = multiple ? [...currentFiles, ...accepted] : accepted.slice(0, 1);
        commitFiles(next);
      }
    },
    [accept, commitFiles, currentFiles, labels, maxFiles, maxSizeBytes, multiple, onError],
  );

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!isDisabled) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (
      e.relatedTarget instanceof Node &&
      e.currentTarget.contains(e.relatedTarget)
    ) {
      return;
    }
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isDisabled) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      ingestFileList(e.dataTransfer.files);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      ingestFileList(e.target.files);
    }
    e.target.value = '';
  };

  const openPicker = () => {
    if (!isDisabled) {
      inputRef.current?.click();
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openPicker();
    }
  };

  const removeFileAt = (index: number) => {
    commitFiles(currentFiles.filter((_, idx) => idx !== index));
    setValidationErrors([]);
  };

  const activeErrors = errorMessage ? [errorMessage, ...validationErrors] : validationErrors;
  const hasErrors = activeErrors.length > 0;
  const isInvalid = Boolean(invalid || fieldInvalid || hasErrors);
  const describedBy = mergeAriaIds(ariaDescribedBy, fieldDescribedBy, hasErrors ? errorId : undefined);
  const displayMaxFiles =
    maxFiles !== undefined && maxFiles > 0 ? (multiple ? maxFiles : 1) : undefined;
  const activeDragging = isDragging && !isDisabled;

  const autoDescription =
    description ??
    [
      accept
        ? (labels?.accepted ? labels.accepted(accept) : `Accepted: ${accept}`)
        : null,
      maxSizeBytes
        ? (labels?.maxSize
            ? labels.maxSize(formatFileSize(maxSizeBytes))
            : `Max ${formatFileSize(maxSizeBytes)}`)
        : null,
      displayMaxFiles
        ? (labels?.maxFiles
            ? labels.maxFiles(displayMaxFiles)
            : `Up to ${displayMaxFiles} ${displayMaxFiles === 1 ? 'file' : 'files'}`)
        : null,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <div data-slot="file-dropzone" id={id} className={cn('flex flex-col w-full', isDense ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-sibling)]', className)}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={isDisabled}
        aria-describedby={describedBy}
        aria-invalid={isInvalid || undefined}
        onChange={handleInputChange}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
      />
      {/* eslint-disable-next-line jsx-a11y/role-supports-aria-props -- focusable dropzone surface carries validation state because the native file input is aria-hidden */}
      <div
        ref={measureRef}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-disabled={isDisabled || undefined}
        aria-invalid={isInvalid || undefined}
        aria-labelledby={fieldLabelId ? `${fieldLabelId} ${dropzoneLabelId}` : undefined}
        data-invalid={isInvalid ? '' : undefined}
        aria-describedby={describedBy}
        onClick={openPicker}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={shapeStyle(outerRadius, {
          minHeight: `${zoneHeight}px`,
          padding: `${zonePad}px`,
        })}
        className={cn(
          'monolith-shape monolith-focusable flex flex-col items-center justify-center text-center',
          'border border-dashed transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          activeDragging
            ? 'border-solid border-[var(--accent-focus)] shadow-[inset_0_0_0_1px_var(--accent-focus)] bg-[color-mix(in_oklab,var(--accent)_12.5%,var(--surface-2))] duration-0'
            : isInvalid
              ? 'border-[var(--status-danger-border)] [transition:none] bg-[var(--surface-2)]'
              : 'border-[var(--border-strong)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)]',
          isDisabled ? 'opacity-[var(--disabled-opacity)] cursor-not-allowed' : 'cursor-pointer',
        )}
      >
        <Upload
          className={cn(
            'mb-[var(--space-tight)] transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
            activeDragging ? 'text-[var(--accent-focus)]' : 'text-[var(--ink-secondary)]',
            isDense ? 'size-5' : 'size-6',
          )}
          aria-hidden="true"
        />
        <p
          id={dropzoneLabelId}
          className={cn(
            'font-medium text-[var(--ink-primary)] leading-none',
            controlType[density].primary,
          )}
        >
          {label}
        </p>
        {autoDescription ? (
          <p className={cn('mt-[var(--space-inline)] text-[var(--ink-muted)]', controlType[density].secondary)}>{autoDescription}</p>
        ) : null}
      </div>

      {hasErrors ? (
        <div
          id={errorId}
          role="alert"
          style={shapeStyle(alertRadius, interiorPaddingStyle(alertRadius, 'block'))}
          className={cn(
            'monolith-shape flex items-start gap-[var(--space-tight)] border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-ink)]',
            controlType[density].secondary,
          )}
        >
          <AlertCircle size={15} className="shrink-0 mt-[var(--space-hairline)]" aria-hidden="true" />
          <div className="flex flex-col gap-[var(--space-hairline)]">
            {activeErrors.map((msg, i) => (
              <span key={i}>{msg}</span>
            ))}
          </div>
        </div>
      ) : null}

      {currentFiles.length > 0 ? (
        <ul
          aria-label={labels?.selectedFiles ?? 'Selected files'}
          className={cn('flex flex-col', isDense ? 'gap-[var(--space-micro)]' : 'gap-[var(--space-tight)]')}
        >
          {currentFiles.map((file, idx) => (
            <FileRow
              key={`${file.name}-${file.size}-${idx}`}
              file={file}
              rowHeight={rowHeight}
              dense={isDense}
              disabled={isDisabled}
              removeLabel={
                labels?.removeFile ? labels.removeFile(file.name) : `Remove ${file.name}`
              }
              onRemove={() => removeFileAt(idx)}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
