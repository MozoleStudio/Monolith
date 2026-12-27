import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/** TimePicker dial: three-row wheels with a center band, side-specific scrollbars, scroll-linked tilt. */
const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MonolithProvider, TimePicker } from './src/index.ts';
function App() {
  const [v, setV] = useState<string | null>('09:30');
  const [v24, setV24] = useState<string | null>('14:00');
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, display: 'flex', gap: 24 }}>
        <div id="tp12"><TimePicker format="12h" minuteStep={5} value={v} onChange={setV} aria-label="twelve" /></div>
        <div id="tp24"><TimePicker format="24h" minuteStep={15} value={v24} onChange={setV24} aria-label="twentyfour" /></div>
        <output id="v12">{v}</output>
        <output id="v24">{v24}</output>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

describe('TimePicker dial', () => {
  let browser: Browser;
  let harness: MountedHarness;
  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function open(host: string): Promise<{ page: Page; close: () => Promise<void> }> {
    const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    const page = await context.newPage();
    await page.goto(harness.baseUrl, { waitUntil: 'load' });
    await page.locator(`#${host} button[aria-haspopup]`).click();
    await page.waitForSelector('[data-slot="time-picker-content"] [data-slot="time-wheel"]');
    await page.waitForTimeout(400);
    return { page, close: () => context.close() };
  }

  it('shows three rows per wheel, centers the selected value on the band, and orders columns', async () => {
    const { page, close } = await open('tp12');
    try {
      const r = await page.evaluate(() => {
        const wheels = [...document.querySelectorAll<HTMLElement>('[data-slot="time-wheel"]')];
        const band = document.querySelector('[data-slot="time-wheel-band"]') as HTMLElement;
        const b = band.getBoundingClientRect();
        const sel = wheels.map((w) => {
          const btn = w.querySelector('button[aria-selected="true"]') as HTMLElement | null;
          const br = btn?.getBoundingClientRect();
          return { label: w.getAttribute('aria-label'), height: w.getBoundingClientRect().height, left: w.getBoundingClientRect().left, text: btn?.textContent, dy: br ? Math.abs(br.top + br.height / 2 - (b.top + b.height / 2)) : 99, row: br?.height ?? 0 };
        });
        return { sel, bandHeight: b.height };
      });
      assert.deepEqual(r.sel.map((s) => s.label), ['Hours', 'Minutes', 'Period']);
      assert.ok(r.sel[0]!.left < r.sel[1]!.left && r.sel[1]!.left < r.sel[2]!.left, 'hours, minutes, period run left to right');
      for (const s of r.sel) {
        assert.ok(Math.abs(s.height - 3 * r.bandHeight) <= 1, `${s.label} wheel must show exactly three rows`);
        assert.ok(s.dy <= 1.5, `${s.label} selected row is ${s.dy}px off the band`);
      }
      assert.deepEqual(r.sel.map((s) => s.text), ['09', '30', 'AM']);
    } finally {
      await close();
    }
  });

  it('places the outer scrollbars in the popup padding, clear of the band, hidden at rest', async () => {
    for (const host of ['tp12', 'tp24'] as const) {
      const { page, close } = await open(host);
      try {
        const r = await page.evaluate(() => {
          const popup = document.querySelector('[data-slot="time-picker-content"]') as HTMLElement;
          const band = (document.querySelector('[data-slot="time-wheel-band"]') as HTMLElement).getBoundingClientRect();
          const p = popup.getBoundingClientRect();
          const info = (label: string) => {
            const wheel = document.querySelector(`[data-slot="time-wheel"][aria-label="${label}"]`) as HTMLElement;
            const track = wheel.querySelector('[data-orientation="vertical"]') as HTMLElement | null;
            const w = wheel.getBoundingClientRect();
            const t = track?.getBoundingClientRect();
            return {
              has: track !== null,
              left: t?.left ?? 0,
              right: t?.right ?? 0,
              wheelLeft: w.left,
              wheelRight: w.right,
              opacity: track ? Number(getComputedStyle(track).opacity) : 1,
            };
          };
          return { hours: info('Hours'), minutes: info('Minutes'), popupLeft: p.left, popupRight: p.right, bandLeft: band.left, bandRight: band.right };
        });
        assert.equal(r.hours.has && r.minutes.has, true);
        assert.ok(r.hours.right <= r.bandLeft, 'hours track lies outside the band, on the start side');
        assert.ok(r.minutes.left >= r.bandRight, 'minutes track lies outside the band, on the end side');
        assert.ok(r.hours.left - r.popupLeft >= 3, `hours track keeps ${r.hours.left - r.popupLeft}px from the popup edge`);
        assert.ok(r.popupRight - r.minutes.right >= 3, `minutes track keeps ${r.popupRight - r.minutes.right}px from the popup edge`);
        assert.equal(r.hours.opacity, 0, 'tracks are hidden until hover or scroll');
        assert.equal(r.minutes.opacity, 0);
      } finally {
        await close();
      }
    }
  });

  it('keeps the period wheel without a scrollbar', async () => {
    const { page, close } = await open('tp12');
    try {
      const has = await page.evaluate(() => {
        const wheel = document.querySelector('[data-slot="time-wheel"][aria-label="Period"]') as HTMLElement;
        const track = wheel.querySelector('[data-orientation="vertical"]') as HTMLElement | null;
        return track !== null && getComputedStyle(track).display !== 'none';
      });
      assert.equal(has, false);
    } finally {
      await close();
    }
  });

  it('tilts the rows beside the band and fades the ones further out', async () => {
    const { page, close } = await open('tp12');
    try {
      const r = await page.evaluate(() => {
        const wheel = document.querySelector('[data-slot="time-wheel"][aria-label="Hours"]') as HTMLElement;
        const rows = [...wheel.querySelectorAll<HTMLElement>('button')];
        const selected = rows.findIndex((b) => b.getAttribute('aria-selected') === 'true');
        const at = (i: number) => {
          const cs = getComputedStyle(rows[i]!);
          return { transform: cs.transform, opacity: Number(cs.opacity) };
        };
        return { centre: at(selected), above: at(selected - 1), below: at(selected + 1), far: at(selected + 3) };
      });
      assert.ok(r.centre.opacity > 0.98, 'center row is fully opaque');
      assert.ok(r.above.opacity < 0.8 && r.above.opacity > 0.2, `row above is dimmed, got ${r.above.opacity}`);
      assert.ok(r.below.opacity < 0.8 && r.below.opacity > 0.2, `row below is dimmed, got ${r.below.opacity}`);
      assert.notEqual(r.above.transform, r.centre.transform, 'rows beside the band are tilted');
      assert.notEqual(r.below.transform, r.above.transform, 'rows above and below tilt in opposite directions');
      assert.ok(r.far.opacity < 0.05, 'rows beyond the neighbours are invisible');
    } finally {
      await close();
    }
  });

  it('takes the value from the row a scroll settles on, and a press confirms and closes the 24h dial', async () => {
    const { page, close } = await open('tp24');
    try {
      await page.evaluate(() => {
        const wheel = document.querySelector('[data-slot="time-wheel"][aria-label="Hours"]') as HTMLElement;
        const viewport = wheel.querySelector('[data-slot="scroll-area-viewport"]') as HTMLElement;
        const row = wheel.getBoundingClientRect().height / 3;
        viewport.scrollTo({ top: row * 5, behavior: 'instant' });
      });
      await page.waitForTimeout(400);
      assert.equal(await page.locator('#v24').textContent(), '05:00', 'a settled scroll sets the hour');
      assert.equal(await page.locator('[data-slot="time-picker-content"]').count(), 1, 'turning the dial keeps it open');

      await page.locator('[data-slot="time-wheel"][aria-label="Minutes"] button', { hasText: /^45$/ }).click();
      assert.equal(await page.locator('#v24').textContent(), '05:45');
      await page.waitForTimeout(300);
      assert.equal(await page.locator('[data-slot="time-picker-content"]').count(), 0, 'pressing a minute closes the 24h dial');
    } finally {
      await close();
    }
  });

  it('moves the selection with the arrow keys', async () => {
    const { page, close } = await open('tp24');
    try {
      await page.locator('[data-slot="time-wheel"][aria-label="Hours"] [data-slot="scroll-area-viewport"]').focus();
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(100);
      assert.equal(await page.locator('#v24').textContent(), '15:00');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.waitForTimeout(100);
      assert.equal(await page.locator('#v24').textContent(), '13:00');
    } finally {
      await close();
    }
  });
});
