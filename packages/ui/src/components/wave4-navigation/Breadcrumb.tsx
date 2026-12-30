import { Children, Fragment, createContext, isValidElement, useContext } from 'react';
import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  CSSProperties,
  HTMLAttributes,
  LiHTMLAttributes,
  MouseEventHandler,
  OlHTMLAttributes,
  ReactNode,
} from 'react';
import { ChevronRight, MoreHorizontal } from 'lucide-react';
import { CONTROL_HEIGHTS, cornerRadius } from '@mozole/monolith-core';
import { cn } from '../../utils/cn.ts';
import { withHitArea } from '../../utils/hit-area.ts';
import { controlType } from '../../utils/typography.ts';
import { useMeasuredRadius, useMonolith } from '../../context/MonolithProvider.tsx';
import { interiorPaddingStyle } from '../interior-padding.ts';
import { collapseBreadcrumbItems } from './helpers.ts';
import type { CollapsedBreadcrumbEntry } from './helpers.ts';

const BreadcrumbInlineContext = createContext<boolean>(false);

interface FlatBreadcrumbNode {
  node: ReactNode;
  key: string;
}

function flattenBreadcrumbNodes(
  children: ReactNode,
  acc: FlatBreadcrumbNode[] = [],
  keyPrefix = '',
): FlatBreadcrumbNode[] {
  let idx = 0;
  Children.forEach(children, (child) => {
    if (child === null || child === undefined || typeof child === 'boolean') return;
    const ownKey = isValidElement(child) && child.key !== null ? String(child.key) : String(idx);
    const nextKey = keyPrefix ? `${keyPrefix}.${ownKey}` : ownKey;
    idx += 1;
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      flattenBreadcrumbNodes(child.props.children, acc, nextKey);
      return;
    }
    acc.push({ node: child, key: nextKey });
  });
  return acc;
}

export { collapseBreadcrumbItems };
export type { CollapsedBreadcrumbEntry };

export interface BreadcrumbTrailItem {
  id: string;
  label: ReactNode;
  href?: string;
  onClick?: () => void;
}

export interface BreadcrumbProps extends HTMLAttributes<HTMLElement> {
  items?: BreadcrumbTrailItem[];
  maxItems?: number;
  separator?: ReactNode;
  onEllipsisClick?: (hiddenItems: BreadcrumbTrailItem[]) => void;
}

export function Breadcrumb({
  items,
  maxItems,
  separator,
  onEllipsisClick,
  className,
  children,
  ...props
}: BreadcrumbProps) {
  const collapsed = items ? collapseBreadcrumbItems(items, maxItems) : null;

  return (
    <nav
      data-slot="breadcrumb"
      aria-label="Breadcrumb"
      {...props}
      className={cn('text-[var(--ink-secondary)]', className)}
    >
      {collapsed ? (
        <BreadcrumbList>
          {collapsed.map((entry, idx) => {
            const isLast = idx === collapsed.length - 1;
            if (entry.type === 'ellipsis') {
              return (
                <Fragment key="breadcrumb-ellipsis">
                  <BreadcrumbItem>
                    <BreadcrumbEllipsis
                      onClick={
                        onEllipsisClick
                          ? () => onEllipsisClick(entry.hiddenItems)
                          : undefined
                      }
                    />
                  </BreadcrumbItem>
                  {!isLast && <BreadcrumbSeparator>{separator}</BreadcrumbSeparator>}
                </Fragment>
              );
            }

            const { item } = entry;
            return (
              <Fragment key={item.id}>
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{item.label}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink href={item.href} onClick={item.onClick}>
                      {item.label}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
                {!isLast && <BreadcrumbSeparator>{separator}</BreadcrumbSeparator>}
              </Fragment>
            );
          })}
        </BreadcrumbList>
      ) : (
        children
      )}
    </nav>
  );
}

export interface BreadcrumbListProps extends OlHTMLAttributes<HTMLOListElement> {}

export function BreadcrumbList({
  className,
  children,
  ...props
}: BreadcrumbListProps) {
  const { density } = useMonolith();
  const flatNodes = flattenBreadcrumbNodes(children);
  const pairedChildren: ReactNode[] = [];
  for (let i = 0; i < flatNodes.length; i++) {
    const current = flatNodes[i]!;
    const next = flatNodes[i + 1];
    if (
      isValidElement(current.node) &&
      current.node.type === BreadcrumbSeparator &&
      next &&
      isValidElement(next.node) &&
      next.node.type === BreadcrumbItem
    ) {
      pairedChildren.push(
        <li
          key={`bc-pair-${next.key}`}
          className="inline-flex max-w-full min-w-0 items-center gap-[inherit]"
        >
          <BreadcrumbInlineContext.Provider value={true}>
            {current.node}
            {next.node}
          </BreadcrumbInlineContext.Provider>
        </li>,
      );
      i += 1;
    } else {
      pairedChildren.push(
        <Fragment key={`bc-node-${current.key}`}>{current.node}</Fragment>,
      );
    }
  }

  return (
    <ol
      data-slot="breadcrumb-list"
      {...props}
      className={cn(
        'm-0 flex max-w-full min-w-0 list-none flex-wrap items-center p-0 leading-none',
        density === 'editorial' ? 'gap-[var(--space-tight)]' : 'gap-[var(--space-micro)]',
        controlType[density].primary,
        className,
      )}
    >
      {pairedChildren}
    </ol>
  );
}

export interface BreadcrumbItemProps extends LiHTMLAttributes<HTMLLIElement> {}

export function BreadcrumbItem({
  className,
  children,
  ...props
}: BreadcrumbItemProps) {
  const isInline = useContext(BreadcrumbInlineContext);
  const Tag = isInline ? 'span' : 'li';
  return (
    <Tag
      data-slot="breadcrumb-item"
      {...(props as HTMLAttributes<HTMLElement>)}
      className={cn('inline-flex max-w-full min-w-0 items-center gap-[var(--space-micro)]', className)}
    >
      {children}
    </Tag>
  );
}

export interface BreadcrumbLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {}

export function BreadcrumbLink({
  href,
  onClick,
  className,
  style,
  children,
  ...props
}: BreadcrumbLinkProps) {
  const { density } = useMonolith();
  const { radius, measureRef } = useMeasuredRadius<HTMLElement>(null, CONTROL_HEIGHTS[density].xs, 0);
  const sharedClass = withHitArea(
    'monolith-shape monolith-focusable inline-flex max-w-full min-w-0 items-center text-[var(--ink-secondary)] no-underline [overflow-wrap:anywhere]',
    'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
    'hover:text-[var(--ink-primary)]',
    className,
  );
  const sharedStyle = {
    '--r': `${radius.toFixed(2)}px`,
    ...interiorPaddingStyle(radius),
    ...style,
  } as CSSProperties;

  if (!href && onClick) {
    return (
      <button
        data-slot="breadcrumb-link"
        ref={measureRef}
        type="button"
        {...(props as unknown as ButtonHTMLAttributes<HTMLButtonElement>)}
        onClick={onClick as unknown as MouseEventHandler<HTMLButtonElement>}
        className={cn(sharedClass, 'cursor-pointer bg-transparent border-0')}
        style={sharedStyle}
      >
        {children}
      </button>
    );
  }

  return (
    <a
      data-slot="breadcrumb-link"
      ref={measureRef}
      href={href}
      onClick={onClick}
      {...props}
      className={sharedClass}
      style={sharedStyle}
    >
      {children}
    </a>
  );
}

export interface BreadcrumbPageProps extends HTMLAttributes<HTMLSpanElement> {}

export function BreadcrumbPage({
  className,
  children,
  ...props
}: BreadcrumbPageProps) {
  return (
    <span
      data-slot="breadcrumb-page"
      role="link"
      aria-disabled="true"
      aria-current="page"
      {...props}
      className={cn('max-w-full min-w-0 font-medium text-[var(--ink-primary)] [overflow-wrap:anywhere]', className)}
    >
      {children}
    </span>
  );
}

export interface BreadcrumbSeparatorProps
  extends LiHTMLAttributes<HTMLLIElement> {}

export function BreadcrumbSeparator({
  className,
  children,
  ...props
}: BreadcrumbSeparatorProps) {
  const { density } = useMonolith();
  const isInline = useContext(BreadcrumbInlineContext);
  const Tag = isInline ? 'span' : 'li';
  return (
    <Tag
      data-slot="breadcrumb-separator"
      role="presentation"
      aria-hidden="true"
      {...(props as HTMLAttributes<HTMLElement>)}
      className={cn(
        'inline-flex shrink-0 items-center text-[var(--ink-muted)]',
        className,
      )}
    >
      {children ?? (
        <ChevronRight
          size={density === 'editorial' ? 15 : 12}
          className="rtl:-scale-x-100"
        />
      )}
    </Tag>
  );
}

export interface BreadcrumbEllipsisProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  label?: string;
}

export function BreadcrumbEllipsis({
  label = 'More pages',
  onClick,
  className,
  style,
  ...props
}: BreadcrumbEllipsisProps) {
  const { density } = useMonolith();
  const size = CONTROL_HEIGHTS[density].xs;
  const radius = cornerRadius(size, 0, density);

  if (onClick) {
    return (
      <button
        data-slot="breadcrumb-ellipsis"
        type="button"
        aria-label={label}
        onClick={onClick}
        {...props}
        className={withHitArea(
          'monolith-shape monolith-focusable inline-flex items-center justify-center text-[var(--ink-muted)]',
          'transition-colors duration-[var(--dur-micro)] ease-[var(--ease-n3)]',
          'hover:bg-[var(--surface-3)] hover:text-[var(--ink-primary)]',
          className,
        )}
        style={
          {
            '--r': `${radius.toFixed(2)}px`,
            width: `${size}px`,
            height: `${size}px`,
            ...style,
          } as CSSProperties
        }
      >
        <MoreHorizontal size={density === 'editorial' ? 15 : 12} aria-hidden="true" />
      </button>
    );
  }

  return (
    <span
      data-slot="breadcrumb-ellipsis"
      {...(props as unknown as HTMLAttributes<HTMLSpanElement>)}
      className={cn(
        'inline-flex items-center justify-center text-[var(--ink-muted)]',
        className,
      )}
      style={{ width: `${size}px`, height: `${size}px`, ...style }}
    >
      <MoreHorizontal size={density === 'editorial' ? 15 : 12} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
