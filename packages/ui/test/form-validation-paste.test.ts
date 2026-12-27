import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Browser } from 'playwright';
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
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  InputOTP,
  MonolithProvider,
  NumberField,
} from './src/index.ts';

function FormValidationStage() {
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [project, setProject] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const emailInvalid = (emailTouched || submitted) && !email.includes('@');
  const projectInvalid = submitted && project.trim().length < 3;

  const [numVal, setNumVal] = useState<number | null>(null);
  const [signedVal, setSignedVal] = useState<number | null>(null);
  const [otpVal, setOtpVal] = useState('');
  const [otpCompleted, setOtpCompleted] = useState('');

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
  };

  return (
    <MonolithProvider theme="dark" density="editorial">
      <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 28, maxWidth: 460 }}>
        <form id="demo-form" noValidate onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {submitted && (emailInvalid || projectInvalid) && (
            <div id="form-summary" role="alert">
              Fix the highlighted fields before continuing.
            </div>
          )}

          <Field id="email-field" invalid={emailInvalid}>
            <FieldLabel>Work Email</FieldLabel>
            <Input
              id="email-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
            />
            <FieldDescription>Used for release notifications.</FieldDescription>
            <FieldError>Enter a valid email address with an @ symbol.</FieldError>
          </Field>

          <Field id="project-field" invalid={projectInvalid}>
            <FieldLabel>Project Name</FieldLabel>
            <Input
              id="project-input"
              value={project}
              onChange={(e) => setProject(e.target.value)}
            />
            <FieldDescription>At least 3 characters.</FieldDescription>
            <FieldError>Project name must be at least 3 characters.</FieldError>
          </Field>

          <Field id="suppressed-field" invalid>
            <FieldLabel>Explicit Match False</FieldLabel>
            <Input id="suppressed-input" defaultValue="abc" />
            <FieldError match={false}>Should stay hidden when match is false.</FieldError>
          </Field>

          <Field id="explicit-match-field">
            <FieldLabel>Explicit Match True</FieldLabel>
            <Input id="explicit-match-input" defaultValue="xyz" />
            <FieldError match={true}>Forced explicit match error.</FieldError>
          </Field>

          <Button id="submit-btn" type="submit">Save Settings</Button>
        </form>

        <div id="paste-section" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div id="num-int-host">
            <NumberField
              inputAriaLabel="Integer quantity"
              value={numVal}
              onValueChange={(next) => setNumVal(next)}
            />
            <output id="num-int-out">{numVal === null ? 'null' : String(numVal)}</output>
          </div>

          <div id="num-signed-host">
            <NumberField
              inputAriaLabel="Signed decimal"
              value={signedVal}
              onValueChange={(next) => setSignedVal(next)}
            />
            <output id="num-signed-out">{signedVal === null ? 'null' : String(signedVal)}</output>
          </div>

          <div id="otp-host">
            <InputOTP
              length={6}
              value={otpVal}
              onChange={setOtpVal}
              onComplete={setOtpCompleted}
              aria-label="Security code"
            />
            <output id="otp-out">{otpVal}</output>
            <output id="otp-complete-out">{otpCompleted}</output>
          </div>
        </div>
      </div>
    </MonolithProvider>
  );
}

createRoot(document.getElementById('root')!).render(<FormValidationStage />);
`;

async function compileHarness(): Promise<string> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const result = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'form-validation-paste-harness.tsx',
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

describe('Phase 2 — Controlled FieldError rendering, validation timing, and forgiving paste', () => {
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

  it('[FORM-04] renders FieldError on controlled <Field invalid> at blur/submit, clears within <=100ms on recovery, preserves user draft, and honors explicit match overrides', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#email-input', { state: 'visible' });

      // Explicit match overrides
      assert.equal(
        await page.locator('#suppressed-field [data-slot="field-error"]').count(),
        0,
        'Explicit FieldError match={false} must suppress rendering even when Field is invalid',
      );
      assert.equal(
        await page.locator('#explicit-match-field [data-slot="field-error"]').isVisible(),
        true,
        'Explicit FieldError match={true} must keep working on valid Field',
      );

      // 1. Pristine typing: no premature error mid-keystroke
      const emailInput = page.locator('#email-input');
      await emailInput.fill('alper');
      assert.equal(
        await page.locator('#email-field [data-slot="field-error"]').count(),
        0,
        'Pristine typing must not render FieldError prematurely before blur/submit',
      );

      // 2. Blur triggers controlled <Field invalid> -> FieldError renders visibly & binds aria-describedby
      await emailInput.blur();
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const emailErr = page.locator('#email-field [data-slot="field-error"]');
      assert.equal(
        await emailErr.isVisible(),
        true,
        'Controlled <Field invalid> must render [data-slot="field-error"] visibly on blur',
      );
      assert.match(await emailErr.textContent() ?? '', /valid email/i);

      const wiring = await page.evaluate(() => {
        const input = document.getElementById('email-input')!;
        const desc = document.querySelector('#email-field [data-slot="field-description"]')!;
        const err = document.querySelector('#email-field [data-slot="field-error"]')!;
        const describedIds = (input.getAttribute('aria-describedby') ?? '').trim().split(/\s+/).filter(Boolean);
        return {
          ariaInvalid: input.getAttribute('aria-invalid'),
          descId: desc.id,
          errId: err.id,
          describedIds,
          errRole: err.getAttribute('role'),
          errLive: err.getAttribute('aria-live'),
        };
      });
      assert.equal(wiring.ariaInvalid, 'true');
      assert.ok(wiring.descId && wiring.describedIds.includes(wiring.descId), 'aria-describedby must include FieldDescription id');
      assert.ok(wiring.errId && wiring.describedIds.includes(wiring.errId), 'aria-describedby must include FieldError id');
      assert.ok(
        wiring.errRole === 'alert' || wiring.errLive === 'polite' || wiring.errLive === 'assertive',
        `FieldError must announce live (got role=${wiring.errRole}, aria-live=${wiring.errLive})`,
      );

      // 3. Recovery clears error live within <= 100ms (measured in-browser from input event to DOM removal)
      await emailInput.focus();
      await page.evaluate(() => {
        const w = window as unknown as { __errClearMs?: Promise<number> };
        w.__errClearMs = new Promise<number>((resolve) => {
          let t0: number | null = null;
          const input = document.getElementById('email-input')!;
          const field = document.getElementById('email-field')!;
          input.addEventListener('input', () => { t0 = performance.now(); }, { once: true });
          const timer = setTimeout(() => {
            obs.disconnect();
            resolve(-1);
          }, 500);
          const obs = new MutationObserver(() => {
            if (!field.querySelector('[data-slot="field-error"]')) {
              clearTimeout(timer);
              obs.disconnect();
              resolve(t0 === null ? -1 : performance.now() - t0);
            }
          });
          obs.observe(field, { childList: true, subtree: true });
        });
      });
      await page.keyboard.press('@');
      await emailErr.waitFor({ state: 'detached', timeout: 500 });
      const clearMs = await page.evaluate(() => (window as unknown as { __errClearMs: Promise<number> }).__errClearMs);
      assert.ok(
        clearMs >= 0 && clearMs <= 100,
        `Error recovery must clear within <=100ms of valid input commit (measured ${clearMs.toFixed(1)}ms)`,
      );
      await page.keyboard.type('mozole.studio');
      assert.equal(await page.locator('#email-field [data-slot="field-error"]').count(), 0);

      // 4. Submit with invalid second field renders summary + field error while preserving draft values
      await page.locator('#project-input').fill('ab');
      await page.locator('#submit-btn').click();
      await page.locator('#form-summary').waitFor({ state: 'visible', timeout: 1000 });
      await page.locator('#project-field [data-slot="field-error"]').waitFor({ state: 'visible', timeout: 1000 });
      assert.equal(await page.locator('#project-input').inputValue(), 'ab', 'Invalid submit must preserve user draft');
      assert.equal(await page.locator('#email-input').inputValue(), 'alper@mozole.studio');
    } finally {
      await context.close();
    }
  });

  it('[FORM-05] NumberField and InputOTP accept forgiving clipboard paste with spaces, dashes, and unicode minus', async () => {
    const context = await browser.newContext({ viewport: { width: 1024, height: 900 } });
    const page = await context.newPage();
    try {
      await page.goto(baseUrl, { waitUntil: 'load' });
      await page.waitForSelector('#num-int-host input[type="text"]', { state: 'visible' });

      const dispatchPaste = async (selector: string, text: string) => {
        const target = page.locator(selector).first();
        await target.focus();
        await target.evaluate((el, payload) => {
          const dt = new DataTransfer();
          dt.setData('text/plain', payload);
          const ev = new ClipboardEvent('paste', {
            clipboardData: dt,
            bubbles: true,
            cancelable: true,
          });
          el.dispatchEvent(ev);
        }, text);
      };

      // 1. NumberField: "1 234-56" -> 123456
      await dispatchPaste('#num-int-host input[type="text"]', '1 234-56');
      await page.locator('#num-int-host input[type="text"]').blur();
      assert.equal(
        await page.locator('#num-int-out').textContent(),
        '123456',
        'NumberField must sanitize spaces and internal dashes on paste ("1 234-56" -> 123456)',
      );

      // 2. NumberField: unicode minus + spaces + decimal comma "−1 234,5" -> -1234.5
      await dispatchPaste('#num-signed-host input[type="text"]', '−1 234,5');
      await page.locator('#num-signed-host input[type="text"]').blur();
      assert.equal(
        await page.locator('#num-signed-out').textContent(),
        '-1234.5',
        'NumberField must preserve leading sign and single decimal separator ("−1 234,5" -> -1234.5)',
      );

      // 3. InputOTP: "12 3-4 56" -> "123456"
      await dispatchPaste('#otp-host input', '12 3-4 56');
      assert.equal(await page.locator('#otp-out').textContent(), '123456');
      assert.equal(await page.locator('#otp-complete-out').textContent(), '123456');
    } finally {
      await context.close();
    }
  });
});
