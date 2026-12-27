import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, BrowserContext, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Regressions for Card (flush), Combobox (chip rows) and InputOTP (mask), measured on the UI kit.
 * Docs: geometry-and-continuity (Flush Containers, Concentric padding), input-and-forms.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { Card, Combobox, InputOTP, MonolithProvider } from './src/index.ts';
const options = ['alpha','bravo','charlie','delta','echo','foxtrot','golf','hotel','india','juliet'].map((v) => ({ value: v, label: v }));
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div style={{ padding: 24, width: 360, display: 'grid', gap: 24 }}>
      <div id="flush"><Card tier={2} elevation={1} padding="none">
        <svg role="img" aria-label="art" viewBox="0 0 10 10" width="100%" height="160" preserveAspectRatio="none"><rect width="10" height="10" fill="red" /></svg>
      </Card></div>
      <div id="one"><Combobox multiple options={options} defaultValues={['alpha']} ariaLabel="one" /></div>
      <div id="many"><Combobox multiple options={options} defaultValues={options.map((o) => o.value)} ariaLabel="many" /></div>
      <div id="otp"><InputOTP length={6} mask defaultValue="123456" /></div>
    </div>
  </MonolithProvider>,
);
`;

describe('Flush Card, Combobox chip rows, masked OTP', () => {
  let browser: Browser;
  let context: BrowserContext;
  let harness: MountedHarness;
  let page: Page;
  before(async () => {
    harness = await mountHarness(HARNESS);
    browser = await acquireBrowser();
    context = await browser.newContext({ viewport: { width: 900, height: 1200 } });
    page = await context.newPage();
    await page.goto(harness.baseUrl, { waitUntil: 'load' });
    await page.waitForSelector('#otp input');
    await page.waitForTimeout(300);
  });
  after(async () => {
    await context?.close();
    await browser?.close();
    await harness?.close();
  });

  it('Card padding none clips full-bleed content to its rounded corners', async () => {
    const r = await page.evaluate(() => {
      const card = document.querySelector('#flush [data-slot="card"]') as HTMLElement;
      const box = card.getBoundingClientRect();
      const corner = document.elementFromPoint(box.left + 1, box.top + 1);
      const centre = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      const clip = card.querySelector('[data-slot="card-flush-clip"]') as HTMLElement | null;
      return {
        cornerIsArt: !!corner?.closest('svg'),
        centreIsArt: !!centre?.closest('svg'),
        hasClip: clip !== null,
        overflow: clip ? getComputedStyle(clip).overflow : '',
      };
    });
    assert.equal(r.hasClip, true, 'flush card must own a clipping wrapper');
    assert.equal(r.overflow, 'hidden');
    assert.equal(r.centreIsArt, true);
    assert.equal(r.cornerIsArt, false, 'art must not paint into the rounded-off corner');
  });

  it('Combobox keeps the same inset above and below chip rows however many wrap', async () => {
    const pad = (id: string) =>
      page.evaluate((hostId) => {
        const box = document.querySelector(`#${hostId} [data-slot="combobox"] > div`) as HTMLElement;
        const cs = getComputedStyle(box);
        const chips = [...box.querySelectorAll<HTMLElement>('[data-slot="combobox-chip"]')];
        const rows = new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top))).size;
        return { top: cs.paddingTop, bottom: cs.paddingBottom, rows };
      }, id);
    const one = await pad('one');
    const many = await pad('many');
    assert.ok(many.rows >= 2, 'fixture must wrap chips onto several rows');
    assert.equal(many.top, one.top, 'top inset must not shrink when chips wrap');
    assert.equal(many.bottom, one.bottom, 'bottom inset must not shrink when chips wrap');
    assert.ok(parseFloat(many.top) >= 3, 'inset must stay a real safe area');
  });

  it('Masked OTP draws a centered asterisk and hides the platform glyph', async () => {
    const r = await page.evaluate(() => {
      const slot = document.querySelector('#otp [data-slot="input-otp-mask"]') as HTMLElement;
      const input = slot.querySelector('input') as HTMLInputElement;
      const svg = slot.querySelector('svg') as SVGElement;
      const ib = input.getBoundingClientRect();
      const sb = svg.getBoundingClientRect();
      return {
        type: input.type,
        color: getComputedStyle(input).color,
        dx: Math.abs(ib.left + ib.width / 2 - (sb.left + sb.width / 2)),
        dy: Math.abs(ib.top + ib.height / 2 - (sb.top + sb.height / 2)),
        count: document.querySelectorAll('#otp svg').length,
      };
    });
    assert.equal(r.type, 'password', 'value stays masked for assistive tech and copy');
    assert.match(r.color, /rgba\(0, 0, 0, 0\)|transparent/);
    assert.ok(r.dx < 0.6 && r.dy < 0.6, `asterisk off center by ${r.dx}/${r.dy}`);
    assert.equal(r.count, 6, 'one asterisk per filled cell');
  });
});
