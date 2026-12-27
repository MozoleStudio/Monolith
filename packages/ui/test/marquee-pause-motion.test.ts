import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Marquee pause must stop real motion, not only flip a computed style (`docs/03-physics/motion-and-kinematics.md`,
 * WCAG 2.2.2). The test measures the track's rendered x-position over time after pressing Pause.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { Marquee, MonolithProvider, Surface, Text } from './src/index.ts';
const items = ['North', 'Meridian', 'Quarry', 'Vellum', 'Helios', 'Kestrel'];
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial">
    <div style={{ padding: 24, width: 900 }}>
      <Marquee id="mq" durationSec={12} fadeEdges showControls>
        {items.map((n) => (<Surface key={n} tier={2} elevation={0} padding="md" bordered><Text variant="label">{n}</Text></Surface>))}
      </Marquee>
    </div>
  </MonolithProvider>,
);
`;

describe('Marquee pause halts measured motion', () => {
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

  it('track x-position is frozen while paused and advances again after Resume', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      const x = () =>
        page.evaluate(() => document.querySelector('#mq [data-slot="marquee-track"]')!.getBoundingClientRect().x);
      const toggle = page.locator('#mq [data-slot="marquee-toggle"]');

      const a = await x();
      await page.waitForTimeout(300);
      assert.notEqual(await x(), a, 'running marquee must move');

      await toggle.click();
      await page.mouse.move(2, 2);
      await page.waitForTimeout(100);
      const p1 = await x();
      await page.waitForTimeout(400);
      assert.equal(await x(), p1, 'paused marquee must not move (pointer away from the stream)');
      assert.equal(await toggle.getAttribute('data-paused'), 'true');

      await toggle.click();
      await page.mouse.move(2, 2);
      const r1 = await x();
      await page.waitForTimeout(300);
      assert.notEqual(await x(), r1, 'resumed marquee must move again');
    } finally {
      await context.close();
    }
  });
});
