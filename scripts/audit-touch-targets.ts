import { type Page } from 'playwright';
import { PRECISION_MIN_PX, TOUCH_MIN_PX } from '../packages/core/src/index.ts';
import { discoverFixtureSlugs, startComponentHarness, type ComponentHarnessServer } from '../packages/ui/test/harness/server.ts';
import { acquireBrowser } from './shared-browser.ts';

/**
 * Touch & precision target audit — full standalone 85-component dist sweep.
 *
 * `docs/04-human/pointing-and-motor-control.md` and `docs/07-bindings/web-and-react.md` require:
 * - Coarse pointer (Web touch proxy): >= `--touch-min` (44 px) on both axes without overlapping a neighbor.
 * - Precision pointer (mouse/trackpad/stylus): >= 24 u (`2M/5`) on both axes without overlapping a neighbor.
 *
 * Probes every visible interactive control across all 85 component fixtures via real
 * `document.elementFromPoint()` hit testing in both `hasTouch: true` (coarse) and `hasTouch: false`
 * (precision) browser contexts.
 */

const EXPLICIT_URL = process.env.MONOLITH_URL;
const PROBE_INSET_PX = 0.5;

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

async function visitSlug(page: Page, slug: string): Promise<void> {
  await page.evaluate((s) => {
    window.location.hash = `#components/${s}`;
  }, slug);
  await page.waitForFunction(
    (expected) => {
      const preview = document.querySelector('#comp-preview');
      if (preview?.getAttribute('data-slug') === expected) return true;
      const active = document.querySelector(`aside a[href="#components/${expected}"][aria-current="page"]`);
      const mobile = document.querySelector<HTMLSelectElement>('#mobile-component-picker');
      return Boolean(preview) && (Boolean(active) || mobile?.value === expected);
    },
    slug,
    { timeout: 5000 },
  );
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

interface SweepResult {
  probed: number;
  token: number;
  coarse: boolean;
  misses: string[];
  crossTriggers: string[];
}

async function sweepContext(page: Page, baseOrigin: string, slugs: string[], expectedCoarse: boolean): Promise<SweepResult> {
  await page.goto(`${baseOrigin}/#components/${slugs[0]}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-fixture-stage], #comp-preview [data-slot="tabs-content"]', { state: 'visible' });

  const misses: string[] = [];
  const crossTriggers: string[] = [];
  let probed = 0;
  let token = 0;
  let coarse = expectedCoarse;

  for (const slug of slugs) {
    await visitSlug(page, slug);
    const res = await page.evaluate(({ inset, precisionMin }) => {
      const rootStyle = getComputedStyle(document.documentElement);
      const touchToken = Number.parseFloat(rootStyle.getPropertyValue('--touch-min'));
      const isCoarse = matchMedia('(pointer: coarse)').matches;
      const floor = isCoarse ? touchToken : precisionMin;
      const reach = floor / 2 - inset;
      const offsets: Array<[number, number]> = [[-reach, 0], [reach, 0], [0, -reach], [0, reach]];

      const stage =
        document.querySelector('[data-fixture-stage]') ??
        document.querySelector('#comp-preview [data-slot="tabs-content"] > div');
      if (!stage) return { touchToken, isCoarse, probed: 0, miss: [] as string[], cross: [] as string[] };

      const sel =
        'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="combobox"], [role="slider"]';
      const raw = [...stage.querySelectorAll<HTMLElement>(sel)];
      const seen = new Set<HTMLElement>();
      const targets: HTMLElement[] = [];
      for (const el of raw) {
        const labelOwner = el.closest<HTMLElement>('label[data-slot="checkbox"], label[data-slot="radio-item"], label[data-slot="switch"]');
        const target = labelOwner ?? el;
        if (seen.has(target)) continue;
        seen.add(target);
        targets.push(target);
      }

      const miss: string[] = [];
      const cross: string[] = [];
      let count = 0;

      for (const el of targets) {
        if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        if (el.parentElement?.closest('button, a[href], [role="button"]')) continue;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) continue;
        count += 1;

        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const slot = el.getAttribute('data-slot') ?? el.getAttribute('role') ?? el.tagName.toLowerCase();
        const label = (el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '').slice(0, 22);
        let missed = 0;
        let stolenBy: string | null = null;

        for (const [dx, dy] of offsets) {
          const hit = document.elementFromPoint(cx + dx, cy + dy);
          const owns =
            Boolean(hit) &&
            (hit === el ||
              el.contains(hit) ||
              (hit instanceof HTMLLabelElement && hit.control === el) ||
              Boolean(el.closest('label') && hit && el.closest('label')!.contains(hit)));
          if (!owns) {
            missed += 1;
            const other = hit?.closest(sel);
            if (other && other !== el && !el.contains(other)) {
              stolenBy = other.getAttribute('data-slot') ?? other.tagName.toLowerCase();
            }
          }
        }
        if (stolenBy) {
          cross.push(`${slot}("${label}" ${Math.round(r.width)}×${Math.round(r.height)}) stolen by ${stolenBy}`);
        } else if (missed > 0) {
          miss.push(`${slot}("${label}" ${Math.round(r.width)}×${Math.round(r.height)}) ${missed}/4 misses at ±${reach}px`);
        }
      }
      return { touchToken, isCoarse, probed: count, miss, cross };
    }, { inset: PROBE_INSET_PX, precisionMin: PRECISION_MIN_PX });

    token = res.touchToken;
    coarse = res.isCoarse;
    probed += res.probed;
    for (const m of res.miss) misses.push(`${slug} · ${m}`);
    for (const c of res.cross) crossTriggers.push(`${slug} · ${c}`);
  }

  return { probed, token, coarse, misses, crossTriggers };
}

let harness: ComponentHarnessServer | null = null;
const baseOrigin = EXPLICIT_URL ? new URL(EXPLICIT_URL).origin : (harness = await startComponentHarness()).url;

if (EXPLICIT_URL) {
  await waitForServer(baseOrigin);
}

const slugs = discoverFixtureSlugs();
const browser = await acquireBrowser();
try {
  const coarseCtx = await browser.newContext({ hasTouch: true, viewport: { width: 1280, height: 900 } });
  const precisionCtx = await browser.newContext({ hasTouch: false, viewport: { width: 1280, height: 900 } });

  const [coarseRes, precisionRes] = await Promise.all([
    sweepContext(await coarseCtx.newPage(), baseOrigin, slugs, true),
    sweepContext(await precisionCtx.newPage(), baseOrigin, slugs, false),
  ]);

  await coarseCtx.close();
  await precisionCtx.close();

  console.log(`\n=== TOUCH & PRECISION TARGETS — ${slugs.length} routes (${coarseRes.probed} coarse / ${precisionRes.probed} precision controls) ===`);
  for (const m of coarseRes.misses) console.log(`  [COARSE-UNDER]  ${m}`);
  for (const c of coarseRes.crossTriggers) console.log(`  [COARSE-CROSS]  ${c}`);
  for (const m of precisionRes.misses) console.log(`  [PREC-UNDER]    ${m}`);
  for (const c of precisionRes.crossTriggers) console.log(`  [PREC-CROSS]    ${c}`);

  const tokenProblem = !coarseRes.coarse || precisionRes.coarse || coarseRes.token !== TOUCH_MIN_PX;
  console.log(
    `\nTOTAL: ${coarseRes.misses.length} under ${TOUCH_MIN_PX}px, ${coarseRes.crossTriggers.length} coarse cross-triggers, ${precisionRes.misses.length} under ${PRECISION_MIN_PX}px, ${precisionRes.crossTriggers.length} precision cross-triggers, ${tokenProblem ? 1 : 0} token/profile problem(s).`,
  );

  if (
    coarseRes.misses.length > 0 ||
    coarseRes.crossTriggers.length > 0 ||
    precisionRes.misses.length > 0 ||
    precisionRes.crossTriggers.length > 0 ||
    tokenProblem
  ) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await harness?.close();
}
