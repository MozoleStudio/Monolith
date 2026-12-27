import assert from 'node:assert/strict';
import { startComponentHarness } from '../packages/ui/test/harness/server.ts';
import { acquireBrowser } from './shared-browser.ts';

const harness = await startComponentHarness();
const BASE_URL = harness.url;

const results: Array<{ name: string; pass: boolean; error?: string }> = [];

async function runCase(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    results.push({ name, pass: true });
    console.log(`  ✔ ${name}`);
  } catch (err) {
    results.push({ name, pass: false, error: (err as Error).message });
    console.error(`  ✖ ${name}\n    ${(err as Error).message}`);
  }
}

const browser = await acquireBrowser();

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  console.log('\nMonolith Real DOM & Interaction E2E Suite:');

  await runCase('MonolithProvider syncs density/theme, mounts singleton MeniscusGlassFilter, and locks Header to Editorial', async () => {
    const initial = await page.evaluate(() => ({
      theme: document.documentElement.getAttribute('data-theme'),
      density: document.documentElement.getAttribute('data-density'),
      filterCount: document.querySelectorAll('#monolith-meniscus-refract').length,
      headerHeight: document.querySelector('header > div')?.getBoundingClientRect().height ?? 0,
    }));
    assert.equal(initial.theme, 'dark');
    assert.equal(initial.density, 'editorial');
    assert.equal(initial.filterCount, 1);
    assert.ok(initial.headerHeight >= 48, `Expected Editorial header height >= 48px, got ${initial.headerHeight}`);

    await page.locator('header button', { hasText: /^dense$/i }).click();
    await page.waitForTimeout(200);
    const inDense = await page.evaluate(() => ({
      density: document.documentElement.getAttribute('data-density'),
      headerHeight: document.querySelector('header > div')?.getBoundingClientRect().height ?? 0,
    }));
    assert.equal(inDense.density, 'dense');
    assert.equal(
      Math.round(inDense.headerHeight),
      Math.round(initial.headerHeight),
      'Header height must remain permanently locked to Editorial when page switches to Dense',
    );

    await page.locator('header button', { hasText: /^editorial$/i }).click();
    await page.waitForTimeout(200);
    assert.equal(
      await page.evaluate(() => document.documentElement.getAttribute('data-density')),
      'editorial',
    );
  });

  await runCase('Layout & Scroll route renders Region, Prose, sticky aside, and hash navigation links', async () => {
    await page.locator('header a', { hasText: /^Layout$/ }).click();
    await page.waitForTimeout(250);
    assert.equal(await page.locator('h1', { hasText: 'Scroll & Sticky Layout Stage' }).isVisible(), true);
    await page.locator('aside a', { hasText: 'Surface' }).first().click();
    await page.waitForTimeout(250);
    assert.equal(
      await page.evaluate(() => window.location.hash),
      '#components/surface',
      'Hash link must navigate cleanly to component fixture route',
    );
  });

  await runCase('Wave 2: <Field> automatically wires label htmlFor and description aria-describedby to Input', async () => {
    await page.goto(`${BASE_URL}/#components/field`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const wiring = await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('main input[value="Monolith Design System"]');
      const label = input?.id ? document.querySelector(`label[for="${input.id}"]`) : null;
      return {
        inputHasId: Boolean(input?.id),
        inputHasLabel: Boolean(label),
        inputHasDescribedBy: Boolean(input?.getAttribute('aria-describedby')),
      };
    });
    assert.equal(wiring.inputHasId, true);
    assert.equal(wiring.inputHasLabel, true);
    assert.equal(wiring.inputHasDescribedBy, true);
  });

  await runCase('Wave 2: Combobox shows all options on re-open, filters on typing, and selects via keyboard', async () => {
    await page.goto(`${BASE_URL}/#components/combobox`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);
    const combo = page.locator('input[role="combobox"]').first();
    await combo.click();
    await page.waitForTimeout(150);
    const initialCount = await page.locator('[role="listbox"] [role="option"]').count();
    assert.equal(initialCount, 3, 'Re-opening selected Combobox should show all 3 options');

    await combo.fill('Optical');
    await page.waitForTimeout(100);
    assert.equal(await page.locator('[role="listbox"] [role="option"]').count(), 1);

    await combo.press('Enter');
    await page.waitForTimeout(100);
    assert.equal(await combo.inputValue(), 'Optical Glass');
  });

  await runCase('Wave 2: Slider has accessible label and Switch toggles cleanly', async () => {
    await page.goto(`${BASE_URL}/#components/slider`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const sliderHasLabel = await page.evaluate(() => {
      const range = document.querySelector<HTMLInputElement>('main input[type="range"]');
      return Boolean(range?.getAttribute('aria-labelledby') || range?.getAttribute('aria-label'));
    });
    assert.equal(sliderHasLabel, true);

    await page.goto(`${BASE_URL}/#components/switch`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const switchEl = page.locator('main [role="switch"]').first();
    const before = await switchEl.getAttribute('aria-checked');
    await switchEl.click();
    const after = await switchEl.getAttribute('aria-checked');
    assert.notEqual(before, after);
  });

  await runCase('Wave 3: InputOTP supports single-char overwrite without clobbering next slot', async () => {
    await page.goto(`${BASE_URL}/#components/input-otp`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const slots = page.locator('[aria-label="Verification code"] input');
    assert.equal(await slots.count(), 6);
    await slots.nth(0).click();
    await slots.nth(0).press('9');
    await page.waitForTimeout(80);
    assert.equal(await slots.nth(0).inputValue(), '9');
    assert.equal(await slots.nth(1).inputValue(), '0');
  });

  await runCase('Wave 3: Calendar exposes gridcell role, full-date aria-label, and roving tabIndex across month navigation', async () => {
    await page.goto(`${BASE_URL}/#components/calendar`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const prevBtn = page.locator('button[aria-label="Previous month"]').first();
    await prevBtn.click();
    await page.waitForTimeout(100);
    const tabStopCount = await page.locator('table[role="grid"] button[tabindex="0"]').count();
    assert.equal(tabStopCount, 1, 'Calendar must always preserve exactly one roving tab stop');
    const firstLabel = await page
      .locator('table[role="grid"] td[role="gridcell"] button')
      .first()
      .getAttribute('aria-label');
    assert.ok(firstLabel && firstLabel.length >= 8, `Expected full-date aria-label, got "${firstLabel}"`);
  });

  await runCase('Wave 4: Menubar opens with MenubarLabel without runtime crash', async () => {
    await page.goto(`${BASE_URL}/#components/menubar`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    await page.locator('[role="menubar"] button', { hasText: /^File$/ }).click();
    await page.waitForTimeout(150);
    assert.equal(await page.locator('text=Workspace').first().isVisible(), true);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  });

  await runCase('Wave 4: Tabs switch panel content via keyboard ArrowRight navigation', async () => {
    await page.goto(`${BASE_URL}/#components/tabs`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const tab = page.locator('main [role="tab"]', { hasText: /^Overview$/ }).first();
    await tab.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(120);
    const geometryTab = page.locator('main [role="tab"]', { hasText: /^Geometry$/ }).first();
    assert.equal(await geometryTab.getAttribute('aria-selected'), 'true');
  });

  await runCase('Wave 1: ToggleGroup switches active pill indicator cleanly', async () => {
    await page.goto(`${BASE_URL}/#components/toggle`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const group = page.locator('main [data-slot="toggle-group"]').first();
    assert.equal(await group.locator('[data-slot="toggle-group-indicator"]').count(), 1);
    const buttons = group.locator('[data-slot="toggle"]');
    const count = await buttons.count();
    assert.ok(count >= 3, 'Expected at least 3 toggles inside ToggleGroup');
    const thirdBtn = buttons.nth(2);
    await thirdBtn.click();
    await page.waitForTimeout(120);
    assert.equal(await thirdBtn.getAttribute('aria-pressed'), 'true');
  });

  await runCase('Wave 2: Select opens popup, picks option, and RadioGroup supports roving ArrowDown', async () => {
    await page.goto(`${BASE_URL}/#components/select`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const trigger = page.locator('main [data-slot="select-trigger"]').first();
    await trigger.click();
    await page.waitForTimeout(160);
    assert.equal(await page.locator('[data-slot="select-content"]').isVisible(), true);
    await page.locator('[data-slot="select-content"] [role="option"]', { hasText: /Dense/ }).first().click();
    await page.waitForTimeout(150);
    assert.ok((await trigger.textContent())?.includes('Dense'));

    await page.goto(`${BASE_URL}/#components/radio-group`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const radios = page.locator('main [role="radiogroup"] [role="radio"]');
    assert.equal(await radios.count(), 2);
    await radios.nth(0).focus();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(100);
    assert.equal(await radios.nth(1).getAttribute('aria-checked'), 'true');
  });

  await runCase('Wave 3: DatePicker opens frosted Calendar popup and closes cleanly with Escape', async () => {
    await page.goto(`${BASE_URL}/#components/date-picker`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    await page.locator('main [data-slot="date-picker"] button').first().click();
    await page.waitForTimeout(160);
    const popup = page.locator('[data-slot="date-picker-content"]');
    assert.equal(await popup.isVisible(), true);
    assert.equal(await popup.locator('[role="grid"]').isVisible(), true);
    await page.keyboard.press('Escape');
    await popup.waitFor({ state: 'hidden', timeout: 1000 });
    assert.equal(await popup.isVisible(), false);
  });

  await runCase('Wave 4: FloatingNav morphs on scroll/compact, focuses menu overlay, and restores focus on Escape', async () => {
    await page.goto(`${BASE_URL}/#components/floating-nav`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const compactBtn = page.locator('main button', { hasText: /Preview Compact/ }).first();
    await compactBtn.click();
    await page.waitForTimeout(260);
    const demoNav = page.locator('main [data-slot="floating-nav"]').first();
    assert.equal(await demoNav.getAttribute('data-compact'), '');

    const hamburger = demoNav.locator('button[aria-label="Toggle navigation menu"]');
    assert.equal(await hamburger.getAttribute('tabindex'), '0');
    await hamburger.click();
    await page.waitForTimeout(180);

    const menu = page.locator('[data-slot="floating-nav-menu"]').first();
    assert.equal(await menu.isVisible(), true);
    const focusInsideMenu = await page.evaluate(() => {
      const m = document.querySelector('[data-slot="floating-nav-menu"]');
      return Boolean(m && document.activeElement && m.contains(document.activeElement));
    });
    assert.equal(focusInsideMenu, true, 'Opening FloatingNav menu must move initial focus inside the modal overlay');

    await page.keyboard.press('Escape');
    await page.waitForTimeout(420);
    assert.equal(await page.locator('[data-slot="floating-nav-menu"]').count(), 0);
    const focusedReturned = await page.evaluate(() =>
      document.activeElement?.getAttribute('aria-label') === 'Toggle navigation menu',
    );
    assert.equal(focusedReturned, true, 'Pressing Escape must restore focus to the hamburger trigger');
  });

  await runCase('Wave 5: Tooltip appears on hover and Dialog, Popover, Drawer, DropdownMenu, CommandPalette close cleanly', async () => {
    await page.goto(`${BASE_URL}/#components/tooltip`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    await page.locator('main [data-slot="tooltip-trigger"]').first().hover();
    await page.locator('[data-slot="tooltip-content"]').first().waitFor({ state: 'visible', timeout: 2000 });
    assert.equal(await page.locator('[data-slot="tooltip-content"]').first().isVisible(), true);

    const cases: Array<[string, RegExp, string]> = [
      ['#components/dialog', /^Open Dialog$/, '[data-slot="dialog-content"]'],
      ['#components/alert-dialog', /^Delete Workspace$/, '[data-slot="alert-dialog-content"]'],
      ['#components/popover', /^Open Popover$/, '[data-slot="popover-content"]'],
      ['#components/drawer', /^Open Drawer$/, '[data-slot="drawer-content"]'],
      ['#components/dropdown-menu', /^Actions$/, '[data-slot="dropdown-menu-content"]'],
      ['#components/command-palette', /Open Command Palette/, '[data-slot="command-palette"]'],
    ];
    for (const [hash, label, overlaySelector] of cases) {
      await page.goto(`${BASE_URL}/${hash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(180);
      await page.locator('main button', { hasText: label }).first().click();
      const overlay = page.locator(overlaySelector).first();
      await overlay.waitFor({ state: 'visible', timeout: 2000 });
      assert.equal(await overlay.isVisible(), true, `${hash} overlay (${overlaySelector}) must be visible after opening`);
      await page.keyboard.press('Escape');
      await overlay.waitFor({ state: 'hidden', timeout: 2000 });
      assert.equal(await overlay.isVisible(), false, `${hash} overlay (${overlaySelector}) must close after Escape`);
    }
    assert.equal(pageErrors.length, 0, `Unexpected page errors: ${pageErrors.join('; ')}`);
  });

  await runCase('Wave 6: DataTable sorts columns, TreeView roves arrows, Accordion toggles, and Toast renders', async () => {
    await page.goto(`${BASE_URL}/#components/data-table`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const sortBtn = page.locator('table th button', { hasText: 'Token' }).first();
    await sortBtn.click();
    const ariaSort = await page.locator('table th', { hasText: 'Token' }).first().getAttribute('aria-sort');
    assert.equal(ariaSort, 'ascending');

    await page.goto(`${BASE_URL}/#components/tree-view`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const tree = page.locator('main [role="tree"]').first();
    assert.equal(await tree.locator('[role="treeitem"][tabindex="0"]').count(), 1);
    const initialFocused = tree.locator('[role="treeitem"][tabindex="0"]').first();
    await initialFocused.focus();
    const beforeLabel = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    const beforeEl = await initialFocused.elementHandle();
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(80);
    assert.equal(await tree.locator('[role="treeitem"][tabindex="0"]').count(), 1);
    const moved = await page.evaluate(
      (prev) => Boolean(document.activeElement && document.activeElement !== prev && document.activeElement.getAttribute('role') === 'treeitem'),
      beforeEl,
    );
    await beforeEl?.dispose();
    const afterLabel = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
    assert.equal(
      moved,
      true,
      `ArrowDown in TreeView must move focus to another treeitem (before="${beforeLabel}", after="${afterLabel}")`,
    );

    await page.goto(`${BASE_URL}/#components/accordion`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    const secondTrigger = page.locator('main [data-slot="accordion-trigger"] button').nth(1);
    await secondTrigger.click();
    await page.waitForTimeout(180);
    assert.equal(await secondTrigger.getAttribute('aria-expanded'), 'true');

    await page.goto(`${BASE_URL}/#components/toast`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);
    await page.locator('main button', { hasText: 'Info Toast' }).click();
    await page.waitForTimeout(180);
    assert.equal(await page.locator('text=Tokens synchronized').isVisible(), true);
  });

  await runCase('Wave 1: a bento grid resolves its gap from its own inline size, not its parent', async () => {
    await page.goto(`${BASE_URL}/#components/bento-grid`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const measured = await page.evaluate(() => {
      const grid = document.querySelector<HTMLElement>('[data-slot="bento-grid"]');
      if (!grid) return null;
      const inner = grid.firstElementChild as HTMLElement | null;
      const width = grid.getBoundingClientRect().width;
      // What a *child* of a container this wide is supposed to read from `--grid-gap`. A container
      // that is also the grid used to resolve `100cqw` against its parent, so the two disagreed.
      const host = document.createElement('div');
      host.className = 'monolith-container';
      host.style.cssText = `width:${width}px;position:absolute;left:-9999px;display:block`;
      const probe = document.createElement('div');
      probe.style.cssText = 'display:grid;gap:var(--grid-gap)';
      host.appendChild(probe);
      document.body.appendChild(host);
      const expected = getComputedStyle(probe).columnGap;
      host.remove();
      return {
        width: Math.round(width),
        containerDisplay: getComputedStyle(grid).display,
        gap: inner ? getComputedStyle(inner).columnGap : 'missing',
        expected,
      };
    });
    assert.ok(measured, 'the bento grid must render');
    assert.notEqual(measured.containerDisplay, 'grid', 'the size-query owner is not the grid itself');
    assert.equal(
      measured.gap,
      measured.expected,
      `a ${measured.width}px bento grid must read the local gap (${measured.expected}), got ${measured.gap}`,
    );
  });

  await runCase('Wave 4: the sidebar collapses on its container, not the window', async () => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${BASE_URL}/#components/sidebar`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    const hostWidth = (width: string) =>
      page.evaluate((next) => {
        const host = document.querySelector('[data-testid="sidebar-host"]') as HTMLElement | null;
        if (!host) return null;
        host.style.width = next;
        host.style.flex = next ? `0 0 ${next}` : '';
        // The demo caps its width; lift the cap so the column really is the requested size.
        host.style.maxWidth = next ? 'none' : '';
        return host.style.width;
      }, width);

    const shape = () =>
      page.evaluate(() => ({
        rail: document.querySelectorAll('aside[data-slot="sidebar"]').length,
        trigger: document.querySelectorAll('[data-slot="sidebar-trigger"]').length,
      }));

    // A wide column keeps the rail even though the window is also wide.
    assert.equal(await hostWidth('900px'), '900px');
    await page.waitForTimeout(500);
    assert.deepEqual(await shape(), { rail: 1, trigger: 0 }, 'a 900 px column keeps the fixed rail');

    // The same window, a narrow column: the document scopes the collapse to the container.
    await hostWidth('500px');
    await page.waitForTimeout(500);
    assert.deepEqual(await shape(), { rail: 0, trigger: 1 }, 'a 500 px column yields to a trigger');

    // With no measured host to trust, a narrow window still collapses the rail.
    await hostWidth('');
    await page.setViewportSize({ width: 640, height: 900 });
    await page.waitForTimeout(600);
    assert.deepEqual(await shape(), { rail: 0, trigger: 1 }, 'below 12 M the window also collapses it');

    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await runCase('Wave 6: the live toast stack distinguishes events and merges repeats', async () => {
    await page.goto(`${BASE_URL}/#components/toast`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const info = page.getByRole('button', { name: 'Info Toast' });
    await info.click();
    await page.getByRole('button', { name: 'Success Toast' }).click();
    await page.waitForTimeout(300);
    // The document counts *visible* notifications; a root that is already leaving the stage is
    // still mounted, so visibility is the honest measure.
    const stacked = await page.evaluate(
      () => [...document.querySelectorAll<HTMLElement>('[data-slot="toast"]')].filter((el) => el.checkVisibility()).length,
    );
    assert.equal(stacked, 2, 'two distinct notifications must not coalesce');

    // The same message fired twice inside the coalesce window is one card, not two. A full reload
    // clears the stack the first half of this case filled; a hash-only navigation would not.
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await info.click();
    await page.waitForTimeout(60);
    await info.click();
    await page.waitForTimeout(300);
    const merged = await page.evaluate(
      () => [...document.querySelectorAll<HTMLElement>('[data-slot="toast"]')].filter((el) => el.checkVisibility()).length,
    );
    assert.equal(merged, 1, 'two identical notifications inside the window must merge');
  });

  await runCase('Zero uncaught runtime page errors across all interactions', async () => {
    assert.deepEqual(pageErrors, []);
  });

  const failed = results.filter((r) => !r.pass);
  console.log(`\nE2E TOTAL: ${results.length - failed.length}/${results.length} passed.`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  await harness.close();
}
