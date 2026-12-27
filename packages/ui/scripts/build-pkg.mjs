import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(__dirname, '..');
const repoRoot = resolve(pkgRoot, '../..');
const coreRoot = resolve(repoRoot, 'packages/core');
const distDir = resolve(pkgRoot, 'dist');
const legacyDistCoreDir = resolve(distDir, 'core');

// 1. Copy generated monolith.css into dist/tokens.css so @mozole/monolith/tokens.css works directly
//    while JS/TS formulas are consumed cleanly from the @mozole/monolith-core dependency without duplication.
const coreTokensPath = join(coreRoot, 'tokens/monolith.css');
if (!existsSync(coreTokensPath)) {
  throw new Error('packages/core/tokens/monolith.css is missing. Run @mozole/monolith-core build before @mozole/monolith.');
}

rmSync(legacyDistCoreDir, { recursive: true, force: true });
cpSync(coreTokensPath, join(distDir, 'tokens.css'));

// Sync root MIT LICENSE into both publishable packages for npm packing.
const rootLicense = join(repoRoot, 'LICENSE');
if (existsSync(rootLicense)) {
  cpSync(rootLicense, join(coreRoot, 'LICENSE'));
  cpSync(rootLicense, join(pkgRoot, 'LICENSE'));
}

function walkFiles(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      walkFiles(full, acc);
    } else {
      acc.push(full);
    }
  }
  return acc;
}

const allDistFiles = walkFiles(distDir);
let clientDirectiveCount = 0;

const REACT_IMPORT_RE = /\bfrom\s+['"]react['"]/;
const REACT_CLIENT_HOOK_RE =
  /\b(?:useState|useEffect|useLayoutEffect|useRef|useReducer|useContext|useSyncExternalStore|useImperativeHandle|useInsertionEffect)\b/;

for (const file of allDistFiles) {
  const relFromDist = relative(distDir, file).split('\\').join('/');

  // 2. Prepend 'use client' to React UI modules and client-hook utils so Next.js App Router / RSC
  //    consumers work out of the box, while keeping dist/core.js and pure dist/utils/* server/Edge-safe.
  if (file.endsWith('.js') && relFromDist !== 'core.js') {
    const content = readFileSync(file, 'utf8');
    const isUtil = relFromDist.startsWith('utils/');
    const needsClient = !isUtil || (REACT_IMPORT_RE.test(content) && REACT_CLIENT_HOOK_RE.test(content));
    if (needsClient && !content.startsWith("'use client'") && !content.startsWith('"use client"')) {
      writeFileSync(file, `'use client';\n${content}`, 'utf8');
      clientDirectiveCount++;
    }
  }
}

console.log(
  `Packaged @mozole/monolith: copied tokens.css, linked @mozole/monolith-core dependency, tagged ${clientDirectiveCount} client modules.`,
);
