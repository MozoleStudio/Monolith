import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Leading indicators (radio dot, checkmark) in DropdownMenu must keep visible air between the
 * indicator box and the label text in both Dense and Editorial densities and in LTR and RTL.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import {
  Button,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  MonolithProvider,
} from './src/index.ts';

const params = new URLSearchParams(location.search);
const density = (params.get('density') ?? 'dense') as 'editorial' | 'dense';
const dir = (params.get('dir') ?? 'ltr') as 'ltr' | 'rtl';

createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density={density}>
    <div dir={dir} style={{ padding: 48 }}>
      <DropdownMenu defaultOpen>
        <DropdownMenuTrigger render={<Button>Menu</Button>} />
        <DropdownMenuContent>
          <DropdownMenuCheckboxItem checked>Show Grid Overlay</DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="editorial">
            <DropdownMenuRadioItem value="editorial">Editorial Rhythm</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="dense">Dense Tooling</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </MonolithProvider>,
);
`;

describe('Menu leading indicator spacing', () => {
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

  for (const [density, dir] of [
    ['dense', 'ltr'],
    ['editorial', 'ltr'],
    ['dense', 'rtl'],
    ['editorial', 'rtl'],
  ] as const) {
    it(`keeps a gap between indicator and text in ${density}/${dir}`, async () => {
      const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
      const page = await context.newPage();
      try {
        await page.goto(`${harness.baseUrl}/?density=${density}&dir=${dir}`, { waitUntil: 'load' });
        await page.waitForSelector('[data-slot="dropdown-menu-radio-item"]');
        await page.waitForTimeout(200);
        const gaps = await page.evaluate((isRtl) => {
          const items = [
            ...document.querySelectorAll<HTMLElement>(
              '[data-slot="dropdown-menu-radio-item"], [data-slot="dropdown-menu-checkbox-item"]',
            ),
          ];
          return items.map((item) => {
            const spans = item.querySelectorAll<HTMLElement>(':scope > span');
            const indicator = spans[0]!.getBoundingClientRect();
            const label = spans[1]!.getBoundingClientRect();
            const gap = isRtl ? indicator.left - label.right : label.left - indicator.right;
            return { slot: item.getAttribute('data-slot'), gap };
          });
        }, dir === 'rtl');
        assert.ok(gaps.length >= 2);
        for (const row of gaps) {
          assert.ok(
            row.gap >= 4,
            `${row.slot} in ${density}/${dir} indicator-to-label gap is ${row.gap.toFixed(1)}px (< 4px)`,
          );
        }
      } finally {
        await context.close();
      }
    });
  }
});
