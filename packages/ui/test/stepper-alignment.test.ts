import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/** Horizontal Stepper: badges share one row and connectors run through the badge centers. */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { MonolithProvider, Stepper } from './src/index.ts';
const steps = [
  { id: 'a', label: 'Plan' },
  { id: 'b', label: 'Build', description: 'Compile and package every module' },
  { id: 'c', label: 'Verify' },
  { id: 'd', label: 'Ship', description: 'Publish' },
];
createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density="editorial"><div style={{ padding: 24, width: 720 }}><Stepper steps={steps} activeStep={1} /></div></MonolithProvider>,
);
`;

describe('Stepper alignment', () => {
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

  it('keeps badges on one row and connectors on the badge centers, with or without descriptions', async () => {
    const context = await browser.newContext({ viewport: { width: 900, height: 600 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="stepper"] li');
      const r = await page.evaluate(() => {
        const items = [...document.querySelectorAll<HTMLElement>('[data-slot="stepper"] li')];
        return items.map((li) => {
          const badge = li.querySelector('span.monolith-shape') as HTMLElement;
          const line = li.querySelector('[aria-hidden="true"]') as HTMLElement | null;
          const b = badge.getBoundingClientRect();
          const l = line?.getBoundingClientRect();
          return { badgeCentre: b.top + b.height / 2, lineCentre: l ? l.top + l.height / 2 : null };
        });
      });
      const centres = r.map((x) => x.badgeCentre);
      assert.equal(r.length, 4, 'expected all 4 Stepper steps to render');
      const connectors = r.filter((x) => x.lineCentre !== null);
      assert.equal(connectors.length, r.length - 1, 'expected one connector per adjacent step pair');
      assert.ok(Math.max(...centres) - Math.min(...centres) < 0.6, `badge rows differ by ${Math.max(...centres) - Math.min(...centres)}px`);
      for (const step of connectors) {
        assert.ok(Math.abs(step.lineCentre! - step.badgeCentre) < 1.5, 'connector runs through the badge center');
      }
    } finally {
      await context.close();
    }
  });
});
