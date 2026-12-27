import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
import { CONTROL_HEIGHTS, cornerRadius } from '@mozole/monolith-core';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  BentoGrid,
  BentoItem,
  Button,
  Card,
  CardBody,
  MonolithProvider,
  Region,
  Sparkline,
  Stack,
  Stat,
  Text,
} from './src/index.ts';

function ContentResilienceStage() {
  const params = new URLSearchParams(window.location.search);
  const density = (params.get('density') === 'dense' ? 'dense' : 'editorial') as 'editorial' | 'dense';

  return (
    <MonolithProvider theme="dark" density={density}>
      <Region paddingBlock="block">
        <Stack level={3}>
          <Card>
            <CardBody>
              <Stack level={2}>
                <Text id="turkish-prose">
                  Uluslararasılaştırma, erişilebilirlik ve eşmerkezli köşe sürekliliği gereksinimlerinin doğrulanması
                </Text>
                <Text id="unbroken-url" mono>
                  https://monolith.mozole.studio/v0.1/documentation/internationalization/very-long-unbroken-segment-identifier-2026-alpha
                </Text>
                <Text id="arabic-prose" dir="rtl" lang="ar">
                  التحقق من مرونة التخطيط للغات ذات التوسع النصي الطويل بدون تجاوز أفقي في الشاشات الضيقة
                </Text>
              </Stack>
            </CardBody>
          </Card>

          <BentoGrid maxColumns={2}>
            <BentoItem>
              <Stat
                label="Yıllık Toplam Dağıtım Hacmi ve Doğrulama Kapasitesi"
                value="₺14.892.340,75"
                delta="+128,4% yıllık artış"
                trend="up"
                description="https://telemetry.mozole.studio/clusters/eu-central-1/production-capacity-report-2026"
              />
            </BentoItem>
            <BentoItem>
              <Card>
                <CardBody>
                  <Sparkline
                    data={[18, 24, 21, 35, 48, 52, 64]}
                    label="Anlık istek hacmi"
                    value="142.850 istek/sn (+18,4% artış)"
                  />
                </CardBody>
              </Card>
            </BentoItem>
          </BentoGrid>

          <div id="narrow-button-host" style={{ width: '200px', maxWidth: '100%' }}>
            <Button id="long-action-btn" variant="primary" size="md">
              Üretim Kümesi Dağıtım Yapılandırmasını Şimdi Doğrula ve Yayınla
            </Button>
          </div>

          <div id="short-buttons-host" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <Button id="short-btn-sm" size="sm" variant="secondary">Save</Button>
            <Button id="short-btn-md" size="md" variant="primary">Publish</Button>
            <Button id="short-btn-lg" size="lg" variant="secondary">Continue</Button>
          </div>
        </Stack>
      </Region>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<ContentResilienceStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'content-resilience-harness.tsx',
    },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    write: false,
    alias: { '@mozole/monolith-core': coreSrcEntry },
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
  });
  return result.outputFiles[0]!.text;
}

describe('Phase 4 — Long content reflow resilience and wrapping Button with live corner radius', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const bundle = await compileHarness();
    const css = readFileSync(distCssPath, 'utf8');

    server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      if (url.pathname === '/styles.css') {
        res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
        res.end(css);
        return;
      }
      if (url.pathname === '/app.js') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
        res.end(bundle);
        return;
      }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        '<!doctype html><html><head><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>',
      );
    });

    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const addr = server.address();
    assert.ok(addr && typeof addr !== 'string');
    baseUrl = `http://127.0.0.1:${addr.port}`;
    browser = await acquireBrowser();
  });

  after(async () => {
    await browser?.close();
    await new Promise<void>((r) => server?.close(() => r()));
  });

  it('[INTL-04] prevents horizontal overflow at 320/360/768px with long Turkish/Arabic text and unbroken URLs, wraps long Button labels with live radius parity, and preserves single-line Button heights', async () => {
    const violations: string[] = [];

    for (const density of ['editorial', 'dense'] as const) {
      for (const vw of [320, 360, 768] as const) {
        const context = await browser.newContext({ viewport: { width: vw, height: 1200 } });
        const page = await context.newPage();
        try {
          await page.goto(`${baseUrl}/?density=${density}`, { waitUntil: 'load' });
          await page.waitForSelector('#long-action-btn', { state: 'visible' });
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

          const metrics = await page.evaluate(() => {
            const docOverflow = document.documentElement.scrollWidth - window.innerWidth;

            const longBtn = document.getElementById('long-action-btn')!;
            const longRect = longBtn.getBoundingClientRect();
            const longInlineR = parseFloat(longBtn.style.getPropertyValue('--r'));
            const longSpans = [...longBtn.querySelectorAll<HTMLElement>('span')];
            const anyEllipsis =
              getComputedStyle(longBtn).textOverflow === 'ellipsis' ||
              longSpans.some((s) => getComputedStyle(s).textOverflow === 'ellipsis');
            const anyHorizontalClip =
              longBtn.scrollWidth > longBtn.clientWidth + 1.5 ||
              longSpans.some((s) => s.scrollWidth > s.clientWidth + 1.5);

            // Check vertical breathing inside wrapped button
            const range = document.createRange();
            range.selectNodeContents(longBtn);
            const textRect = range.getBoundingClientRect();
            const topGap = textRect.top - longRect.top;
            const bottomGap = longRect.bottom - textRect.bottom;

            const shortSizes = (['sm', 'md', 'lg'] as const).map((sz) => {
              const el = document.getElementById(`short-btn-${sz}`)!;
              const r = el.getBoundingClientRect();
              return {
                size: sz,
                width: r.width,
                height: r.height,
                inlineR: parseFloat(el.style.getPropertyValue('--r')),
              };
            });

            const statEl = document.querySelector<HTMLElement>('[data-slot="stat"]')!;
            const statOverflow = statEl.scrollWidth > statEl.clientWidth + 1.5;

            const sparkEl = document.querySelector<HTMLElement>('[data-slot="sparkline"]')!;
            const sparkOverflow = sparkEl.scrollWidth > sparkEl.clientWidth + 1.5;

            return {
              docOverflow,
              longBtn: {
                width: longRect.width,
                height: longRect.height,
                inlineR: longInlineR,
                anyEllipsis,
                anyHorizontalClip,
                topGap,
                bottomGap,
              },
              shortSizes,
              statOverflow,
              sparkOverflow,
            };
          });

          const tag = `${density}@${vw}px`;
          if (metrics.docOverflow > 1) {
            violations.push(`${tag}: document horizontal overflow by ${metrics.docOverflow.toFixed(1)}px`);
          }
          if (metrics.statOverflow) {
            violations.push(`${tag}: Stat overflows its own box horizontally`);
          }
          if (metrics.sparkOverflow) {
            violations.push(`${tag}: Sparkline overflows its own box horizontally`);
          }

          // Long button must wrap cleanly without ellipsis or clipping
          const baseMdHeight = CONTROL_HEIGHTS[density].md;
          if (metrics.longBtn.anyEllipsis) {
            violations.push(`${tag}: long Button uses text-overflow: ellipsis instead of wrapping`);
          }
          if (metrics.longBtn.anyHorizontalClip) {
            violations.push(`${tag}: long Button clips text horizontally`);
          }
          if (metrics.longBtn.height <= baseMdHeight + 6) {
            violations.push(
              `${tag}: long Button did not grow vertically to wrap (height=${metrics.longBtn.height.toFixed(1)}px vs single-line ${baseMdHeight}px)`,
            );
          }
          if (metrics.longBtn.topGap < 3 || metrics.longBtn.bottomGap < 3) {
            violations.push(
              `${tag}: wrapped Button lacks vertical interior padding (topGap=${metrics.longBtn.topGap.toFixed(1)}px, bottomGap=${metrics.longBtn.bottomGap.toFixed(1)}px)`,
            );
          }

          // Live radius parity on wrapped button: --r must match R(min(w, h)) for the live wrapped box
          const expectedWrappedR = cornerRadius(
            Math.min(metrics.longBtn.width, metrics.longBtn.height),
            0,
            density,
          );
          if (Math.abs(metrics.longBtn.inlineR - expectedWrappedR) > 1.5) {
            violations.push(
              `${tag}: wrapped Button --r=${metrics.longBtn.inlineR.toFixed(2)}px drifted from live R(${Math.round(Math.min(metrics.longBtn.width, metrics.longBtn.height))})=${expectedWrappedR.toFixed(2)}px`,
            );
          }

          // Short single-line buttons must keep exact CONTROL_HEIGHTS and standalone radius parity
          for (const s of metrics.shortSizes) {
            const expectedH = CONTROL_HEIGHTS[density][s.size];
            if (Math.abs(s.height - expectedH) > 0.6) {
              violations.push(
                `${tag}: single-line Button size="${s.size}" height=${s.height.toFixed(2)}px != ${expectedH}px`,
              );
            }
            const expectedR = cornerRadius(Math.min(s.width, s.height), 0, density);
            if (!Number.isFinite(s.inlineR) || Math.abs(s.inlineR - expectedR) > 1.5) {
              violations.push(
                `${tag}: single-line Button size="${s.size}" --r=${s.inlineR}px drifted from R(${Math.round(Math.min(s.width, s.height))})=${expectedR.toFixed(2)}px`,
              );
            }
          }
        } finally {
          await context.close();
        }
      }
    }

    assert.deepEqual(violations, [], `Content resilience & Button wrapping violations:\n${violations.join('\n')}`);
  });
});
