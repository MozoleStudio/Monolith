import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let esbuild;

registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith('.tsx')) {
      const filename = fileURLToPath(url);
      const source = readFileSync(filename, 'utf8');
      esbuild ??= require('esbuild');
      const { code } = esbuild.transformSync(source, {
        loader: 'tsx',
        jsx: 'automatic',
        target: 'es2022',
        format: 'esm',
        sourcefile: filename,
      });
      return { format: 'module', shortCircuit: true, source: code };
    }
    return nextLoad(url, context);
  },
});
