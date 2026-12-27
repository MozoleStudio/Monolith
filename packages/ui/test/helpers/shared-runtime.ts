import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const helperDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(helperDir, '../..');
const repoRoot = resolve(uiRoot, '../..');
const uiSrcEntry = join(uiRoot, 'src/index.ts');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');
const defaultCssPath = join(uiRoot, 'dist/styles.css');
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

const VALID_IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const RESERVED_IDENT = new Set([
  'default',
  '__esModule',
  'break',
  'case',
  'catch',
  'class',
  'const',
  'continue',
  'debugger',
  'delete',
  'do',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'for',
  'function',
  'if',
  'import',
  'in',
  'instanceof',
  'new',
  'null',
  'return',
  'super',
  'switch',
  'this',
  'throw',
  'true',
  'try',
  'typeof',
  'var',
  'void',
  'while',
  'with',
  'yield',
  'await',
  'let',
  'static',
]);

interface EsbuildBuildResult {
  outputFiles: Array<{ path: string; text: string }>;
}

interface EsbuildPluginBuild {
  onResolve: (
    opts: { filter: RegExp; namespace?: string },
    cb: (args: { path: string; importer: string; kind: string }) => unknown,
  ) => void;
  onLoad: (
    opts: { filter: RegExp; namespace?: string },
    cb: (args: { path: string }) => unknown,
  ) => void;
}

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<EsbuildBuildResult>;
}

export interface SharedTestRuntime {
  url: string;
  cssPath: string;
  close: () => Promise<void>;
}

function buildCjsReexportSource(specifier: string, resolvedPath: string): string {
  const mod = requireFromUi(specifier) as Record<string, unknown>;
  const named = Object.keys(mod).filter(
    (key) => VALID_IDENT.test(key) && !RESERVED_IDENT.has(key),
  );
  const pathLit = JSON.stringify(resolvedPath);
  const lines = [
    `import * as __ns from ${pathLit};`,
    `const __mod = __ns.default ?? __ns;`,
    `export default __mod;`,
  ];
  for (const key of named) {
    lines.push(`export const ${key} = __mod[${JSON.stringify(key)}];`);
  }
  return lines.join('\n');
}

/**
 * Compiles the shared UI/core/React ESM bundle and compiled stylesheet once per test run and serves
 * them over localhost so test workers bundle only their tiny inline fixture snippets.
 */
export async function startSharedTestRuntime(): Promise<SharedTestRuntime> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;

  const reactPath = requireFromUi.resolve('react');
  const reactDomPath = requireFromUi.resolve('react-dom');
  const reactDomClientPath = requireFromUi.resolve('react-dom/client');
  const reactJsxRuntimePath = requireFromUi.resolve('react/jsx-runtime');
  const reactJsxDevRuntimePath = requireFromUi.resolve('react/jsx-dev-runtime');
  const baseDirectionPath = fileURLToPath(
    import.meta.resolve('@base-ui/react/direction-provider', join(uiRoot, 'package.json')),
  );

  const virtualSpecs: Record<string, { specifier: string; resolvedPath: string }> = {
    'virtual:react': { specifier: 'react', resolvedPath: reactPath },
    'virtual:react-dom': { specifier: 'react-dom', resolvedPath: reactDomPath },
    'virtual:react-dom-client': { specifier: 'react-dom/client', resolvedPath: reactDomClientPath },
    'virtual:react-jsx-runtime': { specifier: 'react/jsx-runtime', resolvedPath: reactJsxRuntimePath },
  };

  const plugin = {
    name: 'monolith-shared-test-runtime',
    setup(build: EsbuildPluginBuild) {
      build.onResolve({ filter: /^virtual:/ }, (args) => ({
        path: args.path,
        namespace: 'shared-cjs-proxy',
      }));
      build.onLoad({ filter: /.*/, namespace: 'shared-cjs-proxy' }, (args) => {
        const entry = virtualSpecs[args.path];
        assert.ok(entry, `Unknown virtual runtime entry: ${args.path}`);
        return {
          contents: buildCjsReexportSource(entry.specifier, entry.resolvedPath),
          loader: 'js',
          resolveDir: uiRoot,
        };
      });
      // Pin core & single React/BaseUI instances everywhere in the shared graph.
      build.onResolve({ filter: /^@mozole\/monolith-core$/ }, () => ({
        path: coreSrcEntry,
      }));
      build.onResolve({ filter: /^react$/ }, (args) => {
        if (args.kind !== 'entry-point' && args.path !== reactPath) {
          return { path: reactPath };
        }
        return undefined;
      });
      build.onResolve({ filter: /^react-dom$/ }, (args) => {
        if (args.kind !== 'entry-point' && args.path !== reactDomPath) {
          return { path: reactDomPath };
        }
        return undefined;
      });
      build.onResolve({ filter: /^react-dom\/client$/ }, () => ({
        path: reactDomClientPath,
      }));
      build.onResolve({ filter: /^react\/jsx-runtime$/ }, () => ({
        path: reactJsxRuntimePath,
      }));
      build.onResolve({ filter: /^react\/jsx-dev-runtime$/ }, () => ({
        path: reactJsxDevRuntimePath,
      }));
      build.onResolve({ filter: /^@base-ui\/react\/direction-provider$/ }, () => ({
        path: baseDirectionPath,
      }));
    },
  };

  const outDir = join(repoRoot, '.shared-runtime-virtual');
  const result = await esbuild.build({
    entryPoints: {
      react: 'virtual:react',
      'react-dom': 'virtual:react-dom',
      'react-dom-client': 'virtual:react-dom-client',
      'react-jsx-runtime': 'virtual:react-jsx-runtime',
      'base-direction-provider': baseDirectionPath,
      'monolith-core': coreSrcEntry,
      'monolith-ui': uiSrcEntry,
    },
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    write: false,
    outdir: outDir,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
    plugins: [plugin],
  });

  const files = new Map<string, string>();
  for (const out of result.outputFiles) {
    files.set(`/${basename(out.path)}`, out.text);
  }
  const css = readFileSync(defaultCssPath, 'utf8');

  const server: Server = createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0] ?? '/';
    if (pathname === '/styles.css') {
      res.writeHead(200, {
        'content-type': 'text/css; charset=utf-8',
        'access-control-allow-origin': '*',
        'cache-control': 'public, max-age=3600, immutable',
      });
      res.end(css);
      return;
    }
    const js = files.get(pathname);
    if (js !== undefined) {
      res.writeHead(200, {
        'content-type': 'application/javascript; charset=utf-8',
        'access-control-allow-origin': '*',
        'cache-control': 'public, max-age=3600, immutable',
      });
      res.end(js);
      return;
    }
    res.writeHead(404);
    res.end('Not found');
  });

  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', () => resolveListen()));
  const addr = server.address();
  assert.ok(addr && typeof addr !== 'string', 'Shared test runtime did not bind a TCP port');

  return {
    url: `http://127.0.0.1:${addr.port}`,
    cssPath: defaultCssPath,
    close: () => new Promise<void>((resolveClose) => server.close(() => resolveClose())),
  };
}

const cachedCss = new Map<string, string>();

/** Reads compiled UI CSS (from `MONOLITH_TEST_CSS_PATH` when provided, else `packages/ui/dist/styles.css`). */
export function readTestCss(): string {
  const cssPath = resolve(process.env.MONOLITH_TEST_CSS_PATH ?? defaultCssPath);
  const cached = cachedCss.get(cssPath);
  if (cached !== undefined) return cached;
  const css = readFileSync(cssPath, 'utf8');
  cachedCss.set(cssPath, css);
  return css;
}

/**
 * Bundles a test TSX snippet. When `MONOLITH_TEST_RUNTIME_URL` is active, externalizes heavy
 * shared dependencies (`react`, `react-dom/client`, `@mozole/monolith-core`, `@mozole/monolith`)
 * to the pre-bundled shared ESM server; otherwise falls back to a self-contained IIFE bundle.
 */
export async function compileTestHarnessJs(
  tsx: string,
  options?: { sourcefile?: string },
): Promise<{ code: string; isModule: boolean }> {
  const esbuild = requireFromUi('esbuild') as EsbuildLike;
  const runtimeUrl = process.env.MONOLITH_TEST_RUNTIME_URL;
  const sourcefile = options?.sourcefile ?? 'test-harness.tsx';

  if (runtimeUrl) {
    const externalPlugin = {
      name: 'monolith-external-shared-runtime',
      setup(build: EsbuildPluginBuild) {
        const mapped: Record<string, string> = {
          react: `${runtimeUrl}/react.js`,
          'react-dom': `${runtimeUrl}/react-dom.js`,
          'react-dom/client': `${runtimeUrl}/react-dom-client.js`,
          'react/jsx-runtime': `${runtimeUrl}/react-jsx-runtime.js`,
          'react/jsx-dev-runtime': `${runtimeUrl}/react-jsx-runtime.js`,
          '@base-ui/react/direction-provider': `${runtimeUrl}/base-direction-provider.js`,
          '@mozole/monolith-core': `${runtimeUrl}/monolith-core.js`,
          '@mozole/monolith': `${runtimeUrl}/monolith-ui.js`,
          './src/index.ts': `${runtimeUrl}/monolith-ui.js`,
          '../src/index.ts': `${runtimeUrl}/monolith-ui.js`,
        };
        build.onResolve({ filter: /.*/ }, (args) => {
          const target = mapped[args.path];
          if (target) {
            return { path: target, external: true };
          }
          return undefined;
        });
      },
    };

    const result = await esbuild.build({
      stdin: { contents: tsx, resolveDir: uiRoot, loader: 'tsx', sourcefile },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      jsx: 'automatic',
      write: false,
      define: { 'process.env.NODE_ENV': '"production"' },
      nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
      plugins: [externalPlugin],
    });
    const code = result.outputFiles[0]?.text;
    assert.ok(code, 'esbuild returned empty shared-runtime output');
    return { code, isModule: true };
  }

  const result = await esbuild.build({
    stdin: { contents: tsx, resolveDir: uiRoot, loader: 'tsx', sourcefile },
    bundle: true,
    format: 'iife',
    platform: 'browser',
    jsx: 'automatic',
    write: false,
    alias: { '@mozole/monolith-core': coreSrcEntry },
    define: { 'process.env.NODE_ENV': '"production"' },
    nodePaths: [join(uiRoot, 'node_modules'), join(repoRoot, 'node_modules')],
  });
  const code = result.outputFiles[0]?.text;
  assert.ok(code, 'esbuild returned empty standalone output');
  return { code, isModule: false };
}
