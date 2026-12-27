import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * Toast placement & width: ToastItem must fill ToastViewport's right/left edge (no ch-unit
 * shrinkage from text-sm/text-xs) and stay clear of the viewport edge while aligned past the
 * trailing edge of split FloatingNav.
 */
const HARNESS = `
import { createRoot } from 'react-dom/client';
import { Badge, Button, FloatingNav, FloatingNavLink, MonolithProvider, Text, ToastProvider, useToast } from './src/index.ts';

const density = (new URLSearchParams(location.search).get('density') ?? 'editorial') as 'editorial' | 'dense';

function Body() {
  const toast = useToast();
  return (
    <div style={{ padding: 48 }}>
      <Button
        id="fire-toast"
        onClick={() =>
          toast.add({
            title: 'Preferences synced',
            description: 'Editorial density and dark surface polarity saved across portal scopes.',
            type: 'success',
          })
        }
      >
        Fire
      </Button>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <MonolithProvider theme="dark" density={density}>
    <ToastProvider placement="bottom-right">
      <FloatingNav
        layout="split"
        sticky
        glass
        navAriaLabel="Nav"
        brand={<Text as="strong">Monolith</Text>}
        links={
          <>
            <FloatingNavLink href="#a">Surfaces</FloatingNavLink>
            <FloatingNavLink href="#b">Forms</FloatingNavLink>
          </>
        }
        actions={<Badge variant="accent">Live</Badge>}
      />
      <Body />
    </ToastProvider>
  </MonolithProvider>,
);
`;

describe('Toast placement and alignment', () => {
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

  for (const density of ['editorial', 'dense'] as const) {
    it(`aligns flush to the right viewport inset and sits past the topbar edge in ${density}`, async () => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await context.newPage();
      try {
        await page.goto(`${harness.baseUrl}/?density=${density}`, { waitUntil: 'load' });
        await page.locator('#fire-toast').click();
        await page.waitForSelector('[data-slot="toast"]');
        await page.waitForTimeout(250);
        const r = await page.evaluate(() => {
          const nav = document.querySelector('[data-slot="floating-nav"]') as HTMLElement;
          const islands = [...nav.children].map((c) => c.getBoundingClientRect());
          const navRight = islands[islands.length - 1]!.right;
          const vp = document.querySelector('[data-slot="toast-viewport"]')!.getBoundingClientRect();
          const toast = document.querySelector('[data-slot="toast"]')!.getBoundingClientRect();
          return {
            vw: window.innerWidth,
            navRight,
            vpRight: vp.right,
            toastRight: toast.right,
            vpWidth: vp.width,
            toastWidth: toast.width,
          };
        });
        assert.ok(
          Math.abs(r.vpRight - r.toastRight) < 1,
          `toast right (${r.toastRight}) must align with viewport right (${r.vpRight})`,
        );
        assert.ok(
          Math.abs(r.vpWidth - r.toastWidth) < 1,
          `toast width (${r.toastWidth}) must fill viewport (${r.vpWidth}) without ch shrinkage`,
        );
        assert.ok(
          r.toastRight > r.navRight,
          `toast right (${r.toastRight}) must sit slightly right of topbar right (${r.navRight})`,
        );
        assert.ok(
          r.vw - r.toastRight >= 12,
          `toast edge gap (${r.vw - r.toastRight}px) must stay clear of the page scrollbar`,
        );
      } finally {
        await context.close();
      }
    });
  }
});
