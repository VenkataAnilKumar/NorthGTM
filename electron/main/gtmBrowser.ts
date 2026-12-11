// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { BrowserWindow, session, type Session } from 'electron';
import log from 'electron-log';
import crypto from 'node:crypto';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import net from 'node:net';

// The GTM browser host (ADR 0003, section 1): the Brain asks it to open one
// page in a hidden window on a throwaway in-memory session and gets back the
// page's title, text and links.

const LOOPBACK_HOST = '127.0.0.1';
const MAX_BODY_BYTES = 64 * 1024;
const MAX_CHARS_LIMIT = 12_000;
// Same caps as MAX_LINKS and MAX_LINK_URL_CHARS in backend/app/gtm/fetch_tool.py.
const MAX_LINKS = 150;
const MAX_LINK_URL_CHARS = 300;
const PAGE_TIMEOUT_MS = 20_000;
const SETTLE_MS = 1_500;
const MAX_OPEN_PAGES = 2;
// Matches the User-Agent of fetch_url (R-14).
const USER_AGENT = 'NorthGTM-research';
// The Brain's test-only switch for loopback fixtures; read from the process
// environment, as fetch_tool.allow_private_hosts does.
const ALLOW_PRIVATE_ENV = 'NORTHGTM_GTM_ALLOW_PRIVATE_FETCH';

export type ErrorCode =
  | 'blocked_address'
  | 'timeout'
  | 'load_failed'
  | 'bad_request'
  | 'unauthorized';

export class OpenError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string
  ) {
    super(message);
  }
}

export interface OpenRequest {
  url: string;
  maxChars: number;
}

export interface PageResult {
  final_url: string;
  title: string;
  text: string;
  links: string[];
  redirected_to: string | null;
}

export interface GtmBrowserRuntime {
  url: string;
  token: string;
}

// The address ranges fetch_tool.py refuses (Python's is_private, is_loopback,
// is_link_local, is_reserved, is_multicast, is_unspecified), plus CGNAT.
const BLOCKED = new net.BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  BLOCKED.addSubnet(address, prefix, 'ipv4');
}
for (const [address, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['64:ff9b:1::', 48],
  ['100::', 64],
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
] as const) {
  BLOCKED.addSubnet(address, prefix, 'ipv6');
}

// Kept apart from BLOCKED: BlockList checks IPv4 addresses against IPv6 rules
// in their mapped form, so this range there would block every IPv4 address.
const IPV4_MAPPED = new net.BlockList();
IPV4_MAPPED.addSubnet('::ffff:0:0', 96, 'ipv6');

/** True when `address` is private, local or not a public unicast address. */
export function isBlockedAddress(address: string): boolean {
  const bare = address.split('%')[0];
  const family = net.isIP(bare);
  if (family === 4) return BLOCKED.check(bare, 'ipv4');
  if (family === 6) {
    return IPV4_MAPPED.check(bare, 'ipv6') || BLOCKED.check(bare, 'ipv6');
  }
  return true;
}

export type RequestVerdict = 'allowed' | 'blocked' | 'unresolved';

/**
 * Decide whether the page may make a request to `url`. Web requests are
 * allowed only when every address the host resolves to is public; data:,
 * blob: and about: stay inside the page; every other scheme is refused.
 */
export async function checkRequestUrl(
  url: string,
  resolveHost: (host: string) => Promise<string[]>,
  allowPrivate: boolean
): Promise<RequestVerdict> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'blocked';
  }
  if (['data:', 'blob:', 'about:'].includes(parsed.protocol)) return 'allowed';
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return 'blocked';
  }
  if (allowPrivate) return 'allowed';
  const host = parsed.hostname.replace(/^\[(.*)\]$/, '$1');
  if (net.isIP(host)) return isBlockedAddress(host) ? 'blocked' : 'allowed';
  let addresses: string[];
  try {
    addresses = await resolveHost(host);
  } catch {
    return 'unresolved';
  }
  if (addresses.length === 0) return 'unresolved';
  return addresses.some(isBlockedAddress) ? 'blocked' : 'allowed';
}

/** Validate a `/open` body. Throws OpenError(400) on anything else. */
export function parseOpenRequest(body: string): OpenRequest {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw new OpenError(400, 'bad_request', 'the body is not JSON');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new OpenError(400, 'bad_request', 'the body must be a JSON object');
  }
  const { url, max_chars: maxChars } = value as Record<string, unknown>;
  if (typeof url !== 'string') {
    throw new OpenError(400, 'bad_request', 'url must be a string');
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new OpenError(400, 'bad_request', 'url is not a valid URL');
  }
  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    !parsed.hostname
  ) {
    throw new OpenError(400, 'bad_request', 'url must be http or https');
  }
  if (
    typeof maxChars !== 'number' ||
    !Number.isInteger(maxChars) ||
    maxChars < 1 ||
    maxChars > MAX_CHARS_LIMIT
  ) {
    throw new OpenError(
      400,
      'bad_request',
      `max_chars must be a whole number from 1 to ${MAX_CHARS_LIMIT}`
    );
  }
  return { url, maxChars };
}

/** Absolute http(s) links, de-duplicated, at most MAX_LINKS. */
export function pickLinks(hrefs: unknown): string[] {
  if (!Array.isArray(hrefs)) return [];
  const links: string[] = [];
  for (const href of hrefs) {
    if (links.length >= MAX_LINKS) break;
    if (typeof href !== 'string' || href.length > MAX_LINK_URL_CHARS) continue;
    let parsed: URL;
    try {
      parsed = new URL(href);
    } catch {
      continue;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
    if (!links.includes(href)) links.push(href);
  }
  return links;
}

/** Runs at most `limit` tasks at once; the rest wait in arrival order. */
export class PageLimiter {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.limit) {
      this.active += 1;
    } else {
      // The finishing task hands its slot over, so `active` stays the same.
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active -= 1;
    }
  }
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '(invalid URL)';
  }
}

// Runs in an isolated world, so the page's own scripts can't change what the
// DOM getters return. `maxChars` is a validated integer.
function readPageScript(maxChars: number): string {
  return `(() => {
    const links = [];
    for (const a of document.querySelectorAll('a[href]')) {
      if (!a.getAttribute('href').trim().startsWith('#')) links.push(a.href);
    }
    const text = document.body ? document.body.innerText : '';
    return { title: document.title, text: text.slice(0, ${maxChars}), links };
  })()`;
}

// The verdict on the first main-frame request, which is the page itself; any
// later main-frame request is a navigation that loadAndRead stops.
interface MainFrameVerdict {
  verdict: RequestVerdict | null;
}

function lockDownSession(
  ses: Session,
  mainFrame: MainFrameVerdict,
  allowPrivate: boolean
): void {
  ses.setUserAgent(USER_AGENT);
  ses.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false)
  );
  ses.setPermissionCheckHandler(() => false);
  ses.on('will-download', (event) => event.preventDefault());
  const resolve = async (host: string) =>
    (await ses.resolveHost(host)).endpoints.map((item) => item.address);
  ses.webRequest.onBeforeRequest((details, callback) => {
    void checkRequestUrl(details.url, resolve, allowPrivate).then(
      (verdict) => {
        if (details.resourceType === 'mainFrame' && !mainFrame.verdict) {
          mainFrame.verdict = verdict;
        }
        callback({ cancel: verdict !== 'allowed' });
      },
      () => callback({ cancel: true })
    );
  });
}

function loadAndRead(
  win: BrowserWindow,
  request: OpenRequest,
  mainFrame: MainFrameVerdict
): Promise<PageResult> {
  const contents = win.webContents;
  return new Promise<PageResult>((resolve, reject) => {
    let settled = false;
    let started = false;
    let status = 0;
    const timer = setTimeout(
      () =>
        fail(
          new OpenError(504, 'timeout', 'the page did not load in 20 seconds')
        ),
      PAGE_TIMEOUT_MS
    );
    const settle = (): boolean => {
      if (settled) return false;
      settled = true;
      clearTimeout(timer);
      return true;
    };
    function fail(error: OpenError): void {
      if (settle()) reject(error);
    }
    const stopAt = (target: string): void => {
      if (!settle()) return;
      // No contents.stop(): called inside did-start-navigation it crashed
      // Electron 33. openPage destroys the window as soon as this resolves.
      const current = contents.getURL();
      resolve({
        final_url: current && current !== 'about:blank' ? current : request.url,
        title: '',
        text: '',
        links: [],
        redirected_to: target,
      });
    };

    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-redirect', (details) => {
      if (!details.isMainFrame) return;
      details.preventDefault();
      stopAt(details.url);
    });
    contents.on('will-navigate', (details) => {
      if (details.isSameDocument) return;
      details.preventDefault();
      stopAt(details.url);
    });
    contents.on('did-start-navigation', (details) => {
      if (!details.isMainFrame || details.isSameDocument) return;
      if (!started) {
        started = true;
        return;
      }
      stopAt(details.url);
    });
    contents.on('did-navigate', (_event, _url, httpResponseCode) => {
      status = httpResponseCode;
    });
    contents.on('render-process-gone', () =>
      fail(new OpenError(502, 'load_failed', 'the page stopped responding'))
    );

    contents.loadURL(request.url).then(
      async () => {
        if (settled) return;
        if (status >= 400) {
          fail(
            new OpenError(
              502,
              'load_failed',
              `the page answered HTTP ${status}`
            )
          );
          return;
        }
        await new Promise((wait) => setTimeout(wait, SETTLE_MS));
        if (settled) return;
        let page: Record<string, unknown> | undefined;
        try {
          page = await contents.executeJavaScriptInIsolatedWorld(1000, [
            { code: readPageScript(request.maxChars) },
          ]);
        } catch {
          fail(new OpenError(502, 'load_failed', 'the page could not be read'));
          return;
        }
        if (!settle()) return;
        resolve({
          final_url: contents.getURL(),
          title: typeof page?.title === 'string' ? page.title : '',
          text:
            typeof page?.text === 'string'
              ? page.text.slice(0, request.maxChars)
              : '',
          links: pickLinks(page?.links),
          redirected_to: null,
        });
      },
      (error: unknown) => {
        if (mainFrame.verdict === 'blocked') {
          fail(
            new OpenError(
              403,
              'blocked_address',
              'private and local addresses cannot be opened'
            )
          );
        } else if (mainFrame.verdict === 'unresolved') {
          fail(new OpenError(502, 'load_failed', 'the host has no address'));
        } else {
          const code = (error as { code?: unknown })?.code;
          fail(
            new OpenError(
              502,
              'load_failed',
              typeof code === 'string' ? code : 'the page did not load'
            )
          );
        }
      }
    );
  });
}

/** Open one page on a fresh in-memory session; nothing outlives the call. */
// Hidden research windows, so app code that looks for its main window
// among all windows can skip them.
const researchWindows = new WeakSet<BrowserWindow>();

export function isGtmBrowserWindow(win: BrowserWindow): boolean {
  return researchWindows.has(win);
}

/** All windows except hidden research windows. */
export function appWindows(): BrowserWindow[] {
  return BrowserWindow.getAllWindows().filter((w) => !researchWindows.has(w));
}

// Electron never frees a session, so a page reuses the partition of an
// earlier one that has finished, after its data was cleared: at most one
// session per page open at the same time.
const idlePartitions: string[] = [];

export async function openPage(
  request: OpenRequest,
  options: { proxyUrl: string | null; allowPrivate: boolean }
): Promise<PageResult> {
  // No `persist:` prefix: the session lives in memory only.
  const partition =
    idlePartitions.pop() ?? `gtm-browser-${crypto.randomUUID()}`;
  const ses = session.fromPartition(partition);
  const mainFrame: MainFrameVerdict = { verdict: null };
  let win: BrowserWindow | null = null;
  try {
    lockDownSession(ses, mainFrame, options.allowPrivate);
    // Set on every page: a reused session keeps an earlier page's proxy.
    await ses.setProxy(
      options.proxyUrl ? { proxyRules: options.proxyUrl } : { mode: 'direct' }
    );
    win = new BrowserWindow({
      show: false,
      webPreferences: {
        partition,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: true,
      },
    });
    researchWindows.add(win);
    return await loadAndRead(win, request, mainFrame);
  } finally {
    if (win && !win.isDestroyed()) win.destroy();
    ses.webRequest.onBeforeRequest(null);
    ses.removeAllListeners('will-download');
    await Promise.allSettled([ses.clearStorageData(), ses.clearCache()]);
    idlePartitions.push(partition);
  }
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: Record<string, unknown>
): void {
  const value = JSON.stringify(body);
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(value),
  });
  response.end(value);
}

function sendError(response: ServerResponse, error: OpenError): void {
  sendJson(response, error.status, {
    error: error.code,
    message: error.message,
  });
}

export function isAuthorized(
  header: string | undefined,
  token: string
): boolean {
  if (typeof header !== 'string') return false;
  const actual = Buffer.from(header, 'utf8');
  const expected = Buffer.from(`Bearer ${token}`, 'utf8');
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    request.on('error', reject);
    request.on('end', () => {
      if (tooLarge) {
        reject(new OpenError(400, 'bad_request', 'the body is over 64 KiB'));
      } else {
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });
  });
}

export type PageOpener = typeof openPage;

export class GtmBrowserHost {
  private server: http.Server | null = null;
  private runtime: GtmBrowserRuntime | null = null;
  private readonly limiter = new PageLimiter(MAX_OPEN_PAGES);
  proxyUrl: string | null = null;

  constructor(
    private readonly open: PageOpener = openPage,
    private readonly allowPrivate: boolean = ['1', 'true', 'yes'].includes(
      (process.env[ALLOW_PRIVATE_ENV] ?? '').trim()
    )
  ) {}

  async start(): Promise<GtmBrowserRuntime> {
    if (this.runtime) return this.runtime;
    const token = crypto.randomBytes(32).toString('hex');
    const server = http.createServer((request, response) => {
      void this.handle(request, response, token);
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, LOOPBACK_HOST, () => {
        server.off('error', reject);
        resolve();
      });
    });
    const address = server.address();
    if (!address || typeof address === 'string') {
      server.close();
      throw new Error('the GTM browser host did not bind a TCP port');
    }
    this.server = server;
    this.runtime = { url: `http://${LOOPBACK_HOST}:${address.port}`, token };
    return this.runtime;
  }

  async close(): Promise<void> {
    const server = this.server;
    this.server = null;
    this.runtime = null;
    if (!server) return;
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }

  private async handle(
    request: IncomingMessage,
    response: ServerResponse,
    token: string
  ): Promise<void> {
    if (!isAuthorized(request.headers.authorization, token)) {
      request.resume();
      sendError(
        response,
        new OpenError(401, 'unauthorized', 'a valid bearer token is required')
      );
      return;
    }
    if (request.method !== 'POST' || request.url !== '/open') {
      request.resume();
      sendError(
        response,
        new OpenError(404, 'bad_request', 'only POST /open is served')
      );
      return;
    }
    let host = '';
    try {
      const target = parseOpenRequest(await readBody(request));
      host = hostOf(target.url);
      const result = await this.limiter.run(() =>
        this.open(target, {
          proxyUrl: this.proxyUrl,
          allowPrivate: this.allowPrivate,
        })
      );
      sendJson(response, 200, { ...result });
    } catch (error) {
      if (error instanceof OpenError) {
        if (host) log.info(`[GTM browser] ${host}: ${error.code}`);
        sendError(response, error);
      } else {
        log.error(`[GTM browser] ${host || 'request'} failed`, error);
        sendError(
          response,
          new OpenError(502, 'load_failed', 'the page could not be read')
        );
      }
    }
  }
}

let host: GtmBrowserHost | null = null;

/**
 * Start the host once per app run and return its address and token for the
 * Brain's environment. `proxyUrl` is the opt-in research proxy; a later call
 * replaces it for pages opened from then on.
 */
export async function ensureGtmBrowserHost(
  proxyUrl: string | null
): Promise<GtmBrowserRuntime> {
  host ??= new GtmBrowserHost();
  host.proxyUrl = proxyUrl;
  return host.start();
}

export async function closeGtmBrowserHost(): Promise<void> {
  const current = host;
  host = null;
  await current?.close();
}
