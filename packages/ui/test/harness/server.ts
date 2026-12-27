import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const harnessDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(harnessDir, '../..');
const repoRoot = resolve(uiRoot, '../..');
const distEntry = join(uiRoot, 'dist/index.js');
const distUiCoreEntry = join(uiRoot, 'dist/core.js');
const distCoreEntry = join(repoRoot, 'packages/core/dist/src/index.js');
const distCssPath = join(uiRoot, 'dist/styles.css');
const fixturesPath = join(harnessDir, 'fixtures.tsx');

const requireFromRoot = createRequire(join(repoRoot, 'package.json'));
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

/** Discovers all 85 component slugs from the standalone fixture registry. */
export function discoverFixtureSlugs(): string[] {
  const src = readFileSync(fixturesPath, 'utf8');
  return [...src.matchAll(/\bslug:\s*'([a-z0-9-]+)'/g)].map((m) => m[1]);
}

const HARNESS_HTML = `<!doctype html>
<html lang="en" data-theme="dark" data-density="editorial">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Monolith Standalone Component Harness</title>
    <link rel="stylesheet" href="/styles.css" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        background: var(--surface-1);
        color: var(--ink-primary);
      }
      .harness-stage {
        width: 100%;
        min-height: 260px;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: var(--space-block) 0;
        box-sizing: border-box;
      }
      .harness-stage-inner {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-width: 0;
      }
      .harness-grid-2 {
        display: grid;
        gap: var(--space-sibling);
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
      }
      .harness-grid-3 {
        display: grid;
        gap: var(--space-sibling);
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
      }
      .harness-sticky-layout {
        display: flex;
        align-items: flex-start;
        gap: var(--space-block);
      }
      .harness-sticky-aside {
        position: sticky;
        top: 88px;
        width: 220px;
        flex-shrink: 0;
      }
      @media (max-width: 720px) {
        .harness-sticky-layout {
          flex-direction: column;
        }
        .harness-sticky-aside {
          position: static;
          width: 100%;
        }
      }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/app.js"></script>
  </body>
</html>`;

let cachedBundle: { js: string; css: string } | null = null;

async function buildHarnessAssets(): Promise<{ js: string; css: string }> {
  if (cachedBundle) return cachedBundle;
  assert.ok(
    existsSync(distEntry) && existsSync(distUiCoreEntry) && existsSync(distCoreEntry) && existsSync(distCssPath),
    'Compiled @mozole/monolith and @mozole/monolith-core dist assets missing — run `pnpm run build:packages` first.',
  );

  const esbuild = requireFromRoot('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    entryPoints: [join(harnessDir, 'app.tsx')],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    write: false,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    alias: {
      '@mozole/monolith': distEntry,
      '@mozole/monolith/core': distUiCoreEntry,
      '@mozole/monolith-core': distCoreEntry,
      react: requireFromUi.resolve('react'),
      'react/jsx-runtime': requireFromUi.resolve('react/jsx-runtime'),
      'react/jsx-dev-runtime': requireFromUi.resolve('react/jsx-dev-runtime'),
      'react-dom': dirname(requireFromUi.resolve('react-dom/package.json')),
      'react-dom/client': requireFromUi.resolve('react-dom/client'),
    },
  });
  const js = built.outputFiles[0]?.text;
  assert.ok(js, 'esbuild produced standalone harness bundle');
  const css = readFileSync(distCssPath, 'utf8');
  cachedBundle = { js, css };
  return cachedBundle;
}

export interface ComponentHarnessServer {
  url: string;
  slugs: string[];
  close: () => Promise<void>;
}

/**
 * Starts an in-process HTTP server serving all 85 shipped components against the compiled
 * `@mozole/monolith` `dist/` package and `dist/styles.css`.
 */
export async function startComponentHarness(): Promise<ComponentHarnessServer> {
  const slugs = discoverFixtureSlugs();
  assert.ok(slugs.length >= 85, `Expected >= 85 fixture slugs, found ${slugs.length}`);

  const sharedUrl = process.env.MONOLITH_HARNESS_URL;
  if (sharedUrl) {
    return {
      url: sharedUrl,
      slugs,
      close: async () => {},
    };
  }

  const { js, css } = await buildHarnessAssets();

  const server: Server = createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];
    if (pathname === '/styles.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(css);
      return;
    }
    if (pathname === '/app.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
      res.end(js);
      return;
    }
    if (pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(HARNESS_HTML);
  });

  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string', 'Standalone harness server did not bind a TCP port');

  return {
    url: `http://127.0.0.1:${addr.port}`,
    slugs,
    close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
  };
}
