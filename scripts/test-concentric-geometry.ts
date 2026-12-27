import { GAMMA, profileCap } from '../packages/core/src/index.ts';
import { discoverFixtureSlugs, startComponentHarness, type ComponentHarnessServer } from '../packages/ui/test/harness/server.ts';
import { acquireBrowser } from './shared-browser.ts';

/**
 * Concentric corner geometry test.
 *
 * Validates the rendered `--r` of every nested `.monolith-shape` against the same contract the
 * components implement in `useConcentricRadius`:
 *
 *   own       = cornerRadius(min(width, height), 0, density)
 *   nested    = R_outer - border - gamma * padding          (innerCornerRadius, border aware)
 *   expected  = nested > 0 ? min(own, nested) : own          (free-standing fallback)
 *
 * The audit script samples a few heuristic cases; this test measures all four corners of every
 * nested pair, reports how many assertions it actually made, and fails when the measured coverage
 * drops below MIN_CORNER_ASSERTIONS so the geometry cannot silently go untested.
 */

const EXPLICIT_URL = process.env.MONOLITH_URL;
const MP_EDITORIAL = profileCap('editorial');
const MP_DENSE = profileCap('dense');
const WARN_PX = 1.0;
const ERROR_PX = 2.0;
const MAX_DEPTH = 3;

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

interface CornerAssertion {
  route: string;
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  depth: number;
  outer: string;
  inner: string;
  outerRadius: number;
  actualRadius: number;
  expectedRadius: number;
  policy: 'nested' | 'fallback';
  deviation: number;
}

const MEASURE_PAGE = (args: {
  route: string;
  gamma: number;
  mpEditorial: number;
  mpDense: number;
  warnPx: number;
  errorPx: number;
  maxDepth: number;
  /** When true only shapes without the data-pre marker are measured: a freshly opened surface. */
  onlyFresh?: boolean;
}) => {
  const { route, gamma, mpEditorial, mpDense, warnPx, errorPx, maxDepth, onlyFresh = false } = args;
  const readRadius = (el: HTMLElement): number => {
    const inline = el.style.getPropertyValue('--r').trim();
    if (inline.endsWith('px')) return parseFloat(inline);
    return parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  };
  const isVisible = (el: HTMLElement): boolean => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return false;
    const style = getComputedStyle(el);
    return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
  };
  const densityOf = (el: HTMLElement): 'editorial' | 'dense' => {
    const scoped = el.closest<HTMLElement>('[data-density]')?.getAttribute('data-density');
    if (scoped === 'editorial' || scoped === 'dense') return scoped;
    const root = document.documentElement.getAttribute('data-density');
    return root === 'dense' ? 'dense' : 'editorial';
  };
  const cornerRadiusOf = (shortSide: number, density: 'editorial' | 'dense'): number => {
    const mp = density === 'editorial' ? mpEditorial : mpDense;
    const outer = (mp * shortSide) / (shortSide + 2 * mp);
    return Math.max(0, Math.min(outer, shortSide / 2));
  };
  const label = (el: HTMLElement): string =>
    el.getAttribute('data-slot') || el.tagName.toLowerCase();

  const assertions: CornerAssertion[] = [];
  const scopedOut: string[] = [];
  let nestedShapes = 0;

  for (const el of document.querySelectorAll<HTMLElement>('.monolith-shape')) {
    if (onlyFresh && el.hasAttribute('data-pre')) continue;
    if (!isVisible(el)) continue;
    const nearest = el.parentElement?.closest<HTMLElement>('.monolith-shape') ?? null;
    if (!nearest || !isVisible(nearest)) continue;
    nestedShapes += 1;

    const density = densityOf(el);
    const rect = el.getBoundingClientRect();
    const ownShortSide = Math.min(rect.width, rect.height);
    const actualRadius = readRadius(el);
    const ownRadius = cornerRadiusOf(ownShortSide, density);

    // Walk up the shape ancestors so the same child is checked against a grandparent chain too.
    // Every level contributes a candidate radius; the hook clamps at each hop, so the rendered
    // radius is the minimum of the child's own radius and all positive candidates.
    let childOrPrevRect = rect;
    let ancestor: HTMLElement | null = nearest;
    let accumulated = { left: 0, top: 0, right: 0, bottom: 0 };
    let accumulatedBorder = { left: 0, top: 0, right: 0, bottom: 0 };
    const candidates: Record<CornerAssertion['corner'], number[]> = {
      'top-left': [],
      'top-right': [],
      'bottom-left': [],
      'bottom-right': [],
    };
    let depth = 0;
    while (ancestor && depth < maxDepth) {
      const ancestorRect = ancestor.getBoundingClientRect();
      if (rect.width > ancestorRect.width + 1 || rect.height > ancestorRect.height + 1) break;

      const ancestorStyle = getComputedStyle(ancestor);
      const borderLeft = parseFloat(ancestorStyle.borderLeftWidth) || 0;
      const borderRight = parseFloat(ancestorStyle.borderRightWidth) || 0;
      const borderTop = parseFloat(ancestorStyle.borderTopWidth) || 0;
      const borderBottom = parseFloat(ancestorStyle.borderBottomWidth) || 0;

      // The inner radius is parallel to the outer one across each shell's *padding*, so each
      // shell's border is measured separately and summed alongside padding up the chain.
      const stepPadLeft = Math.max(0, childOrPrevRect.left - ancestorRect.left - borderLeft);
      const stepPadRight = Math.max(0, ancestorRect.right - childOrPrevRect.right - borderRight);
      const stepPadTop = Math.max(0, childOrPrevRect.top - ancestorRect.top - borderTop);
      const stepPadBottom = Math.max(0, ancestorRect.bottom - childOrPrevRect.bottom - borderBottom);

      // Padding and border width accumulate down the chain the same way ConcentricProvider carries them.
      accumulated = {
        left: accumulated.left + stepPadLeft,
        right: accumulated.right + stepPadRight,
        top: accumulated.top + stepPadTop,
        bottom: accumulated.bottom + stepPadBottom,
      };
      accumulatedBorder = {
        left: accumulatedBorder.left + borderLeft,
        right: accumulatedBorder.right + borderRight,
        top: accumulatedBorder.top + borderTop,
        bottom: accumulatedBorder.bottom + borderBottom,
      };

      const outerRadius = readRadius(ancestor);

      const corners: Array<{
        corner: CornerAssertion['corner'];
        padA: number;
        padB: number;
        stepPadA: number;
        stepPadB: number;
        borderA: number;
        borderB: number;
      }> = [
        {
          corner: 'top-left',
          padA: accumulated.left,
          padB: accumulated.top,
          stepPadA: stepPadLeft,
          stepPadB: stepPadTop,
          borderA: accumulatedBorder.left,
          borderB: accumulatedBorder.top,
        },
        {
          corner: 'top-right',
          padA: accumulated.right,
          padB: accumulated.top,
          stepPadA: stepPadRight,
          stepPadB: stepPadTop,
          borderA: accumulatedBorder.right,
          borderB: accumulatedBorder.top,
        },
        {
          corner: 'bottom-left',
          padA: accumulated.left,
          padB: accumulated.bottom,
          stepPadA: stepPadLeft,
          stepPadB: stepPadBottom,
          borderA: accumulatedBorder.left,
          borderB: accumulatedBorder.bottom,
        },
        {
          corner: 'bottom-right',
          padA: accumulated.right,
          padB: accumulated.bottom,
          stepPadA: stepPadRight,
          stepPadB: stepPadBottom,
          borderA: accumulatedBorder.right,
          borderB: accumulatedBorder.bottom,
        },
      ];

      const ancestorPad = {
        left: parseFloat(ancestorStyle.paddingLeft) || 0,
        right: parseFloat(ancestorStyle.paddingRight) || 0,
        top: parseFloat(ancestorStyle.paddingTop) || 0,
        bottom: parseFloat(ancestorStyle.paddingBottom) || 0,
      };
      const horizontalPad = (corner: CornerAssertion['corner']) =>
        corner === 'top-right' || corner === 'bottom-right' ? ancestorPad.right : ancestorPad.left;
      const verticalPad = (corner: CornerAssertion['corner']) =>
        corner === 'top-left' || corner === 'top-right' ? ancestorPad.top : ancestorPad.bottom;

      for (const { corner, padA, padB, stepPadA, stepPadB, borderA, borderB } of corners) {
        // A corner is concentric only when the child is inset on both of its axes. Flush or
        // overflowing edges are deliberately outside the contract.
        if (padA < 2 || padB < 2) continue;
        // The formula describes the gap the shell's *padding* creates. A control positioned
        // outside that flow (absolute close buttons, badges) is inset less than the padding, so
        // its corner is not derived from it and asserting here would be noise.
        if (stepPadA < horizontalPad(corner) - 0.5 || stepPadB < verticalPad(corner) - 0.5) {
          scopedOut.push(`${label(el)}:${corner}`);
          continue;
        }
        // When the two insets differ the corner is not parallel by construction; the system
        // cannot satisfy it at that corner, so it is not an assertion target.
        if (Math.abs(padA - padB) > 1) continue;

        const padding = Math.min(padA, padB);
        const border = Math.min(borderA, borderB);
        const nested = outerRadius - border - gamma * padding;
        // A level only participates while its formula stays positive; at or below zero the
        // component falls back to the child's own radius, so it stops clamping the chain.
        if (nested > 0) candidates[corner].push(nested);

        const expected =
          candidates[corner].length > 0
            ? Math.min(ownRadius, ...candidates[corner])
            : ownRadius;
        const policy: CornerAssertion['policy'] =
          candidates[corner].length > 0 ? 'nested' : 'fallback';
        // The free-standing fallback (own radius) describes the NEAREST enclosing shell only:
        // when that shell's formula stays positive the child is already clamped, so a deeper
        // shell collapsing to ≤0 cannot un-clamp it back to its own curvature. At depth > 0 an
        // empty candidate set is therefore checked as a ceiling (nesting never inflates a
        // corner) instead of an equality. Geometry and Continuity bounds structural containment
        // to two rounded layers, so the equality contract lives at depth 0.
        const deviation =
          candidates[corner].length === 0 && depth > 0
            ? Math.max(0, actualRadius - expected)
            : Math.abs(actualRadius - expected);

        assertions.push({
          route,
          corner,
          depth,
          outer: `${label(ancestor)}${depth > 0 ? `(${outerRadius.toFixed(1)}px)` : ''}`,
          inner: label(el),
          outerRadius,
          actualRadius,
          expectedRadius: expected,
          policy,
          deviation,
        });
      }

      const nextAncestor = ancestor.parentElement?.closest<HTMLElement>('.monolith-shape') ?? null;
      if (!nextAncestor || !isVisible(nextAncestor)) break;
      childOrPrevRect = ancestorRect;
      ancestor = nextAncestor;
      depth += 1;
    }
  }

  // Adjacent pairs are the contract: the hook reads the nearest ConcentricContext. Deeper
  // ancestors are diagnostic only, because an intermediate shell may reset the context
  // (ConcentricReset) or compute a component-specific radius of its own.
  const violations = assertions.filter((a) => a.depth === 0 && a.deviation > errorPx);
  const warnings = assertions.filter((a) =>
    a.depth === 0 ? a.deviation > warnPx && a.deviation <= errorPx : a.deviation > warnPx,
  );
  return {
    route,
    nestedShapes,
    assertions: assertions.length,
    violations,
    warnings,
    maxDeviation: assertions.reduce((max, a) => Math.max(max, a.deviation), 0),
    fallbacks: assertions.filter((a) => a.policy === 'fallback').length,
    scopedOut: scopedOut.length,
    depthCounts: [0, 1, 2].map((d) => assertions.filter((a) => a.depth === d).length),
  };
};

type PageResult = ReturnType<typeof MEASURE_PAGE> & { mode: 'editorial' | 'dense' };

// Standalone 85-component dist harness (87 routes x 2 profiles). Keep a tight floor captured
// from the earlier 70-component baseline (1144 corner assertions, zero repeated showcase sidebar
// chrome) so any silent drop in measured coverage fails loudly.
const MIN_CORNER_ASSERTIONS = Number(process.env.MIN_CORNER_ASSERTIONS ?? 1050);
// The sweep floors are deliberately measured, not aspirational: they record what the discovery
// reaches today (14 surfaces, 52 assertions) so a silent loss of interactive coverage fails.
const MIN_SURFACES_OPENED = Number(process.env.MIN_SURFACES_OPENED ?? 12);
const MIN_SWEEP_ASSERTIONS = Number(process.env.MIN_SWEEP_ASSERTIONS ?? 45);

let harness: ComponentHarnessServer | null = null;
const baseOrigin = EXPLICIT_URL
  ? new URL(EXPLICIT_URL).origin
  : (harness = await startComponentHarness()).url;

if (EXPLICIT_URL) {
  await waitForServer(baseOrigin);
}

const slugs = discoverFixtureSlugs();
const routes = ['', '#scroll', ...slugs.map((slug) => `#components/${slug}`)];
const browser = await acquireBrowser();

try {
  const sweepMode = async (mode: 'editorial' | 'dense'): Promise<PageResult[]> => {
    const modePage = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    const modeResults: PageResult[] = [];
    try {
      await modePage.goto(`${baseOrigin}/`, { waitUntil: 'networkidle' });
      await modePage.waitForTimeout(200);
      if (mode === 'dense') {
        const denseToggle = modePage.locator('header button', { hasText: /^Dense$/ }).first();
        if (await denseToggle.count()) {
          await denseToggle.click();
          await modePage.waitForTimeout(400);
        }
      }
      for (const route of routes) {
        await modePage.evaluate((hash) => {
          window.location.hash = hash;
        }, route.replace(/^#/, ''));
        await modePage.waitForTimeout(180);
        const result = await modePage.evaluate(MEASURE_PAGE, {
          route: route || '/',
          gamma: GAMMA,
          mpEditorial: MP_EDITORIAL,
          mpDense: MP_DENSE,
          warnPx: WARN_PX,
          errorPx: ERROR_PX,
          maxDepth: MAX_DEPTH,
        });
        modeResults.push({ ...result, mode });
      }
      return modeResults;
    } finally {
      await modePage.close();
    }
  };

  // Interactive surface sweep. Instead of naming components, every trigger that exposes a surface
  // is discovered from its ARIA contract (aria-haspopup, combobox role, *-trigger slot), opened,
  // and whatever appears is measured with the same corner formula. Nothing here knows what a
  // "select" or a "tooltip" is, so new overlays are covered the day they ship.
  const sweep = {
    triggers: 0,
    opened: 0,
    assertions: 0,
    fallbacks: 0,
    ringChecks: 0,
    ringInvisible: 0,
    missingSlots: [] as string[],
    violations: [] as Array<CornerAssertion & { surface: string }>,
    warnings: [] as Array<CornerAssertion & { surface: string }>,
    ringViolations: [] as string[],
    openFailures: [] as string[],
    surfaces: [] as Array<{ route: string; surface: string; assertions: number }>,
  };
  const MAX_TRIGGERS_PER_ROUTE = 5;

  const runInteractiveSweep = async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    try {
      for (const route of routes) {
    if (!route.startsWith('#components/')) continue;
    await page.goto(`${baseOrigin}/${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(180);

    const triggers = await page.evaluate((max) => {
      const selector = '[aria-haspopup], [role="combobox"], [data-slot$="-trigger"]';
      const list = [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.width < 4 || r.height < 4) return false;
          if (el.getAttribute('role') === 'tab') return false;
          if (el.closest('[data-slot$="-item"]')) return false;
          return true;
        })
        .slice(0, max);
      list.forEach((el, index) => el.setAttribute('data-sweep', String(index)));
      return list.map((el, index) => ({
        index,
        name: el.getAttribute('data-slot') || el.getAttribute('role') || el.tagName.toLowerCase(),
      }));
    }, MAX_TRIGGERS_PER_ROUTE);

    sweep.triggers += triggers.length;

    for (const trigger of triggers) {
      await page.evaluate(() => {
        document.querySelectorAll('.monolith-shape').forEach((el) => el.setAttribute('data-pre', '1'));
      });

      const locator = page.locator(`[data-sweep="${trigger.index}"]`);
      const freshCount = () =>
        page.evaluate(() => document.querySelectorAll('.monolith-shape:not([data-pre])').length);
      const attempt = async (action: () => Promise<void>, wait: number): Promise<boolean> => {
        try {
          await action();
        } catch {
          return false;
        }
        await page.waitForTimeout(wait);
        return (await freshCount()) > 0;
      };

      // The order is fixed and content-agnostic: a left click covers menus, dialogs and
      // listboxes, a right click covers context menus, and a hover covers tooltips and hover
      // cards. A surface that needs a pointer is still reached after the click yields nothing.
      let opened = await attempt(() => locator.click({ force: true, timeout: 700 }), 240);
      if (!opened) {
        await page.mouse.move(4, 4);
        await page.waitForTimeout(80);
        opened = await attempt(
          () => locator.click({ force: true, button: 'right', timeout: 700 }),
          260,
        );
      }
      if (!opened) {
        await page.keyboard.press('Escape').catch(() => {});
        await page.mouse.move(4, 4);
        await page.waitForTimeout(80);
        opened = await attempt(() => locator.hover({ force: true, timeout: 700 }), 700);
      }

      if (!opened) {
        sweep.openFailures.push(`${route} ${trigger.name}`);
      } else {
        sweep.opened += 1;
        const surfaceMeta = await page.evaluate(() => {
          const fresh = [...document.querySelectorAll<HTMLElement>('.monolith-shape:not([data-pre])')];
          const primary = fresh[0];
          const overlayPopup = fresh.find((el) => {
            const role = el.getAttribute('role');
            return role === 'dialog' || role === 'alertdialog' || role === 'menu' || role === 'listbox' || role === 'tooltip';
          });
          const missingSlot = overlayPopup ? !overlayPopup.hasAttribute('data-slot') : false;
          const surface =
            primary?.getAttribute('data-slot') ||
            primary?.closest('[data-slot]')?.getAttribute('data-slot') ||
            primary?.getAttribute('role') ||
            'surface';
          return { surface, missingSlot };
        });
        const surface = surfaceMeta.surface;
        if (surfaceMeta.missingSlot) {
          sweep.missingSlots.push(`${route} ${trigger.name} → ${surface}`);
        }
        const res = await page.evaluate(MEASURE_PAGE, {
          route: `${route} ${surface}`,
          gamma: GAMMA,
          mpEditorial: MP_EDITORIAL,
          mpDense: MP_DENSE,
          warnPx: WARN_PX,
          errorPx: ERROR_PX,
          maxDepth: 1,
          onlyFresh: true,
        });
        sweep.assertions += res.assertions;
        sweep.fallbacks += res.fallbacks;
        sweep.surfaces.push({ route, surface, assertions: res.assertions });
        for (const v of res.violations) sweep.violations.push({ ...v, surface });
        for (const w of res.warnings) sweep.warnings.push({ ...w, surface });

        // Highlight contour: the ::after ring traces the item's own radius at inset 0, and the
        // hover state must not move --r. Nothing here depends on the component's identity.
        const itemCount = await page.evaluate(() => {
          const candidates = [...document.querySelectorAll('.monolith-shape:not([data-pre])')]
            .flatMap((surfaceEl) => [
              ...surfaceEl.querySelectorAll(
                '[role="option"], [role="menuitem"], [data-slot$="-item"]',
              ),
            ])
            .filter((el) => el.classList.contains('monolith-focus-directional'))
            .slice(0, 3);
          candidates.forEach((el, index) => el.setAttribute('data-ring', String(index)));
          return candidates.length;
        });

        for (let index = 0; index < itemCount; index += 1) {
          const readRing = () =>
            page.evaluate((i) => {
              const el = document.querySelector(`[data-ring="${i}"]`);
              if (!el) return null;
              const after = getComputedStyle(el, '::after');
              return {
                radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
                ringRadius: parseFloat(after.borderTopLeftRadius) || 0,
                inset: after.inset,
                opacity: Number(after.opacity),
                inlineR: el.style.getPropertyValue('--r').trim(),
              };
            }, index);

          const before = await readRing();
          try {
            await page.locator(`[data-ring="${index}"]`).hover({ force: true, timeout: 700 });
            // The contour fades in over --dur-micro; read it after the transition settles.
            await page.waitForTimeout(200);
          } catch {
            // Hover is best effort; the contour check reports what it could measure.
          }
          const afterHover = await readRing();
          await page.evaluate((i) => {
            document.querySelector(`[data-ring="${i}"]`)?.removeAttribute('data-ring');
          }, index);
          if (!before || !afterHover) continue;

          sweep.ringChecks += 1;
          if (afterHover.opacity <= 0) sweep.ringInvisible += 1;
          const radiusDrifted = before.inlineR !== afterHover.inlineR;
          const ringOff = Math.abs(afterHover.ringRadius - afterHover.radius) > 0.5;
          if (radiusDrifted || ringOff) {
            sweep.ringViolations.push(
              `${route} ${surface}: --r ${before.inlineR || '?'} → ${afterHover.inlineR || '?'}, ` +
                `ring=${afterHover.ringRadius.toFixed(2)}px element=${afterHover.radius.toFixed(2)}px inset=${afterHover.inset}`,
            );
          }
        }
      }

      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(120);
      await page.evaluate(() => {
        document.querySelectorAll('[data-pre], [data-sweep], [data-ring]').forEach((el) => {
          el.removeAttribute('data-pre');
          el.removeAttribute('data-sweep');
          el.removeAttribute('data-ring');
        });
      });
    }
  }
    } finally {
      await page.close();
    }
  };

  const [editorialResults, denseResults] = await Promise.all([
    sweepMode('editorial'),
    sweepMode('dense'),
    runInteractiveSweep(),
  ]);
  const results: PageResult[] = [...editorialResults, ...denseResults];

  console.log(
    `\nMonolith Concentric Corner Geometry Test — ${routes.length} routes × 2 profiles\n` +
      `tolerance: warn > ${WARN_PX}px, error > ${ERROR_PX}px · chain depth ≤ ${MAX_DEPTH}\n`,
  );

  let totalAssertions = 0;
  let totalNestedShapes = 0;
  const allViolations: Array<CornerAssertion & { mode: string }> = [];
  const allWarnings: Array<CornerAssertion & { mode: string }> = [];
  let maxDeviation = 0;
  let totalFallbacks = 0;
  const depthTotals = [0, 0, 0];

  for (const r of results) {
    totalAssertions += r.assertions;
    totalNestedShapes += r.nestedShapes;
    maxDeviation = Math.max(maxDeviation, r.maxDeviation);
    totalFallbacks += r.fallbacks;
    r.depthCounts.forEach((count, i) => {
      depthTotals[i] += count;
    });
    for (const v of r.violations) allViolations.push({ ...v, mode: r.mode });
    for (const w of r.warnings) allWarnings.push({ ...w, mode: r.mode });
  }

  for (const v of allViolations) {
    console.log(
      `  [ERROR] ${v.mode} ${v.route} ${v.corner} (depth ${v.depth}) ${v.outer} > ${v.inner}: ` +
        `R_actual=${v.actualRadius.toFixed(1)}px, expected=${v.expectedRadius.toFixed(1)}px ` +
        `(R_outer=${v.outerRadius.toFixed(1)}px, ${v.policy}), delta=${v.deviation.toFixed(2)}px`,
    );
  }
  for (const w of allWarnings.slice(0, 12)) {
    const kind = w.depth === 0 ? 'WARN' : 'CHAIN';
    console.log(
      `  [${kind}] ${w.mode} ${w.route} ${w.corner} (depth ${w.depth}) ${w.outer} > ${w.inner}: ` +
        `R_actual=${w.actualRadius.toFixed(1)}px, expected=${w.expectedRadius.toFixed(1)}px ` +
        `(R_outer=${w.outerRadius.toFixed(1)}px, ${w.policy}), delta=${w.deviation.toFixed(2)}px`,
    );
  }

  console.log(
    `\n  interactive sweep: ${sweep.opened}/${sweep.triggers} triggers opened a surface, ` +
      `${sweep.assertions} corner assertions, ${sweep.fallbacks} fallbacks, ` +
      `${sweep.ringChecks} highlight contours checked`,
  );
  for (const v of sweep.violations) {
    console.log(
      `  [ERROR] sweep ${v.route} ${v.corner} (depth ${v.depth}) ${v.outer} > ${v.inner}: ` +
        `R_actual=${v.actualRadius.toFixed(1)}px, expected=${v.expectedRadius.toFixed(1)}px ` +
        `(${v.policy}), delta=${v.deviation.toFixed(2)}px`,
    );
  }
  for (const v of sweep.ringViolations) {
    console.log(`  [ERROR] contour ${v}`);
  }
  for (const s of sweep.missingSlots) {
    console.log(`  [ERROR] missing data-slot on opened overlay popup: ${s}`);
  }
  for (const surface of sweep.surfaces) {
    console.log(`  [OPEN]  ${surface.route} → ${surface.surface} (${surface.assertions} assertions)`);
  }
  for (const f of sweep.openFailures.slice(0, 10)) {
    console.log(`  [SKIP]  trigger did not expose a surface: ${f}`);
  }
  if (sweep.ringInvisible > 0) {
    console.log(`  [NOTE]  ${sweep.ringInvisible} contour(s) stayed transparent after hover`);
  }

  console.log(
    `\n  nested shapes measured: ${totalNestedShapes}` +
      `\n  corner assertions: ${totalAssertions} (depth 0: ${depthTotals[0]}, depth 1: ${depthTotals[1]}, depth 2: ${depthTotals[2]})` +
      `\n  free-standing fallbacks verified: ${totalFallbacks}` +
      `\n  max deviation: ${maxDeviation.toFixed(2)}px` +
      `\n  coverage floor: ${MIN_CORNER_ASSERTIONS} assertions`,
  );

  const coverageShortfall =
    totalAssertions < MIN_CORNER_ASSERTIONS ||
    sweep.opened < MIN_SURFACES_OPENED ||
    sweep.assertions < MIN_SWEEP_ASSERTIONS;
  console.log(
    `\n  coverage floors: ${MIN_CORNER_ASSERTIONS} static assertions, ` +
      `${MIN_SWEEP_ASSERTIONS} sweep assertions, ${MIN_SURFACES_OPENED} opened surfaces`,
  );
  const errorCount =
    allViolations.length +
    sweep.violations.length +
    sweep.ringViolations.length +
    sweep.missingSlots.length;
  console.log(
    `\nTOTAL: ${errorCount} errors, ${allWarnings.length + sweep.warnings.length} warnings, ` +
      `${coverageShortfall ? 'COVERAGE BELOW FLOOR' : 'coverage ok'}.`,
  );
  if (errorCount > 0 || coverageShortfall) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await harness?.close();
}
