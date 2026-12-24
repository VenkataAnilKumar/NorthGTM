// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useDesktopUpdater } from '@/hooks/useDesktopUpdater';
import { HostProvider } from '@/host';
import { UPDATE_EVENT_CHANNEL, type UpdateEvent } from '@/shared/update';
import {
  resetDesktopUpdateStore,
  useDesktopUpdateStore,
} from '@/store/updateStore';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('useDesktopUpdater', () => {
  const ipcRenderer = {
    invoke: vi.fn().mockResolvedValue(undefined),
    on: vi.fn(),
    off: vi.fn(),
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <HostProvider host={{ electronAPI: null, ipcRenderer }}>
      {children}
    </HostProvider>
  );

  beforeEach(() => {
    vi.clearAllMocks();
    resetDesktopUpdateStore();
  });

  it('asks for updates, follows them and never starts a download', () => {
    const view = renderHook(() => useDesktopUpdater(), { wrapper });
    expect(ipcRenderer.invoke.mock.calls).toEqual([['check-update']]);

    const [channel, listener] = ipcRenderer.on.mock.calls[0];
    expect(channel).toBe(UPDATE_EVENT_CHANNEL);
    const receive = (event: UpdateEvent) => act(() => listener({}, event));
    const offer = { version: '1.2.0', size: 4e8, opensDownloadPage: false };

    receive({ type: 'offer', offer });
    expect(useDesktopUpdateStore.getState()).toMatchObject({
      phase: 'available',
      offer,
    });
    receive({ type: 'progress', percent: 42.4 });
    expect(useDesktopUpdateStore.getState()).toMatchObject({
      phase: 'downloading',
      percent: 42.4,
    });
    receive({ type: 'failed', message: 'offline' });
    expect(useDesktopUpdateStore.getState()).toMatchObject({
      phase: 'failed',
      errorMessage: 'offline',
    });
    receive({ type: 'downloaded' });
    expect(useDesktopUpdateStore.getState().phase).toBe('downloaded');
    expect(ipcRenderer.invoke).toHaveBeenCalledTimes(1);

    view.unmount();
    expect(ipcRenderer.off).toHaveBeenCalledWith(channel, listener);
  });

  it('does nothing in a browser', () => {
    renderHook(() => useDesktopUpdater());
    expect(ipcRenderer.invoke).not.toHaveBeenCalled();
  });
});
