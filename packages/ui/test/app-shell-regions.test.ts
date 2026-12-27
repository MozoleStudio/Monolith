import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { mountHarness, type MountedHarness } from './helpers/mount-harness.ts';

/**
 * AppShell & Sidebar geometry: AppShell separates regions with uniform positive gaps so rounded
 * regions never create corner-triangle seams; Sidebar rounds all four corners and smoothly
 * transitions border-radius alongside width on collapse.
 */
const HARNESS = `
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AppShell,
  MonolithProvider,
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarItem,
  SidebarSection,
  SidebarToggle,
  Surface,
  Text,
} from './src/index.ts';

function App() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, width: 920 }}>
        <AppShell
          style={{ minHeight: 340 }}
          header={<Surface id="hdr" tier={2} padding="md" bordered><Text>Header</Text></Surface>}
          sidebar={
            <Sidebar
              drawerBelow={null}
              collapsed={collapsed}
              onCollapsedChange={setCollapsed}
              header={<SidebarHeader heading="Workspace"><SidebarToggle aria-label="Toggle" /></SidebarHeader>}
              footer={<SidebarFooter><SidebarItem label="Settings" /></SidebarFooter>}
            >
              <SidebarSection title="Core">
                <SidebarItem label="Overview" active />
                <SidebarItem label="Tokens" />
              </SidebarSection>
            </Sidebar>
          }
          aside={<Surface id="asd" tier={2} padding="md" bordered style={{ height: '100%' }}><Text>Aside</Text></Surface>}
          footer={<Surface id="ftr" tier={2} padding="md" bordered><Text>Footer</Text></Surface>}
        >
          <Surface id="mn" tier={2} padding="md" bordered style={{ height: '100%' }}><Text>Main</Text></Surface>
        </AppShell>
      </div>
    </MonolithProvider>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
`;

describe('AppShell region gaps and rounded Sidebar', () => {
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

  it('separates header, sidebar, main, aside, and footer by positive gaps without collisions', async () => {
    const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="sidebar"]');
      await page.waitForTimeout(250);
      const m = await page.evaluate(() => {
        const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
        const hdr = rect('#hdr');
        const sb = rect('[data-slot="sidebar"]');
        const mn = rect('#mn');
        const asd = rect('#asd');
        const ftr = rect('#ftr');
        const sbCs = getComputedStyle(document.querySelector('[data-slot="sidebar"]')!);
        return {
          gapHdrToSb: sb.top - hdr.bottom,
          gapHdrToMn: mn.top - hdr.bottom,
          gapSbToMn: mn.left - sb.right,
          gapMnToAsd: asd.left - mn.right,
          gapSbToFtr: ftr.top - sb.bottom,
          gapMnToFtr: ftr.top - mn.bottom,
          sbRadii: [
            parseFloat(sbCs.borderTopLeftRadius),
            parseFloat(sbCs.borderTopRightRadius),
            parseFloat(sbCs.borderBottomLeftRadius),
            parseFloat(sbCs.borderBottomRightRadius),
          ],
          sbBorders: [
            parseFloat(sbCs.borderTopWidth),
            parseFloat(sbCs.borderRightWidth),
            parseFloat(sbCs.borderBottomWidth),
            parseFloat(sbCs.borderLeftWidth),
          ],
        };
      });
      for (const [k, gap] of Object.entries({
        gapHdrToSb: m.gapHdrToSb,
        gapHdrToMn: m.gapHdrToMn,
        gapSbToMn: m.gapSbToMn,
        gapMnToAsd: m.gapMnToAsd,
        gapSbToFtr: m.gapSbToFtr,
        gapMnToFtr: m.gapMnToFtr,
      })) {
        assert.ok(gap >= 8, `${k} must keep positive gap, got ${gap}`);
      }
      for (const r of m.sbRadii) assert.ok(r >= 16, `all 4 Sidebar corners must round, got ${m.sbRadii}`);
      for (const b of m.sbBorders) assert.equal(b, 1, `all 4 Sidebar borders must be 1px, got ${m.sbBorders}`);
    } finally {
      await context.close();
    }
  });

  it('transitions Sidebar border-radius smoothly when collapsing', async () => {
    const context = await browser.newContext({ viewport: { width: 1100, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto(harness.baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('[data-slot="sidebar"]');
      await page.waitForTimeout(250);
      await page.waitForFunction(() => {
        const sb = document.querySelector<HTMLElement>('[data-slot="sidebar"]');
        return Boolean(sb) && sb!.getAnimations({ subtree: true }).length === 0;
      });
      await page.evaluate(
        () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      );
      await page.evaluate(() => {
        interface RadiusSample {
          tl: number;
          computed: number;
          model: number | null;
          durMs: number;
          curMs: number;
        }
        const sb = document.querySelector('[data-slot="sidebar"]') as HTMLElement;
        const samples: RadiusSample[] = [];
        const w = window as unknown as { __sbSamples: RadiusSample[]; __sbStop: boolean };
        w.__sbSamples = samples;
        w.__sbStop = false;
        const tick = () => {
          const cs = getComputedStyle(sb);
          let model: number | null = null;
          let durMs = 0;
          let curMs = 0;
          for (const anim of sb.getAnimations()) {
            if (typeof CSSTransition === 'undefined' || !(anim instanceof CSSTransition)) continue;
            if (anim.transitionProperty !== 'border-top-right-radius') continue;
            const eff = anim.effect as KeyframeEffect | null;
            if (!eff || eff.target !== sb) continue;
            const kfs = eff.getKeyframes() as unknown as Array<Record<string, unknown>>;
            const from = Number.parseFloat(String(kfs[0]?.borderTopRightRadius ?? ''));
            const to = Number.parseFloat(String(kfs[kfs.length - 1]?.borderTopRightRadius ?? ''));
            const timing = eff.getComputedTiming();
            if (!Number.isFinite(from) || !Number.isFinite(to) || typeof timing.progress !== 'number') continue;
            model = from + (to - from) * timing.progress;
            durMs = Number(timing.duration ?? 0);
            curMs = typeof anim.currentTime === 'number' ? anim.currentTime : 0;
          }
          samples.push({
            tl: typeof document.timeline.currentTime === 'number' ? document.timeline.currentTime : performance.now(),
            computed: Number.parseFloat(cs.borderTopRightRadius),
            model,
            durMs,
            curMs,
          });
          if (!w.__sbStop) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await page.locator('[data-slot="sidebar-toggle"]').click();
      await page.evaluate(() => {
        (window as unknown as { __sbClickedAt: number }).__sbClickedAt = performance.now();
      });
      await page.waitForFunction(() => {
        const sb = document.querySelector<HTMLElement>('[data-slot="sidebar"]');
        const w = window as unknown as { __sbSamples?: unknown[]; __sbClickedAt?: number };
        const samples = w.__sbSamples ?? [];
        const clickedAt = w.__sbClickedAt ?? 0;
        return (
          Boolean(sb) &&
          sb!.getAnimations({ subtree: true }).length === 0 &&
          samples.length > 10 &&
          performance.now() - clickedAt >= 500
        );
      });
      await page.waitForTimeout(100);
      const trace = await page.evaluate(() => {
        const w = window as unknown as {
          __sbSamples: Array<{ tl: number; computed: number; model: number | null; durMs: number; curMs: number }>;
          __sbStop: boolean;
        };
        w.__sbStop = true;
        const samples = w.__sbSamples;
        const start = samples[0]!.computed;
        const end = samples[samples.length - 1]!.computed;
        const EPS_PX = 0.02;
        const violations: string[] = [];
        for (let i = 1; i < samples.length; i++) {
          const s = samples[i]!;
          const p = samples[i - 1]!;
          const step = Math.abs(s.computed - p.computed);
          if (s.model !== null && Math.abs(s.computed - s.model) > EPS_PX) {
            violations.push(`sample ${i}: computed ${s.computed.toFixed(2)}px deviates from transition model ${s.model.toFixed(2)}px`);
          } else if (s.model === null && p.model === null && step > EPS_PX) {
            violations.push(`sample ${i}: corner moved ${step.toFixed(2)}px with no transition covering it`);
          } else if (s.model === null && p.model !== null && step > EPS_PX && p.durMs > 0 && p.curMs + Math.max(0, s.tl - p.tl) < p.durMs - 50) {
            violations.push(`sample ${i}: radius transition vanished before its end`);
          }
        }
        const eps = 0.05;
        const intermediates = samples.filter(
          (s) => s.computed > Math.min(start, end) + eps && s.computed < Math.max(start, end) - eps,
        ).length;
        const active = samples.find((s) => s.model !== null && s.durMs > 0);
        const startIdx = samples.findIndex((s) => Math.abs(s.computed - start) > eps || s.model !== null);
        let endIdx = samples.length - 1;
        while (endIdx > Math.max(startIdx, 0) && Math.abs(samples[endIdx]!.computed - end) <= eps) endIdx--;
        let maxGapTl = 0;
        if (startIdx >= 0 && endIdx >= startIdx) {
          for (let i = Math.max(1, startIdx); i <= endIdx; i++) {
            maxGapTl = Math.max(maxGapTl, Math.max(0, samples[i]!.tl - samples[i - 1]!.tl));
          }
        }
        const durationMs = active?.durMs ?? 0;
        if (Math.abs(end - start) > 2) {
          if (intermediates < 3) violations.push(`only ${intermediates} samples inside the transit`);
          if (!(durationMs > 0) || maxGapTl > durationMs * 0.6) {
            violations.push(`sampling gap ${maxGapTl.toFixed(1)}ms exceeds 60% of ${durationMs}ms transition`);
          }
        }
        return {
          start,
          end,
          total: Math.abs(end - start),
          distinct: new Set(samples.map((x) => x.computed.toFixed(1))).size,
          violations,
        };
      });
      assert.ok(trace.total > 5, `radius must adapt on collapse (${trace.start} -> ${trace.end})`);
      assert.deepEqual(trace.violations, [], `Sidebar radius transition violations: ${trace.violations.join('; ')}`);
      assert.ok(trace.distinct >= 3, `radius must glide through intermediate values (${trace.distinct})`);
    } finally {
      await page.evaluate(() => {
        (window as unknown as { __sbStop?: boolean }).__sbStop = true;
      }).catch(() => {});
      await context.close();
    }
  });
});
