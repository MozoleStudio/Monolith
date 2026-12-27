import { Fragment, isValidElement } from 'react';
import type { ReactNode } from 'react';

const COMPACT_SUFFIX =
  '(?:\\s?[%‰]|(?:[A-Za-z]{1,3})(?![A-Za-z0-9])|(?:\\s?[$€£₺¥]))?';

const NUMERIC_ATOM =
  `(?:` +
  `[+\\-\\u2212]\\d+(?:\\s+\\d{2,3})+(?:[.,]\\d+)?${COMPACT_SUFFIX}|` +
  `(?:[+\\-\\u2212]\\s?)?(?:[%‰$€£₺¥]\\s?)?\\d+(?:(?:\\s\\d{3})+|[.,:/-]\\d+)*${COMPACT_SUFFIX}` +
  `)`;

const DATETIME_RUN =
  `\\d{4}[-/]\\d{2}[-/]\\d{2}[T\\s]\\d{1,2}:\\d{2}(?::\\d{2})?(?:\\.\\d+)?(?:Z|[+-]\\d{2}:?\\d{2}|\\s?(?:UTC|GMT))?`;

const LTR_RUN_RE = new RegExp(
  `https?:\\/\\/[^\\s<>"'\`]+[^\\s<>"'\`.,;:!?\\)\\]]|` +
    `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}|` +
    `(?:^|(?<=[\\s([{"'\\u200F\\u0600-\\u06FF\\u0590-\\u05FF]))` +
    `(?:` +
    `${DATETIME_RUN}|` +
    `${NUMERIC_ATOM}(?:\\s?[\\u2013\\u2014\\u2212-]\\s?${NUMERIC_ATOM})*` +
    `)`,
  'g',
);

/** Wraps URLs, emails, numerals, compact metric values, and grouped counts in `<bdi dir="ltr">`. */
function isolateBidiString(text: string, keyPrefix = 'bdi'): ReactNode {
  LTR_RUN_RE.lastIndex = 0;
  if (!LTR_RUN_RE.test(text)) return text;
  LTR_RUN_RE.lastIndex = 0;

  const nodes: ReactNode[] = [];
  let cursor = 0;
  let matchIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = LTR_RUN_RE.exec(text)) !== null) {
    const start = match.index;
    const token = match[0];
    if (start > cursor) {
      nodes.push(text.slice(cursor, start));
    }
    nodes.push(
      <bdi key={`${keyPrefix}-${matchIdx++}`} dir="ltr">
        {token}
      </bdi>,
    );
    cursor = start + token.length;
  }
  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes.length === 1 ? nodes[0] : nodes;
}

/**
 * Isolates numbers, numeric strings, arrays, and Fragment children for RTL safety without
 * touching custom React elements or double-wrapping existing `<bdi>`/`<Bdi>` nodes.
 */
export function isolateBidiChildren(children: ReactNode, keyPrefix = 't'): ReactNode {
  if (children === null || children === undefined || typeof children === 'boolean') {
    return children;
  }
  if (typeof children === 'number') {
    return Number.isFinite(children) ? <bdi dir="ltr">{children}</bdi> : children;
  }
  if (typeof children === 'string') {
    return isolateBidiString(children, keyPrefix);
  }
  if (Array.isArray(children)) {
    return children.map((child, idx) => {
      const isolated = isolateBidiChildren(child, `${keyPrefix}-${idx}`);
      if (isValidElement(isolated) && isolated.key !== null) {
        return isolated;
      }
      const key =
        isValidElement(child) && child.key !== null ? child.key : `${keyPrefix}-${idx}`;
      return <Fragment key={key}>{isolated}</Fragment>;
    });
  }
  if (isValidElement<{ children?: ReactNode }>(children)) {
    if (children.type === Fragment) {
      return (
        <Fragment key={children.key ?? undefined}>
          {isolateBidiChildren(children.props.children, `${keyPrefix}-f`)}
        </Fragment>
      );
    }
    return children;
  }
  return children;
}
