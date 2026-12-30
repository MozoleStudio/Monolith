import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, TOUCH_MIN_PX, cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Narrow / 200% text reflow (`docs/07-bindings/web-and-react.md`, `docs/06-patterns/input-and-forms.md`,
 * `docs/06-patterns/overlays-and-depth.md`): character minimums yield to available width, date-range
 * values reflow without clipping, and anchored panels keep their viewport clearance at 320px.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import {
  Combobox,
  DatePicker,
  DateRangePicker,
  MonolithProvider,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TimePicker,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './src/index.ts';

const options = [
  { value: 'a', label: 'A very long enterprise production kubernetes region option that must wrap or stay inside the popup' },
  { value: 'b', label: 'Secondary option' },
];

function Stage() {
  const density = (new URLSearchParams(window.location.search).get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';
  return (
    <MonolithProvider theme="dark" density={density}>
      <TooltipProvider delay={0} closeDelay={0}>
        <div id="stage" style={{ width: '100%', maxWidth: '100%', padding: 0, boxSizing: 'border-box' }}>
          <div id="date-wrap" style={{ width: '100%', maxWidth: '100%' }}>
            <DatePicker id="dp" value={new Date(2026, 4, 15)} onChange={() => {}} aria-label="Date" />
            <DateRangePicker
              id="drp"
              value={{ start: new Date(2026, 4, 10), end: new Date(2026, 4, 20) }}
              onChange={() => {}}
              aria-label="Range"
            />
            <TimePicker id="tp" aria-label="Time" value="23:30" format="12h" />
          </div>
          <div id="select-wrap" style={{ width: '100%', maxWidth: '100%' }}>
            <Select value="a">
              <SelectTrigger id="sel-trig" aria-label="Region"><SelectValue /></SelectTrigger>
              <SelectContent id="sel-content">
                {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div id="combo-wrap" style={{ width: '100%', maxWidth: '100%' }}>
            <Combobox ariaLabel="Combo" options={options} defaultValue="a" />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Tooltip>
              <TooltipTrigger render={<button id="tip-trig" type="button">Tip</button>} />
              <TooltipContent id="tip-content">
                Long unbroken tooltip text supercalifragilisticexpialidocious-supercalifragilisticexpialidocious
              </TooltipContent>
            </Tooltip>
            <Popover>
              <PopoverTrigger id="pop-trig">Pop</PopoverTrigger>
              <PopoverContent id="pop-content">
                <p>Popup content remains inside the viewport at narrow widths.</p>
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </TooltipProvider>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

describe('Narrow viewport and 200% text popup clearance', () => {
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

  it('keeps picker triggers at nominal/coarse floors with 200% natural growth and measured radii', async () => {
    for (const density of ['editorial', 'dense'] as const) {
      for (const fontPx of [16, 32]) {
        const context = await browser.newContext({
          viewport: { width: 320, height: 740 },
          hasTouch: true,
        });
        const page = await context.newPage();
        try {
          await page.goto(`${harness.baseUrl}/?density=${density}`, { waitUntil: 'load' });
          await page.evaluate((font) => {
            document.documentElement.style.fontSize = `${font}px`;
          }, fontPx);
          await page.waitForTimeout(220);
          const rows = await page.evaluate(() =>
            ['dp', 'drp', 'tp'].map((id) => {
              const el = document.getElementById(id)!;
              const rect = el.getBoundingClientRect();
              const cs = getComputedStyle(el);
              const clips = [...el.querySelectorAll<HTMLElement>('span')].some(
                (span) => span.scrollWidth > span.clientWidth + 1 || span.scrollHeight > span.clientHeight + 1,
              );
              return {
                id,
                height: rect.height,
                width: rect.width,
                scrollHeight: el.scrollHeight,
                clientHeight: el.clientHeight,
                radius: Number.parseFloat(cs.getPropertyValue('--r')) || 0,
                paddingLeft: Number.parseFloat(cs.paddingLeft) || 0,
                clips,
              };
            }),
          );
          const nominal = CONTROL_HEIGHTS[density].md;
          for (const row of rows) {
            const floor = Math.max(nominal, TOUCH_MIN_PX);
            assert.ok(
              row.height >= floor - 0.5,
              `${density}/${fontPx}px #${row.id}: height ${row.height.toFixed(1)} < floor ${floor}`,
            );
            assert.ok(
              row.scrollHeight <= row.clientHeight + 1 && !row.clips,
              `${density}/${fontPx}px #${row.id}: trigger content is clipped`,
            );
            const expectedRadius = cornerRadius(Math.min(row.width, row.height), 0, density);
            assert.ok(
              Math.abs(row.radius - expectedRadius) <= 0.6,
              `${density}/${fontPx}px #${row.id}: --r ${row.radius} must track measured size radius ${expectedRadius.toFixed(2)}`,
            );
            const expectedPadding = Math.max(1, Math.round(expectedRadius));
            assert.ok(
              Math.abs(row.paddingLeft - expectedPadding) <= 1,
              `${density}/${fontPx}px #${row.id}: inline padding ${row.paddingLeft} must track radius ${expectedRadius.toFixed(2)}`,
            );
          }
        } finally {
          await context.close();
        }
      }
    }
  });

  it('reflows date pickers without clipping and keeps anchored popups clear at 320px / 32px root font', async () => {
    const context = await browser.newContext({ viewport: { width: 320, height: 720 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '32px';
      });
      await page.waitForTimeout(180);

      const reflow = await page.evaluate(() => {
        const info = (id: string) => {
          const trigger = document.getElementById(id)!;
          const value = trigger.querySelector('span[id], span[id] span, span')!;
          return {
            triggerClientW: trigger.clientWidth,
            triggerScrollW: trigger.scrollWidth,
            triggerClientH: trigger.clientHeight,
            triggerScrollH: trigger.scrollHeight,
            valueClientW: (value as HTMLElement).clientWidth,
            valueScrollW: (value as HTMLElement).scrollWidth,
            valueClientH: (value as HTMLElement).clientHeight,
            valueScrollH: (value as HTMLElement).scrollHeight,
          };
        };
        const probe = document.createElement('div');
        probe.style.cssText = 'position:fixed;visibility:hidden;width:var(--space-tight);height:0;';
        document.body.appendChild(probe);
        const tight = probe.getBoundingClientRect().width;
        probe.remove();
        return {
          vw: window.innerWidth,
          scrollW: document.documentElement.scrollWidth,
          dp: info('dp'),
          drp: info('drp'),
          clearance: Math.max(8, tight),
        };
      });

      assert.ok(reflow.scrollW <= reflow.vw + 1, `320px/200% document overflowed: ${reflow.scrollW}`);
      for (const [label, box] of [['DatePicker', reflow.dp], ['DateRangePicker', reflow.drp]] as const) {
        assert.ok(box.triggerScrollW <= box.triggerClientW + 1, `${label} trigger clips horizontally`);
        assert.ok(box.triggerScrollH <= box.triggerClientH + 1, `${label} trigger clips vertically`);
        assert.ok(box.valueScrollW <= box.valueClientW + 1, `${label} value clips horizontally`);
        assert.ok(box.valueScrollH <= box.valueClientH + 1, `${label} value clips vertically`);
      }
      assert.ok(reflow.drp.triggerClientH >= 44, `DateRangePicker should grow above fixed nominal height at 200% text`);

      const assertInside = (label: string, rect: { left: number; right: number; top: number; bottom: number }) => {
        const c = reflow.clearance - 0.75;
        assert.ok(rect.left >= c, `${label} left ${rect.left} < clearance ${c}`);
        assert.ok(rect.right <= reflow.vw - c, `${label} right ${rect.right} > ${reflow.vw - c}`);
      };

      for (const [trigger, popupSlot] of [
        ['#dp', 'date-picker-content'],
        ['#drp', 'date-range-picker-content'],
      ] as const) {
        await page.locator(trigger).click();
        const popup = page.locator(`[data-slot="${popupSlot}"]`);
        await popup.waitFor({ state: 'visible' });
        await page.waitForTimeout(180);
        const rect = await popup.boundingBox();
        assert.ok(rect, `${popupSlot} should be measurable`);
        assertInside(popupSlot, { left: rect.x, right: rect.x + rect.width, top: rect.y, bottom: rect.y + rect.height });
        await page.keyboard.press('Escape');
        await popup.waitFor({ state: 'detached' });
      }

      await page.locator('#sel-trig').click();
      await page.locator('#sel-content').waitFor({ state: 'visible' });
      await page.waitForTimeout(180);
      const selRect = await page.locator('#sel-content').boundingBox();
      assert.ok(selRect);
      assertInside('Select popup', { left: selRect.x, right: selRect.x + selRect.width, top: selRect.y, bottom: selRect.y + selRect.height });
      await page.keyboard.press('Escape');

      const combo = page.locator('#combo-wrap input');
      await combo.click();
      await page.locator('[data-slot="combobox-content"]').waitFor({ state: 'visible' });
      await page.waitForTimeout(180);
      const comboRect = await page.locator('[data-slot="combobox-content"]').boundingBox();
      assert.ok(comboRect);
      assertInside('Combobox popup', { left: comboRect.x, right: comboRect.x + comboRect.width, top: comboRect.y, bottom: comboRect.y + comboRect.height });
      await page.keyboard.press('Escape');

      await page.locator('#tip-trig').focus();
      await page.locator('#tip-content').waitFor({ state: 'visible' });
      await page.waitForTimeout(120);
      const tipRect = await page.locator('#tip-content').boundingBox();
      const tipOverflow = await page.locator('#tip-content').evaluate((el) => ({
        scrollW: el.scrollWidth,
        clientW: el.clientWidth,
      }));
      assert.ok(tipRect);
      assertInside('Tooltip', { left: tipRect.x, right: tipRect.x + tipRect.width, top: tipRect.y, bottom: tipRect.y + tipRect.height });
      assert.ok(tipOverflow.scrollW <= tipOverflow.clientW + 1, 'Tooltip long text clips horizontally');

      await page.locator('#pop-trig').click();
      await page.locator('#pop-content').waitFor({ state: 'visible' });
      await page.waitForTimeout(180);
      const popRect = await page.locator('#pop-content').boundingBox();
      assert.ok(popRect);
      assertInside('Popover', { left: popRect.x, right: popRect.x + popRect.width, top: popRect.y, bottom: popRect.y + popRect.height });
    } finally {
      await context.close();
    }
  });
});
