import type { Browser } from 'playwright';
import { GAMMA, profileCap } from '../packages/core/src/index.ts';
import { discoverFixtureSlugs, startComponentHarness, type ComponentHarnessServer } from '../packages/ui/test/harness/server.ts';
import { acquireBrowser } from './shared-browser.ts';

const EXPLICIT_URL = process.env.MONOLITH_URL;
const MP_EDITORIAL = profileCap('editorial');
const MP_DENSE = profileCap('dense');

type DensityMode = 'editorial' | 'dense';
type Severity = 'ERROR' | 'WARN';

interface Violation {
  severity: Severity;
  rule:
    | 'MISSING_OR_ZERO_RADIUS'
    | 'SELF_RADIUS_MISMATCH'
    | 'CONCENTRIC_PAIR_MISMATCH'
    | 'CRAMPED_CORNER_PADDING'
    | 'FULL_WIDTH_INNER_ROW'
    | 'ROUNDED_LEAK'
    | 'MOBILE_OVERFLOW'
    | 'TABLET_OVERFLOW'
    | 'LANDSCAPE_OVERFLOW';
  component: string;
  detail: string;
}

interface ModeReport {
  mode: DensityMode;
  pagesAudited: number;
  totalVisibleShapes: number;
  portalsAudited: string[];
  errors: Violation[];
  warnings: Violation[];
}

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function evaluateCurrentDom(
  page: import('playwright').Page,
  mode: DensityMode,
  scopeLabel?: string,
): Promise<{ totalVisibleShapes: number; errors: Violation[]; warnings: Violation[] }> {
  return await page.evaluate(
    ({
      mode,
      GAMMA,
      MP_EDITORIAL,
      MP_DENSE,
      scopeLabel,
    }: {
      mode: DensityMode;
      GAMMA: number;
      MP_EDITORIAL: number;
      MP_DENSE: number;
      scopeLabel?: string;
    }) => {
      const CONCENTRIC_WARN_PX = 1.5;
      const CONCENTRIC_ERROR_PX = 2.5;
      const SELF_WARN_PX = 1.5;
      const SELF_ERROR_PX = 3.0;

      const getElementMp = (el: HTMLElement): number => {
        const scoped = el.closest<HTMLElement>('[data-density]')?.getAttribute('data-density');
        const effective = scoped === 'editorial' || scoped === 'dense' ? scoped : mode;
        return effective === 'editorial' ? MP_EDITORIAL : MP_DENSE;
      };
      const expectedRFor = (el: HTMLElement, s0: number) => {
        const Mp = getElementMp(el);
        return (Mp * s0) / (s0 + 2 * Mp);
      };
      const cornerClearance = (r: number) => r * (1 - Math.pow(2, -1 / 3));

      const getComponentName = (el: HTMLElement): string => {
        let cur: HTMLElement | null = el;
        while (cur) {
          const fiberKey = Object.keys(cur).find((k) =>
            k.startsWith('__reactFiber$'),
          );
          if (fiberKey) {
            let f = (cur as unknown as Record<string, unknown>)[fiberKey] as
              | {
                  type?:
                    | ((...args: unknown[]) => unknown)
                    | { displayName?: string; render?: { name?: string } };
                  return?: unknown;
                }
              | null
              | undefined;
            while (f) {
              const t = f.type;
              const name =
                typeof t === 'function'
                  ? (t as { displayName?: string; name?: string }).displayName ||
                    t.name
                  : t && typeof t === 'object'
                    ? t.displayName || t.render?.name
                    : null;
              if (
                name &&
                name.length > 2 &&
                !/^(Base|Root|Provider|Context|Fragment|Primitive|App|MonolithProvider|ConcentricProvider|ConcentricReset|Composite)/.test(
                  name,
                )
              ) {
                return name;
              }
              f = f.return as typeof f;
            }
          }
          cur = cur.parentElement;
        }
        const role = el.getAttribute('role');
        const aria = el.getAttribute('aria-label');
        const txt = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
        const hint = aria || txt || role || el.className.toString().split(' ').slice(0, 2).join('.');
        return `${el.tagName.toLowerCase()}(${hint})`;
      };

      const parseR = (el: HTMLElement): number => {
        const inlineR = el.style.getPropertyValue('--r').trim();
        if (inlineR.endsWith('px')) return parseFloat(inlineR);
        return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
      };

      const isVisible = (el: HTMLElement): boolean => {
        const rect = el.getBoundingClientRect();
        if (rect.width < 4 || rect.height < 4) return false;
        const cs = getComputedStyle(el);
        return (
          cs.display !== 'none' &&
          cs.visibility !== 'hidden' &&
          parseFloat(cs.opacity) > 0
        );
      };

      const shapes = Array.from(
        document.querySelectorAll<HTMLElement>('.monolith-shape'),
      ).filter(isVisible);

      const errors: Violation[] = [];
      const warnings: Violation[] = [];
      const seen = new Set<string>();
      const prefix = scopeLabel ? `[${scopeLabel}] ` : '';

      const record = (v: Violation, dedupeKey: string) => {
        const k = `${v.severity}:${v.rule}:${dedupeKey}`;
        if (seen.has(k)) return;
        seen.add(k);
        if (v.severity === 'ERROR') errors.push(v);
        else warnings.push(v);
      };

      for (const el of shapes) {
        const rect = el.getBoundingClientRect();
        const s0 = Math.min(rect.width, rect.height);
        const comp = getComponentName(el);
        const inlineR = el.style.getPropertyValue('--r').trim();
        const actualR = parseR(el);
        const cs = getComputedStyle(el);

        if (!inlineR || actualR <= 0.1) {
          record(
            {
              severity: 'ERROR',
              rule: 'MISSING_OR_ZERO_RADIUS',
              component: `${prefix}${comp}`,
              detail: `${Math.round(rect.width)}×${Math.round(rect.height)} — inline --r eksik (beklenen ${expectedRFor(el, s0).toFixed(1)}px)`,
            },
            `${comp}:${Math.round(s0)}`,
          );
          continue;
        }

        let parent =
          el.parentElement?.closest<HTMLElement>('.monolith-shape') ?? null;
        if (parent && !isVisible(parent)) parent = null;

        let isConcentricChild = false;
        if (parent) {
          const pRect = parent.getBoundingClientRect();
          const pStyle = getComputedStyle(parent);
          const bLeft = parseFloat(pStyle.borderLeftWidth) || 0;
          const bRight = parseFloat(pStyle.borderRightWidth) || 0;
          const bTop = parseFloat(pStyle.borderTopWidth) || 0;
          const bBottom = parseFloat(pStyle.borderBottomWidth) || 0;
          const pR = parseR(parent);
          const pComp = getComponentName(parent);
          const padLeft = Math.round(rect.left - pRect.left - bLeft);
          const padRight = Math.round(pRect.right - rect.right - bRight);
          const padTop = Math.round(rect.top - pRect.top - bTop);
          const padBottom = Math.round(pRect.bottom - rect.bottom - bBottom);

          const nearTopLeft =
            padLeft >= 0 && padLeft <= 32 && padTop >= 0 && padTop <= 32;
          const nearBottomLeft =
            padLeft >= 0 && padLeft <= 32 && padBottom >= 0 && padBottom <= 32;
          const inHorizontalStrip =
            padTop >= 0 && padTop <= 10 && padBottom >= 0 && padBottom <= 10;
          const stackBorder = Math.min(bLeft, bRight);
          const inVerticalStack =
            padLeft >= 2 &&
            padLeft <= 24 &&
            padRight >= 2 &&
            padRight <= 24 &&
            Math.abs(padLeft - padRight) <= 2 &&
            pR >= 12 &&
            pR - stackBorder - GAMMA * padLeft >= 4 &&
            rect.width > pRect.width * 0.7;

          if (inVerticalStack && !(nearTopLeft || nearBottomLeft)) {
            isConcentricChild = true;
            const stackExpected = Math.max(
              2,
              Math.min(expectedRFor(el, s0), pR - stackBorder - GAMMA * padLeft),
            );
            const absDiff = Math.abs(actualR - stackExpected);
            if (absDiff > CONCENTRIC_WARN_PX) {
              const severity: Severity =
                absDiff > CONCENTRIC_ERROR_PX ? 'ERROR' : 'WARN';
              record(
                {
                  severity,
                  rule: 'CONCENTRIC_PAIR_MISMATCH',
                  component: `${prefix}${pComp} > ${comp}`,
                  detail: `vertical shell row: R_outer=${pR.toFixed(1)}px, b=${stackBorder}px, P=${padLeft}px → expected R_inner=${stackExpected.toFixed(1)}px, actual=${actualR.toFixed(1)}px (delta ${(actualR - stackExpected >= 0 ? '+' : '')}${(actualR - stackExpected).toFixed(1)}px)`,
                },
                `${pComp}>${comp}`,
              );
            }
          }

          if ((nearTopLeft || nearBottomLeft) && pR >= 12) {
            isConcentricChild = true;
            const P = nearTopLeft
              ? Math.min(padLeft, padTop)
              : Math.min(padLeft, padBottom);
            const cornerBorder = nearTopLeft
              ? Math.min(bLeft, bTop)
              : Math.min(bLeft, bBottom);
            const expectedInner = Math.max(0, Math.min(s0 / 2, pR - cornerBorder - GAMMA * P));

            if (
              padLeft <= 1 &&
              padRight <= 1 &&
              el.tagName !== 'DIV' &&
              s0 < pRect.height * 0.6
            ) {
              record(
                {
                  severity: 'ERROR',
                  rule: 'FULL_WIDTH_INNER_ROW',
                  component: `${prefix}${pComp} > ${comp}`,
                  detail: `full-width row (padL=${padLeft}px, padR=${padRight}px)`,
                },
                `${pComp}>${comp}`,
              );
            }

            if (P >= 2 && expectedInner >= 4) {
              const absDiff = Math.abs(actualR - expectedInner);
              if (absDiff > CONCENTRIC_WARN_PX) {
                const severity: Severity =
                  absDiff > CONCENTRIC_ERROR_PX ? 'ERROR' : 'WARN';
                const idealP = Math.max(0, Math.round((pR - cornerBorder - actualR) / GAMMA));
                record(
                  {
                    severity,
                    rule: 'CONCENTRIC_PAIR_MISMATCH',
                    component: `${prefix}${pComp} > ${comp}`,
                    detail: `R_outer=${pR.toFixed(1)}px, P=${P}px → expected R_inner=${expectedInner.toFixed(1)}px, actual=${actualR.toFixed(1)}px (delta ${(actualR - expectedInner >= 0 ? '+' : '')}${(actualR - expectedInner).toFixed(1)}px, ideal P=${idealP}px)`,
                  },
                  `${pComp}>${comp}`,
                );
              }
            }
          }

          if (!isConcentricChild && inHorizontalStrip) {
            const stripBorder = Math.min(bTop, bBottom);
            const stripPad = Math.min(padTop, padBottom);
            const stripInner = pR - stripBorder - GAMMA * stripPad;
            if (
              stripPad >= 1 &&
              Math.abs(padTop - padBottom) <= 2 &&
              (stripInner >= 2 || (stripBorder > 0 && stripInner >= 0))
            ) {
              isConcentricChild = true;
              const stripExpected = Math.min(expectedRFor(el, s0), stripInner);
              const absDiff = Math.abs(actualR - stripExpected);
              if (absDiff > CONCENTRIC_WARN_PX) {
                const severity: Severity =
                  absDiff > CONCENTRIC_ERROR_PX ? 'ERROR' : 'WARN';
                record(
                  {
                    severity,
                    rule: 'CONCENTRIC_PAIR_MISMATCH',
                    component: `${prefix}${pComp} > ${comp}`,
                    detail: `horizontal strip item: R_outer=${pR.toFixed(1)}px, b=${stripBorder}px, P=${stripPad}px → expected R_inner=${stripExpected.toFixed(1)}px, actual=${actualR.toFixed(1)}px (delta ${(actualR - stripExpected >= 0 ? '+' : '')}${(actualR - stripExpected).toFixed(1)}px)`,
                  },
                  `${pComp}>${comp}`,
                );
              }
            }
          }
        }

        const expR = expectedRFor(el, s0);
        if (!isConcentricChild && s0 >= 20) {
          const absDiff = Math.abs(actualR - expR);
          if (absDiff > SELF_WARN_PX) {
            const severity: Severity =
              absDiff > SELF_ERROR_PX ? 'ERROR' : 'WARN';
            record(
              {
                severity,
                rule: 'SELF_RADIUS_MISMATCH',
                component: `${prefix}${comp}`,
                detail: `${Math.round(rect.width)}×${Math.round(rect.height)} — actual=${actualR.toFixed(1)}px, formula=${expR.toFixed(1)}px (delta ${(actualR - expR >= 0 ? '+' : '')}${(actualR - expR).toFixed(1)}px)`,
              },
              `${comp}:${Math.round(s0)}`,
            );
          }
        }

        const isTextarea = el.tagName === 'TEXTAREA';
        const isLeftInput =
          el.tagName === 'INPUT' && cs.textAlign !== 'center';
        const isSingleLineFlexBtn =
          el.tagName === 'BUTTON' &&
          (cs.display === 'flex' || cs.display === 'inline-flex') &&
          cs.alignItems === 'center';

        if (actualR >= 16 && !isSingleLineFlexBtn && (rect.height >= 48 || isTextarea || isLeftInput)) {
          const pl = parseFloat(cs.paddingLeft) || 0;
          const pt = parseFloat(cs.paddingTop) || 0;
          const minClear = cornerClearance(actualR);
          const hasDirectText =
            isTextarea ||
            isLeftInput ||
            Array.from(el.childNodes).some(
              (n) =>
                n.nodeType === Node.TEXT_NODE &&
                (n.textContent?.trim().length ?? 0) > 0,
            );
          if (hasDirectText) {
            if (pl < minClear || (!isLeftInput && pt < minClear)) {
              record(
                {
                  severity: 'ERROR',
                  rule: 'CRAMPED_CORNER_PADDING',
                  component: `${prefix}${comp}`,
                  detail: `R=${actualR.toFixed(1)}px, pad=${Math.round(pl)}×${Math.round(pt)}px < d_clear=${minClear.toFixed(1)}px`,
                },
                comp,
              );
            } else if (isTextarea && pl < minClear * 1.4) {
              record(
                {
                  severity: 'WARN',
                  rule: 'CRAMPED_CORNER_PADDING',
                  component: `${prefix}${comp}`,
                  detail: `R=${actualR.toFixed(1)}px, padX=${Math.round(pl)}px < 1.4*d_clear=${(minClear * 1.4).toFixed(1)}px`,
                },
                comp,
              );
            }
          }

          // Data-table corner-padding check (skip Calendar role="grid")
          const dataTable = el.querySelector<HTMLElement>('table:not([role="grid"])');
          const firstCell = dataTable?.querySelector<HTMLElement>('thead th:first-child, tbody tr:first-child td:first-child') ?? null;
          if (firstCell && isVisible(firstCell) && firstCell.closest('.monolith-shape') === el && !firstCell.querySelector('.monolith-shape')) {
            const cRect = firstCell.getBoundingClientRect();
            const cCs = getComputedStyle(firstCell);
            const effLeft = (cRect.left - rect.left) + (parseFloat(cCs.paddingLeft) || 0);
            const effTop = (cRect.top - rect.top) + (parseFloat(cCs.paddingTop) || 0);
            const minSafeX = Math.floor(actualR / GAMMA) - 2;
            const minSafeY = Math.floor((actualR / GAMMA) / GAMMA) - 2;
            if (effTop < actualR && (effLeft < minSafeX || effTop < minSafeY)) {
              record(
                {
                  severity: 'ERROR',
                  rule: 'CRAMPED_CORNER_PADDING',
                  component: `${prefix}${comp} > ${firstCell.tagName.toLowerCase()}`,
                  detail: `table top corner padding too small: R=${actualR.toFixed(1)}px, actual=${Math.round(effLeft)}×${Math.round(effTop)}px < safe ${minSafeX}×${minSafeY}px`,
                },
                `${comp}:table-corner-top`,
              );
            }
          }

          const lastCell = dataTable?.querySelector<HTMLElement>('tbody tr:last-child td:first-child') ?? null;
          if (lastCell && isVisible(lastCell) && lastCell.closest('.monolith-shape') === el && !lastCell.querySelector('.monolith-shape')) {
            const cRect = lastCell.getBoundingClientRect();
            const cCs = getComputedStyle(lastCell);
            const effLeft = (cRect.left - rect.left) + (parseFloat(cCs.paddingLeft) || 0);
            const effBottom = (rect.bottom - cRect.bottom) + (parseFloat(cCs.paddingBottom) || 0);
            const minSafeX = Math.floor(actualR / GAMMA) - 2;
            const minSafeY = Math.floor((actualR / GAMMA) / GAMMA) - 2;
            if (effBottom < actualR && (effLeft < minSafeX || effBottom < minSafeY)) {
              record(
                {
                  severity: 'ERROR',
                  rule: 'CRAMPED_CORNER_PADDING',
                  component: `${prefix}${comp} > ${lastCell.tagName.toLowerCase()}`,
                  detail: `table bottom corner padding too small: R=${actualR.toFixed(1)}px, actual=${Math.round(effLeft)}×${Math.round(effBottom)}px < safe ${minSafeX}×${minSafeY}px`,
                },
                `${comp}:table-corner-bottom`,
              );
            }
          }

          // General Range API text-corner clearance check for ANY nested text inside rounded boxes
          if (!isTextarea && !isLeftInput && rect.height >= 48) {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            const range = document.createRange();
            let node: Node | null;
            while ((node = walker.nextNode())) {
              const raw = node.textContent?.trim();
              if (!raw) continue;
              const parentEl = node.parentElement;
              if (!parentEl || !isVisible(parentEl)) continue;
              if (parentEl.closest('.monolith-shape') !== el) continue;
              if (parentEl.closest('.sr-only, [aria-hidden="true"]')) continue;

              range.selectNodeContents(node);
              const tRect = range.getBoundingClientRect();
              if (tRect.width < 2 || tRect.height < 2) continue;

              const dxLeft = tRect.left - rect.left;
              const dyTop = tRect.top - rect.top;
              const dyBottom = rect.bottom - tRect.bottom;

              // Content inside a scrollable viewport passes the corner by design while it scrolls; only
              // the resting boundary positions (scrolled to start / end) are audited for that edge.
              const scrollViewport = parentEl.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
              const scrolledPastStart = scrollViewport !== null && scrollViewport.scrollTop > 1;
              const moreBelow =
                scrollViewport !== null &&
                scrollViewport.scrollTop + scrollViewport.clientHeight < scrollViewport.scrollHeight - 1;

              // Only evaluate text ink whose bounding box actually falls within the top-left or bottom-left corner arc
              const inTopLeftArc = dxLeft >= 0 && dxLeft < actualR && dyTop >= 0 && dyTop < actualR;
              const inBottomLeftArc = dxLeft >= 0 && dxLeft < actualR && dyBottom >= 0 && dyBottom < actualR;

              if (inTopLeftArc && !scrolledPastStart && (dxLeft < minClear - 0.5 || dyTop < minClear - 0.5)) {
                record(
                  {
                    severity: 'ERROR',
                    rule: 'CRAMPED_CORNER_PADDING',
                    component: `${prefix}${comp}`,
                    detail: `text enters top-left corner arc ("${raw.slice(0, 18)}"): R=${actualR.toFixed(1)}px, actual=${Math.round(dxLeft)}×${Math.round(dyTop)}px < d_clear=${minClear.toFixed(1)}px`,
                  },
                  `${comp}:text-tl`,
                );
                break;
              }
              if (inBottomLeftArc && !moreBelow && (dxLeft < minClear - 0.5 || dyBottom < minClear - 0.5)) {
                record(
                  {
                    severity: 'ERROR',
                    rule: 'CRAMPED_CORNER_PADDING',
                    component: `${prefix}${comp}`,
                    detail: `text enters bottom-left corner arc ("${raw.slice(0, 18)}"): R=${actualR.toFixed(1)}px, actual=${Math.round(dxLeft)}×${Math.round(dyBottom)}px < d_clear=${minClear.toFixed(1)}px`,
                  },
                  `${comp}:text-bl`,
                );
                break;
              }
            }
          }
        }
      }

      const roundedLeaks = Array.from(
        document.querySelectorAll<HTMLElement>(
          '[class*="rounded"]:not(.monolith-shape):not(.monolith-shape-l):not(.monolith-shape-r)',
        ),
      ).filter(isVisible);

      for (const el of roundedLeaks) {
        const rect = el.getBoundingClientRect();
        const s0 = Math.min(rect.width, rect.height);
        const role = el.getAttribute('role');
        const comp = getComponentName(el);
        if (s0 <= 4) continue;
        if (role === 'radio' || el.closest('[role="radio"]') || /Radio/i.test(comp)) continue;
        if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'checkbox') continue;
        record(
          {
            severity: 'ERROR',
            rule: 'ROUNDED_LEAK',
            component: `${prefix}${comp}`,
            detail: `${Math.round(rect.width)}×${Math.round(rect.height)} — rounded-* used instead of .monolith-shape (${el.className.toString().slice(0, 60)})`,
          },
          `leak:${comp}:${Math.round(s0)}`,
        );
      }

      return { totalVisibleShapes: shapes.length, errors, warnings };
    },
    { mode, GAMMA, MP_EDITORIAL, MP_DENSE, scopeLabel },
  );
}

async function auditMode(
  page: import('playwright').Page,
  baseOrigin: string,
  mode: DensityMode,
  componentSlugs: string[],
): Promise<ModeReport> {
  const errors: Violation[] = [];
  const warnings: Violation[] = [];
  const portalsAudited: string[] = [];
  const seenGlobal = new Set<string>();
  let totalVisibleShapes = 0;
  let pagesAudited = 0;

  const mergeResult = (res: { totalVisibleShapes: number; errors: Violation[]; warnings: Violation[] }) => {
    totalVisibleShapes += res.totalVisibleShapes;
    for (const e of res.errors) {
      const key = `${e.severity}:${e.rule}:${e.component}:${e.detail}`;
      if (!seenGlobal.has(key)) {
        seenGlobal.add(key);
        errors.push(e);
      }
    }
    for (const w of res.warnings) {
      const key = `${w.severity}:${w.rule}:${w.component}:${w.detail}`;
      if (!seenGlobal.has(key)) {
        seenGlobal.add(key);
        warnings.push(w);
      }
    }
  };

  const setRouteFast = async (hash: string) => {
    await page.evaluate((h) => {
      window.location.hash = h;
      window.scrollTo(0, 0);
    }, hash);
    await page.waitForTimeout(140);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
  };

  // Load origin once and lock desired density
  await page.goto(`${baseOrigin}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(220);
  const current = await page.evaluate(() => document.documentElement.getAttribute('data-density'));
  if (current !== mode) {
    const btn = page
      .locator('header button', { hasText: new RegExp(`^${mode}$`, 'i') })
      .first();
    await btn.click();
    await page.waitForTimeout(220);
  }

  // 1. Audit Home + Scroll layout stages
  const coreRoutes: Array<[string, string]> = [
    ['Home', '#'],
    ['Layout/Scroll', '#scroll'],
  ];

  for (const [label, hash] of coreRoutes) {
    await setRouteFast(hash);
    pagesAudited++;
    mergeResult(await evaluateCurrentDom(page, mode, label));
  }

  // 2. Audit ALL 85 component pages
  for (const slug of componentSlugs) {
    await setRouteFast(`#components/${slug}`);
    pagesAudited++;
    mergeResult(await evaluateCurrentDom(page, mode, `Components/${slug}`));

    // 2b. Collapsed/expanded state sweep. A disclosure can only break its own radius or padding
    // once its box changes size, which the default page state never shows. Every element that
    // publishes aria-expanded is toggled without knowing which component it belongs to.
    const handles: Awaited<ReturnType<typeof page.$$>> = [];
    for (const element of await page.$$('[aria-expanded="true"]')) {
      if (handles.length >= 3) break;
      const box = await element.boundingBox();
      if (box && box.width > 4 && box.height > 4) handles.push(element);
    }
    if (handles.length === 0) continue;

    let collapsed = 0;
    for (const handle of handles) {
      try {
        await handle.click({ timeout: 1200 });
        await page.waitForTimeout(360);
        collapsed += 1;
      } catch {
        // Controls hidden by an earlier collapse cannot be clicked; the state is already covered.
      }
    }
    if (collapsed > 0) {
      mergeResult(await evaluateCurrentDom(page, mode, `Components/${slug} [collapsed]`));
    }

    let expanded = 0;
    for (const handle of handles) {
      try {
        await handle.click({ timeout: 1200 });
        await page.waitForTimeout(360);
        expanded += 1;
      } catch {
        // Leave whatever cannot be re-opened; the next route resets the page anyway.
      }
    }
    if (expanded > 0) {
      mergeResult(await evaluateCurrentDom(page, mode, `Components/${slug} [expanded]`));
    }
  }

  // 3. Audit all 9 interactive portals
  const portalScenarios: Array<{
    name: string;
    hash: string;
    open: () => Promise<void>;
    close?: () => Promise<void>;
  }> = [
    {
      name: 'Popover',
      hash: '#components/popover',
      open: async () => {
        await page.locator('main button', { hasText: /^Open Popover$/ }).first().click();
      },
    },
    {
      name: 'Dialog',
      hash: '#components/dialog',
      open: async () => {
        await page.locator('main button', { hasText: /^Open Dialog$/ }).first().click();
      },
    },
    {
      name: 'AlertDialog',
      hash: '#components/alert-dialog',
      open: async () => {
        await page.locator('main button', { hasText: /^Delete Workspace$/ }).first().click();
      },
    },
    {
      name: 'Drawer',
      hash: '#components/drawer',
      open: async () => {
        await page.locator('main button', { hasText: /^Open Drawer$/ }).first().click();
      },
    },
    {
      name: 'CommandPalette',
      hash: '#components/command-palette',
      open: async () => {
        await page.locator('main button', { hasText: /Open Command Palette/ }).first().click();
      },
    },
    {
      name: 'DropdownMenu',
      hash: '#components/dropdown-menu',
      open: async () => {
        await page.locator('main button', { hasText: /^Actions$/ }).first().click();
      },
    },
    {
      name: 'Menubar',
      hash: '#components/menubar',
      open: async () => {
        await page.locator('[role="menubar"] button', { hasText: /^File$/ }).first().click();
      },
    },
    {
      name: 'SplitButton',
      hash: '#components/split-button',
      open: async () => {
        await page.locator('button[aria-label="More options"]').first().click();
      },
    },
    {
      name: 'Combobox',
      hash: '#components/combobox',
      open: async () => {
        await page.locator('input[role="combobox"]').first().click();
      },
      close: async () => {
        await page.keyboard.press('Escape');
        await page.locator('body').click({ position: { x: 4, y: 4 } });
      },
    },
  ];

  for (const scenario of portalScenarios) {
    try {
      await setRouteFast(scenario.hash);
      await page.waitForTimeout(80);
      await scenario.open();
      await page.waitForTimeout(220);
      mergeResult(await evaluateCurrentDom(page, mode, scenario.name));
      portalsAudited.push(scenario.name);
      if (scenario.close) {
        await scenario.close();
      } else {
        await page.keyboard.press('Escape');
      }
      await page.waitForTimeout(160);
    } catch (err) {
      errors.push({
        severity: 'ERROR',
        rule: 'MISSING_OR_ZERO_RADIUS',
        component: `[${scenario.name}]`,
        detail: `Failed to open portal: ${(err as Error).message}`,
      });
    }
  }

  return {
    mode,
    pagesAudited,
    totalVisibleShapes,
    portalsAudited,
    errors,
    warnings,
  };
}

async function auditViewportOverflow(
  browser: Browser,
  baseOrigin: string,
  hashes: string[],
  viewport: { width: number; height: number },
  rule: Violation['rule'],
  label: string,
): Promise<Violation[]> {
  const errors: Violation[] = [];
  const vpPage = await browser.newPage({ viewport });
  try {
    await vpPage.goto(`${baseOrigin}/`, { waitUntil: 'networkidle' });
    await vpPage.waitForTimeout(250);
    for (const hash of hashes) {
      await vpPage.evaluate((h) => {
        window.location.hash = h;
      }, hash.replace(/^#/, ''));
      await vpPage.waitForTimeout(140);
      const { vw, sw } = await vpPage.evaluate(() => ({
        vw: document.documentElement.clientWidth,
        sw: document.documentElement.scrollWidth,
      }));
      if (sw > vw) {
        errors.push({
          severity: 'ERROR',
          rule,
          component: hash || '/',
          detail: `${label} horizontal overflow: scrollWidth=${sw}px > clientWidth=${vw}px (+${sw - vw}px)`,
        });
      }
    }
    return errors;
  } finally {
    await vpPage.close();
  }
}

let harness: ComponentHarnessServer | null = null;
const baseOrigin = EXPLICIT_URL
  ? new URL(EXPLICIT_URL).origin
  : (harness = await startComponentHarness()).url;

if (EXPLICIT_URL) {
  await waitForServer(baseOrigin);
}

const componentSlugs = discoverFixtureSlugs();
const browser = await acquireBrowser();
try {
  const overflowHashes = [
    '',
    '#scroll',
    ...componentSlugs.map((slug) => `#components/${slug}`),
  ];

  const [editorialReport, denseReport, mobileErrors, tabletErrors, landscapeErrors] =
    await Promise.all([
      (async () => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        try {
          return await auditMode(page, baseOrigin, 'editorial', componentSlugs);
        } finally {
          await page.close();
        }
      })(),
      (async () => {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
        try {
          return await auditMode(page, baseOrigin, 'dense', componentSlugs);
        } finally {
          await page.close();
        }
      })(),
      auditViewportOverflow(
        browser,
        baseOrigin,
        overflowHashes,
        { width: 360, height: 800 },
        'MOBILE_OVERFLOW',
        '360px mobil',
      ),
      auditViewportOverflow(
        browser,
        baseOrigin,
        overflowHashes,
        { width: 768, height: 1024 },
        'TABLET_OVERFLOW',
        '768px tablet',
      ),
      auditViewportOverflow(
        browser,
        baseOrigin,
        overflowHashes,
        { width: 667, height: 375 },
        'LANDSCAPE_OVERFLOW',
        '667x375 yatay mobil',
      ),
    ]);

  const reports = [editorialReport, denseReport];

  let totalErrors = mobileErrors.length + tabletErrors.length + landscapeErrors.length;
  let totalWarnings = 0;

  for (const r of reports) {
    totalErrors += r.errors.length;
    totalWarnings += r.warnings.length;
    console.log(
      `\n=== ${r.mode.toUpperCase()} (${r.pagesAudited} pages [${componentSlugs.length} components], ${r.totalVisibleShapes} shapes + ${r.portalsAudited.length} portals) — ERRORS: ${r.errors.length}, WARNS: ${r.warnings.length} ===`,
    );
    for (const e of r.errors) {
      console.log(`  [ERROR] ${e.rule} · ${e.component}: ${e.detail}`);
    }
    for (const w of r.warnings) {
      console.log(`  [WARN]  ${w.rule} · ${w.component}: ${w.detail}`);
    }
  }

  console.log(`\n=== MOBILE 360px OVERFLOW CHECK — ERRORS: ${mobileErrors.length} ===`);
  for (const e of mobileErrors) {
    console.log(`  [ERROR] ${e.rule} · ${e.component}: ${e.detail}`);
  }

  console.log(`\n=== TABLET 768px OVERFLOW CHECK — ERRORS: ${tabletErrors.length} ===`);
  for (const e of tabletErrors) {
    console.log(`  [ERROR] ${e.rule} · ${e.component}: ${e.detail}`);
  }

  console.log(`\n=== LANDSCAPE 667x375 OVERFLOW CHECK — ERRORS: ${landscapeErrors.length} ===`);
  for (const e of landscapeErrors) {
    console.log(`  [ERROR] ${e.rule} · ${e.component}: ${e.detail}`);
  }

  console.log(`\nTOTAL: ${totalErrors} errors, ${totalWarnings} warnings.`);
  if (totalErrors > 0 || totalWarnings > 0) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await harness?.close();
}
