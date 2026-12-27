import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import { compileTestHarnessJs, readTestCss } from './helpers/shared-runtime.ts';

const HARNESS_TSX = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bdi,
  MonolithProvider,
  Progress,
  Slider,
  Sparkline,
  Stat,
  Text,
  Timeline,
} from './src/index.ts';

function Stage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 24, width: 520, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Text id="txt-suffix">{'-1.24M / +42k / 12ms'}</Text>
        <Text id="txt-num">{-1234.56}</Text>
        <Text id="txt-nbsp">{'1\\u00A0234,56'}</Text>
        <Text id="txt-mixed">{'1 234 مستخدم'}</Text>
        <Text id="txt-frag">
          <>
            <span data-custom="keep">React</span> {'-12.4%'}
          </>
        </Text>
        <Text id="txt-bdi">
          <Bdi>+5,2%</Bdi>
        </Text>
        <Text id="txt-prose">{'استخدام React 19 و TypeScript'}</Text>

        <div id="stat-str">
          <Stat
            label="الإيرادات -1.24M"
            value="1 234,56"
            delta="+5,2%"
            description="مقارنة بـ -12.4% في 12ms"
          />
        </div>
        <div id="stat-num">
          <Stat label="صافي" value={-1234.56} delta="-12.4%" />
        </div>
        <div id="stat-nbsp">
          <Stat label="إجمالي" value={'1\\u00A0234,56'} />
        </div>
        <div id="stat-mixed">
          <Stat label="النشطون" value="1 234 مستخدم" delta="+42k" />
        </div>
        <div id="stat-bdi">
          <Stat label="نسبة" value={<Bdi>+5,2%</Bdi>} />
        </div>

        <div id="prog-wrap">
          <Progress label="التقدم 75%" value={75} showValue />
        </div>

        <div id="slider-range">
          <Slider label="النطاق" defaultValue={[20, 80]} min={0} max={100} showValue />
        </div>
        <div id="slider-neg">
          <Slider
            label="التغير"
            defaultValue={[-12, 80]}
            min={-50}
            max={100}
            showValue
            formatValue={(vals) => \`\${vals[0]}% – \${vals[1]}%\`}
          />
        </div>

        <div id="tl-wrap">
          <Timeline
            items={[
              { id: 't1', title: 'نشر الإصدار', timestamp: '14:30:05' },
              { id: 't2', title: 'تحديث النظام', timestamp: '2026-05-12' },
            ]}
          />
        </div>

        <div id="spark-str">
          <Sparkline label="المبيعات" data={[10, 14, 12, 18]} value="-1.24M" />
        </div>
        <div id="spark-num">
          <Sparkline label="الرصيد" data={[10, 8, 6, 4]} value={-1234.56} />
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Stage />);
`;

describe('Numeric and technical bidi isolation', () => {
  let browser: Browser;
  let server: Server;
  let baseUrl: string;

  before(async () => {
    const [{ code: bundle, isModule }, css] = await Promise.all([
      compileTestHarnessJs(HARNESS_TSX, { sourcefile: 'bidi-numeric-isolation-harness.tsx' }),
      Promise.resolve(readTestCss()),
    ]);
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
      const dir = url.searchParams.get('dir') === 'ltr' ? 'ltr' : 'rtl';
      const lang = dir === 'ltr' ? 'en' : 'ar';
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        `<!doctype html><html dir="${dir}" lang="${lang}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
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

  it('RTL-02: Text isolates compact suffixes, numbers, NBSP groups, and Fragment children while preserving <Bdi> and custom ReactNodes', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await ctx.newPage();
    try {
      await page.goto(`${baseUrl}/?dir=rtl`, { waitUntil: 'load' });
      await page.waitForSelector('#txt-suffix');
      await page.evaluate(() => document.fonts.ready);

      const report = await page.evaluate(() => {
        const readCharRects = (bdi: Element) => {
          const textNode = bdi.firstChild;
          if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return [];
          const text = textNode.textContent ?? '';
          const xs: Array<{ ch: string; left: number }> = [];
          for (let i = 0; i < text.length; i++) {
            const range = document.createRange();
            range.setStart(textNode, i);
            range.setEnd(textNode, i + 1);
            xs.push({ ch: text[i]!, left: range.getBoundingClientRect().left });
          }
          return xs;
        };

        const suffixBdis = [...document.querySelectorAll('#txt-suffix bdi')].map((b) => ({
          text: b.textContent,
          dir: b.getAttribute('dir'),
          bidi: getComputedStyle(b).unicodeBidi,
          chars: readCharRects(b),
        }));

        const numEl = document.getElementById('txt-num')!;
        const numBdi = numEl.querySelector('bdi');

        const nbspEl = document.getElementById('txt-nbsp')!;
        const nbspBdi = nbspEl.querySelector('bdi');

        const mixedEl = document.getElementById('txt-mixed')!;
        const mixedBdi = mixedEl.querySelector('bdi')!;
        const mixedTextNode = [...mixedEl.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').includes('مستخدم'));
        let arabicRight = -1;
        if (mixedTextNode) {
          const r = document.createRange();
          r.selectNodeContents(mixedTextNode);
          arabicRight = r.getBoundingClientRect().right;
        }

        const fragEl = document.getElementById('txt-frag')!;
        const customSpan = fragEl.querySelector('span[data-custom="keep"]');
        const fragBdis = [...fragEl.querySelectorAll('bdi')].map((b) => b.textContent);

        const bdiEl = document.getElementById('txt-bdi')!;
        const proseEl = document.getElementById('txt-prose')!;

        return {
          suffixBdis,
          numBdiText: numBdi?.textContent ?? null,
          numChars: numBdi ? readCharRects(numBdi) : [],
          nbspBdiText: nbspBdi?.textContent ?? null,
          nbspChars: nbspBdi ? readCharRects(nbspBdi) : [],
          mixedBdiText: mixedBdi?.textContent ?? null,
          mixedChars: mixedBdi ? readCharRects(mixedBdi) : [],
          mixedBdiLeft: mixedBdi?.getBoundingClientRect().left ?? -1,
          arabicRight,
          customSpanText: customSpan?.textContent ?? null,
          customSpanBdiCount: customSpan?.querySelectorAll('bdi').length ?? -1,
          fragBdis,
          alreadyBdiCount: bdiEl.querySelectorAll('bdi').length,
          proseBdis: [...proseEl.querySelectorAll('bdi')].map((b) => b.textContent),
        };
      });

      assert.deepEqual(
        report.suffixBdis.map((b) => b.text),
        ['-1.24M', '+42k', '12ms'],
      );
      for (const b of report.suffixBdis) {
        assert.equal(b.dir, 'ltr');
        assert.equal(b.bidi, 'isolate');
        for (let i = 1; i < b.chars.length; i++) {
          assert.ok(
            b.chars[i - 1]!.left < b.chars[i]!.left,
            `${b.text}: char "${b.chars[i - 1]!.ch}" (${b.chars[i - 1]!.left}) must precede "${b.chars[i]!.ch}" (${b.chars[i]!.left}) left-to-right`,
          );
        }
      }

      assert.equal(report.numBdiText, '-1234.56');
      for (let i = 1; i < report.numChars.length; i++) {
        assert.ok(report.numChars[i - 1]!.left < report.numChars[i]!.left, 'numeric Text child must flow physically LTR');
      }

      assert.equal(report.nbspBdiText, '1\u00A0234,56');
      assert.ok(report.nbspChars[0]!.left < report.nbspChars[report.nbspChars.length - 1]!.left);

      assert.equal(report.mixedBdiText, '1 234');
      assert.ok(report.mixedChars[0]!.left < report.mixedChars[report.mixedChars.length - 1]!.left, '1 234 must flow LTR');
      assert.ok(report.arabicRight <= report.mixedBdiLeft + 1, 'Arabic word after 1 234 must sit to its left in RTL flow');

      assert.equal(report.customSpanText, 'React');
      assert.equal(report.customSpanBdiCount, 0, 'custom ReactNode inside Fragment must remain untouched');
      assert.deepEqual(report.fragBdis, ['-12.4%']);
      assert.equal(report.alreadyBdiCount, 1, 'pre-wrapped <Bdi> must not double-wrap');
      assert.deepEqual(report.proseBdis, ['19'], 'Arabic+Latin mixed prose isolates only numeral token without wrapping React/TypeScript');
    } finally {
      await ctx.close();
    }
  });

  it('RTL-02: Stat, Progress, Slider, Timeline, and Sparkline keep numeric/metric/timestamp runs visually LTR under RTL and LTR', async () => {
    for (const dir of ['rtl', 'ltr'] as const) {
      const ctx = await browser.newContext({ viewport: { width: 1024, height: 900 } });
      const page = await ctx.newPage();
      try {
        await page.goto(`${baseUrl}/?dir=${dir}`, { waitUntil: 'load' });
        await page.waitForSelector('#stat-str');
        await page.evaluate(() => document.fonts.ready);

        const checks = await page.evaluate(() => {
          const isStrictlyLtr = (bdi: Element | null) => {
            if (!bdi || bdi.getAttribute('dir') !== 'ltr') return { ok: false, reason: 'missing <bdi dir="ltr">' };
            if (getComputedStyle(bdi).unicodeBidi !== 'isolate') return { ok: false, reason: 'unicode-bidi !== isolate' };
            const node = bdi.firstChild;
            if (!node || node.nodeType !== Node.TEXT_NODE) return { ok: false, reason: 'no text node child' };
            const txt = node.textContent ?? '';
            const xs: number[] = [];
            for (let i = 0; i < txt.length; i++) {
              const ch = txt[i]!;
              if (/\s/.test(ch)) continue;
              const r = document.createRange();
              r.setStart(node, i);
              r.setEnd(node, i + 1);
              xs.push(r.getBoundingClientRect().left);
            }
            for (let i = 1; i < xs.length; i++) {
              if (!(xs[i - 1]! < xs[i]!)) {
                return { ok: false, reason: `visual reversal in "${txt}" at index ${i}: ${xs[i - 1]} >= ${xs[i]}` };
              }
            }
            return { ok: true, text: txt, reason: '' };
          };

          const checkAllIn = (sel: string) => {
            const root = document.querySelector(sel)!;
            const bdis = [...root.querySelectorAll('bdi')];
            return {
              count: bdis.length,
              texts: bdis.map((b) => b.textContent),
              results: bdis.map((b) => isStrictlyLtr(b)),
            };
          };

          return {
            statStr: checkAllIn('#stat-str'),
            statNum: checkAllIn('#stat-num'),
            statNbsp: checkAllIn('#stat-nbsp'),
            statMixed: checkAllIn('#stat-mixed'),
            statBdi: checkAllIn('#stat-bdi'),
            prog: checkAllIn('#prog-wrap'),
            sliderRange: checkAllIn('#slider-range'),
            sliderNeg: checkAllIn('#slider-neg'),
            tl: checkAllIn('#tl-wrap time'),
            sparkStr: checkAllIn('#spark-str'),
            sparkNum: checkAllIn('#spark-num'),
          };
        });

        assert.deepEqual(checks.statStr.texts, ['-1.24M', '1 234,56', '+5,2%', '-12.4%', '12ms']);
        assert.deepEqual(checks.statNum.texts, ['-1234.56', '-12.4%']);
        assert.deepEqual(checks.statNbsp.texts, ['1\u00A0234,56']);
        assert.deepEqual(checks.statMixed.texts, ['1 234', '+42k']);
        assert.equal(checks.statBdi.count, 1, `${dir} Stat pre-wrapped <Bdi> must not double-wrap`);
        assert.deepEqual(checks.statBdi.texts, ['+5,2%']);

        assert.equal(checks.prog.texts.length, 2, `${dir} Progress label + value must isolate both percentage runs`);
        assert.equal(checks.prog.texts[0], '75%');
        assert.match(checks.prog.texts[1] ?? '', /^(?:%75|75\s?%)$/);
        assert.deepEqual(checks.sliderRange.texts, ['20 – 80']);
        assert.deepEqual(checks.sliderNeg.texts, ['-12% – 80%']);
        assert.deepEqual(checks.sparkStr.texts, ['-1.24M']);
        assert.deepEqual(checks.sparkNum.texts, ['-1234.56']);

        // Verify Timeline <time> elements separately
        const tlReport = await page.evaluate(() => {
          const times = [...document.querySelectorAll('#tl-wrap time')];
          return times.map((t) => {
            const bdi = t.querySelector('bdi');
            if (!bdi) return { ok: false, text: t.textContent, reason: 'missing <bdi>' };
            const node = bdi.firstChild!;
            const txt = node.textContent ?? '';
            const xs: number[] = [];
            for (let i = 0; i < txt.length; i++) {
              const r = document.createRange();
              r.setStart(node, i);
              r.setEnd(node, i + 1);
              xs.push(r.getBoundingClientRect().left);
            }
            const mono = xs.every((x, idx) => idx === 0 || xs[idx - 1]! < x);
            return { ok: mono, text: bdi.textContent, dir: bdi.getAttribute('dir'), reason: mono ? '' : 'non-monotonic' };
          });
        });
        assert.deepEqual(tlReport.map((t) => t.text), ['14:30:05', '2026-05-12']);
        for (const t of tlReport) {
          assert.equal(t.ok, true, `${dir} Timeline timestamp ${t.text} failed: ${t.reason}`);
          assert.equal(t.dir, 'ltr');
        }

        for (const [name, group] of Object.entries(checks)) {
          if (name === 'tl') continue;
          for (const res of group.results) {
            assert.equal(res.ok, true, `${dir} ${name}: ${res.reason}`);
          }
        }
      } finally {
        await ctx.close();
      }
    }
  });
});
