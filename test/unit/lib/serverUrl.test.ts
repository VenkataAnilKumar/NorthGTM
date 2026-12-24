// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { getServerUrl } from '@/lib/serverUrl';
import { autoLogin } from '@/service/autoLogin';
import { afterEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/api/http', () => ({ proxyFetchPost: post }));

const app = window as unknown as { electronAPI?: unknown };

describe('the server address', () => {
  const original = app.electronAPI;
  afterEach(() => {
    app.electronAPI = original;
    vi.unstubAllEnvs();
    post.mockReset();
  });

  it('follows the installed app when its server changes port', () => {
    let url: string | null = 'http://127.0.0.1:3100';
    app.electronAPI = { getServerUrl: () => url };
    expect(getServerUrl()).toBe('http://127.0.0.1:3100');
    url = 'http://127.0.0.1:3101';
    expect(getServerUrl()).toBe('http://127.0.0.1:3101');
  });

  it('is the build’s when the app runs from source or in a browser', () => {
    vi.stubEnv('VITE_PROXY_URL', 'http://localhost:4001/');
    app.electronAPI = { getServerUrl: () => null };
    expect(getServerUrl()).toBe('http://localhost:4001');
    app.electronAPI = undefined;
    expect(getServerUrl()).toBe('http://localhost:4001');
  });

  it('signs in to the installed app’s server with the app’s own key', async () => {
    app.electronAPI = {
      getServerUrl: () => 'http://127.0.0.1:3100',
      getLocalControlCapability: async () => 'app-key',
    };
    await autoLogin();
    expect(post).toHaveBeenCalledWith(
      '/api/v1/user/auto-login',
      {},
      { 'X-NorthGTM-Local-Capability': 'app-key' }
    );
  });

  it('signs in without it elsewhere', async () => {
    app.electronAPI = { getServerUrl: () => null };
    await autoLogin();
    expect(post).toHaveBeenCalledWith('/api/v1/user/auto-login', {}, undefined);
  });
});
