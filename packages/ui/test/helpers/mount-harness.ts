import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { compileTestHarnessJs, readTestCss } from './shared-runtime.ts';

export interface MountedHarness {
  baseUrl: string;
  close: () => Promise<void>;
}

/**
 * Bundles a TSX snippet against the package sources (`packages/ui/src`) and serves it with the
 * compiled `dist/styles.css` so tests exercise the UI package directly.
 * The snippet must render into `#root` and may import from `./src/index.ts`.
 */
export async function mountHarness(tsx: string): Promise<MountedHarness> {
  const [{ code: bundle, isModule }, css] = await Promise.all([
    compileTestHarnessJs(tsx, { sourcefile: 'regression-harness.tsx' }),
    Promise.resolve(readTestCss()),
  ]);

  const server: Server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === '/styles.css') {
      res.writeHead(200, {
        'content-type': 'text/css; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      });
      res.end(css);
      return;
    }
    if (url.pathname === '/app.js') {
      res.writeHead(200, {
        'content-type': 'application/javascript; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      });
      res.end(bundle);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(
      `<!doctype html><html lang="en" data-theme="dark" data-density="editorial"><head><link rel="stylesheet" href="/styles.css"></head><body style="margin:0"><div id="root"></div><script ${isModule ? 'type="module" ' : ''}src="/app.js"></script></body></html>`,
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string');
  return {
    baseUrl: `http://127.0.0.1:${addr.port}`,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}
