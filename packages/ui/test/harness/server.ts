import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const harnessDir = dirname(fileURLToPath(import.meta.url));
const assetsDir = join(harnessDir, 'assets');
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

interface OptionalStaticAssets {
  faviconSvg: Buffer | null;
  fontRegular: Buffer | null;
  fontItalic: Buffer | null;
}

let cachedStaticAssets: OptionalStaticAssets | null = null;
let cachedBundle: { js: string; css: string } | null = null;

function readOptionalFile(filePath: string): Buffer | null {
  return existsSync(filePath) ? readFileSync(filePath) : null;
}

function readStaticAssets(): OptionalStaticAssets {
  if (cachedStaticAssets) return cachedStaticAssets;
  cachedStaticAssets = {
    faviconSvg: readOptionalFile(join(assetsDir, 'favicon.svg')),
    fontRegular: readOptionalFile(join(assetsDir, 'MozoleGrotesk-wght.woff2')),
    fontItalic: readOptionalFile(join(assetsDir, 'MozoleGrotesk-Italic-wght.woff2')),
  };
  return cachedStaticAssets;
}

function buildOptionalFontCss(assets: OptionalStaticAssets): string {
  if (!assets.fontRegular || !assets.fontItalic) return '';
  return `
      @font-face {
        font-family: "Mozole Grotesk";
        src: url("/fonts/MozoleGrotesk-wght.woff2") format("woff2-variations"),
             url("/fonts/MozoleGrotesk-wght.woff2") format("woff2");
        font-weight: 200 900;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: "Mozole Grotesk";
        src: url("/fonts/MozoleGrotesk-Italic-wght.woff2") format("woff2-variations"),
             url("/fonts/MozoleGrotesk-Italic-wght.woff2") format("woff2");
        font-weight: 200 900;
        font-style: italic;
        font-display: swap;
      }
      :root {
        --font-sans: "Mozole Grotesk", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        --font-display: var(--font-sans);
      }`;
}

function buildHarnessHtml(assets: OptionalStaticAssets): string {
  const faviconTag = assets.faviconSvg
    ? '\n    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />'
    : '';
  const fontCss = buildOptionalFontCss(assets);
  return `<!doctype html>
<html lang="en" data-theme="dark" data-density="editorial">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Monolith Standalone Component Harness</title>${faviconTag}
    <link rel="stylesheet" href="/styles.css" />
    <style>${fontCss}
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
}

function serveStaticAsset(pathname: string, assets: OptionalStaticAssets, res: ServerResponse): boolean {
  if (pathname === '/favicon.svg' || pathname === '/favicon.ico') {
    if (assets.faviconSvg) {
      res.writeHead(200, {
        'content-type': 'image/svg+xml; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      });
      res.end(assets.faviconSvg);
    } else {
      res.writeHead(204);
      res.end();
    }
    return true;
  }
  if (pathname === '/fonts/MozoleGrotesk-wght.woff2' && assets.fontRegular) {
    res.writeHead(200, {
      'content-type': 'font/woff2',
      'cache-control': 'public, max-age=31536000, immutable',
    });
    res.end(assets.fontRegular);
    return true;
  }
  if (pathname === '/fonts/MozoleGrotesk-Italic-wght.woff2' && assets.fontItalic) {
    res.writeHead(200, {
      'content-type': 'font/woff2',
      'cache-control': 'public, max-age=31536000, immutable',
    });
    res.end(assets.fontItalic);
    return true;
  }
  return false;
}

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
  assert.ok(js, 'esbuild produced bundle for app.tsx');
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

  const [{ js, css }, assets] = await Promise.all([
    buildHarnessAssets(),
    Promise.resolve(readStaticAssets()),
  ]);
  const html = buildHarnessHtml(assets);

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
    if (serveStaticAsset(pathname, assets, res)) return;
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', rejectListen);
      resolveListen();
    });
  });
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string', 'Harness server did not bind a TCP port');

  return {
    url: `http://127.0.0.1:${addr.port}`,
    slugs,
    close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
  };
}
