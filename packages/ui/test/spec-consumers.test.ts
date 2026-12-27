import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { build } from 'esbuild';
import { type Browser, type Page } from 'playwright';
import { apcaContrast } from '@mozole/monolith-core';
import { close, number, readSpec, root, row } from '../../../scripts/spec/catalog.ts';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { spacing } from '../../../scripts/spec/checks.ts';

const spec = readSpec();
const profiles = ['editorial', 'dense'] as const;
let browser: Browser;
let bundle: string;
const errors: string[] = [];
before(async () => {
  const result = await build({ entryPoints: [join(root, 'packages/ui/test/spec-fixture.tsx')],
    jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, bundle: true, minify: true, write: false });
  bundle = result.outputFiles[0].text;
  browser = await acquireBrowser();
});
after(async () => { await browser?.close(); assert.deepEqual(errors, []); });

async function open(name: string, density = 'editorial', theme = 'dark') {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.setDefaultTimeout(3000);
  page.on('pageerror', error => errors.push(`${name}: ${error.message}`));
  if (name === 'toast') {
    await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
  }
  await page.setContent(`<!doctype html><html data-theme="${theme}" data-density="${density}"><body><div id="root" data-fixture="${name}" data-theme="${theme}" data-density="${density}"></div></body></html>`);
  await page.addStyleTag({ path: join(root, 'packages/ui/dist/styles.css') });
  await page.addScriptTag({ content: bundle });
  await page.waitForSelector('#root > div[data-density]', { state: 'attached' });
  return page;
}

const widths = [359, 360, 361, 480, 720, 899, 900, 901, 1200, 1439, 1440, 1441];
async function scaleSamples() {
  const samples = [];
  for (const profile of profiles) {
    const page = await open('scale', profile);
    const steps = Object.keys(spacing(360, false));
    const values = await page.evaluate(({ widths, steps }) => {
      const region = document.querySelector<HTMLElement>('#region')!;
      const label = region.querySelector('[data-slot=text]')!;
      const probes = steps.map(step => {
        const probe = document.createElement('div');
        probe.style.paddingTop = `var(--space-${step})`;
        region.append(probe);
        return probe;
      });
      return widths.map(width => {
        region.style.width = `${width}px`;
        return { width, label: parseFloat(getComputedStyle(label).fontSize),
          measured: probes.map(probe => parseFloat(getComputedStyle(probe).paddingTop)) };
      });
    }, { widths, steps });
    await page.close();
    for (const sample of values) samples.push({ ...sample, profile, expected: spacing(sample.width, profile === 'dense') });
  }
  return samples;
}
let samples: ReturnType<typeof scaleSamples>;
const scale = () => samples ??= scaleSamples();

test('[DENSITY-03] width comes from the local container, including clamp boundaries', async () => {
  for (const { width, profile, expected, measured } of await scale()) {
    close(measured[6], expected.loose, 0.005, `${profile} ${width} base`);
  }
});
test('[TYPE-03] flowing Text label applies the 12u floor at the consumer', async () => {
  for (const { width, profile, expected, label } of await scale()) {
    close(label, Math.max(12, expected.sibling), 0.005, `${profile} ${width} label`);
  }
});
test('[SPACE-03] all ten computed lengths match the independent profile laws', async () => {
  for (const { width, profile, expected, measured } of await scale()) {
    Object.entries(expected).forEach(([step, value], i) => close(measured[i], value, 0.005, `${profile} ${width} ${step}`));
  }
});
test('[TYPE-04] Toggle primary text stays at the profile lock regardless of control size', async () => {
  const sizes = [];
  for (const profile of profiles) {
    const page = await open('controls', profile);
    sizes.push(await page.locator('[data-slot=toggle]').evaluateAll(nodes => nodes.map(n => parseFloat(getComputedStyle(n).fontSize))));
    await page.close();
  }
  assert.deepEqual(sizes, [[15, 15], [12.59, 12.59]]);
});

test('[POINTER-02] xs IconButton precision hit area reaches both sides on both axes', async () => {
  const minimum = number(spec.POINTER, /Precision Pointer.*?ge (\d+)/);
  const results = [];
  for (const profile of profiles) {
    const page = await open('controls', profile);
    results.push(await page.getByRole('button', { name: 'Add' }).evaluate((el, min) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const r = min / 2 - 0.5;
      const hits = [[0,0],[r,0],[-r,0],[0,r],[0,-r]].map(([dx,dy]) => el.contains(document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy)));
      return { width, height, hits };
    }, minimum));
    await page.close();
  }
  assert.ok(results.every(r => r.hits.every(Boolean)), `precision ${minimum}u: ${JSON.stringify(results)}`);
});

test('[STATE-05] pressed Button and IconButton have no artificial press transition', async () => {
  const page = await open('controls');
  const durations: number[] = [];
  for (const name of ['Submit', 'Add']) {
    const control = page.getByRole('button', { name });
    await control.hover();
    await page.mouse.down();
    assert.ok(await control.evaluate(el => el.matches(':active')));
    durations.push(await control.evaluate(el => {
      const style = getComputedStyle(el);
      return style.transitionProperty === 'none' ? 0 : Math.max(...style.transitionDuration.split(',').map(s => parseFloat(s) * 1000));
    }));
    await page.mouse.up();
  }
  await page.close();
  assert.deepEqual(durations, [0, 0], `Button/IconButton press ms: ${durations.join('/')}`);
});

async function border(page: Page, selector: string, token: string) {
  return page.locator(selector).evaluate((el, token) => {
    const probe = document.createElement('div');
    probe.style.color = `var(--${token})`;
    el.parentElement!.append(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    const s = getComputedStyle(el);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d')!;
    const readRgba = (color: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 1, 1).data;
      return [data[0]!, data[1]!, data[2]!, data[3]!];
    };
    const toHex = ([r, g, b]: [number, number, number]) =>
      '#' + [r, g, b].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const compositeOverRgb = (
      fg: [number, number, number, number],
      bg: [number, number, number],
    ): [number, number, number] => {
      const a = fg[3] / 255;
      return [
        fg[0] * a + bg[0] * (1 - a),
        fg[1] * a + bg[1] * (1 - a),
        fg[2] * a + bg[2] * (1 - a),
      ];
    };
    const resolveAncestorBg = (start: HTMLElement | null): [number, number, number] => {
      const layers: Array<[number, number, number, number]> = [];
      const fallbackProbe = document.createElement('div');
      fallbackProbe.style.color = 'var(--surface-1)';
      (start ?? document.body).append(fallbackProbe);
      const fallbackRgba = readRgba(getComputedStyle(fallbackProbe).color);
      fallbackProbe.remove();
      let base: [number, number, number] = [fallbackRgba[0], fallbackRgba[1], fallbackRgba[2]];
      for (let cur = start; cur; cur = cur.parentElement) {
        const rgba = readRgba(getComputedStyle(cur).backgroundColor);
        if (rgba[3] >= 250) {
          base = [rgba[0], rgba[1], rgba[2]];
          break;
        }
        if (rgba[3] > 0) layers.push(rgba);
      }
      for (let i = layers.length - 1; i >= 0; i -= 1) {
        base = compositeOverRgb(layers[i]!, base);
      }
      return base;
    };
    const outerRgb = resolveAncestorBg(el.parentElement);
    const selfBgRgba = readRgba(s.backgroundColor);
    const background = toHex(selfBgRgba[3] >= 250 ? [selfBgRgba[0], selfBgRgba[1], selfBgRgba[2]] : compositeOverRgb(selfBgRgba, outerRgb));
    const outerBackground = toHex(outerRgb);
    const ink = toHex(compositeOverRgb(readRgba(s.borderTopColor), outerRgb));
    return { actual: s.borderTopColor, width: parseFloat(s.borderTopWidth), expected, token, ink, background, outerBackground,
      transitioning: el.getAnimations().some(a => a instanceof CSSTransition && a.transitionProperty.includes('border')) };
  }, token);
}

test('[FORM-02] Input rest and hover resolve subtle then strong border', async () => {
  const failures = [];
  for (const theme of ['dark', 'light']) {
    const page = await open('fields', 'editorial', theme);
    const rest = await border(page, 'input', 'accent-focus');
    await page.hover('input');
    await page.waitForTimeout(160);
    const hover = await border(page, 'input', 'accent-focus');
    await page.close();
    const base = Math.abs(apcaContrast(rest.ink, rest.outerBackground));
    const raised = Math.abs(apcaContrast(hover.ink, hover.outerBackground));
    if (!(rest.width && hover.width && base >= 30 && raised > base && hover.actual !== hover.expected && rest.actual !== rest.expected)) {
      failures.push(`${theme}: rest ${rest.ink} on ${rest.outerBackground} ${base.toFixed(2)} Lc → hover ${hover.ink} on ${hover.outerBackground} ${raised.toFixed(2)} Lc, focus ${hover.expected}`);
    }
  }
  assert.deepEqual(failures, []);
});
test('[STATE-06] invalid field and expanded popup latch their border without interpolation', async () => {
  const page = await open('fields');
  await page.click('#invalidate');
  assert.equal(await page.getAttribute('input', 'aria-invalid'), 'true');
  const invalid = await border(page, 'input', 'status-danger-border');
  const invalidLc = Math.abs(apcaContrast(invalid.ink, invalid.outerBackground));
  const trigger = '[data-slot=popover-trigger]';
  await page.click(trigger);
  assert.equal(await page.getAttribute(trigger, 'aria-expanded'), 'true');
  const expanded = await border(page, trigger, 'accent-focus');
  await page.close();
  const failures = [invalid, expanded].filter(s => s.width === 0 || s.actual !== s.expected || s.transitioning);
  assert.deepEqual(failures, []);
  assert.ok(invalidLc >= 30, `Invalid border APCA must clear >= 30 Lc, got ${invalidLc.toFixed(1)}`);
});
test('[COLOR-03] invalid focus ink clears Surface 3 in both polarities', async () => {
  const failures = [];
  const thresholds = [...row(spec.COLOR, 'Focus contours and active edges').matchAll(/>= (\d+)` \((dark|light)\)/g)];
  assert.equal(thresholds.length, 2);
  for (const [, threshold, theme] of thresholds) {
    const page = await open('invalid', 'editorial', theme);
    await page.keyboard.press('Tab');
    const [ink, surface] = await page.locator('input:focus-visible').evaluate(el => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext('2d')!;
      const style = getComputedStyle(el);
      if (parseFloat(style.outlineWidth) < 2) throw Error('missing focus outline');
      const readRgba = (color: string): [number, number, number, number] => {
        if (!CSS.supports('color', color)) throw Error(`invalid color ${color}`);
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 1, 1);
        const data = ctx.getImageData(0, 0, 1, 1).data;
        return [data[0]!, data[1]!, data[2]!, data[3]!];
      };
      const compositeOverRgb = (
        fg: [number, number, number, number],
        bg: [number, number, number],
      ): [number, number, number] => {
        const a = fg[3] / 255;
        return [
          fg[0] * a + bg[0] * (1 - a),
          fg[1] * a + bg[1] * (1 - a),
          fg[2] * a + bg[2] * (1 - a),
        ];
      };
      const toHex = ([r, g, b]: [number, number, number]) =>
        '#' + [r, g, b].map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');
      const layers: Array<[number, number, number, number]> = [];
      let base: [number, number, number] = [0, 0, 0];
      for (let cur = el.parentElement; cur; cur = cur.parentElement) {
        const rgba = readRgba(getComputedStyle(cur).backgroundColor);
        if (rgba[3] >= 250) { base = [rgba[0], rgba[1], rgba[2]]; break; }
        if (rgba[3] > 0) layers.push(rgba);
      }
      for (let i = layers.length - 1; i >= 0; i -= 1) {
        base = compositeOverRgb(layers[i]!, base);
      }
      const s3Rgba = readRgba(style.getPropertyValue('--surface-3'));
      const surfaceRgb: [number, number, number] = s3Rgba[3] >= 250
        ? [s3Rgba[0], s3Rgba[1], s3Rgba[2]]
        : compositeOverRgb(s3Rgba, base);
      const outlineRgba = readRgba(style.outlineColor);
      if (outlineRgba[3] === 0) throw Error('transparent focus outline');
      const inkRgb = outlineRgba[3] >= 250 ? [outlineRgba[0], outlineRgba[1], outlineRgba[2]] as [number, number, number] : compositeOverRgb(outlineRgba, surfaceRgb);
      return [toHex(inkRgb), toHex(surfaceRgb)];
    });
    await page.close();
    const lc = Math.abs(apcaContrast(ink, surface));
    if (!(lc >= Number(threshold))) failures.push(`${theme}: ${ink} on ${surface} = ${lc.toFixed(2)} < ${threshold}`);
  }
  assert.deepEqual(failures, []);
});

test('[ICON-01] Pagination frames use the harmonic inventory', async () => {
  const allowed = [...spec.ICON.matchAll(/\*\*`\w+`\*\* \| `(\d+) u`/g)].map(m => Number(m[1]));
  const sizes = new Set<number>();
  for (const profile of profiles) {
    const page = await open('navigation', profile);
    const frames = await page.locator('nav svg').evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().width));
    assert.ok(frames.length >= 4);
    frames.forEach(f => sizes.add(f));
    await page.close();
  }
  assert.deepEqual([...sizes].filter(f => !allowed.includes(f)), []);
});
test('[INTL-01] first, previous, next and last page arrows all mirror in RTL', async () => {
  const page = await open('navigation');
  const unchanged = await page.locator('nav button[aria-label$=" page"] svg').evaluateAll(nodes => {
    const signs = () => nodes.map(n => Math.sign((n as SVGSVGElement).getScreenCTM()!.a));
    document.documentElement.dir = 'ltr';
    const ltr = signs();
    document.documentElement.dir = 'rtl';
    return signs().map((sign, i) => sign === ltr[i] ? nodes[i].closest('button')!.ariaLabel : null);
  });
  await page.close();
  assert.deepEqual(unchanged, [null,null,null,null]);
});
test('[DATA-02] a top media overlay has a localized gradient even without a caption', async () => {
  const page = await open('media');
  const probe = await page.locator('#badge').evaluate(badge => {
    const rect = badge.getBoundingClientRect();
    const frame = badge.closest('[data-slot=media-frame]')!;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d')!;
    const readRgba = (color: string): [number, number, number, number] => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      const data = ctx.getImageData(0, 0, 1, 1).data;
      return [data[0]!, data[1]!, data[2]!, data[3]!];
    };
    const splitTopLevel = (input: string): string[] => {
      const parts: string[] = [];
      let depth = 0;
      let start = 0;
      for (let i = 0; i < input.length; i += 1) {
        const ch = input[i];
        if (ch === '(') depth += 1;
        else if (ch === ')') depth -= 1;
        else if (ch === ',' && depth === 0) {
          parts.push(input.slice(start, i).trim());
          start = i + 1;
        }
      }
      parts.push(input.slice(start).trim());
      return parts.filter(Boolean);
    };
    const parseLinearGradient = (bgImage: string) => {
      const idx = bgImage.indexOf('linear-gradient(');
      if (idx < 0) return null;
      let depth = 0;
      let end = -1;
      for (let i = idx + 'linear-gradient('.length; i < bgImage.length; i += 1) {
        const ch = bgImage[i];
        if (ch === '(') depth += 1;
        else if (ch === ')') {
          if (depth === 0) { end = i; break; }
          depth -= 1;
        }
      }
      if (end < 0) return null;
      const args = splitTopLevel(bgImage.slice(idx + 'linear-gradient('.length, end));
      if (args.length < 2) return null;
      let direction = 'to bottom';
      let stopArgs = args;
      if (/^(to\s+|-?[\d.]+(?:deg|rad|grad|turn))$/i.test(args[0]!) || args[0]!.startsWith('to ')) {
        direction = args[0]!.toLowerCase();
        stopArgs = args.slice(1);
      }
      const stops = stopArgs.map((arg, index) => {
        const posMatch = arg.match(/\s+(-?[\d.]+)%$/);
        const colorStr = posMatch ? arg.slice(0, posMatch.index).trim() : arg;
        const pos = posMatch
          ? Number(posMatch[1]) / 100
          : stopArgs.length > 1 ? index / (stopArgs.length - 1) : 0;
        return { rgba: readRgba(colorStr), pos };
      });
      return { direction, stops };
    };
    const sampleStops = (
      stops: Array<{ rgba: [number, number, number, number]; pos: number }>,
      t: number,
    ): [number, number, number, number] => {
      const clamped = Math.min(1, Math.max(0, t));
      if (clamped <= stops[0]!.pos) return stops[0]!.rgba;
      for (let i = 1; i < stops.length; i += 1) {
        const prev = stops[i - 1]!;
        const curr = stops[i]!;
        if (clamped <= curr.pos) {
          const span = curr.pos - prev.pos;
          const u = span > 0 ? (clamped - prev.pos) / span : 0;
          return [
            prev.rgba[0] + (curr.rgba[0] - prev.rgba[0]) * u,
            prev.rgba[1] + (curr.rgba[1] - prev.rgba[1]) * u,
            prev.rgba[2] + (curr.rgba[2] - prev.rgba[2]) * u,
            prev.rgba[3] + (curr.rgba[3] - prev.rgba[3]) * u,
          ];
        }
      }
      return stops[stops.length - 1]!.rgba;
    };

    const badgeRgba = readRgba(getComputedStyle(badge).color);
    const badgeHex = '#' + [badgeRgba[0], badgeRgba[1], badgeRgba[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
    let covering: { sampled: Array<[number, number, number, number]>; bgImage: string } | null = null;
    for (const n of [frame, ...frame.querySelectorAll('*')]) {
      const r = n.getBoundingClientRect();
      const overlapsBothAxes =
        rect.width > 0 &&
        rect.height > 0 &&
        r.left <= rect.left &&
        r.right >= rect.right &&
        r.top <= rect.top &&
        r.bottom >= rect.bottom;
      if (!overlapsBothAxes) continue;
      for (const p of [null, '::before', '::after'] as const) {
        const bgImage = getComputedStyle(n, p).backgroundImage;
        if (!bgImage.includes('gradient(')) continue;
        const parsed = parseLinearGradient(bgImage);
        if (!parsed) {
          covering = { sampled: [], bgImage };
          break;
        }
        let tStart = 0;
        let tEnd = 1;
        if (parsed.direction === 'to bottom' || parsed.direction === '180deg') {
          tStart = (rect.top - r.top) / r.height;
          tEnd = (rect.bottom - r.top) / r.height;
        } else if (parsed.direction === 'to top' || parsed.direction === '0deg') {
          tStart = 1 - (rect.bottom - r.top) / r.height;
          tEnd = 1 - (rect.top - r.top) / r.height;
        } else if (parsed.direction === 'to right' || parsed.direction === '90deg') {
          tStart = (rect.left - r.left) / r.width;
          tEnd = (rect.right - r.left) / r.width;
        } else if (parsed.direction === 'to left' || parsed.direction === '270deg') {
          tStart = 1 - (rect.right - r.left) / r.width;
          tEnd = 1 - (rect.left - r.left) / r.width;
        }
        const ts = [tStart, tEnd, ...parsed.stops.map((s) => s.pos).filter((pos) => pos > tStart && pos < tEnd)];
        covering = {
          sampled: ts.map((t) => sampleStops(parsed.stops, t)),
          bgImage,
        };
        break;
      }
      if (covering) break;
    }
    return { covering, badgeHex, badgeAlpha: badgeRgba[3] };
  });
  await page.close();
  assert.ok(probe.covering, 'no gradient covering #badge on both axes');
  assert.ok(probe.covering.sampled.length > 0, `could not parse gradient stops from: ${probe.covering.bgImage}`);
  const toHex = (rgb: [number, number, number]) =>
    '#' + rgb.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const underlays: Array<[number, number, number]> = [[255, 255, 255], [0, 0, 0]];
  let minLc = Infinity;
  let worstBg = '';
  for (const [sr, sg, sb, sa] of probe.covering.sampled) {
    const a = sa / 255;
    for (const [ur, ug, ub] of underlays) {
      const bgHex = toHex([sr * a + ur * (1 - a), sg * a + ug * (1 - a), sb * a + ub * (1 - a)]);
      const lc = Math.abs(apcaContrast(probe.badgeHex, bgHex));
      if (lc < minLc) {
        minLc = lc;
        worstBg = `${bgHex} (scrim alpha ${a.toFixed(3)})`;
      }
    }
  }
  assert.ok(
    probe.badgeAlpha >= 250 && minLc >= 75,
    `top overlay contrast behind #badge fell below 75 Lc: ${probe.badgeHex} on ${worstBg} = ${minLc.toFixed(2)} Lc`,
  );
});

async function displacement(delta: number) {
  const page = await open('resize');
  const handle = page.locator('[data-slot=resizable-handle]');
  const box = (await handle.boundingBox())!;
  const x = Math.round(box.x + box.width / 2);
  const y = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + delta, y);
  await page.mouse.up();
  const actual = await page.locator('[data-panel-index="0"]').evaluate(el =>
    (Number(getComputedStyle(el).flexGrow) - 50) * el.parentElement!.getBoundingClientRect().width / 100);
  await page.close();
  return actual;
}
test('[DRAG-01] resizer stays inert at and below the 4u dead zone', async () => {
  const values = [];
  for (const delta of [-4,-3,3,4]) values.push(await displacement(delta));
  assert.deepEqual(values, [0,0,0,0]);
});
test('[DRAG-02] first active move consumes the entire signed displacement', async () => {
  const deltas = [-20,-5,5,20];
  const values = [];
  for (const delta of deltas) values.push(await displacement(delta));
  assert.deepEqual(values, deltas);
});

const visibleToast = '[data-slot=toast]:not([data-ending-style]):not([data-limited])';
test('[TOAST-03] provider dwell windows and hover/focus pause are effective', async () => {
  for (const id of ['plain', 'undo']) {
    const page = await open('toast');
    await page.click(`#${id}`);
    const toast = page.locator(visibleToast);
    await toast.waitFor({ state: 'attached' });
    await page.clock.runFor(id === 'plain' ? 2999 : 5999);
    assert.equal(await toast.count(), 1, `${id} dismissed early`);
    if (id === 'undo') {
      await toast.hover();
      await page.clock.runFor(8100);
      assert.equal(await toast.count(), 1, 'hover must pause Undo');
      await page.keyboard.press('Tab');
      const action = toast.getByRole('button', { name: 'Undo' });
      await action.focus();
      assert.ok(await action.evaluate(el => el.matches(':focus-visible')), 'keyboard focus must enter the toast');
      await page.mouse.move(10, 10);
      await page.clock.runFor(8100);
      assert.equal(await toast.count(), 1, 'focus must pause Undo');
      await page.focus('#plain');
    }
    await page.clock.runFor(2001);
    assert.equal(await toast.count(), 0, `${id} still active after upper bound`);
    await page.close();
  }
});
test('[TOAST-04] five distinct notifications occupy at most three visible slots', async () => {
  const page = await open('toast');
  await page.click('#burst');
  await page.clock.runFor(500);
  const titles = await page.locator(`${visibleToast}:visible`).allTextContents();
  await page.close();
  assert.equal(new Set(titles).size, 3, JSON.stringify(titles));
  assert.equal(titles.length, 3);
});
