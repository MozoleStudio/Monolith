import { Children, Fragment, cloneElement, createContext, isValidElement, useCallback, useContext, useId, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Field as BaseField } from '@base-ui/react/field';
import type {
  FieldDescriptionProps as BaseFieldDescriptionProps,
  FieldErrorProps as BaseFieldErrorProps,
  FieldLabelProps as BaseFieldLabelProps,
  FieldRootProps as BaseFieldRootProps,
} from '@base-ui/react/field';
import { useMonolith } from '../../context/MonolithProvider.tsx';
import { cn } from '../../utils/cn.ts';
import { useIsoLayoutEffect } from '../../utils/iso-layout-effect.ts';
import { controlType, flowingTextStyle } from '../../utils/typography.ts';

export interface FieldScopeValue {
  inField: boolean;
  invalid: boolean;
  disabled: boolean;
  name?: string;
  hasGroupControl: boolean;
  registerGroupControl: () => () => void;
  labelId: string | null;
  registerLabelId: (id: string | null) => void;
  describedBy: string | null;
}

const FieldScopeContext = createContext<FieldScopeValue>({
  inField: false,
  invalid: false,
  disabled: false,
  name: undefined,
  hasGroupControl: false,
  registerGroupControl: () => () => {},
  labelId: null,
  registerLabelId: () => {},
  describedBy: null,
});

function assignFieldMessageIds(
  children: ReactNode,
  fieldId: string,
  isInvalid: boolean,
): { children: ReactNode; describedBy: string | null } {
  const ids: string[] = [];
  let descIdx = 0;
  let errIdx = 0;

  const visit = (nodes: ReactNode): ReactNode =>
    Children.map(nodes, (child) => {
      if (!isValidElement(child)) return child;
      if (child.type === Fragment) {
        const props = child.props as { children?: ReactNode };
        return cloneElement(child as ReactElement<{ children?: ReactNode }>, undefined, visit(props.children));
      }
      if (child.type === FieldDescription) {
        const props = child.props as FieldDescriptionProps;
        const resolvedId = props.id ?? `${fieldId}-desc-${descIdx}`;
        descIdx += 1;
        ids.push(resolvedId);
        return props.id !== undefined
          ? child
          : cloneElement(child as ReactElement<FieldDescriptionProps>, { id: resolvedId });
      }
      if (child.type === FieldError) {
        const props = child.props as FieldErrorProps;
        const resolvedId = props.id ?? `${fieldId}-err-${errIdx}`;
        errIdx += 1;
        const willRender = props.match === true || (props.match === undefined && isInvalid);
        if (willRender) {
          ids.push(resolvedId);
        }
        return props.id !== undefined
          ? child
          : cloneElement(child as ReactElement<FieldErrorProps>, { id: resolvedId });
      }
      return child;
    });

  const nextChildren = visit(children);
  return {
    children: nextChildren,
    describedBy: ids.length > 0 ? Array.from(new Set(ids)).join(' ') : null,
  };
}

/** Reads whether the control sits inside a Monolith `Field` and whether that field owns a composite group. */
export function useFieldScope(): FieldScopeValue {
  return useContext(FieldScopeContext);
}

export interface FieldProps extends Omit<BaseFieldRootProps, 'className'> {
  className?: string;
}

export function Field({ className, invalid, disabled, name, children, ...props }: FieldProps) {
  const { density } = useMonolith();
  const fieldId = useId();
  const [groupControlCount, setGroupControlCount] = useState(0);
  const [labelId, setLabelId] = useState<string | null>(null);
  const isInvalid = Boolean(invalid);
  const isDisabled = Boolean(disabled);

  const registerGroupControl = useCallback(() => {
    setGroupControlCount((count) => count + 1);
    return () => {
      setGroupControlCount((count) => Math.max(0, count - 1));
    };
  }, []);

  const registerLabelId = useCallback((id: string | null) => {
    setLabelId((prev) => (prev === id ? prev : id));
  }, []);

  const processed = useMemo(
    () => assignFieldMessageIds(children, fieldId, isInvalid),
    [children, fieldId, isInvalid],
  );

  const scopeValue = useMemo<FieldScopeValue>(
    () => ({
      inField: true,
      invalid: isInvalid,
      disabled: isDisabled,
      name,
      hasGroupControl: groupControlCount > 0,
      registerGroupControl,
      labelId,
      registerLabelId,
      describedBy: processed.describedBy,
    }),
    [groupControlCount, isInvalid, isDisabled, name, labelId, registerGroupControl, registerLabelId, processed.describedBy],
  );

  return (
    <FieldScopeContext.Provider value={scopeValue}>
      <BaseField.Root
        data-slot="field"
        invalid={invalid}
        disabled={disabled}
        name={name}
        {...props}
        className={cn(
          'flex flex-col w-full',
          density === 'dense' ? 'gap-[var(--space-inline)]' : 'gap-[var(--space-micro)]',
          className,
        )}
      >
        {processed.children}
      </BaseField.Root>
    </FieldScopeContext.Provider>
  );
}

export interface FieldLabelProps extends Omit<BaseFieldLabelProps, 'className'> {
  className?: string;
  required?: boolean;
  optionalText?: string;
  requiredText?: string;
}

export function FieldLabel({
  ref,
  className,
  required,
  optionalText,
  requiredText,
  nativeLabel,
  render,
  children,
  ...props
}: FieldLabelProps) {
  const { density } = useMonolith();
  const { hasGroupControl, registerLabelId } = useFieldScope();
  const labelRef = useRef<HTMLElement | null>(null);
  const [controlHasRequired, setControlHasRequired] = useState(false);

  const assignLabelRef = useCallback(
    (node: HTMLElement | null) => {
      labelRef.current = node;
      if (typeof ref === 'function') {
        ref(node as never);
      } else if (ref && 'current' in ref) {
        (ref as { current: HTMLElement | null }).current = node;
      }
    },
    [ref],
  );

  // Composite group widgets (such as RadioGroup) associate via `aria-labelledby` rather than
  // `<label htmlFor>`, so switch to a non-native label element when no caller override is supplied.
  const useNonNativeGroupLabel =
    hasGroupControl && nativeLabel === undefined && render === undefined;

  useIsoLayoutEffect(() => {
    const el = labelRef.current;
    registerLabelId(el?.id || null);
    if (required && requiredText && el) {
      const ctrl =
        el instanceof HTMLLabelElement && el.htmlFor
          ? document.getElementById(el.htmlFor)
          : el.closest('[data-slot="field"]')?.querySelector('input, textarea, select, [aria-required]');
      setControlHasRequired(
        Boolean(ctrl && (ctrl.hasAttribute('required') || ctrl.getAttribute('aria-required') === 'true')),
      );
    } else {
      setControlHasRequired(false);
    }
    return () => {
      registerLabelId(null);
    };
  }, [registerLabelId, required, requiredText, props.id, useNonNativeGroupLabel]);

  return (
    <BaseField.Label
      {...props}
      ref={assignLabelRef}
      data-slot="field-label"
      nativeLabel={useNonNativeGroupLabel ? false : nativeLabel}
      render={useNonNativeGroupLabel ? <span /> : render}
      className={cn(
        'font-medium text-[var(--ink-primary)] select-none',
        'data-[disabled]:opacity-[var(--disabled-opacity)] data-[disabled]:cursor-not-allowed',
        controlType[density].primary, 'leading-none',
        className,
      )}
    >
      {children}
      {required && requiredText ? (
        <span
          data-slot="field-required"
          aria-hidden={controlHasRequired || undefined}
          className="ms-[var(--space-inline)] font-normal text-[var(--ink-secondary)]"
        >
          {requiredText}
        </span>
      ) : required ? (
        <span aria-hidden="true" className="ms-[var(--space-hairline)] text-[var(--accent-focus)]">
          *
        </span>
      ) : optionalText ? (
        <span
          data-slot="field-optional"
          className="ms-[var(--space-inline)] font-normal text-[var(--ink-secondary)]"
        >
          {optionalText}
        </span>
      ) : null}
    </BaseField.Label>
  );
}

export interface FieldDescriptionProps
  extends Omit<BaseFieldDescriptionProps, 'className'> {
  className?: string;
}

export function FieldDescription({ className, style, ...props }: FieldDescriptionProps) {
  const { density } = useMonolith();
  const flow = flowingTextStyle(controlType[density].secondaryPx);

  return (
    <BaseField.Description
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      data-slot="field-description"
      {...props}
      className={cn(
        controlType[density].secondary,
        'text-[var(--ink-secondary)]',
        className,
      )}
    />
  );
}

export interface FieldErrorProps extends Omit<BaseFieldErrorProps, 'className'> {
  className?: string;
}

export function FieldError({
  className,
  style,
  match,
  role,
  'aria-live': ariaLive,
  'aria-atomic': ariaAtomic,
  ...props
}: FieldErrorProps) {
  const { density } = useMonolith();
  const { invalid: fieldInvalid } = useFieldScope();
  const flow = flowingTextStyle(controlType[density].secondaryPx);

  if (match === false) {
    return null;
  }

  const resolvedMatch = match !== undefined ? match : fieldInvalid ? true : undefined;
  const resolvedAriaLive =
    ariaLive !== undefined ? ariaLive : role === undefined ? 'polite' : undefined;
  const resolvedAriaAtomic =
    ariaAtomic !== undefined
      ? ariaAtomic
      : resolvedAriaLive !== undefined
        ? true
        : undefined;

  return (
    <BaseField.Error
      style={typeof style === 'function' ? (state) => ({ ...flow, ...style(state) }) : { ...flow, ...style }}
      data-slot="field-error"
      match={resolvedMatch}
      role={role}
      aria-live={resolvedAriaLive}
      aria-atomic={resolvedAriaAtomic}
      {...props}
      className={cn(
        controlType[density].secondary,
        'font-medium text-[var(--status-danger-ink)]',
        className,
      )}
    />
  );
}
