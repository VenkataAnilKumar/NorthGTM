// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useStartup } from '@/hooks/useStartup';
import { HostProvider } from '@/host';
import type { StartupPartState, StartupStatus } from '@/shared/startup';
import { getConnectionConfig } from '@/store/connectionStore';
import { useStartupStore } from '@/store/startupStore';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const checkBackendHealth = vi.hoisted(() => vi.fn());
vi.mock('@/api/http', async (original) => ({
  ...(await original<typeof import('@/api/http')>()),
  checkBackendHealth,
}));

function status(
  brain: StartupPartState,
  change: Partial<StartupStatus> = {}
): StartupStatus {
  return {
    phase: brain === 'ready' ? 'ready' : 'starting',
    parts: [{ id: 'brain', state: brain }],
    startedAt: 0,
    firstLaunch: false,
    updatingTo: null,
    serverUrl: null,
    brainUrl: brain === 'ready' ? 'http://localhost:5001' : null,
    portChange: null,
    problem: null,
    ...change,
  };
}

function start(electronAPI: unknown) {
  return renderHook(() => useStartup(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <HostProvider host={{ electronAPI, ipcRenderer: null }}>
        {children}
      </HostProvider>
    ),
  });
}

describe('useStartup', () => {
  beforeEach(() =>
    useStartupStore.setState({
      status: null,
      isBackendReady: false,
      backendReadyRevision: 0,
    })
  );
  afterEach(() => vi.useRealTimers());

  function app(first: StartupStatus) {
    let tell!: (status: StartupStatus) => void;
    const unsubscribe = vi.fn();
    const api = {
      getStartupStatus: vi.fn().mockResolvedValue(first),
      onStartupStatus: (callback: typeof tell) => {
        tell = callback;
        return unsubscribe;
      },
    };
    return {
      api,
      unsubscribe,
      tell: (next: StartupStatus) => act(() => tell(next)),
    };
  }

  it('knows the Brain’s address before it says the Brain is ready', async () => {
    const desktop = app(status('starting'));
    start(desktop.api);
    await act(async () => {});
    expect(useStartupStore.getState()).toMatchObject({
      status: { phase: 'starting' },
      isBackendReady: false,
    });
    const seen: string[] = [];
    const stop = useStartupStore.subscribe((state) => {
      if (state.isBackendReady) seen.push(getConnectionConfig().brainEndpoint);
    });
    desktop.tell(status('ready'));
    stop();
    expect(seen[0]).toBe('http://localhost:5001');
    expect(useStartupStore.getState().status?.phase).toBe('ready');
  });

  it('follows a Brain that restarts on another port', async () => {
    const desktop = app(status('ready'));
    start(desktop.api);
    await act(async () => {});
    desktop.tell(status('starting', { phase: 'ready' }));
    expect(useStartupStore.getState().isBackendReady).toBe(false);
    desktop.tell(status('ready', { brainUrl: 'http://localhost:5002' }));
    expect(getConnectionConfig().brainEndpoint).toBe('http://localhost:5002');
    expect(useStartupStore.getState()).toMatchObject({
      isBackendReady: true,
      backendReadyRevision: 2,
    });
  });

  it('ignores the first answer when news came sooner', async () => {
    const desktop = app(status('starting'));
    start(desktop.api);
    desktop.tell(status('ready'));
    await act(async () => {});
    expect(useStartupStore.getState().status?.phase).toBe('ready');
  });

  it('stops listening when the window goes', async () => {
    const desktop = app(status('starting'));
    const view = start(desktop.api);
    await act(async () => {});
    view.unmount();
    expect(desktop.unsubscribe).toHaveBeenCalled();
  });

  it('waits for the Brain in a browser', async () => {
    vi.useFakeTimers();
    checkBackendHealth.mockResolvedValueOnce(false).mockResolvedValue(true);
    start(null);
    await act(async () => {});
    expect(useStartupStore.getState().status).toMatchObject({
      phase: 'starting',
      parts: [{ id: 'brain', state: 'starting' }],
    });
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(useStartupStore.getState()).toMatchObject({
      status: { phase: 'ready' },
      isBackendReady: true,
    });
  });
});
