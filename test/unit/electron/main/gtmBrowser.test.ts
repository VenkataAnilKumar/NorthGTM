// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const electron = vi.hoisted(() => ({
  sessions: [] as any[],
  windows: [] as any[],
  resolved: {} as Record<string, string[]>,
}));

vi.mock('electron-log', () => ({
  default: { info: vi.fn(), error: vi.fn() },
}));

vi.mock('electron', async () => {
  const { EventEmitter: Emitter } = await import('node:events');
  class FakeSession extends Emitter {
    beforeRequest: ((details: any, callback: any) => void) | null = null;
    setUserAgent = vi.fn();
    setPermissionRequestHandler = vi.fn();
    setPermissionCheckHandler = vi.fn();
    setProxy = vi.fn(async () => undefined);
    clearStorageData = vi.fn(async () => undefined);
    clearCache = vi.fn(async () => undefined);
    resolveHost = vi.fn(async (host: string) => {
      const addresses = electron.resolved[host];
      if (!addresses) throw new Error('ERR_NAME_NOT_RESOLVED');
      return { endpoints: addresses.map((address) => ({ address })) };
    });
    webRequest = {
      onBeforeRequest: (listener: any) => {
        this.beforeRequest = listener;
      },
    };
    constructor(readonly partition: string) {
      super();
    }
  }
  class FakeContents extends Emitter {
    url = '';
    load: { resolve: () => void; reject: (error: unknown) => void } | null =
      null;
    setWindowOpenHandler = vi.fn();
    getURL = () => this.url;
    executeJavaScriptInIsolatedWorld = vi.fn();
    loadURL = vi.fn(
      (url: string) =>
        new Promise<void>((resolve, reject) => {
          this.url = url;
          this.load = { resolve, reject };
        })
    );
  }
  class FakeWindow {
    static getAllWindows = () => electron.windows;
    webContents = new FakeContents();
    destroyed = false;
    constructor(readonly options: any) {
      electron.windows.push(this);
    }
    destroy() {
      this.destroyed = true;
    }
    isDestroyed() {
      return this.destroyed;
    }
  }
  return {
    BrowserWindow: FakeWindow,
    session: {
      fromPartition: (partition: string) => {
        const ses = new FakeSession(partition);
        electron.sessions.push(ses);
        return ses;
      },
    },
  };
});

import {
  GtmBrowserHost,
  OpenError,
  PageLimiter,
  appWindows,
  checkRequestUrl,
  isBlockedAddress,
  openPage,
  parseOpenRequest,
  pickLinks,
  type PageOpener,
  type PageResult,
} from '../../../../electron/main/gtmBrowser';

const PAGE: PageResult = {
  final_url: 'https://example.com/',
  title: 'Example',
  text: 'Hello',
  links: ['https://example.com/about'],
  redirected_to: null,
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('parseOpenRequest', () => {
  it('accepts an http(s) URL and a max_chars in range', () => {
    expect(
      parseOpenRequest('{"url":"https://example.com/a?b=1","max_chars":3000}')
    ).toEqual({ url: 'https://example.com/a?b=1', maxChars: 3000 });
    expect(
      parseOpenRequest('{"url":"http://example.com","max_chars":12000}')
    ).toEqual({ url: 'http://example.com', maxChars: 12000 });
  });

  it.each([
    ['not json', '{'],
    ['an array', '[]'],
    ['no url', '{"max_chars":10}'],
    ['a relative url', '{"url":"/a","max_chars":10}'],
    ['a file url', '{"url":"file:///etc/passwd","max_chars":10}'],
    ['a javascript url', '{"url":"javascript:alert(1)","max_chars":10}'],
    ['max_chars 0', '{"url":"https://a.com","max_chars":0}'],
    ['max_chars over 12000', '{"url":"https://a.com","max_chars":12001}'],
    ['a fractional max_chars', '{"url":"https://a.com","max_chars":1.5}'],
    ['a string max_chars', '{"url":"https://a.com","max_chars":"10"}'],
  ])('refuses %s with 400 bad_request', (_name, body) => {
    expect(() => parseOpenRequest(body)).toThrowError(OpenError);
    try {
      parseOpenRequest(body);
    } catch (error) {
      expect((error as OpenError).status).toBe(400);
      expect((error as OpenError).code).toBe('bad_request');
    }
  });
});

describe('isBlockedAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.16.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '0.1.2.3',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    '::ffff:8.8.8.8',
    'fd00::1',
    'fe80::1%eth0',
    'ff02::1',
    'not an address',
  ])('blocks %s', (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(['8.8.8.8', '93.184.215.14', '2606:4700:4700::1111'])(
    'allows %s',
    (address) => {
      expect(isBlockedAddress(address)).toBe(false);
    }
  );
});

describe('checkRequestUrl', () => {
  const resolve = async (host: string) => {
    if (host === 'public.test') return ['93.184.215.14'];
    if (host === 'mixed.test') return ['93.184.215.14', '10.0.0.1'];
    throw new Error('no address');
  };

  it('allows public hosts and in-page schemes', async () => {
    for (const url of [
      'https://public.test/a',
      'http://8.8.8.8/',
      'data:text/plain,hi',
      'blob:https://public.test/1',
      'about:blank',
    ]) {
      expect(await checkRequestUrl(url, resolve, false)).toBe('allowed');
    }
  });

  it('blocks private literals, mixed answers and other schemes', async () => {
    for (const url of [
      'http://127.0.0.1:8000/',
      'http://[::1]/',
      'https://mixed.test/',
      'file:///etc/passwd',
      'ws://public.test/',
      'chrome://settings',
    ]) {
      expect(await checkRequestUrl(url, resolve, false)).toBe('blocked');
    }
  });

  it('reports a host with no address as unresolved', async () => {
    expect(await checkRequestUrl('https://none.test/', resolve, false)).toBe(
      'unresolved'
    );
  });

  it('lets the test switch through private addresses but not other schemes', async () => {
    expect(await checkRequestUrl('http://127.0.0.1/', resolve, true)).toBe(
      'allowed'
    );
    expect(await checkRequestUrl('file:///etc/passwd', resolve, true)).toBe(
      'blocked'
    );
  });
});

describe('pickLinks', () => {
  it('keeps unique http(s) links up to 300 characters', () => {
    expect(
      pickLinks([
        'https://a.com/1',
        'https://a.com/1',
        'mailto:x@a.com',
        'javascript:void(0)',
        `https://a.com/${'x'.repeat(300)}`,
        42,
        'http://a.com/2',
      ])
    ).toEqual(['https://a.com/1', 'http://a.com/2']);
    expect(pickLinks('nope')).toEqual([]);
  });

  it('returns at most 150 links', () => {
    const hrefs = Array.from({ length: 200 }, (_, i) => `https://a.com/${i}`);
    expect(pickLinks(hrefs)).toHaveLength(150);
  });
});

describe('PageLimiter', () => {
  it('runs at most 2 tasks and starts waiting ones in order', async () => {
    const limiter = new PageLimiter(2);
    const gates = [deferred<void>(), deferred<void>(), deferred<void>()];
    const started: number[] = [];
    let active = 0;
    let peak = 0;
    const runs = gates.map((gate, index) =>
      limiter.run(async () => {
        started.push(index);
        active += 1;
        peak = Math.max(peak, active);
        await gate.promise;
        active -= 1;
        return index;
      })
    );
    await Promise.resolve();
    expect(started).toEqual([0, 1]);
    gates[1].resolve();
    await runs[1];
    await Promise.resolve();
    expect(started).toEqual([0, 1, 2]);
    gates[0].resolve();
    gates[2].resolve();
    expect(await Promise.all(runs)).toEqual([0, 1, 2]);
    expect(peak).toBe(2);
  });

  it('frees the slot when a task fails', async () => {
    const limiter = new PageLimiter(1);
    await expect(
      limiter.run(async () => {
        throw new Error('boom');
      })
    ).rejects.toThrow('boom');
    expect(await limiter.run(async () => 'next')).toBe('next');
  });
});

describe('GtmBrowserHost', () => {
  let host: GtmBrowserHost;
  let opener: ReturnType<typeof vi.fn<PageOpener>>;
  let url: string;
  let token: string;

  const post = (body: string, auth: string | null = `Bearer ${token}`) =>
    fetch(`${url}/open`, {
      method: 'POST',
      headers: auth ? { authorization: auth } : {},
      body,
    });

  beforeEach(async () => {
    opener = vi.fn<PageOpener>(async () => PAGE);
    host = new GtmBrowserHost(opener, false);
    host.proxyUrl = 'http://proxy.test:8080';
    ({ url, token } = await host.start());
  });

  afterEach(async () => {
    await host.close();
  });

  it('binds to loopback with a 32-byte hex token', () => {
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns the page for an authorized request', async () => {
    const response = await post(
      '{"url":"https://example.com/","max_chars":100}'
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(PAGE);
    expect(opener).toHaveBeenCalledWith(
      { url: 'https://example.com/', maxChars: 100 },
      { proxyUrl: 'http://proxy.test:8080', allowPrivate: false }
    );
  });

  it.each([
    ['no header', null],
    ['a wrong token', 'Bearer nope'],
    ['a token without Bearer', 'token'],
  ])('answers 401 to %s', async (_name, auth) => {
    const response = await post(
      '{"url":"https://example.com/","max_chars":100}',
      auth === 'token' ? token : auth
    );
    expect(response.status).toBe(401);
    expect((await response.json()).error).toBe('unauthorized');
    expect(opener).not.toHaveBeenCalled();
  });

  it('answers 400 to a bad body and to a body over 64 KiB', async () => {
    const bad = await post('{"url":"ftp://a.com","max_chars":1}');
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toBe('bad_request');
    const large = await post(
      JSON.stringify({
        url: `https://a.com/?${'a'.repeat(70_000)}`,
        max_chars: 1,
      })
    );
    expect(large.status).toBe(400);
    expect((await large.json()).error).toBe('bad_request');
    expect(opener).not.toHaveBeenCalled();
  });

  it('serves only POST /open', async () => {
    const response = await fetch(`${url}/other`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      body: '{}',
    });
    expect(response.status).toBe(404);
  });

  it('passes on an open error with its status', async () => {
    opener.mockRejectedValueOnce(
      new OpenError(403, 'blocked_address', 'private')
    );
    const response = await post('{"url":"http://10.0.0.1/","max_chars":10}');
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: 'blocked_address',
      message: 'private',
    });
  });

  it('opens at most 2 pages at once', async () => {
    const gates = [deferred<void>(), deferred<void>(), deferred<void>()];
    let calls = 0;
    opener.mockImplementation(async () => {
      await gates[calls++].promise;
      return PAGE;
    });
    const body = '{"url":"https://example.com/","max_chars":10}';
    const responses = [post(body), post(body), post(body)];
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(2));
    await new Promise((wait) => setTimeout(wait, 50));
    expect(opener).toHaveBeenCalledTimes(2);
    gates[0].resolve();
    await vi.waitFor(() => expect(opener).toHaveBeenCalledTimes(3));
    gates[1].resolve();
    gates[2].resolve();
    for (const response of await Promise.all(responses)) {
      expect(response.status).toBe(200);
    }
  });
});

describe('openPage', () => {
  const options = { proxyUrl: null, allowPrivate: false };

  beforeEach(() => {
    vi.useFakeTimers();
    electron.sessions.length = 0;
    electron.windows.length = 0;
    electron.resolved = { 'example.com': ['93.184.215.14'] };
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function started() {
    await vi.waitFor(() => expect(electron.windows).toHaveLength(1));
    const win = electron.windows[0];
    await vi.waitFor(() => expect(win.webContents.load).not.toBeNull());
    return { win, contents: win.webContents, ses: electron.sessions[0] };
  }

  function expectCleanedUp(win: any, ses: any) {
    expect(win.destroyed).toBe(true);
    expect(ses.clearStorageData).toHaveBeenCalled();
    expect(ses.clearCache).toHaveBeenCalled();
  }

  it('keeps research windows out of the app window list', async () => {
    const { BrowserWindow } = await import('electron');
    const appWindow = new BrowserWindow({});
    const result = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      options
    );
    await vi.waitFor(() => expect(electron.windows).toHaveLength(2));
    expect(appWindows()).toEqual([appWindow]);
    void result.catch(() => {});
  });

  it('reads the page on a locked-down in-memory session', async () => {
    const result = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      { proxyUrl: 'http://proxy.test:8080', allowPrivate: false }
    );
    const { win, contents, ses } = await started();
    expect(ses.partition).toMatch(/^gtm-browser-[0-9a-f-]{36}$/);
    expect(ses.setProxy).toHaveBeenCalledWith({
      proxyRules: 'http://proxy.test:8080',
    });
    expect(ses.setUserAgent).toHaveBeenCalledWith('NorthGTM-research');
    expect(win.options).toEqual({
      show: false,
      webPreferences: {
        partition: ses.partition,
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: true,
      },
    });
    contents.executeJavaScriptInIsolatedWorld.mockResolvedValue({
      title: 'Example',
      text: 'Hello, world',
      links: ['https://example.com/a', 'mailto:x@example.com'],
    });
    contents.emit('did-start-navigation', {
      url: 'https://example.com/',
      isMainFrame: true,
      isSameDocument: false,
    });
    contents.emit('did-navigate', {}, 'https://example.com/', 200);
    contents.load.resolve();
    await vi.advanceTimersByTimeAsync(1_500);
    await expect(result).resolves.toEqual({
      final_url: 'https://example.com/',
      title: 'Example',
      text: 'Hello',
      links: ['https://example.com/a'],
      redirected_to: null,
    });
    expectCleanedUp(win, ses);
  });

  it("reuses a finished page's cleared session and resets its proxy", async () => {
    const first = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      { proxyUrl: 'http://proxy.test:8080', allowPrivate: false }
    );
    const { contents, ses } = await started();
    contents.load.reject(Object.assign(new Error('failed'), { code: 'X' }));
    await expect(first).rejects.toMatchObject({ code: 'load_failed' });
    await vi.waitFor(() => expect(ses.clearCache).toHaveBeenCalled());

    void openPage({ url: 'https://example.com/', maxChars: 5 }, options).catch(
      () => {}
    );
    await vi.waitFor(() => expect(electron.sessions).toHaveLength(2));
    const second = electron.sessions[1];
    expect(second.partition).toBe(ses.partition);
    await vi.waitFor(() =>
      expect(second.setProxy).toHaveBeenCalledWith({ mode: 'direct' })
    );
  });

  it('cancels a subresource request to a private address', async () => {
    void openPage({ url: 'https://example.com/', maxChars: 5 }, options);
    const { ses } = await started();
    const callback = vi.fn();
    ses.beforeRequest(
      { url: 'http://127.0.0.1:9/x', resourceType: 'xhr' },
      callback
    );
    await vi.waitFor(() => expect(callback).toHaveBeenCalled());
    expect(callback).toHaveBeenCalledWith({ cancel: true });
    const allowed = vi.fn();
    ses.beforeRequest(
      { url: 'https://example.com/app.js', resourceType: 'script' },
      allowed
    );
    await vi.waitFor(() => expect(allowed).toHaveBeenCalled());
    expect(allowed).toHaveBeenCalledWith({ cancel: false });
  });

  it('answers 403 when the page itself is at a private address', async () => {
    electron.resolved['intranet.test'] = ['10.0.0.5'];
    const result = openPage(
      { url: 'http://intranet.test/', maxChars: 5 },
      options
    );
    const rejection = expect(result).rejects.toMatchObject({
      status: 403,
      code: 'blocked_address',
    });
    const { win, contents, ses } = await started();
    const callback = vi.fn();
    ses.beforeRequest(
      { url: 'http://intranet.test/', resourceType: 'mainFrame' },
      callback
    );
    await vi.waitFor(() =>
      expect(callback).toHaveBeenCalledWith({ cancel: true })
    );
    contents.load.reject(Object.assign(new Error('blocked'), { code: 'X' }));
    await rejection;
    expectCleanedUp(win, ses);
  });

  it('stops at a main-frame redirect and reports where it went', async () => {
    const result = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      options
    );
    const { win, contents, ses } = await started();
    const preventDefault = vi.fn();
    contents.emit('will-redirect', {
      url: 'https://other.example/',
      isMainFrame: true,
      preventDefault,
    });
    contents.load.reject(new Error('ERR_ABORTED'));
    await expect(result).resolves.toEqual({
      final_url: 'https://example.com/',
      title: '',
      text: '',
      links: [],
      redirected_to: 'https://other.example/',
    });
    expect(preventDefault).toHaveBeenCalled();
    expectCleanedUp(win, ses);
  });

  it('ignores a frame redirect', async () => {
    void openPage({ url: 'https://example.com/', maxChars: 5 }, options);
    const { contents } = await started();
    const preventDefault = vi.fn();
    contents.emit('will-redirect', {
      url: 'https://ads.example/',
      isMainFrame: false,
      preventDefault,
    });
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it('stops at a script navigation after the load started', async () => {
    const result = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      options
    );
    const { contents } = await started();
    const navigation = {
      isMainFrame: true,
      isSameDocument: false,
    };
    contents.emit('did-start-navigation', {
      ...navigation,
      url: 'https://example.com/',
    });
    contents.emit('did-start-navigation', {
      ...navigation,
      url: 'https://example.com/#top',
      isSameDocument: true,
    });
    contents.load.resolve();
    contents.emit('did-start-navigation', {
      ...navigation,
      url: 'https://elsewhere.example/',
    });
    await expect(result).resolves.toMatchObject({
      final_url: 'https://example.com/',
      redirected_to: 'https://elsewhere.example/',
    });
  });

  it('prevents a link navigation', async () => {
    const result = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      options
    );
    const { contents } = await started();
    const preventDefault = vi.fn();
    contents.emit('will-navigate', {
      url: 'https://example.com/next',
      isMainFrame: true,
      isSameDocument: false,
      preventDefault,
    });
    expect(preventDefault).toHaveBeenCalled();
    await expect(result).resolves.toMatchObject({
      redirected_to: 'https://example.com/next',
    });
  });

  it('answers 502 to an HTTP error page', async () => {
    const result = openPage(
      { url: 'https://example.com/missing', maxChars: 5 },
      options
    );
    const rejection = expect(result).rejects.toMatchObject({
      status: 502,
      code: 'load_failed',
      message: 'the page answered HTTP 404',
    });
    const { contents } = await started();
    contents.emit('did-navigate', {}, 'https://example.com/missing', 404);
    contents.load.resolve();
    await rejection;
  });

  it('closes the page after 20 seconds with 504 timeout', async () => {
    const result = openPage(
      { url: 'https://example.com/', maxChars: 5 },
      options
    );
    const rejection = expect(result).rejects.toMatchObject({
      status: 504,
      code: 'timeout',
    });
    const { win, ses } = await started();
    await vi.advanceTimersByTimeAsync(20_000);
    await rejection;
    expectCleanedUp(win, ses);
  });

  it('refuses downloads, pop-ups and permissions', async () => {
    void openPage({ url: 'https://example.com/', maxChars: 5 }, options);
    const { contents, ses } = await started();
    const download = { preventDefault: vi.fn() };
    ses.emit('will-download', download);
    expect(download.preventDefault).toHaveBeenCalled();
    const openHandler = contents.setWindowOpenHandler.mock.calls[0][0];
    expect(openHandler({ url: 'https://example.com/pop' })).toEqual({
      action: 'deny',
    });
    const permission = vi.fn();
    ses.setPermissionRequestHandler.mock.calls[0][0](
      null,
      'geolocation',
      permission
    );
    expect(permission).toHaveBeenCalledWith(false);
    expect(ses.setPermissionCheckHandler.mock.calls[0][0]()).toBe(false);
  });
});
