// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useAuthStore } from '@/store/authStore';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => true,
}));

const http = vi.hoisted(() => ({
  fetchGet: vi.fn(),
  fetchPut: vi.fn(),
  fetchDelete: vi.fn(),
}));
vi.mock('@/api/http', () => http);

const MODEL = {
  model_platform: 'openai',
  model_type: 'gpt-test',
  api_key: 'k',
  api_url: '',
};
const SEARCH = { provider: 'searxng' as const, url: 'http://127.0.0.1:8888' };
const resolve = vi.hoisted(() => ({ model: vi.fn(), search: vi.fn() }));
vi.mock('../modelSettings', () => ({ resolveModelSettings: resolve.model }));
vi.mock('../searchSettings', () => ({
  resolveSearchSettings: resolve.search,
}));

vi.mock('../spaceSecrets', () => ({
  accountScopeDigest: async () => 'digest-1',
}));

const spaces = vi.hoisted(() => ({
  list: [] as { id: string; name: string }[],
  loaded: true,
}));
vi.mock('./GtmSpaceSwitcher', () => ({
  useGtmSpaces: () => spaces.list,
  useGtmSpacesLoaded: () => spaces.loaded,
}));

import { notifyMcpSettingsChanged } from '../mcp';
import GtmMcpRuntime, { MCP_RUNTIME_INTERVAL_MS } from './GtmMcpRuntime';

let enabled = false;

const runtimePuts = () =>
  http.fetchPut.mock.calls
    .filter(([path]) => path === '/gtm/mcp/runtime')
    .map(([, body]) => body);

/** Lets the queued sends finish. */
const settle = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  enabled = false;
  spaces.list = [
    { id: 'space_a', name: 'Fintech EU' },
    { id: 'space_b', name: 'Logistics US' },
  ];
  spaces.loaded = true;
  useAuthStore.setState({ token: 'token-1', user_id: 7 });
  http.fetchGet.mockImplementation(async () => ({
    enabled,
    port: 5100,
    daily_limit: 20,
    space_ids: [],
    token: null,
    used_today: 0,
    status: 'off',
  }));
  http.fetchPut.mockResolvedValue({ code: 0, text: '' });
  http.fetchDelete.mockResolvedValue({ code: 0, text: '' });
  resolve.model.mockResolvedValue(MODEL);
  resolve.search.mockResolvedValue(SEARCH);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('GtmMcpRuntime', () => {
  it('sends the account and its active Spaces, without the model while the server is off', async () => {
    const { unmount } = render(<GtmMcpRuntime />);
    await settle();
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/mcp', {
      account_scope_digest: 'digest-1',
    });
    expect(runtimePuts()).toEqual([
      {
        account_scope_digest: 'digest-1',
        spaces: [
          { id: 'space_a', name: 'Fintech EU' },
          { id: 'space_b', name: 'Logistics US' },
        ],
        model: null,
        search: null,
      },
    ]);
    expect(resolve.model).not.toHaveBeenCalled();
    unmount();
    await settle();
  });

  it('sends the model and search selected now while the server is on', async () => {
    enabled = true;
    const { unmount } = render(<GtmMcpRuntime />);
    await settle();
    expect(runtimePuts()).toEqual([
      expect.objectContaining({ model: MODEL, search: SEARCH }),
    ]);
    unmount();
    await settle();
  });

  it('sends no model when none can be used', async () => {
    enabled = true;
    resolve.model.mockRejectedValue(new Error('No model configured'));
    const { unmount } = render(<GtmMcpRuntime />);
    await settle();
    expect(runtimePuts()).toEqual([
      expect.objectContaining({ model: null, search: SEARCH }),
    ]);
    unmount();
    await settle();
  });

  it('sends nothing until the Spaces have loaded', async () => {
    spaces.loaded = false;
    const { rerender, unmount } = render(<GtmMcpRuntime />);
    await settle();
    expect(runtimePuts()).toEqual([]);
    spaces.loaded = true;
    rerender(<GtmMcpRuntime />);
    await settle();
    expect(runtimePuts()).toHaveLength(1);
    unmount();
    await settle();
  });

  it('sends again every 30 seconds', async () => {
    const { unmount } = render(<GtmMcpRuntime />);
    await settle();
    expect(runtimePuts()).toHaveLength(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MCP_RUNTIME_INTERVAL_MS);
    });
    expect(runtimePuts()).toHaveLength(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MCP_RUNTIME_INTERVAL_MS);
    });
    expect(runtimePuts()).toHaveLength(3);
    unmount();
    await settle();
  });

  it('sends again when the MCP switch or the Spaces change', async () => {
    const { rerender, unmount } = render(<GtmMcpRuntime />);
    await settle();
    enabled = true;
    act(() => notifyMcpSettingsChanged());
    await settle();
    expect(runtimePuts()[1]).toEqual(expect.objectContaining({ model: MODEL }));

    spaces.list = [{ id: 'space_a', name: 'Fintech EU' }];
    rerender(<GtmMcpRuntime />);
    await settle();
    expect(runtimePuts()[2]).toEqual(
      expect.objectContaining({
        spaces: [{ id: 'space_a', name: 'Fintech EU' }],
      })
    );
    unmount();
    await settle();
  });

  it('clears the runtime when it unmounts or the account signs out', async () => {
    const { unmount } = render(<GtmMcpRuntime />);
    await settle();
    act(() => useAuthStore.setState({ token: null }));
    await settle();
    expect(http.fetchDelete).toHaveBeenCalledWith('/gtm/mcp/runtime');

    act(() => useAuthStore.setState({ token: 'token-1' }));
    await settle();
    http.fetchDelete.mockClear();
    unmount();
    await settle();
    expect(http.fetchDelete).toHaveBeenCalledWith('/gtm/mcp/runtime');
    // Nothing is sent after the clear.
    const sent = runtimePuts().length;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MCP_RUNTIME_INTERVAL_MS);
    });
    expect(runtimePuts()).toHaveLength(sent);
  });
});
