// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/store/authStore', () => ({
  getAuthStore: () => mocked.auth,
}));

const mocked = vi.hoisted(() => ({
  auth: {
    token: null as string | null,
    user_id: 1,
    logout: vi.fn(),
  },
  getLocalControlCapability: vi.fn(() =>
    Promise.resolve('renderer-capability')
  ),
  reportError: vi.fn(() => 'task'),
  showStorageToast: vi.fn(),
  showTrafficToast: vi.fn(),
}));

vi.mock('@/host/createHost', () => ({
  createHost: () => ({
    electronAPI: {
      getLocalControlCapability: mocked.getLocalControlCapability,
    },
    ipcRenderer: null,
  }),
}));

vi.mock('@/service/orchestration/notifyError', () => ({
  reportError: mocked.reportError,
}));

vi.mock('@/components/Toast/storageToast', () => ({
  showStorageToast: mocked.showStorageToast,
}));

vi.mock('@/components/Toast/trafficToast', () => ({
  showTrafficToast: mocked.showTrafficToast,
}));

import {
  fetchGet,
  fetchPost,
  fetchPut,
  getBaseURL,
  proxyFetchPatch,
  proxyFetchPut,
} from '@/api/http';
import { getAccountEnvironmentKey } from '@/lib/authEnvironment';
import {
  resetConnectionConfig,
  setConnectionConfig,
} from '@/store/connectionStore';

describe('api/http handleResponse', () => {
  beforeEach(() => {
    mocked.auth = { token: null, user_id: 1, logout: vi.fn() };
    resetConnectionConfig();
    setConnectionConfig({
      brainEndpoint: 'http://brain.local',
      channel: 'web',
    });
    mocked.reportError.mockClear();
    mocked.showStorageToast.mockClear();
    mocked.showTrafficToast.mockClear();
    vi.restoreAllMocks();
  });

  it('distinguishes an unreachable Brain from HTTP and parsing failures', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(fetchGet('/runs')).rejects.toMatchObject({
      code: 'BRAIN_UNREACHABLE',
    });
    fetch.mockResolvedValueOnce(new Response('bad', { status: 503 }));
    await expect(fetchGet('/runs')).rejects.toMatchObject({ status: 503 });
    fetch.mockResolvedValueOnce(
      new Response('invalid json', {
        headers: { 'content-type': 'application/json' },
      })
    );
    await expect(fetchGet('/runs')).rejects.not.toHaveProperty(
      'code',
      'BRAIN_UNREACHABLE'
    );
    fetch.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));
    await expect(fetchGet('/runs')).rejects.toMatchObject({
      name: 'AbortError',
    });
  });

  it.each(['brain', 'brain-put', 'server'])(
    'does not send a %s request under a changed account after async URL resolution',
    async (target) => {
      const fetch = vi.spyOn(globalThis, 'fetch');
      const options = {
        expectedAccountKey: getAccountEnvironmentKey(mocked.auth),
      };
      const request =
        target === 'brain'
          ? fetchGet('/runs/exact-run', undefined, undefined, options)
          : target === 'brain-put'
            ? fetchPut(
                '/workspace-bundles/install-proposals/p/local-values',
                {},
                undefined,
                options
              )
            : proxyFetchPut(
                '/api/v1/execution/exact-execution',
                { status: 'completed' },
                undefined,
                options
              );
      mocked.auth = { token: 'test-other-account', user_id: 2 };
      await expect(request).rejects.toThrow('account changed');
      expect(fetch).not.toHaveBeenCalled();
    }
  );

  it.each(['resume', 'chat', 'values'])(
    'checks admission context after delayed capability headers before delivering %s',
    async (kind) => {
      vi.resetModules();
      const http = await import('@/api/http');
      let release!: (value: string) => void;
      mocked.getLocalControlCapability.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            release = resolve;
          })
      );
      const fetch = vi.spyOn(globalThis, 'fetch');
      let current = true;
      const beforeRequest = vi.fn(() => {
        if (!current) throw new Error('stale admission');
      });
      const request =
        kind === 'resume'
          ? http.fetchPost(
              '/runs/run-1/resume',
              { request_id: 'resume-1' },
              undefined,
              { beforeRequest }
            )
          : kind === 'values'
            ? http.fetchPut(
                '/workspace-bundles/install-proposals/p/local-values',
                {},
                undefined,
                { beforeRequest }
              )
            : http.sseTransport({
                url: '/chat',
                beforeRequest,
                onmessage: vi.fn(),
              });
      await vi.waitFor(() => expect(release).toBeTypeOf('function'));
      current = false;
      release('synthetic-capability');
      await expect(request).rejects.toThrow('stale admission');
      expect(beforeRequest).toHaveBeenCalledOnce();
      expect(fetch).not.toHaveBeenCalled();
    }
  );

  it('checks receipt ownership after async proxy URL resolution before PATCH delivery', async () => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    let current = true;
    const beforeRequest = vi.fn(() => {
      if (!current) throw new Error('stale receipt owner');
    });
    const request = proxyFetchPatch(
      '/api/v1/spaces/space-a/projects/session-a',
      { metadata: { spaceModelAdmissionRunId: null } },
      undefined,
      { beforeRequest }
    );
    current = false;
    await expect(request).rejects.toThrow('stale receipt owner');
    expect(beforeRequest).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('throws for non-JSON error responses instead of returning stream object', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('<html>bad gateway</html>', {
        status: 502,
        headers: { 'content-type': 'text/html' },
      })
    );

    await expect(fetchPost('/chat', { question: 'x' })).rejects.toThrow();
  });

  it('clears a local token the platform server refuses, so the app signs in again', async () => {
    vi.stubEnv('VITE_USE_LOCAL_PROXY', 'true');
    for (const code of [12, 13, 14]) {
      mocked.auth = { token: 'old', user_id: 1, logout: vi.fn() };
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(
          JSON.stringify({ code, text: 'Could not validate credentials' }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        )
      );
      await expect(fetchGet('/gtm/playbooks')).rejects.toThrow(
        'Could not validate credentials'
      );
      expect(mocked.auth.logout).toHaveBeenCalledTimes(1);
    }
    vi.unstubAllEnvs();
  });

  it('keeps a token that changed while the refused request was in flight', async () => {
    vi.stubEnv('VITE_USE_LOCAL_PROXY', 'true');
    mocked.auth = { token: 'old', user_id: 1, logout: vi.fn() };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
      mocked.auth = { ...mocked.auth, token: 'new' };
      return new Response(JSON.stringify({ code: 13, text: 'refused' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    await expect(fetchGet('/gtm/playbooks')).rejects.toThrow('refused');
    expect(mocked.auth.logout).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it('keeps the token outside the local app', async () => {
    vi.stubEnv('VITE_USE_LOCAL_PROXY', 'false');
    mocked.auth = { token: 'old', user_id: 1, logout: vi.fn() };
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ code: 13, text: 'refused' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    );
    await expect(fetchGet('/gtm/playbooks')).rejects.toThrow('refused');
    expect(mocked.auth.logout).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it('keeps code-based handling reachable for non-OK JSON responses', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ code: 20, text: 'insufficient credits' }), {
        status: 402,
        headers: { 'content-type': 'application/json' },
      })
    );

    const res = await fetchPost('/chat', { question: 'x' });
    expect(res.code).toBe(20);
    expect(mocked.reportError).toHaveBeenCalledTimes(1);
  });

  it('attaches the ephemeral renderer capability to Brain requests', async () => {
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));

    await fetchPost(
      '/runs/run-1/cancel',
      { request_id: 'cancel-1' },
      { 'X-NorthGTM-Local-Capability': 'forged-capability' }
    );

    expect(request).toHaveBeenCalledWith(
      'http://brain.local/runs/run-1/cancel',
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-NorthGTM-Local-Capability': 'renderer-capability',
        }),
      })
    );
    const headers = request.mock.calls[0]?.[1]?.headers as Record<
      string,
      string
    >;
    expect(headers['X-Desktop-Instance-ID']).toBeUndefined();
  });

  it('encodes array query values as repeated parameters', async () => {
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }));

    await fetchGet('/runs', {
      project_id: 'project 1',
      status: ['pending', 'running', 'waiting_for_user'],
      limit: 1,
    });

    expect(request).toHaveBeenCalledWith(
      'http://brain.local/runs?project_id=project+1&status=pending&status=running&status=waiting_for_user&limit=1',
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('forwards an optional POST abort signal without reporting cancellation as an error', async () => {
    const controller = new AbortController();
    const request = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new DOMException('Request aborted', 'AbortError'));

    await expect(
      fetchPost(
        '/chat/project-1/runtime/retire-idle',
        { run_id: 'ended-run' },
        undefined,
        { signal: controller.signal }
      )
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(request).toHaveBeenCalledWith(
      'http://brain.local/chat/project-1/runtime/retire-idle',
      expect.objectContaining({
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({ run_id: 'ended-run' }),
      })
    );
    expect(mocked.reportError).not.toHaveBeenCalled();
  });
});

describe('api/http getBaseURL', () => {
  beforeEach(() => {
    resetConnectionConfig();
  });

  it('uses latest connection config endpoint without stale module cache', async () => {
    setConnectionConfig({ brainEndpoint: 'http://localhost:5001' });
    await expect(getBaseURL()).resolves.toBe('http://localhost:5001');

    setConnectionConfig({ brainEndpoint: 'http://localhost:5002' });
    await expect(getBaseURL()).resolves.toBe('http://localhost:5002');
  });
});
