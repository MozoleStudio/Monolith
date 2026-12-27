import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { build } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, '..');
const outDir = resolve(pkgRoot, 'dist');

mkdirSync(outDir, { recursive: true });

async function buildStylesheet(entryName, outputName) {
  const entryCss = resolve(pkgRoot, 'src', entryName);
  const stubName = entryName.replace(/\.css$/, '.js');
  await build({
    configFile: false,
    root: pkgRoot,
    logLevel: 'warn',
    plugins: [tailwindcss()],
    build: {
      emptyOutDir: false,
      outDir,
      cssCodeSplit: true,
      rollupOptions: {
        input: entryCss,
        output: {
          entryFileNames: stubName,
          assetFileNames(assetInfo) {
            const names = assetInfo.names ?? (assetInfo.name ? [assetInfo.name] : []);
            if (names.some((name) => name.endsWith('.css'))) {
              return outputName;
            }
            return 'assets/[name]-[hash][extname]';
          },
        },
      },
    },
  });
  const stubPath = resolve(outDir, stubName);
  if (existsSync(stubPath)) rmSync(stubPath);
  const outCss = resolve(outDir, outputName);
  const sizeKb = (readFileSync(outCss).byteLength / 1024).toFixed(1);
  console.log(`Built ${outCss} (${sizeKb} kB)`);
}

await buildStylesheet('styles.css', 'styles.css');
await buildStylesheet('styles-no-preflight.css', 'styles-no-preflight.css');
