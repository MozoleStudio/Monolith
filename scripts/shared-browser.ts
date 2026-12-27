import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserServer } from 'playwright';

const BROWSER_WS_ENV = 'MONOLITH_BROWSER_WS_ENDPOINT';
const BROWSER_WS_POOL_ENV = 'MONOLITH_BROWSER_WS_ENDPOINTS';
let acquireCounter = 0;

/** Locates an installed Playwright/system Chromium binary without requiring network downloads. */
export function findSystemChromium(): string | undefined {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    '/opt/playwright-browsers',
    join(process.env.HOME ?? '', '.cache/ms-playwright'),
  ].filter((dir): dir is string => Boolean(dir));

  for (const base of roots) {
    if (!existsSync(base)) continue;
    let entries: string[];
    try {
      entries = readdirSync(base)
        .filter((dir) => dir.startsWith('chromium-'))
        .sort()
        .reverse();
    } catch {
      continue;
    }
    for (const dir of entries) {
      for (const rel of ['chrome-linux64/chrome', 'chrome-linux/chrome']) {
        const candidate = join(base, dir, rel);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

export interface AcquireBrowserOptions {
  /** Keeps native scrollbars visible (required by scrollbar-compensation tests). */
  visibleScrollbars?: boolean;
  /** Additional Chromium launch arguments; bypasses shared server when supplied. */
  args?: string[];
  /** Launches a dedicated local Chromium process instead of sharing the global CDP socket. */
  isolated?: boolean;
}

export interface SharedBrowserHandle {
  wsEndpoint: string;
  close: () => Promise<void>;
}

export interface SharedBrowserPoolHandle extends SharedBrowserHandle {
  wsEndpoints: string[];
}

/**
 * Starts one shared Playwright Chromium server that worker processes connect to over WebSocket.
 * Each connected client owns isolated BrowserContexts and closes only its own connection on exit.
 */
export async function startSharedBrowserServer(): Promise<SharedBrowserHandle> {
  const executablePath = findSystemChromium();
  const server: BrowserServer = await chromium.launchServer({
    headless: true,
    executablePath,
  });
  return {
    wsEndpoint: server.wsEndpoint(),
    close: async () => {
      await server.close();
    },
  };
}

/**
 * Starts a pool of headless Playwright Chromium servers so concurrent test workers distribute
 * CDP traffic across multiple browser processes instead of bottlenecking on a single event loop.
 */
export async function startSharedBrowserPool(count: number): Promise<SharedBrowserPoolHandle> {
  const size = Math.max(1, Math.trunc(count));
  const executablePath = findSystemChromium();
  const servers = await Promise.all(
    Array.from({ length: size }, () =>
      chromium.launchServer({
        headless: true,
        executablePath,
      }),
    ),
  );
  const wsEndpoints = servers.map((server) => server.wsEndpoint());
  return {
    wsEndpoints,
    wsEndpoint: wsEndpoints[0]!,
    close: async () => {
      await Promise.allSettled(servers.map((server) => server.close()));
    },
  };
}

/**
 * Connects to the shared Chromium pool/server when active (and no custom launch flags are
 * requested); otherwise launches a local headless browser.
 */
export async function acquireBrowser(options?: AcquireBrowserOptions): Promise<Browser> {
  const poolRaw = process.env[BROWSER_WS_POOL_ENV];
  const endpoints = poolRaw
    ? poolRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : process.env[BROWSER_WS_ENV]
      ? [process.env[BROWSER_WS_ENV]!]
      : [];
  const needsCustomLaunch =
    Boolean(options?.isolated) ||
    Boolean(options?.visibleScrollbars) ||
    Boolean(options?.args && options.args.length > 0);

  if (endpoints.length > 0 && !needsCustomLaunch) {
    const idx = (process.pid + acquireCounter++) % endpoints.length;
    return chromium.connect(endpoints[idx]!);
  }

  return chromium.launch({
    headless: true,
    executablePath: findSystemChromium(),
    ...(options?.visibleScrollbars ? { ignoreDefaultArgs: ['--hide-scrollbars'] } : {}),
    ...(options?.args && options.args.length > 0 ? { args: options.args } : {}),
  });
}
