import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser } from 'playwright';
import { acquireBrowser } from '../../../scripts/shared-browser.ts';
import {
  APCA_THRESHOLDS,
  apcaContrast,
  bentoShellPadding,
  cardPadding,
  cornerClearance,
  cornerRadius,
  innerCornerRadius,
} from '@mozole/monolith-core';

const testDir = dirname(fileURLToPath(import.meta.url));
const uiRoot = resolve(testDir, '..');
const repoRoot = resolve(uiRoot, '../..');
const distCssPath = join(uiRoot, 'dist/styles.css');
const coreSrcEntry = join(repoRoot, 'packages/core/src/index.ts');

const requireFromRepo = createRequire(join(repoRoot, 'package.json'));
const requireFromUi = createRequire(join(uiRoot, 'package.json'));

interface EsbuildLike {
  build: (options: Record<string, unknown>) => Promise<{ outputFiles: Array<{ text: string }> }>;
}

const LONG_TREE_LABEL =
  'SuperLongComponentDocumentationArchitectureReferenceNodeName';

const WIDE_CODE =
  "import { DataTable, CodeBlock, ScrollArea, TreeView, MonolithProvider, DensityScope } from '@mozole/monolith'; // intentionally wide code line to trigger horizontal overflow inside 380px host";

const HARNESS_TSX = `
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  CodeBlock,
  Combobox,
  DataTable,
  DensityScope,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  EmptyState,
  GlassSurface,
  Heading,
  IconButton,
  Input,
  MonolithProvider,
  NumberField,
  Prose,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sidebar,
  Surface,
  Text,
  Textarea,
  TreeView,
} from './src/index.ts';

function ContainersStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <main style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
          <Card id="card-none" padding="none" style={{ width: '320px', height: '220px' }}>
            <div>Card none</div>
          </Card>
          <Card id="card-shell" {...({ padding: 'shell' } as Record<string, unknown>)} style={{ width: '320px', height: '220px' }}>
            <Surface id="card-shell-child" tier={3} style={{ width: '100%', height: '160px' }}>
              <div>Concentric child</div>
            </Surface>
          </Card>
          <Card id="card-md" padding="md" style={{ width: '320px', height: '220px' }}>
            <Surface id="card-md-child" tier={3} style={{ width: '100%', height: '120px' }}>
              <div>Reset child</div>
            </Surface>
          </Card>
          <Card id="card-lg" padding="lg" style={{ width: '320px', height: '220px' }}>
            <div>Card lg</div>
          </Card>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
          <GlassSurface id="glass-shell" {...({ padding: 'shell' } as Record<string, unknown>)} style={{ width: '320px', height: '220px' }}>
            <Surface id="glass-shell-child" tier={3} style={{ width: '100%', height: '160px' }}>
              <div>Glass child</div>
            </Surface>
          </GlassSurface>
          <GlassSurface id="glass-md" padding="md" style={{ width: '320px', height: '220px' }}>
            <div>Glass md</div>
          </GlassSurface>
          <GlassSurface id="glass-lg" padding="lg" style={{ width: '320px', height: '220px' }}>
            <div>Glass lg</div>
          </GlassSurface>
        </div>

        <div style={{ display: 'flex', gap: '16px' }}>
          <div id="empty-editorial" style={{ width: '320px' }}>
            <EmptyState
              icon={<span>i</span>}
              heading="Nothing here"
              description="Editorial empty state"
            />
          </div>
          <DensityScope density="dense">
            <div id="empty-dense" style={{ width: '320px' }}>
              <EmptyState
                icon={<span>i</span>}
                heading="Nothing here"
                description="Dense empty state"
              />
            </div>
          </DensityScope>
        </div>
      </main>
    </MonolithProvider>
  );
}

function FontsStage({ custom }: { custom: boolean }) {
  const [open, setOpen] = useState(false);
  const customFonts = custom
    ? {
        sans: '"Test Sans", sans-serif',
        display: '"Test Display", sans-serif',
        serif: '"Test Serif", serif',
        mono: '"Test Mono", monospace',
      }
    : undefined;

  return (
    <MonolithProvider
      theme="dark"
      density="editorial"
      {...(customFonts ? ({ fonts: customFonts } as Record<string, unknown>) : {})}
    >
      <main style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Heading id="font-heading" step={4}>Display heading</Heading>
        <Text id="font-body">Default sans body</Text>
        <Text id="font-serif" {...({ family: 'serif' } as Record<string, unknown>)}>Serif body</Text>
        <Text id="font-mono-prop" mono>Mono boolean</Text>
        <Text id="font-mono-family" {...({ family: 'mono' } as Record<string, unknown>)}>Mono family</Text>
        <Prose id="prose-default">
          <p>Default prose paragraph</p>
        </Prose>
        <Prose id="prose-serif" {...({ family: 'serif' } as Record<string, unknown>)}>
          <p>Serif editorial prose paragraph</p>
        </Prose>
        <div id="font-code" style={{ width: '380px' }}>
          <CodeBlock title="demo.ts" language="ts" code="const x = 1;" />
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger id="open-font-dialog">Open dialog</DialogTrigger>
          <DialogContent id="font-dialog-content">
            <DialogHeader>
              <DialogTitle id="font-dialog-title">Portal title</DialogTitle>
              <DialogDescription id="font-dialog-desc">Portal description</DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      </main>
    </MonolithProvider>
  );
}

function TreeStage({ dir }: { dir: 'ltr' | 'rtl' }) {
  const narrowItems = [
    { id: 'short', label: 'Core' },
    { id: 'long', label: ${JSON.stringify(LONG_TREE_LABEL)} },
  ];
  const compactItems = [
    { id: 'a', label: 'Alpha', children: [{ id: 'a1', label: 'Nested child' }] },
    { id: 'b', label: 'Beta' },
  ];

  return (
    <div dir={dir}>
      <MonolithProvider theme="dark" density="editorial">
        <main style={{ padding: '24px', display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'flex-start' }}>
          <div id="tree-embedded-host">
            <Sidebar width={240} drawerBelow={null} header="Chapters">
              <TreeView
                ariaLabel="Embedded tree"
                items={compactItems}
                {...({ variant: 'embedded' } as Record<string, unknown>)}
              />
            </Sidebar>
          </div>

          <DensityScope density="dense">
            <div id="tree-dense-collapsed" style={{ width: '220px' }}>
              <TreeView ariaLabel="Collapsed dense card tree" items={compactItems} />
            </div>
          </DensityScope>

          <div id="tree-marquee-host" style={{ width: '180px' }}>
            <TreeView ariaLabel="Marquee tree" items={narrowItems} />
          </div>
        </main>
      </MonolithProvider>
    </div>
  );
}

function StatusStage({ theme }: { theme: 'dark' | 'light' }) {
  return (
    <MonolithProvider theme={theme} density="editorial" accent="#facc15">
      <main
        style={{
          padding: '24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '20px',
          background: 'var(--surface-1)',
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: '12px',
            alignItems: 'center',
            '--on-accent': '#0d0a07',
          } as React.CSSProperties}
        >
          <Button id="btn-danger" variant="destructive">Delete workspace</Button>
          <IconButton id="iconbtn-danger" variant="destructive" aria-label="Delete item">
            <span>X</span>
          </IconButton>
        </div>

        <div
          id="invalid-controls"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 260px))',
            gap: '16px',
            padding: '16px',
            background: 'var(--surface-2)',
          }}
        >
          <div id="inv-input"><Input invalid defaultValue="bad@" aria-label="Invalid input" /></div>
          <div id="inv-textarea"><Textarea invalid defaultValue="bad note" aria-label="Invalid textarea" /></div>
          <div id="inv-select">
            <Select defaultValue="a">
              <SelectTrigger invalid aria-label="Invalid select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Alpha</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div id="inv-checkbox"><Checkbox invalid aria-label="Invalid checkbox" /></div>
          <div id="inv-number"><NumberField invalid defaultValue={5} aria-label="Invalid number" /></div>
          <div id="inv-combobox">
            <Combobox
              invalid
              options={[{ value: 'a', label: 'Alpha' }]}
              aria-label="Invalid combobox"
            />
          </div>
        </div>

        <div id="status-surfaces" style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'var(--surface-2)', padding: '16px' }}>
          <div id="alert-success"><Alert variant="success" title="Success">Operation succeeded</Alert></div>
          <div id="alert-warning"><Alert variant="warning" title="Warning">Approaching limit</Alert></div>
          <div id="alert-danger"><Alert variant="danger" title="Danger">Critical failure</Alert></div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Badge id="badge-success" variant="success">Healthy</Badge>
            <Badge id="badge-warning" variant="warning">Degraded</Badge>
            <Badge id="badge-danger" variant="danger">Failed</Badge>
          </div>
        </div>
      </main>
    </MonolithProvider>
  );
}

interface WideRow {
  id: string;
  tier: number;
  channel: string;
  modality: string;
  scope: string;
  when: string;
  forbidden: string;
}

const WIDE_ROWS: WideRow[] = Array.from({ length: 10 }, (_, idx) => ({
  id: 'row-' + (idx + 1),
  tier: idx + 1,
  channel: 'Channel ' + (idx + 1) + ' AlertDialog',
  modality: 'Modal focus trap, C2 scrim, Level 4 shadow',
  scope: 'Centered across viewport',
  when: 'Strictly reserved for irreversible high-consequence actions that cannot be undone',
  forbidden: 'Routine confirmations or recoverable deletes',
}));

const WIDE_COLUMNS = [
  { id: 'tier', header: 'Tier', accessor: (r: WideRow) => r.tier, sortable: true },
  { id: 'channel', header: 'Channel', accessor: (r: WideRow) => r.channel, width: '160px' },
  { id: 'modality', header: 'Modality', accessor: (r: WideRow) => r.modality, width: '200px' },
  { id: 'scope', header: 'Scope', accessor: (r: WideRow) => r.scope, width: '160px' },
  { id: 'when', header: 'When Permitted', accessor: (r: WideRow) => r.when, width: '260px' },
  { id: 'forbidden', header: 'Forbidden Use', accessor: (r: WideRow) => r.forbidden, width: '220px' },
];

function ScrollStage() {
  return (
    <MonolithProvider theme="dark" density="editorial">
      <main style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '28px' }}>
        <div id="dt-editorial-host" style={{ width: '380px' }}>
          <DataTable<WideRow>
            columns={WIDE_COLUMNS}
            data={WIDE_ROWS.slice(0, 4)}
            getRowId={(r) => r.id}
            selectable
          />
        </div>

        <DensityScope density="dense">
          <div id="dt-dense-host" style={{ width: '380px' }}>
            <DataTable<WideRow>
              columns={WIDE_COLUMNS}
              data={WIDE_ROWS.slice(0, 4)}
              getRowId={(r) => r.id}
            />
          </div>
        </DensityScope>

        <div id="dt-bounded-host" style={{ width: '380px' }}>
          <DataTable<WideRow>
            columns={WIDE_COLUMNS}
            data={WIDE_ROWS}
            getRowId={(r) => r.id}
            stickyHeader
            {...({ maxHeight: 220 } as Record<string, unknown>)}
          />
        </div>

        <div id="code-scroll-host" style={{ width: '380px' }}>
          <CodeBlock title="overflow.ts" language="ts" code={${JSON.stringify(WIDE_CODE)}} />
        </div>
      </main>
    </MonolithProvider>
  );
}

function App() {
  const params = new URLSearchParams(window.location.search);
  const stage = params.get('stage') ?? 'containers';
  if (stage === 'fonts-default') return <FontsStage custom={false} />;
  if (stage === 'fonts-custom') return <FontsStage custom={true} />;
  if (stage === 'tree-ltr') return <TreeStage dir="ltr" />;
  if (stage === 'tree-rtl') return <TreeStage dir="rtl" />;
  if (stage === 'status-dark') return <StatusStage theme="dark" />;
  if (stage === 'status-light') return <StatusStage theme="light" />;
  if (stage === 'scroll') return <ScrollStage />;
  return <ContainersStage />;
}

createRoot(document.getElementById('root')!).render(<App />);
`;

const HTML_DOC = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Monolith Part B regressions</title>
  <link rel="stylesheet" href="/styles.css" />
  <style>html, body { margin: 0; padding: 0; background: var(--surface-1); color: var(--ink-primary); }</style>
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/app.js"></script>
</body>
</html>`;

async function buildBundle(): Promise<string> {
  const esbuild = requireFromRepo('esbuild') as EsbuildLike;
  const built = await esbuild.build({
    stdin: {
      contents: HARNESS_TSX,
      resolveDir: uiRoot,
      loader: 'tsx',
      sourcefile: 'padding-fonts-and-scrollbars-harness.tsx',
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    write: false,
    jsx: 'automatic',
    alias: {
      '@mozole/monolith-core': coreSrcEntry,
      react: requireFromUi.resolve('react'),
      'react/jsx-runtime': requireFromUi.resolve('react/jsx-runtime'),
      'react/jsx-dev-runtime': requireFromUi.resolve('react/jsx-dev-runtime'),
      'react-dom': dirname(requireFromUi.resolve('react-dom/package.json')),
      'react-dom/client': requireFromUi.resolve('react-dom/client'),
    },
  });
  return built.outputFiles[0]!.text;
}

let server: Server | undefined;
let browser: Browser | undefined;
let baseUrl = '';
let skipReason: string | undefined;

before(async () => {
  if (!existsSync(distCssPath)) {
    throw new Error(`Missing built stylesheet at ${distCssPath}; run pnpm run build:packages first.`);
  }
  const stylesCss = readFileSync(distCssPath, 'utf8');
  const bundle = await buildBundle();

  server = createServer((req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];
    if (pathname === '/styles.css') {
      res.writeHead(200, { 'content-type': 'text/css; charset=utf-8' });
      res.end(stylesCss);
      return;
    }
    if (pathname === '/app.js') {
      res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8' });
      res.end(bundle);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(HTML_DOC);
  });

  await new Promise<void>((resolveListen) => {
    server!.listen(0, '127.0.0.1', () => resolveListen());
  });
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Failed to bind test server');
  baseUrl = `http://127.0.0.1:${addr.port}/`;

  try {
    browser = await acquireBrowser();
  } catch (error) {
    skipReason = `Chromium unavailable: ${(error as Error).message.split('\n')[0]}`;
  }
});

after(async () => {
  await browser?.close();
  if (server) {
    await new Promise<void>((resolveClose) => server!.close(() => resolveClose()));
  }
});

describe('padding lock, font tokens, TreeView, status APCA, and corner-safe scrollbars', { concurrency: true }, () => {
  it('locks container padding presets to none/shell/md/lg without numeric escape hatch and removes EmptyState compact prop', async (t) => {
    const internalSrc = readFileSync(
      join(uiRoot, 'src/components/wave1-surfaces-actions/_internal.ts'),
      'utf8',
    );
    const glassSrc = readFileSync(
      join(uiRoot, 'src/components/wave1-surfaces-actions/GlassSurface.tsx'),
      'utf8',
    );
    const surfaceSrc = readFileSync(
      join(uiRoot, 'src/components/wave1-surfaces-actions/Surface.tsx'),
      'utf8',
    );
    const emptySrc = readFileSync(
      join(uiRoot, 'src/components/wave6-data-feedback/EmptyState.tsx'),
      'utf8',
    );

    const cardPresetMatch = internalSrc.match(/export type CardPaddingPreset\s*=\s*([^;]+);/);
    assert.ok(cardPresetMatch, 'CardPaddingPreset must be exported from _internal.ts');
    assert.ok(cardPresetMatch[1]!.includes("'shell'"), `CardPaddingPreset must include 'shell', got ${cardPresetMatch[1]}`);
    assert.ok(!cardPresetMatch[1]!.includes("'sm'"), `CardPaddingPreset must not include 'sm', got ${cardPresetMatch[1]}`);
    assert.ok(!cardPresetMatch[1]!.includes('number'), `CardPaddingPreset must not allow numeric pixel padding, got ${cardPresetMatch[1]}`);

    assert.ok(!glassSrc.includes("| 'sm'"), 'GlassSurface must not accept padding="sm"');
    assert.ok(!glassSrc.includes('| number'), 'GlassSurface must not accept numeric padding');
    assert.ok(!surfaceSrc.includes("'sm'"), 'Surface must not accept padding="sm"');
    assert.ok(!/\bcompact\??:/.test(emptySrc), 'EmptyState must not declare a redundant compact prop');

    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${baseUrl}?stage=containers`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const metrics = await page.evaluate(() => {
      const read = (id: string) => {
        const el = document.getElementById(id)!;
        const cs = getComputedStyle(el);
        return {
          padTop: parseFloat(cs.paddingTop),
          r: parseFloat(el.style.getPropertyValue('--r') || '0'),
        };
      };
      const emptyIconHeight = (hostId: string) => {
        const iconBox = document.querySelector<HTMLElement>(`#${hostId} [data-slot="empty-state"] > div[aria-hidden="true"]`)!;
        return iconBox.getBoundingClientRect().height;
      };
      return {
        cardNone: read('card-none'),
        cardShell: read('card-shell'),
        cardShellChild: read('card-shell-child'),
        cardMd: read('card-md'),
        cardMdChild: read('card-md-child'),
        cardLg: read('card-lg'),
        glassShell: read('glass-shell'),
        glassShellChild: read('glass-shell-child'),
        glassMd: read('glass-md'),
        glassLg: read('glass-lg'),
        emptyEditorialIcon: emptyIconHeight('empty-editorial'),
        emptyDenseIcon: emptyIconHeight('empty-dense'),
      };
    });

    const outerR = cornerRadius(220, 0, 'editorial');
    const expectedShell = Math.round(bentoShellPadding(outerR) * 100) / 100;
    const expectedMd = Math.ceil(cardPadding(outerR).md);
    const expectedLg = Math.round(cardPadding(outerR).lg * 100) / 100;
    const expectedShellChildR = innerCornerRadius(220, expectedShell, 'editorial', 1);
    const expectedMdChildR = cornerRadius(120, 0, 'editorial');

    assert.equal(metrics.cardNone.padTop, 0, 'Card padding="none" must be 0px');
    assert.ok(Math.abs(metrics.cardShell.padTop - expectedShell) <= 1, `Card padding="shell" expected ~${expectedShell}px, got ${metrics.cardShell.padTop}px`);
    assert.ok(Math.abs(metrics.cardMd.padTop - expectedMd) <= 1, `Card padding="md" expected ~${expectedMd}px, got ${metrics.cardMd.padTop}px`);
    assert.ok(Math.abs(metrics.cardLg.padTop - expectedLg) <= 1, `Card padding="lg" expected ~${expectedLg}px, got ${metrics.cardLg.padTop}px`);
    assert.ok(Math.abs(metrics.cardShellChild.r - expectedShellChildR) <= 1, `Card padding="shell" child must inherit concentric radius ~${expectedShellChildR.toFixed(2)}px, got ${metrics.cardShellChild.r}px`);
    assert.ok(Math.abs(metrics.cardMdChild.r - expectedMdChildR) <= 1, `Card padding="md" child must reset concentric radius ~${expectedMdChildR.toFixed(2)}px, got ${metrics.cardMdChild.r}px`);

    assert.ok(Math.abs(metrics.glassShell.padTop - expectedShell) <= 1, `GlassSurface padding="shell" expected ~${expectedShell}px, got ${metrics.glassShell.padTop}px`);
    assert.ok(Math.abs(metrics.glassMd.padTop - expectedMd) <= 1, `GlassSurface padding="md" expected ~${expectedMd}px, got ${metrics.glassMd.padTop}px`);
    assert.ok(Math.abs(metrics.glassLg.padTop - expectedLg) <= 1, `GlassSurface padding="lg" expected ~${expectedLg}px, got ${metrics.glassLg.padTop}px`);
    assert.ok(Math.abs(metrics.glassShellChild.r - expectedShellChildR) <= 1, `GlassSurface padding="shell" child must inherit concentric radius`);

    assert.equal(metrics.emptyEditorialIcon, 52, 'Editorial EmptyState icon box must be 52px');
    assert.equal(metrics.emptyDenseIcon, 40, 'Dense EmptyState via DensityScope must tighten icon box to 40px');

    await page.close();
  });

  it('resolves first-class font tokens across Heading, Text, Prose, CodeBlock, and portaled Dialogs via MonolithProvider', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${baseUrl}?stage=fonts-default`, { waitUntil: 'load' });
    const defaults = await page.evaluate(() => {
      const root = getComputedStyle(document.documentElement);
      return {
        sans: root.getPropertyValue('--font-sans').trim(),
        display: root.getPropertyValue('--font-display').trim(),
        serif: root.getPropertyValue('--font-serif').trim(),
        mono: root.getPropertyValue('--font-mono').trim(),
      };
    });
    assert.ok(defaults.sans.length > 0, '--font-sans must resolve by default');
    assert.ok(defaults.display.length > 0, '--font-display must resolve by default');
    assert.ok(defaults.serif.length > 0, '--font-serif must resolve by default');
    assert.ok(defaults.mono.length > 0, '--font-mono must resolve by default');

    await page.goto(`${baseUrl}?stage=fonts-custom`, { waitUntil: 'load' });
    await page.locator('#open-font-dialog').click();
    await page.waitForSelector('#font-dialog-title');

    const custom = await page.evaluate(() => {
      const ff = (sel: string) => getComputedStyle(document.querySelector<HTMLElement>(sel)!).fontFamily;
      return {
        heading: ff('#font-heading'),
        body: ff('#font-body'),
        serif: ff('#font-serif'),
        monoProp: ff('#font-mono-prop'),
        monoFamily: ff('#font-mono-family'),
        proseDefault: ff('#prose-default p'),
        proseSerif: ff('#prose-serif p'),
        codePre: ff('#font-code pre'),
        dialogTitle: ff('#font-dialog-title'),
        dialogDesc: ff('#font-dialog-desc'),
      };
    });

    assert.ok(custom.heading.includes('Test Display'), `Heading must bind --font-display, got ${custom.heading}`);
    assert.ok(custom.body.includes('Test Sans'), `Text body must bind --font-sans, got ${custom.body}`);
    assert.ok(custom.serif.includes('Test Serif'), `Text family="serif" must bind --font-serif, got ${custom.serif}`);
    assert.ok(custom.monoProp.includes('Test Mono'), `Text mono must bind --font-mono, got ${custom.monoProp}`);
    assert.ok(custom.monoFamily.includes('Test Mono'), `Text family="mono" must bind --font-mono, got ${custom.monoFamily}`);
    assert.ok(custom.proseDefault.includes('Test Sans'), `Prose default must bind --font-sans, got ${custom.proseDefault}`);
    assert.ok(custom.proseSerif.includes('Test Serif'), `Prose family="serif" must bind --font-serif, got ${custom.proseSerif}`);
    assert.ok(custom.codePre.includes('Test Mono'), `CodeBlock pre must bind --font-mono, got ${custom.codePre}`);
    assert.ok(custom.dialogTitle.includes('Test Display'), `Portaled DialogTitle must inherit --font-display, got ${custom.dialogTitle}`);
    assert.ok(custom.dialogDesc.includes('Test Sans'), `Portaled DialogDescription must inherit --font-sans, got ${custom.dialogDesc}`);

    await page.close();
  });

  it('TreeView supports embedded mode, panelShellPadding cramping guard, and reduced-motion-safe hover/focus marquee', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const readTx = async (page: Awaited<ReturnType<Browser['newPage']>>, rowSel: string) =>
      page.evaluate((sel) => {
        const row = document.querySelector<HTMLElement>(sel)!;
        const inner =
          row.querySelector<HTMLElement>('[data-tree-label-text]') ??
          row.querySelector<HTMLElement>('[data-tree-label]') ??
          row.querySelector<HTMLElement>('span:last-of-type')!;
        const transform = getComputedStyle(inner).transform;
        if (!transform || transform === 'none') return 0;
        const m = transform.match(/matrix\(([^)]+)\)/);
        if (!m) return 0;
        const parts = m[1]!.split(',').map((v) => parseFloat(v.trim()));
        return parts[4] ?? 0;
      }, rowSel);

    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(`${baseUrl}?stage=tree-ltr`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const structure = await page.evaluate(() => {
      const embedded = document.querySelector<HTMLElement>('#tree-embedded-host [data-slot="tree-view"]')!;
      const eCs = getComputedStyle(embedded);
      const denseCard = document.querySelector<HTMLElement>('#tree-dense-collapsed [data-slot="tree-view"]')!;
      const dCs = getComputedStyle(denseCard);
      const dRect = denseCard.getBoundingClientRect();
      const longRow = document.querySelectorAll<HTMLElement>('#tree-marquee-host [role="treeitem"]')[1]!;
      const labelHolder = longRow.querySelector<HTMLElement>('[title]');
      return {
        embeddedBorder: parseFloat(eCs.borderTopWidth),
        embeddedPad: parseFloat(eCs.paddingTop),
        embeddedBg: eCs.backgroundColor,
        embeddedHasShape: embedded.classList.contains('monolith-shape'),
        densePad: parseFloat(dCs.paddingTop),
        denseShortSide: Math.min(dRect.width, dRect.height),
        longTitle: labelHolder?.getAttribute('title') ?? longRow.getAttribute('title') ?? '',
      };
    });

    assert.equal(structure.embeddedBorder, 0, 'TreeView variant="embedded" must remove outer border');
    assert.equal(structure.embeddedPad, 0, 'TreeView variant="embedded" must remove outer shell padding');
    assert.equal(structure.embeddedHasShape, false, 'TreeView variant="embedded" must not apply outer .monolith-shape');
    assert.ok(
      structure.embeddedBg === 'rgba(0, 0, 0, 0)' || structure.embeddedBg === 'transparent',
      `TreeView variant="embedded" must keep transparent background, got ${structure.embeddedBg}`,
    );

    const expectedDenseCollapsedR = cornerRadius(structure.denseShortSide, 0, 'dense');
    const expectedDenseSpaciousPad = Math.ceil(cardPadding(expectedDenseCollapsedR).md);
    assert.ok(
      structure.densePad >= expectedDenseSpaciousPad - 1,
      `Collapsed Dense card TreeView (shortSide=${structure.denseShortSide.toFixed(1)}px) must engage panelShellPadding (>= ${expectedDenseSpaciousPad}px), got ${structure.densePad}px`,
    );
    assert.equal(
      structure.longTitle,
      LONG_TREE_LABEL,
      'Overflowing TreeView row must expose full label via title attribute',
    );

    const shortRowSel = '#tree-marquee-host [role="treeitem"]:nth-of-type(1)';
    const longRowSel = '#tree-marquee-host [role="treeitem"]:nth-of-type(2)';

    // Short row does not translate on hover
    await page.locator(shortRowSel).hover();
    await page.waitForTimeout(450);
    assert.equal(await readTx(page, shortRowSel), 0, 'Non-overflowing TreeView label must not marquee');

    // Long overflowing row translates negatively in LTR on hover after dwell
    await page.locator(longRowSel).hover();
    await page.waitForTimeout(550);
    const ltrHoverTx = await readTx(page, longRowSel);
    assert.ok(
      ltrHoverTx < -10,
      `Overflowing TreeView label must translate negatively on hover in LTR, got tx=${ltrHoverTx.toFixed(1)}px`,
    );

    // Leaving row resets translation back toward 0
    await page.mouse.move(4, 4);
    await page.waitForTimeout(350);
    const afterLeaveTx = await readTx(page, longRowSel);
    assert.ok(Math.abs(afterLeaveTx) < 2, `TreeView marquee must reset after mouse leave, got tx=${afterLeaveTx.toFixed(1)}px`);

    // Keyboard focus triggers marquee as well
    await page.locator(longRowSel).focus();
    await page.waitForTimeout(550);
    const focusTx = await readTx(page, longRowSel);
    assert.ok(
      focusTx < -10,
      `Overflowing TreeView label must marquee on keyboard focus, got tx=${focusTx.toFixed(1)}px`,
    );

    // Reduced motion disables marquee translation while preserving title
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.mouse.move(4, 4);
    await page.locator(shortRowSel).focus();
    await page.waitForTimeout(100);
    await page.locator(longRowSel).hover();
    await page.waitForTimeout(450);
    const reducedTx = await readTx(page, longRowSel);
    assert.equal(reducedTx, 0, `prefers-reduced-motion: reduce must disable TreeView marquee, got tx=${reducedTx}`);

    // RTL marquee translates positively (+X)
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(`${baseUrl}?stage=tree-rtl`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.locator(longRowSel).hover();
    await page.waitForTimeout(550);
    const rtlTx = await readTx(page, longRowSel);
    assert.ok(
      rtlTx > 10,
      `Overflowing TreeView label must translate positively (+X) in RTL, got tx=${rtlTx.toFixed(1)}px`,
    );

    await page.close();
  });

  it('danger buttons stay >= 75 Lc under light brand accents and all status borders/inks meet APCA floors in Chromium', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const failures: string[] = [];

    for (const theme of ['dark', 'light'] as const) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      await page.goto(`${baseUrl}?stage=status-${theme}`, { waitUntil: 'load' });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

      const samples = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d')!;
        const toHex = (color: string, baseHex?: string) => {
          ctx.clearRect(0, 0, 1, 1);
          if (baseHex) {
            ctx.fillStyle = baseHex;
            ctx.fillRect(0, 0, 1, 1);
          }
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, 1, 1);
          const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
          return {
            hex: '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''),
            alpha: a,
          };
        };

        const resolveEffectiveBg = (el: HTMLElement): string => {
          const stack: string[] = [];
          for (let cur: HTMLElement | null = el; cur; cur = cur.parentElement) {
            const bg = getComputedStyle(cur).backgroundColor;
            const parsed = toHex(bg);
            if (parsed.alpha > 0) stack.push(bg);
            if (parsed.alpha >= 254) break;
          }
          stack.reverse();
          let hex = '#000000';
          for (const layer of stack) {
            hex = toHex(layer, hex).hex;
          }
          return hex;
        };

        const readDangerBtn = (sel: string) => {
          const el = document.querySelector<HTMLElement>(sel)!;
          const cs = getComputedStyle(el);
          const bg = resolveEffectiveBg(el);
          const fg = toHex(cs.color, bg).hex;
          return { fg, bg };
        };

        const invalidTargets: Array<[string, string]> = [
          ['Input', '#inv-input input'],
          ['Textarea', '#inv-textarea textarea'],
          ['Select', '#inv-select [data-slot="select-trigger"]'],
          ['Checkbox', '#inv-checkbox [role="checkbox"]'],
          ['NumberField', '#inv-number [data-slot="number-field"] > div'],
          ['Combobox', '#inv-combobox [data-slot="combobox"] > div'],
        ];
        const invalidBorders = invalidTargets.map(([label, sel]) => {
          const el = document.querySelector<HTMLElement>(sel)!;
          const cs = getComputedStyle(el);
          const parentBg = resolveEffectiveBg(el.parentElement!);
          const borderHex = toHex(cs.borderTopColor, parentBg).hex;
          return { label, borderHex, bgHex: parentBg, width: parseFloat(cs.borderTopWidth) };
        });

        const badges = (['success', 'warning', 'danger'] as const).map((role) => {
          const el = document.getElementById(`badge-${role}`)!;
          const cs = getComputedStyle(el);
          const parentBg = resolveEffectiveBg(el.parentElement!);
          const selfBg = resolveEffectiveBg(el);
          return {
            role,
            inkHex: toHex(cs.color, selfBg).hex,
            selfBg,
            borderHex: toHex(cs.borderTopColor, parentBg).hex,
            parentBg,
          };
        });

        const alerts = (['success', 'warning', 'danger'] as const).map((role) => {
          const el = document.querySelector<HTMLElement>(`#alert-${role} [data-slot="alert"]`)!;
          const cs = getComputedStyle(el);
          const parentBg = resolveEffectiveBg(el.parentElement!);
          const selfBg = resolveEffectiveBg(el);
          const icon = el.querySelector<HTMLElement>('[data-alert-icon]')!;
          return {
            role,
            iconHex: toHex(getComputedStyle(icon).color, selfBg).hex,
            selfBg,
            borderHex: toHex(cs.borderTopColor, parentBg).hex,
            parentBg,
          };
        });

        return {
          btnDanger: readDangerBtn('#btn-danger'),
          iconBtnDanger: readDangerBtn('#iconbtn-danger'),
          invalidBorders,
          badges,
          alerts,
        };
      });

      const btnLc = Math.abs(apcaContrast(samples.btnDanger.fg, samples.btnDanger.bg));
      if (btnLc < APCA_THRESHOLDS.primary) {
        failures.push(`${theme} Button[danger] under #facc15 accent: ${samples.btnDanger.fg} on ${samples.btnDanger.bg} = ${btnLc.toFixed(1)} < 75`);
      }
      const iconBtnLc = Math.abs(apcaContrast(samples.iconBtnDanger.fg, samples.iconBtnDanger.bg));
      if (iconBtnLc < APCA_THRESHOLDS.primary) {
        failures.push(`${theme} IconButton[danger] under #facc15 accent: ${samples.iconBtnDanger.fg} on ${samples.iconBtnDanger.bg} = ${iconBtnLc.toFixed(1)} < 75`);
      }

      for (const item of samples.invalidBorders) {
        const lc = Math.abs(apcaContrast(item.borderHex, item.bgHex));
        if (item.width <= 0 || lc < APCA_THRESHOLDS.borderControl) {
          failures.push(`${theme} invalid ${item.label} border: ${item.borderHex} on ${item.bgHex} = ${lc.toFixed(1)} < 30`);
        }
      }

      for (const badge of samples.badges) {
        const inkLc = Math.abs(apcaContrast(badge.inkHex, badge.selfBg));
        const borderLc = Math.abs(apcaContrast(badge.borderHex, badge.parentBg));
        if (inkLc < APCA_THRESHOLDS.secondary) {
          failures.push(`${theme} Badge[${badge.role}] ink: ${badge.inkHex} on ${badge.selfBg} = ${inkLc.toFixed(1)} < 60`);
        }
        if (borderLc < APCA_THRESHOLDS.borderControl) {
          failures.push(`${theme} Badge[${badge.role}] border: ${badge.borderHex} on ${badge.parentBg} = ${borderLc.toFixed(1)} < 30`);
        }
      }

      for (const alert of samples.alerts) {
        const iconLc = Math.abs(apcaContrast(alert.iconHex, alert.selfBg));
        const borderLc = Math.abs(apcaContrast(alert.borderHex, alert.parentBg));
        if (iconLc < APCA_THRESHOLDS.secondary) {
          failures.push(`${theme} Alert[${alert.role}] icon ink: ${alert.iconHex} on ${alert.selfBg} = ${iconLc.toFixed(1)} < 60`);
        }
        if (borderLc < APCA_THRESHOLDS.borderControl) {
          failures.push(`${theme} Alert[${alert.role}] border: ${alert.borderHex} on ${alert.parentBg} = ${borderLc.toFixed(1)} < 30`);
        }
      }

      await page.close();
    }

    assert.deepEqual(failures, [], `Status APCA Chromium failures:\n${failures.join('\n')}`);
  });

  it('DataTable and CodeBlock replace native scrollbars with corner-safe balanced overlay tracks and preserve single-stop keyboard topology', async (t) => {
    if (skipReason || !browser) return t.skip(skipReason ?? 'No browser');

    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    await page.goto(`${baseUrl}?stage=scroll`, { waitUntil: 'load' });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

    const report = await page.evaluate(() => {
      const inspectTable = (hostId: string) => {
        const shell = document.querySelector<HTMLElement>(`#${hostId} [data-slot="data-table"]`)!;
        const shellRect = shell.getBoundingClientRect();
        const outerR = parseFloat(shell.style.getPropertyValue('--r') || '0');
        const hTrack = shell.querySelector<HTMLElement>('[data-orientation="horizontal"]');
        const vTrack = shell.querySelector<HTMLElement>('[data-orientation="vertical"]');
        const table = shell.querySelector<HTMLElement>('table')!;
        const viewport = table.closest<HTMLElement>('[data-id$="-viewport"]') ?? table.parentElement!;
        const lastRow = shell.querySelector<HTMLElement>('tbody tr:last-of-type')!;
        const lastRowRect = lastRow.getBoundingClientRect();
        const hRect = hTrack?.getBoundingClientRect() ?? null;
        const vRect = vTrack?.getBoundingClientRect() ?? null;
        return {
          outerR,
          nativeScrollbarH: viewport.offsetHeight - viewport.clientHeight,
          viewportScrollableX: viewport.scrollWidth - viewport.clientWidth,
          viewportTabIndex: viewport.getAttribute('tabindex'),
          hasHTrack: Boolean(hTrack),
          hOpacityRest: hTrack ? parseFloat(getComputedStyle(hTrack).opacity) : 0,
          hLeftInset: hRect ? hRect.left - shellRect.left : -1,
          hRightInset: hRect ? shellRect.right - hRect.right : -1,
          hBottomGap: hRect ? shellRect.bottom - hRect.bottom : -1,
          hTopToLastRow: hRect ? hRect.top - lastRowRect.bottom : -1,
          hasVTrack: Boolean(vTrack),
          vTopInset: vRect ? vRect.top - shellRect.top : -1,
          vBottomInset: vRect ? shellRect.bottom - vRect.bottom : -1,
        };
      };

      const codeShell = document.querySelector<HTMLElement>('#code-scroll-host [data-slot="code-block"]')!;
      const codeRect = codeShell.getBoundingClientRect();
      const codeR = parseFloat(codeShell.style.getPropertyValue('--r') || '0');
      const codePre = codeShell.querySelector<HTMLElement>('pre')!;
      const codeHTrack = codeShell.querySelector<HTMLElement>('[data-orientation="horizontal"]');
      const codeHRect = codeHTrack?.getBoundingClientRect() ?? null;

      return {
        editorial: inspectTable('dt-editorial-host'),
        dense: inspectTable('dt-dense-host'),
        bounded: inspectTable('dt-bounded-host'),
        code: {
          outerR: codeR,
          nativeScrollbarH: codePre.offsetHeight - codePre.clientHeight,
          overflowX: codePre.scrollWidth - codePre.clientWidth,
          overflowEnd: codeShell.getAttribute('data-overflow-end'),
          hasHTrack: Boolean(codeHTrack),
          hOpacityRest: codeHTrack ? parseFloat(getComputedStyle(codeHTrack).opacity) : 0,
          hLeftInset: codeHRect ? codeHRect.left - codeRect.left : -1,
          hRightInset: codeHRect ? codeRect.right - codeHRect.right : -1,
          hBottomGap: codeHRect ? codeRect.bottom - codeHRect.bottom : -1,
        },
      };
    });

    // Editorial & Dense overflowing DataTables
    for (const [label, data] of [
      ['editorial', report.editorial],
      ['dense', report.dense],
    ] as const) {
      const minClear = Math.ceil(cornerClearance(data.outerR));
      assert.ok(data.viewportScrollableX > 40, `${label} DataTable must overflow horizontally inside 380px host`);
      assert.equal(data.nativeScrollbarH, 0, `${label} DataTable must hide native browser scrollbar (got ${data.nativeScrollbarH}px)`);
      assert.equal(data.hasHTrack, true, `${label} DataTable must render custom Base UI horizontal scrollbar`);
      assert.ok(data.hOpacityRest >= 0.25, `${label} DataTable custom horizontal scrollbar must be subtly visible at rest when overflowing, got opacity=${data.hOpacityRest}`);
      assert.ok(
        data.hLeftInset >= minClear - 1 && data.hRightInset >= minClear - 1,
        `${label} DataTable horizontal scrollbar inset (${data.hLeftInset.toFixed(1)}/${data.hRightInset.toFixed(1)}px) must clear ceil(C(R))=${minClear}px`,
      );
      assert.ok(
        data.hBottomGap >= 3 && data.hTopToLastRow >= 3,
        `${label} DataTable scrollbar must keep balanced >=3px breathing both below (${data.hBottomGap.toFixed(1)}px) and above to last row (${data.hTopToLastRow.toFixed(1)}px)`,
      );
      assert.ok(
        Math.abs(data.hBottomGap - data.hTopToLastRow) <= 3.5,
        `${label} DataTable scrollbar must be optically centered between outer border (${data.hBottomGap.toFixed(1)}px) and last row (${data.hTopToLastRow.toFixed(1)}px)`,
      );
    }

    // Bounded maxHeight DataTable enables vertical custom scrollbar + sticky header
    const boundedMinClear = Math.ceil(cornerClearance(report.bounded.outerR));
    assert.equal(report.bounded.hasVTrack, true, 'DataTable with maxHeight must render custom vertical scrollbar');
    assert.ok(
      report.bounded.vTopInset >= boundedMinClear - 1 && report.bounded.vBottomInset >= boundedMinClear - 1,
      `Bounded DataTable vertical scrollbar inset (${report.bounded.vTopInset.toFixed(1)}/${report.bounded.vBottomInset.toFixed(1)}px) must clear ceil(C(R))=${boundedMinClear}px`,
    );

    const stickyAfterScroll = await page.evaluate(async () => {
      const shell = document.querySelector<HTMLElement>('#dt-bounded-host [data-slot="data-table"]')!;
      const table = shell.querySelector<HTMLElement>('table')!;
      const viewport = table.closest<HTMLElement>('[data-id$="-viewport"]') ?? table.parentElement!;
      const thead = shell.querySelector<HTMLElement>('thead')!;
      const beforeTop = thead.getBoundingClientRect().top;
      viewport.scrollTop = 140;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const afterTop = thead.getBoundingClientRect().top;
      return { scrollTop: viewport.scrollTop, drift: Math.abs(afterTop - beforeTop) };
    });
    assert.ok(stickyAfterScroll.scrollTop > 50, 'Bounded DataTable viewport must scroll vertically');
    assert.ok(stickyAfterScroll.drift <= 20, `Sticky thead must stay pinned inside bounded DataTable, drifted ${stickyAfterScroll.drift.toFixed(1)}px`);

    // Keyboard tab topology on overflowing selectable DataTable must remain strictly ['input', 'button', 'tr']
    await page.locator('#dt-editorial-host input[type="checkbox"]').first().focus();
    const tabTags = ['input'];
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('Tab');
      const hit = await page.evaluate(() => {
        const active = document.activeElement as HTMLElement | null;
        if (!active || !active.closest('#dt-editorial-host')) return null;
        return active.tagName.toLowerCase();
      });
      if (!hit) break;
      tabTags.push(hit);
    }
    assert.deepEqual(
      tabTags,
      ['input', 'button', 'tr'],
      `Overflowing DataTable ScrollArea viewport must not steal a Tab stop, walked ${tabTags.join(' -> ')}`,
    );

    // CodeBlock custom scrollbar + pre scroll viewport + overflow flags
    const codeMinClear = Math.ceil(cornerClearance(report.code.outerR));
    assert.ok(report.code.overflowX > 40, 'CodeBlock must overflow horizontally inside 380px host');
    assert.equal(report.code.nativeScrollbarH, 0, `CodeBlock <pre> must hide native scrollbar, got ${report.code.nativeScrollbarH}px`);
    assert.equal(report.code.hasHTrack, true, 'CodeBlock must render custom horizontal scrollbar track');
    assert.ok(report.code.hOpacityRest >= 0.25, `CodeBlock horizontal scrollbar must be subtly visible at rest when overflowing, got opacity=${report.code.hOpacityRest}`);
    assert.ok(
      report.code.hLeftInset >= codeMinClear - 1 && report.code.hRightInset >= codeMinClear - 1,
      `CodeBlock horizontal scrollbar inset (${report.code.hLeftInset.toFixed(1)}/${report.code.hRightInset.toFixed(1)}px) must clear ceil(C(R))=${codeMinClear}px`,
    );
    assert.ok(report.code.hBottomGap >= 2, `CodeBlock horizontal scrollbar must stay clear of bottom border (${report.code.hBottomGap.toFixed(1)}px)`);
    assert.equal(report.code.overflowEnd, 'true', 'Overflowing CodeBlock must still expose data-overflow-end="true"');

    const codeAfterScroll = await page.evaluate(async () => {
      const shell = document.querySelector<HTMLElement>('#code-scroll-host [data-slot="code-block"]')!;
      const pre = shell.querySelector<HTMLElement>('pre')!;
      pre.scrollLeft = pre.scrollWidth;
      pre.dispatchEvent(new Event('scroll'));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return {
        overflowStart: shell.getAttribute('data-overflow-start'),
        overflowEnd: shell.getAttribute('data-overflow-end'),
      };
    });
    assert.equal(codeAfterScroll.overflowStart, 'true', 'Scrolling CodeBlock <pre> right must flip data-overflow-start="true"');
    assert.notEqual(codeAfterScroll.overflowEnd, 'true', 'Scrolling CodeBlock <pre> to right edge must clear data-overflow-end');

    await page.close();
  });
});
