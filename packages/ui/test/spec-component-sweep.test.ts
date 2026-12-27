import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative } from 'node:path';
import type tsType from 'typescript';
import { type Browser, type Page } from 'playwright';
import { apcaContrast } from '@mozole/monolith-core';
import { number, readSpec, root, row } from '../../../scripts/spec/catalog.ts';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { discoverFixtureSlugs, startComponentHarness, type ComponentHarnessServer } from './harness/server.ts';

const spec = readSpec();
const fixturesFile = join(root, 'packages/ui/test/harness/fixtures.tsx');

let harness: ComponentHarnessServer;
let baseUrl: string;
let browser: Browser;
const slugs = discoverFixtureSlugs();
const runtimeErrors: string[] = [];

describe('Component sweep', { concurrency: 3 }, () => {
before(async () => {
  harness = await startComponentHarness();
  baseUrl = harness.url;
  assert.ok(slugs.length >= 85, `Expected >= 85 component slugs, found ${slugs.length}`);

  browser = await acquireBrowser({ isolated: true });
});

after(async () => {
  await browser?.close();
  await harness?.close();
  assert.deepEqual(runtimeErrors, [], `Component sweep runtime errors:\n${runtimeErrors.join('\n')}`);
});

async function setHarnessMode(page: Page, theme: 'dark' | 'light', density: 'editorial' | 'dense') {
  const currentTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  if (currentTheme !== theme) {
    const label = theme === 'light' ? 'Switch to light theme' : 'Switch to dark theme';
    await page.getByRole('button', { name: label }).click();
    await page.waitForFunction((t) => document.documentElement.getAttribute('data-theme') === t, theme);
  }
  const currentDensity = await page.evaluate(() => document.documentElement.getAttribute('data-density'));
  if (currentDensity !== density) {
    const label = density === 'dense' ? 'Dense' : 'Editorial';
    await page.locator('[aria-label="Density profile"]').getByRole('button', { name: label }).click();
    await page.waitForFunction((d) => document.documentElement.getAttribute('data-density') === d, density);
  }
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function openHarness(opts: {
  hasTouch?: boolean;
  viewport?: { width: number; height: number };
  theme?: 'dark' | 'light';
  density?: 'editorial' | 'dense';
} = {}): Promise<Page> {
  const ctx = await browser.newContext({
    hasTouch: opts.hasTouch ?? false,
    viewport: opts.viewport ?? { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => runtimeErrors.push(e.message));
  await page.goto(`${baseUrl}/#components/${slugs[0]}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-fixture-stage]', { state: 'visible' });
  await setHarnessMode(page, opts.theme ?? 'dark', opts.density ?? 'editorial');
  return page;
}

async function closeHarness(page: Page) {
  const ctx = page.context();
  await page.close();
  await ctx.close();
}

async function visitSlug(page: Page, slug: string) {
  await page.evaluate(
    (s) =>
      new Promise<void>((resolve, reject) => {
        window.location.hash = `#components/${s}`;
        const deadline = performance.now() + 4000;
        const waitForSlug = () => {
          if (document.querySelector('#comp-preview')?.getAttribute('data-slug') === s) {
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            return;
          }
          if (performance.now() > deadline) {
            reject(new Error(`Timed out waiting for #components/${s}`));
            return;
          }
          requestAnimationFrame(waitForSlug);
        };
        requestAnimationFrame(waitForSlug);
      }),
    slug,
  );
}

test('[ICON-02] all 85 component previews use harmonic icon frames {12,15,20,24,30}u and clear interactive icon contrast', async (t) => {
  const allowed = [...spec.ICON.matchAll(/\*\*`\w+`\*\* \| `(\d+) u`/g)].map((m) => Number(m[1]));
  const iconContrastFloor = number(spec.ICON, /interactive icon MUST satisfy at least APCA.*?ge (\d+)/);
  assert.deepEqual(allowed, [12, 15, 20, 24, 30]);

  const sizeViolations = new Set<string>();
  const contrastViolations = new Set<string>();
  const skipCounts = new Map<string, number>();
  const transparentSkips = new Set<string>();
  let checkedInteractive = 0;

  await Promise.all(
    (['editorial', 'dense'] as const).map(async (density) => {
      const page = await openHarness({ theme: 'dark', density });
      try {
        for (const slug of slugs) {
          await visitSlug(page, slug);
          const svgs = await page.evaluate(() => {
            const stage = document.querySelector('[data-fixture-stage]');
            if (!stage) return [];
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            const ctx = canvas.getContext('2d')!;
            const readRgba = (color: string): [number, number, number, number] => {
              ctx.clearRect(0, 0, 1, 1);
              ctx.fillStyle = color;
              ctx.fillRect(0, 0, 1, 1);
              const d = ctx.getImageData(0, 0, 1, 1).data;
              return [d[0]!, d[1]!, d[2]!, d[3]!];
            };
            const compositeOverRgb = (
              fg: [number, number, number, number],
              bg: [number, number, number],
            ): [number, number, number] => {
              const a = fg[3] / 255;
              return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
            };
            const toHex = ([r, g, b]: [number, number, number]) =>
              '#' + [r, g, b].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');
            const out: Array<{ w: number; h: number; interactive: boolean; fg: string; bg: string | null; skipReason: string | null }> = [];
            for (const svg of stage.querySelectorAll('svg')) {
              if (svg.closest('[data-slot="meniscus-glass-filter"]')) continue;
              const rect = svg.getBoundingClientRect();
              if (rect.width < 8 || rect.height < 8 || Math.max(rect.width, rect.height) > 48) continue;
              const cs = getComputedStyle(svg);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.5) continue;
              const interactive = Boolean(svg.closest('button, a, [role="button"], [role="tab"], [role="checkbox"], [role="menuitem"]'));
              const fgRgba = readRgba(cs.color);
              const layers: Array<[number, number, number, number]> = [];
              let baseRgb: [number, number, number] | null = null;
              let skipReason: string | null = null;
              for (let cur: HTMLElement | null = svg.parentElement; cur; cur = cur.parentElement) {
                const pcs = getComputedStyle(cur);
                if (pcs.backdropFilter !== 'none') { skipReason = 'backdrop'; break; }
                if (pcs.backgroundImage !== 'none') { skipReason = 'image'; break; }
                const parsed = readRgba(pcs.backgroundColor);
                if (parsed[3] >= 250) { baseRgb = [parsed[0], parsed[1], parsed[2]]; break; }
                if (parsed[3] > 0) layers.push(parsed);
              }
              let bg: string | null = null;
              let fg = toHex([fgRgba[0], fgRgba[1], fgRgba[2]]);
              if (baseRgb) {
                let composited = baseRgb;
                for (let i = layers.length - 1; i >= 0; i -= 1) {
                  composited = compositeOverRgb(layers[i]!, composited);
                }
                bg = toHex(composited);
                if (fgRgba[3] === 0) {
                  bg = null;
                  skipReason = 'transparent-fg';
                } else if (fgRgba[3] < 250) {
                  fg = toHex(compositeOverRgb(fgRgba, composited));
                }
              } else if (!skipReason) {
                skipReason = 'transparent';
              }
              out.push({
                w: Math.round(rect.width * 10) / 10,
                h: Math.round(rect.height * 10) / 10,
                interactive,
                fg,
                bg,
                skipReason,
              });
            }
            return out;
          });

          for (const s of svgs) {
            const wOk = allowed.some((a) => Math.abs(s.w - a) <= 0.5);
            const hOk = allowed.some((a) => Math.abs(s.h - a) <= 0.5);
            if (!wOk || !hOk) {
              sizeViolations.add(`${density}/${slug}: non-harmonic SVG icon ${s.w}x${s.h}px`);
            }
            if (s.interactive) {
              if (s.bg) {
                checkedInteractive += 1;
                const lc = Math.abs(apcaContrast(s.fg, s.bg));
                if (lc < iconContrastFloor) {
                  contrastViolations.add(`${density}/${slug}: interactive icon ${s.fg} on ${s.bg} = ${lc.toFixed(1)} < ${iconContrastFloor}`);
                }
              } else {
                const reason = s.skipReason ?? 'unknown';
                skipCounts.set(reason, (skipCounts.get(reason) ?? 0) + 1);
                if (reason === 'transparent' || reason === 'transparent-fg' || reason === 'unknown') {
                  transparentSkips.add(`${density}/${slug}: unresolved interactive icon (${reason})`);
                }
              }
            }
          }
        }
      } finally {
        await closeHarness(page);
      }
    }),
  );
  if (skipCounts.size > 0) {
    t.diagnostic(`[ICON-02] skipped interactive icons on non-deterministic surfaces: ${JSON.stringify(Object.fromEntries(skipCounts))}`);
  }
  assert.ok(checkedInteractive >= 40, `Expected >= 40 interactive icons contrast-checked, got ${checkedInteractive}`);
  const all = [...sizeViolations, ...contrastViolations, ...transparentSkips];
  assert.deepEqual(all, [], `85-component icon sweep (${sizeViolations.size} size, ${contrastViolations.size} contrast, ${transparentSkips.size} unresolved):\n${all.join('\n')}`);
});

test('[POINTER-04] all 85 component previews enforce 24u precision and 44px coarse hit-areas without neighbor cross-triggers', async () => {
  const precisionFloor = number(spec.POINTER, /Precision Pointer.*?ge (\d+)/);
  const coarseFloor = number(spec.WEB, /--touch-min: (\d+)px/);

  const sweepMode = async (coarse: boolean, floor: number) => {
    const page = await openHarness({ hasTouch: coarse, theme: 'dark', density: 'editorial' });
    const misses: string[] = [];
    const crossTriggers: string[] = [];
    let totalProbed = 0;

    for (const slug of slugs) {
      await visitSlug(page, slug);
      const res = await page.evaluate((targetFloor) => {
        const stage = document.querySelector('[data-fixture-stage]');
        if (!stage) return { probed: 0, miss: [] as string[], cross: [] as string[] };
        const sel =
          'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="combobox"], [role="slider"]';
        const rawControls = [...stage.querySelectorAll<HTMLElement>(sel)];
        // Full-row label targets (Checkbox, RadioItem, Switch) own the interactive hit area per
        // pointing-and-motor-control.md; probe the owning <label> once instead of the inner glyph box.
        const seen = new Set<HTMLElement>();
        const controls: HTMLElement[] = [];
        for (const el of rawControls) {
          const owningLabel = el.closest<HTMLElement>('label[data-slot="checkbox"], label[data-slot="radio-item"], label[data-slot="switch"]');
          const target = owningLabel ?? el;
          if (seen.has(target)) continue;
          seen.add(target);
          controls.push(target);
        }
        const reach = targetFloor / 2 - 0.5;
        const offsets: Array<[number, number]> = [[-reach, 0], [reach, 0], [0, -reach], [0, reach]];
        const miss: string[] = [];
        const cross: string[] = [];
        let probed = 0;

        for (const el of controls) {
          if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') continue;
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none') continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 2 || rect.height < 2) continue;
          // Skip nested interactive child when parent label/composite already owns the hit area
          if (el.parentElement?.closest('button, a[href], [role="button"]')) continue;
          el.scrollIntoView({ block: 'center', inline: 'center' });
          const r = el.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight || r.left < 0 || r.right > window.innerWidth) continue;
          probed += 1;

          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const slot = el.getAttribute('data-slot') ?? el.getAttribute('role') ?? el.tagName.toLowerCase();
          const label = (el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '').slice(0, 20);
          let missedCount = 0;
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
              missedCount += 1;
              const otherInteractive = hit?.closest(sel);
              if (otherInteractive && otherInteractive !== el && !el.contains(otherInteractive)) {
                stolenBy = otherInteractive.getAttribute('data-slot') ?? otherInteractive.tagName.toLowerCase();
              }
            }
          }
          if (stolenBy) {
            cross.push(`${slot}("${label}" ${Math.round(r.width)}x${Math.round(r.height)}): stolen by ${stolenBy}`);
          } else if (missedCount > 0) {
            miss.push(`${slot}("${label}" ${Math.round(r.width)}x${Math.round(r.height)}): ${missedCount}/4 misses at ±${reach}px`);
          }
        }
        return { probed, miss, cross };
      }, floor);

      totalProbed += res.probed;
      for (const m of res.miss) misses.push(`${coarse ? 'coarse' : 'precision'}/${slug}: ${m}`);
      for (const c of res.cross) crossTriggers.push(`${coarse ? 'coarse' : 'precision'}/${slug}: ${c}`);
    }
    await closeHarness(page);
    return { totalProbed, misses, crossTriggers };
  };

  const [precision, coarse] = await Promise.all([
    sweepMode(false, precisionFloor),
    sweepMode(true, coarseFloor),
  ]);
  assert.ok(precision.totalProbed >= 120, `Expected >= 120 interactive controls probed, got ${precision.totalProbed}`);

  const all = [...precision.misses, ...precision.crossTriggers, ...coarse.misses, ...coarse.crossTriggers];
  assert.deepEqual(
    all,
    [],
    `85-component hit-area sweep (probed ${precision.totalProbed} precision / ${coarse.totalProbed} coarse; ${precision.misses.length} prec-miss, ${precision.crossTriggers.length} prec-cross, ${coarse.misses.length} coarse-miss, ${coarse.crossTriggers.length} coarse-cross):\n${all.slice(0, 60).join('\n')}`,
  );
});

test('[A11Y-06] all interactive controls across 85 component previews expose accessible names matching visible labels', async () => {
  const page = await openHarness({ theme: 'dark', density: 'editorial' });
  const violations: string[] = [];
  let totalChecked = 0;

  for (const slug of slugs) {
    await visitSlug(page, slug);
    const res = await page.evaluate(() => {
      const stage = document.querySelector('[data-fixture-stage]');
      if (!stage) return { checked: 0, issues: [] as string[] };
      const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="combobox"], [role="slider"]';
      const issues: string[] = [];
      let checked = 0;

      for (const el of stage.querySelectorAll<HTMLElement>(sel)) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) continue;
        checked += 1;

        const ariaLabel = el.getAttribute('aria-label')?.trim() ?? '';
        const labelledBy = (el.getAttribute('aria-labelledby') ?? '')
          .split(/\s+/)
          .filter(Boolean)
          .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
          .join(' ')
          .trim();
        const id = el.getAttribute('id');
        const linkedLabel = id ? (document.querySelector(`label[for="${CSS.escape(id)}"]`)?.textContent?.trim() ?? '') : '';
        const wrappingLabel = el.closest('label')?.textContent?.trim() ?? '';
        const visibleText = el.innerText?.trim().replace(/\s+/g, ' ') ?? '';
        const title = el.getAttribute('title')?.trim() ?? '';
        const name = ariaLabel || labelledBy || linkedLabel || wrappingLabel || visibleText || title;
        const slot = el.getAttribute('data-slot') ?? el.tagName.toLowerCase();

        if (!name) {
          issues.push(`${slot}: missing accessible name`);
        } else if (
          (el.tagName === 'BUTTON' || el.tagName === 'A') &&
          visibleText.length >= 2 &&
          ariaLabel.length > 0 &&
          !ariaLabel.toLowerCase().includes(visibleText.toLowerCase())
        ) {
          issues.push(`${slot}: aria-label="${ariaLabel}" does not include visible text "${visibleText}"`);
        }
      }
      return { checked, issues };
    });
    totalChecked += res.checked;
    for (const issue of res.issues) violations.push(`${slug}: ${issue}`);
  }
  await closeHarness(page);
  assert.ok(totalChecked >= 120, `Expected >= 120 interactive controls audited, got ${totalChecked}`);
  assert.deepEqual(violations, [], `85-component accessible name audit (${violations.length}/${totalChecked}):\n${violations.join('\n')}`);
});

test('[A11Y-07] all 85 component pages reflow cleanly at 200% magnification (640px CSS viewport) without horizontal overflow', async () => {
  const page = await openHarness({ viewport: { width: 640, height: 900 }, theme: 'dark', density: 'editorial' });
  const violations: string[] = [];

  for (const slug of slugs) {
    await visitSlug(page, slug);
    const overflow = await page.evaluate(() => {
      const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const stage = document.querySelector<HTMLElement>('[data-fixture-stage]');
      const stageOverflow = stage ? stage.scrollWidth - stage.clientWidth : 0;
      return { docOverflow, stageOverflow };
    });
    if (overflow.docOverflow > 1) {
      violations.push(`${slug}: document horizontal overflow +${overflow.docOverflow}px at 640px (200% zoom)`);
    }
    if (overflow.stageOverflow > 1) {
      violations.push(`${slug}: stage horizontal overflow +${overflow.stageOverflow}px at 640px (200% zoom)`);
    }
  }
  await closeHarness(page);
  assert.deepEqual(violations, [], `200% magnification reflow violations:\n${violations.join('\n')}`);
});

test('[COLOR-07] all 85 component previews satisfy APCA text contrast floors in both dark and light themes across both densities', async (t) => {
  const floors = {
    primary: number(row(spec.COLOR, 'Primary body and headings'), />= (\d+)/),
    secondary: number(row(spec.COLOR, 'Secondary prose and descriptions'), />= (\d+)/),
    muted: number(row(spec.COLOR, 'Muted metadata and placeholders'), />= (\d+)/),
  };
  const violations = new Set<string>();
  const unresolvedSkips = new Set<string>();
  const skipCounts = new Map<string, number>();
  let totalSamples = 0;
  let totalSkippedNonDeterministic = 0;

  const combos = [
    ['dark', 'editorial'],
    ['dark', 'dense'],
    ['light', 'editorial'],
    ['light', 'dense'],
  ] as const;
  await Promise.all(
    combos.map(async ([theme, density]) => {
      const page = await openHarness({ theme, density });
      try {
        for (const slug of slugs) {
          await visitSlug(page, slug);
          const result = await page.evaluate(() => {
            const stage = document.querySelector('[data-fixture-stage]');
            if (!stage) return { rows: [], skipped: [] as Array<{ reason: string; text: string }> };
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 1;
            const ctx = canvas.getContext('2d')!;
            const readRgba = (color: string): [number, number, number, number] => {
              ctx.clearRect(0, 0, 1, 1);
              ctx.fillStyle = color;
              ctx.fillRect(0, 0, 1, 1);
              const d = ctx.getImageData(0, 0, 1, 1).data;
              return [d[0]!, d[1]!, d[2]!, d[3]!];
            };
            const compositeOverRgb = (
              fg: [number, number, number, number],
              bg: [number, number, number],
            ): [number, number, number] => {
              const a = fg[3] / 255;
              return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
            };
            const toHex = ([r, g, b]: [number, number, number]) =>
              '#' + [r, g, b].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');
            const probe = document.createElement('span');
            probe.style.position = 'absolute';
            probe.style.opacity = '0';
            stage.appendChild(probe);
            const tokens: Record<string, string> = {};
            for (const tier of ['primary', 'secondary', 'muted'] as const) {
              probe.style.color = `var(--ink-${tier})`;
              const rgba = readRgba(getComputedStyle(probe).color);
              tokens[tier] = toHex([rgba[0], rgba[1], rgba[2]]);
            }
            probe.remove();

            const rows: Array<{ fg: string; bg: string; tokens: Record<string, string>; text: string }> = [];
            const skipped: Array<{ reason: string; text: string }> = [];
            for (const el of stage.querySelectorAll<HTMLElement>('*')) {
              const text = Array.from(el.childNodes)
                .filter((n) => n.nodeType === 3)
                .map((n) => n.textContent?.trim() ?? '')
                .join(' ')
                .trim();
              if (text.length < 2) continue;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.5) continue;
              const r = el.getBoundingClientRect();
              if (r.width < 4 || r.height < 4) continue;
              const fgRgba = readRgba(cs.color);
              if (fgRgba[3] === 0) {
                skipped.push({ reason: 'transparent-fg', text: text.slice(0, 24) });
                continue;
              }

              const layers: Array<[number, number, number, number]> = [];
              let baseRgb: [number, number, number] | null = null;
              let skipReason: string | null = null;
              for (let cur: HTMLElement | null = el; cur; cur = cur.parentElement) {
                const pcs = getComputedStyle(cur);
                if (pcs.backdropFilter !== 'none') { skipReason = 'backdrop'; break; }
                if (pcs.backgroundImage !== 'none') { skipReason = 'image'; break; }
                const parsed = readRgba(pcs.backgroundColor);
                if (parsed[3] >= 250) { baseRgb = [parsed[0], parsed[1], parsed[2]]; break; }
                if (parsed[3] > 0) layers.push(parsed);
              }
              if (!baseRgb) {
                skipped.push({ reason: skipReason ?? 'transparent', text: text.slice(0, 24) });
                continue;
              }
              let composited = baseRgb;
              for (let i = layers.length - 1; i >= 0; i -= 1) {
                composited = compositeOverRgb(layers[i]!, composited);
              }
              const bg = toHex(composited);
              const fg = fgRgba[3] >= 250
                ? toHex([fgRgba[0], fgRgba[1], fgRgba[2]])
                : toHex(compositeOverRgb(fgRgba, composited));
              rows.push({ fg, bg, tokens, text: text.slice(0, 24) });
            }
            return { rows, skipped };
          });

          for (const skip of result.skipped) {
            skipCounts.set(skip.reason, (skipCounts.get(skip.reason) ?? 0) + 1);
            if (skip.reason === 'backdrop' || skip.reason === 'image') {
              totalSkippedNonDeterministic += 1;
            } else {
              unresolvedSkips.add(`${theme}/${density}/${slug}: skipped text (${skip.reason}: "${skip.text}")`);
            }
          }

          const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
          for (const r of result.rows) {
            totalSamples += 1;
            const [fr, fg, fb] = rgb(r.fg);
            let tier: keyof typeof floors | 'unmatched' = 'unmatched';
            let bestDist = Infinity;
            for (const k of ['primary', 'secondary', 'muted'] as const) {
              const [tr, tg, tb] = rgb(r.tokens[k]);
              const dist = Math.hypot(fr - tr, fg - tg, fb - tb);
              if (dist < bestDist) { bestDist = dist; tier = dist <= 6 ? k : 'unmatched'; }
            }
            const floor = tier === 'unmatched' ? floors.muted : floors[tier];
            const lc = Math.abs(apcaContrast(r.fg, r.bg));
            if (lc < floor) {
              violations.add(`${theme}/${density}/${slug}: ${tier} ${lc.toFixed(1)} < ${floor} (${r.fg} on ${r.bg} "${r.text}")`);
            }
          }
        }
      } finally {
        await closeHarness(page);
      }
    }),
  );
  if (skipCounts.size > 0) {
    t.diagnostic(`[COLOR-07] skipped text nodes: ${JSON.stringify(Object.fromEntries(skipCounts))}`);
  }
  assert.ok(totalSamples >= 500, `Expected >= 500 rendered text samples, got ${totalSamples}`);
  const totalCandidates = totalSamples + totalSkippedNonDeterministic;
  assert.ok(
    totalSkippedNonDeterministic / Math.max(1, totalCandidates) <= 0.35,
    `Too many text nodes skipped (${totalSkippedNonDeterministic}/${totalCandidates}): ${JSON.stringify(Object.fromEntries(skipCounts))}`,
  );
  assert.deepEqual([...unresolvedSkips], [], `Unexpected unresolved text skips:\n${[...unresolvedSkips].slice(0, 50).join('\n')}`);
  assert.deepEqual([...violations], [], `85-component × 2 themes × 2 densities contrast violations (${violations.size}):\n${[...violations].slice(0, 50).join('\n')}`);
});

test('[BIND-03] all portal popups isolate concentric nesting and all shipped component modules are covered by component fixtures', () => {
  const issues: string[] = [];
  const requireFromRoot = createRequire(join(root, 'package.json'));
  const ts = requireFromRoot('typescript') as typeof tsType;
  const parseSource = (filePath: string) =>
    ts.createSourceFile(
      filePath,
      readFileSync(filePath, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    );

  const walk = (dir: string, ext: RegExp): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(join(dir, e.name), ext) : ext.test(e.name) ? [join(dir, e.name)] : [],
    );

  // 1. Dynamically discover every portal-rendering popup module via TypeScript AST and confirm
  //    each portal body renders ConcentricReset, ConcentricProvider, or MonolithPortalScope.
  const srcRoot = join(root, 'packages/ui/src');
  const nonPopupPortals = new Set([
    'components/MeniscusGlassFilter.tsx', // hidden 0x0 SVG <defs> filter singleton
    'components/scrollbar-host.tsx', // fixed scrollbar overlay using cornerRadius directly
  ]);
  const scopeTags = new Set(['ConcentricReset', 'ConcentricProvider', 'MonolithPortalScope']);
  const hasScopeInSubtree = (node: tsType.Node, sf: tsType.SourceFile): boolean => {
    let found = false;
    const visit = (n: tsType.Node) => {
      if (found) return;
      if (
        (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) &&
        scopeTags.has(n.tagName.getText(sf))
      ) {
        found = true;
        return;
      }
      ts.forEachChild(n, visit);
    };
    visit(node);
    return found;
  };

  const discoveredPopups = new Set<string>();
  for (const file of walk(srcRoot, /\.tsx?$/)) {
    const rel = relative(srcRoot, file);
    if (nonPopupPortals.has(rel)) continue;
    const sf = parseSource(file);
    let portalCount = 0;
    let missingScope = false;
    const visit = (node: tsType.Node) => {
      if (ts.isCallExpression(node)) {
        const expr = node.expression;
        const isCreatePortal =
          (ts.isIdentifier(expr) && expr.text === 'createPortal') ||
          (ts.isPropertyAccessExpression(expr) && expr.name.text === 'createPortal');
        if (isCreatePortal) {
          portalCount += 1;
          if (!hasScopeInSubtree(node, sf)) missingScope = true;
        }
      }
      if (ts.isJsxElement(node)) {
        const tag = node.openingElement.tagName.getText(sf);
        if (tag.endsWith('.Portal') || tag === 'Portal') {
          portalCount += 1;
          if (!hasScopeInSubtree(node, sf)) missingScope = true;
        }
      } else if (ts.isJsxSelfClosingElement(node)) {
        const tag = node.tagName.getText(sf);
        if (tag.endsWith('.Portal') || tag === 'Portal') {
          portalCount += 1;
          missingScope = true;
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    if (portalCount > 0) {
      discoveredPopups.add(rel);
      if (missingScope) {
        issues.push(`${rel}: portal overlay missing ConcentricReset / ConcentricProvider / MonolithPortalScope inside portal subtree`);
      }
    }
  }
  const requiredPopups = [
    'components/wave2-core-forms/Combobox.tsx',
    'components/wave2-core-forms/MultiSelect.tsx',
    'components/wave3-advanced-forms/TimePicker.tsx',
    'components/wave4-navigation/FloatingNav.tsx',
    'components/wave4-navigation/NavigationMenu.tsx',
    'components/wave6-data-feedback/Toast.tsx',
    'components/date-picker-shell.tsx',
  ];
  for (const rel of requiredPopups) {
    if (!discoveredPopups.has(rel)) {
      issues.push(`${rel}: expected portal popup was not discovered`);
    }
  }
  assert.ok(discoveredPopups.size >= 19, `Expected >= 19 portal popup files discovered, found ${discoveredPopups.size}`);

  // 2. No hardcoded visual hex/rgb/hsl color literals in UI components (excluding ColorPicker math, MeniscusGlassFilter defs, and transparent #0000 zero-shadow)
  for (const file of walk(join(root, 'packages/ui/src/components'), /\.tsx$/)) {
    if (file.endsWith('ColorPicker.tsx') || file.endsWith('MeniscusGlassFilter.tsx')) continue;
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, idx) => {
      if (line.trim().startsWith('//') || line.trim().startsWith('*')) return;
      const sanitized = line.replaceAll('#0000', '');
      if (/(#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\()/.test(sanitized)) {
        issues.push(`${file.replace(`${root}/`, '')}:${idx + 1}: hardcoded color literal`);
      }
    });
  }

  // 3. Every wave component module must render an exported component as real JSX inside fixtures.tsx
  const fixturesSf = parseSource(fixturesFile);
  const renderedTags = new Set<string>();
  const collectTags = (node: tsType.Node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName.getText(fixturesSf);
      renderedTags.add(tag);
      if (tag.includes('.')) renderedTags.add(tag.split('.')[0]!);
    }
    ts.forEachChild(node, collectTags);
  };
  collectTags(fixturesSf);

  for (const file of walk(join(root, 'packages/ui/src/components'), /\.tsx$/)) {
    if (!file.includes('/wave')) continue;
    const base = file.split('/').pop()!.replace('.tsx', '');
    if (base === 'LayoutPrimitives') {
      if (!renderedTags.has('Stack') || !renderedTags.has('Cluster')) {
        issues.push('packages/ui/src/components/**/LayoutPrimitives.tsx: expected Stack and Cluster rendered in fixtures.tsx');
      }
      continue;
    }
    const exportedName =
      base === 'ResizablePanel'
        ? 'ResizableGroup'
        : base === 'Toast'
          ? 'ToastProvider'
          : base;
    if (!renderedTags.has(exportedName)) {
      issues.push(`packages/ui/src/components/**/${base}.tsx: missing rendered <${exportedName}> JSX element in fixtures.tsx`);
    }
  }

  assert.deepEqual(issues, [], `Static binding/component coverage issues:\n${issues.join('\n')}`);
});
});
