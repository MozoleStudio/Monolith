import { type Page } from 'playwright';
import { apcaContrast } from '@mozole/monolith-core';
import { discoverFixtureSlugs, startComponentHarness, type ComponentHarnessServer } from '../packages/ui/test/harness/server.ts';
import { acquireBrowser } from './shared-browser.ts';

/**
 * Ink-contrast audit — full standalone 85-component dist sweep.
 *
 * `docs/03-physics/color-and-perception.md` locks every ink tier against **all three** surface
 * tiers in BOTH dark and light polarities: primary `>= 75`, secondary `>= 60`, muted `>= 45`.
 *
 * Sweeps `#`, `#scroll`, and all 85 component fixtures across BOTH themes (`dark`, `light`) and
 * BOTH densities (`editorial`, `dense`) via the live Theme and Density controls so React
 * `useMonolith()` state and CSS tokens stay in sync.
 */

const EXPLICIT_URL = process.env.MONOLITH_URL;
const THEMES = ['dark', 'light'] as const;
const DENSITIES = ['editorial', 'dense'] as const;
const FLOORS = { primary: 75, secondary: 60, muted: 45 } as const;

function discoverRoutes(): string[] {
  const slugs = discoverFixtureSlugs();
  return ['#', '#scroll', ...slugs.map((s) => `#components/${s}`)];
}

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const start = Date.now();
  for (;;) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    if (Date.now() - start > timeoutMs) throw new Error(`server at ${url} did not answer in ${timeoutMs} ms`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

interface Sample {
  theme: string;
  density: string;
  route: string;
  fg: string;
  bg: string;
  ink: 'primary' | 'secondary' | 'muted' | 'unmatched';
  lc: number;
  floor: number;
  text: string;
  slot: string | null;
  size: number;
}

async function setHarnessMode(page: Page, theme: 'dark' | 'light', density: 'editorial' | 'dense'): Promise<void> {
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

async function navigateRoute(page: Page, route: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, route);
  if (route.startsWith('#components/')) {
    const slug = route.slice('#components/'.length);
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
  } else {
    await page.waitForTimeout(80);
  }
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function collectCurrent(page: Page): Promise<
  Array<{
    fg: string;
    bg: string;
    tokens: Record<string, string>;
    text: string;
    slot: string | null;
    size: number;
  }>
> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d')!;
    const toHex = (color: string) => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return { hex: `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`, alpha: a };
    };
    const scope =
      document.querySelector('[data-fixture-stage]') ??
      document.querySelector('#comp-preview [data-slot="tabs-content"] > div') ??
      document.body;
    const probe = document.createElement('span');
    probe.style.position = 'absolute';
    probe.style.opacity = '0';
    scope.appendChild(probe);
    const tokens: Record<string, string> = {};
    for (const tier of ['primary', 'secondary', 'muted'] as const) {
      probe.style.color = `var(--ink-${tier})`;
      tokens[tier] = toHex(getComputedStyle(probe).color).hex;
    }
    probe.remove();

    const out: Array<{
      fg: string;
      bg: string;
      tokens: Record<string, string>;
      text: string;
      slot: string | null;
      size: number;
    }> = [];
    for (const el of document.querySelectorAll('body *')) {
      if (!(el instanceof HTMLElement)) continue;
      const text = Array.from(el.childNodes)
        .filter((node) => node.nodeType === 3)
        .map((node) => node.textContent?.trim() ?? '')
        .join(' ')
        .trim();
      if (text.length < 2) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.5) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) continue;

      const fg = toHex(cs.color);
      if (fg.alpha < 250) continue;

      let bg: string | null = null;
      let complex = false;
      for (let node: HTMLElement | null = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.backgroundImage !== 'none' || style.backdropFilter !== 'none') {
          complex = true;
          break;
        }
        const parsed = toHex(style.backgroundColor);
        if (parsed.alpha > 250) {
          bg = parsed.hex;
          break;
        }
      }
      if (complex || !bg) continue;

      out.push({
        fg: fg.hex,
        bg,
        tokens,
        text: text.slice(0, 28),
        slot: el.getAttribute('data-slot'),
        size: Math.round(parseFloat(cs.fontSize) * 10) / 10,
      });
    }
    return out;
  });
}

function nearestInk(fg: string, tokens: Record<string, string>): keyof typeof FLOORS | 'unmatched' {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [r, g, b] = rgb(fg);
  let best: { tier: keyof typeof FLOORS | 'unmatched'; distance: number } = { tier: 'unmatched', distance: Infinity };
  for (const tier of ['primary', 'secondary', 'muted'] as const) {
    const [tr, tg, tb] = rgb(tokens[tier]!);
    const distance = Math.hypot(r - tr, g - tg, b - tb);
    if (distance < best.distance) best = { tier, distance };
  }
  return best.distance <= 6 ? best.tier : 'unmatched';
}

let harness: ComponentHarnessServer | null = null;

async function ensureServer(): Promise<string> {
  if (EXPLICIT_URL) {
    await waitForServer(EXPLICIT_URL);
    return EXPLICIT_URL;
  }
  harness = await startComponentHarness();
  return `${harness.url}/`;
}

async function main(): Promise<void> {
  const routes = discoverRoutes();
  const url = await ensureServer();
  const browser = await acquireBrowser();
  const base = url.endsWith('/') ? url : `${url}/`;
  const injection = process.env.MONOLITH_AUDIT_INJECT;

  const combos = THEMES.flatMap((theme) => DENSITIES.map((density) => ({ theme, density })));
  const perCombo = await Promise.all(
    combos.map(async ({ theme, density }) => {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
      try {
        await page.goto(`${base}${routes[0]}`, { waitUntil: 'networkidle' });
        if (injection) await page.addStyleTag({ content: injection });
        await setHarnessMode(page, theme, density);
        const comboSamples: Sample[] = [];
        for (const route of routes) {
          await navigateRoute(page, route);
          const rows = await collectCurrent(page);
          for (const row of rows) {
            const ink = nearestInk(row.fg, row.tokens);
            const lc = Math.abs(apcaContrast(row.fg, row.bg));
            comboSamples.push({
              theme,
              density,
              route,
              fg: row.fg,
              bg: row.bg,
              ink,
              lc,
              floor: ink === 'unmatched' ? FLOORS.muted : FLOORS[ink],
              text: row.text,
              slot: row.slot,
              size: row.size,
            });
          }
        }
        return comboSamples;
      } finally {
        await page.close();
      }
    }),
  );
  const samples: Sample[] = perCombo.flat();
  await browser.close();

  const judged = samples.filter((s) => s.ink !== 'unmatched');
  const violations = samples.filter((s) => s.lc < s.floor);
  const pairs = new Map<string, { theme: string; fg: string; bg: string; ink: string; lc: number; count: number }>();
  for (const s of samples) {
    const key = `${s.theme}|${s.fg}|${s.bg}|${s.ink}`;
    const entry = pairs.get(key) ?? { theme: s.theme, fg: s.fg, bg: s.bg, ink: s.ink, lc: s.lc, count: 0 };
    entry.count += 1;
    pairs.set(key, entry);
  }
  for (const entry of [...pairs.values()].sort((a, b) => a.lc - b.lc).slice(0, 24)) {
    const floor = String(entry.ink === 'unmatched' ? FLOORS.muted : FLOORS[entry.ink as keyof typeof FLOORS]);
    console.log(
      `  ${entry.lc.toFixed(1).padStart(5)} | floor ${floor.padStart(2)} | ${entry.theme.padEnd(5)} | ${entry.ink.padEnd(9)} | ${entry.fg} on ${entry.bg} · ${entry.count}`,
    );
  }

  console.log(`\n=== INK CONTRAST — ${samples.length} samples across ${routes.length} routes × 2 themes × 2 densities ===\n`);
  const worst = judged.reduce((min, s) => (s.lc < min.lc ? s : min), judged[0]);
  console.log(
    `TOTAL: ${violations.length} violation(s), ${judged.length} judged, ${samples.length - judged.length} unmatched. Lowest ${worst ? worst.lc.toFixed(1) : '—'} (${worst?.theme}/${worst?.ink} floor ${worst?.floor}).`,
  );
  if (violations.length > 0) {
    for (const v of violations.slice(0, 20)) {
      console.log(
        `  [FAIL] ${v.theme}/${v.density} ${v.ink} ${v.lc.toFixed(1)} < ${v.floor} · ${v.fg} on ${v.bg} · ${v.size}px · ${v.route} "${v.text}"`,
      );
    }
    process.exitCode = 1;
  }
}

try {
  await main();
} finally {
  await harness?.close();
}
