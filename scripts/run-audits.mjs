import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startSharedBrowserServer } from './shared-browser.ts';
import { startComponentHarness } from '../packages/ui/test/harness/server.ts';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

// Split heavy multi-page DOM/canvas sweeps from interaction/timing-sensitive suites
// so all 12+ pages do not starve the shared Chromium browser process simultaneously.
const AUDIT_WAVES = [
  [
    { name: 'audit-geometry', script: 'scripts/audit-geometry.ts' },
    { name: 'audit-contrast', script: 'scripts/audit-contrast.ts' },
    { name: 'audit-touch-targets', script: 'scripts/audit-touch-targets.ts' },
  ],
  [
    { name: 'test-concentric-geometry', script: 'scripts/test-concentric-geometry.ts', isolated: true },
    { name: 'test-dom-interactions', script: 'scripts/test-dom-interactions.ts', isolated: true },
    { name: 'test-compositor-motion', script: 'scripts/test-compositor-motion.ts', isolated: true },
  ],
];

const startedAt = Date.now();
const [sharedBrowser, harness] = await Promise.all([
  startSharedBrowserServer(),
  startComponentHarness(),
]);

function runAudit(audit) {
  return new Promise((resolveAudit) => {
    const t0 = Date.now();
    const chunks = [];
    const env = {
      ...process.env,
      MONOLITH_HARNESS_URL: harness.url,
    };
    if (!audit.isolated) {
      env.MONOLITH_BROWSER_WS_ENDPOINT = sharedBrowser.wsEndpoint;
    } else {
      delete env.MONOLITH_BROWSER_WS_ENDPOINT;
    }
    const child = spawn(process.execPath, [audit.script], {
      cwd: repoRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.on('error', (error) => {
      resolveAudit({
        ...audit,
        code: 1,
        durationMs: Date.now() - t0,
        output: error.stack ?? error.message,
      });
    });
    child.on('exit', (code, signal) => {
      resolveAudit({
        ...audit,
        code: signal ? 1 : (code ?? 1),
        durationMs: Date.now() - t0,
        output: Buffer.concat(chunks).toString('utf8'),
      });
    });
  });
}

let failed = 0;
try {
  const results = [];
  for (const wave of AUDIT_WAVES) {
    results.push(...(await Promise.all(wave.map(runAudit))));
  }
  for (const res of results) {
    const secs = (res.durationMs / 1000).toFixed(1);
    const label = res.code === 0 ? 'PASS' : `FAIL (exit ${res.code})`;
    console.log(`\n=== ${res.name} [${label} · ${secs}s] ===`);
    process.stdout.write(res.output);
    if (res.code !== 0) failed += 1;
  }
  const totalSecs = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`\nALL AUDITS: ${results.length - failed}/${results.length} passed in ${totalSecs}s.`);
} finally {
  await harness.close();
  await sharedBrowser.close();
}

if (failed > 0) {
  process.exitCode = 1;
}
