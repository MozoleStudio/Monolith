import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser, Page } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { discoverFixtureSlugs, startComponentHarness, type ComponentHarnessServer } from './harness/server.ts';

/**
 * Scrollbar contract sweep: across every component fixture, no element paints a native scrollbar.
 * Each scrollable element either hides the native bar or is a ScrollArea viewport (which draws its
 * own track), and no element reserves a native scrollbar gutter.
 */
describe('Scrollbar contract across all component fixtures', () => {
  let harness: ComponentHarnessServer;
  let browser: Browser;
  const slugs = discoverFixtureSlugs();

  before(async () => {
    harness = await startComponentHarness();
    browser = await acquireBrowser();
  });
  after(async () => {
    await browser?.close();
    await harness?.close();
  });

  async function audit(page: Page): Promise<string[]> {
    return page.evaluate(() => {
      const out: string[] = [];
      const root = document.documentElement;
      if (window.innerWidth - root.clientWidth !== 0) out.push('page: native scrollbar gutter');
      for (const el of document.querySelectorAll<HTMLElement>('*')) {
        const cs = getComputedStyle(el);
        const scrollsY = (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1;
        const scrollsX = (cs.overflowX === 'auto' || cs.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1;
        if (!scrollsX && !scrollsY && cs.overflowY !== 'scroll' && cs.overflowX !== 'scroll') continue;
        const name = `${el.tagName.toLowerCase()}[${el.getAttribute('data-slot') ?? el.className.toString().slice(0, 30)}]`;
        if (cs.scrollbarWidth !== 'none') out.push(`${name}: scrollbar-width is ${cs.scrollbarWidth}`);
        const bx = (parseFloat(cs.borderLeftWidth) || 0) + (parseFloat(cs.borderRightWidth) || 0);
        const by = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
        if (el.offsetWidth - el.clientWidth - bx > 0.5) out.push(`${name}: reserves a vertical scrollbar gutter`);
        if (el.offsetHeight - el.clientHeight - by > 0.5) out.push(`${name}: reserves a horizontal scrollbar gutter`);
      }
      return out;
    });
  }

  it('hides every native scrollbar in all fixtures', async () => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    await page.goto(`${harness.url}/#components/${slugs[0]}`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-fixture-stage]', { state: 'visible' });
    const problems: string[] = [];
    try {
      for (const slug of slugs) {
        await page.evaluate((s) => {
          window.location.hash = `#components/${s}`;
        }, slug);
        await page.waitForFunction((s) => document.querySelector('#comp-preview')?.getAttribute('data-slug') === s, slug, { timeout: 4000 });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        for (const issue of await audit(page)) problems.push(`${slug}: ${issue}`);
      }
    } finally {
      await context.close();
    }
    assert.deepEqual(problems, [], `Native scrollbars found:\n${problems.join('\n')}`);
  });
});
