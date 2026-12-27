import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { apcaContrast, cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

declare global {
  interface Window {
    __setDensity?: (next: 'dense' | 'editorial') => void;
  }
}

const HARNESS_TSX = `
import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  ColorPicker,
  DatePicker,
  MonolithProvider,
  Toggle,
  ToggleGroup,
} from './src/index.ts';
import type { Density, ThemePolarity } from '@mozole/monolith-core';

declare global {
  interface Window {
    __setDensity?: (next: Density) => void;
    __setTheme?: (next: ThemePolarity) => void;
    __setAccent?: (next: string | undefined) => void;
  }
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const initialDensity = (params.get('density') as Density | null) ?? 'dense';
  const initialTheme = (params.get('theme') as ThemePolarity | null) ?? 'dark';
  const [density, setDensity] = useState<Density>(initialDensity);
  const [theme, setTheme] = useState<ThemePolarity>(initialTheme);
  const [accent, setAccent] = useState<string | undefined>(params.get('accent') ?? undefined);
  const [date, setDate] = useState<Date | null>(new Date(2026, 4, 15));
  const [color, setColor] = useState('#3b82f6');

  useEffect(() => {
    window.__setDensity = setDensity;
    window.__setTheme = setTheme;
    window.__setAccent = setAccent;
  }, []);

  return (
    <MonolithProvider theme={theme} density={density} accent={accent}>
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div id="date-host">
          <DatePicker
            id="w2-date-picker"
            aria-label="Test Date"
            value={date}
            onChange={setDate}
          />
        </div>

        <div id="color-host" style={{ width: 320 }}>
          <ColorPicker
            id="w2-color-picker"
            aria-label="Test Color"
            value={color}
            onChange={setColor}
          />
        </div>

        <div id="tg-subtle-host">
          <ToggleGroup id="tg-subtle" size="sm" variant="subtle" defaultValue={['a']}>
            <Toggle id="tg-subtle-a" value="a">Alpha</Toggle>
            <Toggle id="tg-subtle-b" value="b">Beta</Toggle>
          </ToggleGroup>
        </div>

        <div id="tg-outline-host">
          <ToggleGroup id="tg-outline" size="md" variant="outline" defaultValue={['a']}>
            <Toggle id="tg-outline-a" value="a">One</Toggle>
            <Toggle id="tg-outline-b" value="b">Two</Toggle>
          </ToggleGroup>
        </div>

        <div id="tg-default-host">
          <ToggleGroup id="tg-default" size="md" variant="default" defaultValue={['a']}>
            <Toggle id="tg-default-a" value="a">Left</Toggle>
            <Toggle id="tg-default-b" value="b">Right</Toggle>
          </ToggleGroup>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <Toggle id="standalone-outline-pressed" variant="outline" defaultPressed>
            Outline Pressed
          </Toggle>
          <Toggle id="standalone-subtle-pressed" variant="subtle" defaultPressed>
            Subtle Pressed
          </Toggle>
          <Button id="accent-btn" variant="primary">Primary</Button>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
`;

describe('Density transitions, toggles, and accent states', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'density-transitions-and-toggles-harness.tsx' }),
      Promise.resolve(readTestCss()),
    ]);

    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
      if (url.pathname === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(bundle);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        `<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
      );
    });

    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await new Promise<void>((r) => server?.close(() => r()));
  });

  it('DENS-02: live density switch (dense <-> editorial) preserves focus on DatePicker day button and ColorPicker HEX draft', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=dense`, { waitUntil: 'load' });
      await page.locator('#w2-date-picker').waitFor({ state: 'visible' });

      // 1. DatePicker: open calendar, focus day 15 button, switch dense -> editorial -> dense
      await page.locator('#w2-date-picker').click();
      await page.locator('[data-slot="calendar"]').waitFor({ state: 'visible' });
      const day15 = page.locator('[data-slot="calendar"] tbody button', { hasText: /^15$/ }).first();
      await day15.focus();

      const beforeDay = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        text: document.activeElement?.textContent?.trim() ?? null,
        inTable: Boolean(document.activeElement?.closest('[data-slot="calendar"] tbody')),
      }));
      assert.equal(beforeDay.tag, 'BUTTON');
      assert.equal(beforeDay.text, '15');
      assert.equal(beforeDay.inTable, true);

      // Switch dense -> editorial
      await page.evaluate(() => window.__setDensity?.('editorial'));
      await page.waitForTimeout(80);

      const afterEditorialDay = await page.evaluate(() => ({
        tag: document.activeElement?.tagName ?? null,
        text: document.activeElement?.textContent?.trim() ?? null,
        inTable: Boolean(document.activeElement?.closest('[data-slot="calendar"] tbody')),
        slot: document.activeElement?.getAttribute('data-slot') ?? null,
      }));
      assert.equal(
        afterEditorialDay.inTable,
        true,
        `DatePicker day focus must remain inside calendar grid after dense->editorial switch, got ${JSON.stringify(afterEditorialDay)}`,
      );
      assert.equal(afterEditorialDay.text, '15');

      // Switch editorial -> dense
      await page.evaluate(() => window.__setDensity?.('dense'));
      await page.waitForTimeout(80);

      const afterDenseDay = await page.evaluate(() => ({
        text: document.activeElement?.textContent?.trim() ?? null,
        inTable: Boolean(document.activeElement?.closest('[data-slot="calendar"] tbody')),
      }));
      assert.equal(afterDenseDay.inTable, true);
      assert.equal(afterDenseDay.text, '15');

      await page.keyboard.press('Escape');
      await page.locator('[data-slot="calendar"]').waitFor({ state: 'hidden' });

      // 2. ColorPicker: focus HEX input, type invalid draft 'zz9', switch dense -> editorial -> dense
      const hexInput = page.locator('#w2-color-picker input[type="text"]').first();
      await hexInput.focus();
      await hexInput.fill('zz9');

      await page.evaluate(() => window.__setDensity?.('editorial'));
      await page.waitForTimeout(80);

      const afterEditorialHex = await page.evaluate(() => {
        const el = document.activeElement as HTMLInputElement | null;
        return {
          tag: el?.tagName ?? null,
          inColorPicker: Boolean(el?.closest('#w2-color-picker')),
          value: el?.value ?? null,
        };
      });
      assert.equal(
        afterEditorialHex.inColorPicker,
        true,
        `ColorPicker HEX input focus must not drop on dense->editorial switch, got ${JSON.stringify(afterEditorialHex)}`,
      );
      assert.equal(afterEditorialHex.tag, 'INPUT');
      assert.equal(afterEditorialHex.value, 'zz9');

      await page.evaluate(() => window.__setDensity?.('dense'));
      await page.waitForTimeout(80);
      const afterDenseHex = await page.evaluate(() => {
        const el = document.activeElement as HTMLInputElement | null;
        return {
          inColorPicker: Boolean(el?.closest('#w2-color-picker')),
          value: el?.value ?? null,
        };
      });
      assert.equal(afterDenseHex.inColorPicker, true);
      assert.equal(afterDenseHex.value, 'zz9');
    } finally {
      await context.close();
    }
  });

  it('DENS-03: live Editorial -> Dense transition on ToggleGroup settles at 30px height with 8.57px radius matching direct Dense mount', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      // 1. Direct Dense mount baseline
      await page.goto(`${baseUrl}/?density=dense`, { waitUntil: 'load' });
      await page.locator('#tg-subtle').waitFor({ state: 'visible' });
      await page.waitForTimeout(100);

      const directDense = await page.evaluate(() => {
        const el = document.getElementById('tg-subtle')!;
        return {
          height: Math.round(el.getBoundingClientRect().height * 100) / 100,
          r: el.style.getPropertyValue('--r'),
        };
      });
      const expectedDenseR = cornerRadius(30, 0, 'dense').toFixed(2);
      assert.equal(directDense.height, 30, `Direct Dense ToggleGroup height should be 30px, got ${directDense.height}`);
      assert.equal(directDense.r, `${expectedDenseR}px`, `Direct Dense ToggleGroup radius should be ${expectedDenseR}px`);

      // 2. Live Editorial -> Dense transition
      await page.goto(`${baseUrl}/?density=editorial`, { waitUntil: 'load' });
      await page.locator('#tg-subtle').waitFor({ state: 'visible' });
      await page.waitForTimeout(100);

      await page.evaluate(() => window.__setDensity?.('dense'));
      // Wait past indicator CSS transition (dur-md = 250ms) to confirm settled radius
      await page.waitForTimeout(450);

      const transitionedDense = await page.evaluate(() => {
        const el = document.getElementById('tg-subtle')!;
        return {
          height: Math.round(el.getBoundingClientRect().height * 100) / 100,
          r: el.style.getPropertyValue('--r'),
        };
      });
      assert.equal(
        transitionedDense.height,
        30,
        `Transitioned Dense ToggleGroup height must settle at 30px, got ${transitionedDense.height}`,
      );
      assert.equal(
        transitionedDense.r,
        directDense.r,
        `Editorial->Dense ToggleGroup radius must match direct Dense (${directDense.r}), got ${transitionedDense.r}`,
      );
    } finally {
      await context.close();
    }
  });

  it('STATE-03: ToggleGroup (subtle/outline/default) and pressed standalone Toggle show immediate ≤30ms active feedback on pointerdown', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(`${baseUrl}/?density=editorial&theme=dark`, { waitUntil: 'load' });
      await page.locator('#tg-subtle').waitFor({ state: 'visible' });

      const probes = [
        '#tg-subtle-b',
        '#tg-subtle-a',
        '#tg-outline-b',
        '#tg-outline-a',
        '#tg-default-b',
        '#tg-default-a',
        '#standalone-outline-pressed',
        '#standalone-subtle-pressed',
      ];

      for (const selector of probes) {
        const box = (await page.locator(selector).boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(30);
        const beforeDown = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel)!;
          return getComputedStyle(el).backgroundColor;
        }, selector);

        await page.mouse.down();
        await page.waitForTimeout(16);
        const duringDown = await page.evaluate((sel) => {
          const el = document.querySelector<HTMLElement>(sel)!;
          const cs = getComputedStyle(el);
          return {
            bg: cs.backgroundColor,
            dur: cs.transitionDuration,
          };
        }, selector);
        await page.mouse.up();

        assert.notEqual(
          duringDown.bg,
          beforeDown,
          `${selector} must visibly change background immediately on pointerdown (≤30ms), stayed "${duringDown.bg}"`,
        );
        assert.match(
          duringDown.dur,
          /^0s(\s*,\s*0s)*$/,
          `${selector} active transitionDuration must be 0s (≤30ms instant press), got "${duringDown.dur}"`,
        );
      }
    } finally {
      await context.close();
    }
  });

  it('COLOR-02: runtime MonolithProvider accent="#facc15" maintains APCA |Lc| >= 75 for hover and active fills in light and dark themes', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    try {
      for (const theme of ['light', 'dark'] as const) {
        await page.goto(`${baseUrl}/?theme=${theme}&accent=%23facc15`, { waitUntil: 'load' });
        await page.locator('#accent-btn').waitFor({ state: 'visible' });

        // Measure rest, hover, and active button fills against computed --on-accent text color
        const readHexColors = () =>
          page.evaluate(() => {
            const toHex = (cssColor: string): string => {
              const canvas = document.createElement('canvas');
              canvas.width = 1;
              canvas.height = 1;
              const ctx = canvas.getContext('2d')!;
              ctx.fillStyle = cssColor;
              ctx.fillRect(0, 0, 1, 1);
              const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
              return (
                '#' +
                [r!, g!, b!]
                  .map((v) => v.toString(16).padStart(2, '0'))
                  .join('')
              );
            };
            const btn = document.getElementById('accent-btn')!;
            const cs = getComputedStyle(btn);
            return { bgHex: toHex(cs.backgroundColor), fgHex: toHex(cs.color) };
          });

        const btnBox = (await page.locator('#accent-btn').boundingBox())!;
        const restColors = await readHexColors();

        await page.mouse.move(btnBox.x + btnBox.width / 2, btnBox.y + btnBox.height / 2);
        await page.waitForTimeout(140);
        const hoverColors = await readHexColors();

        await page.mouse.down();
        await page.waitForTimeout(20);
        const activeColors = await readHexColors();
        await page.mouse.up();

        for (const [stateName, sample] of [
          ['rest', restColors],
          ['hover', hoverColors],
          ['active', activeColors],
        ] as const) {
          const lc = Math.abs(apcaContrast(sample.fgHex, sample.bgHex));
          assert.ok(
            lc >= 75,
            `${theme} #facc15 primary button ${stateName} must have |Lc| >= 75 (${sample.fgHex} on ${sample.bgHex}), got ${lc.toFixed(2)}`,
          );
        }
      }
    } finally {
      await context.close();
    }
  });
});
