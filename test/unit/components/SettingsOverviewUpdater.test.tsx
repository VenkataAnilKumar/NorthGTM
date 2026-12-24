// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { AboutSettings } from '@/components/Settings/SettingsOverview';
import { HostProvider } from '@/host';
import {
  resetDesktopUpdateStore,
  useDesktopUpdateStore,
} from '@/store/updateStore';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/use-app-version', () => ({ default: () => '1.9.0' }));

describe('Settings Overview updater', () => {
  const ipcRenderer = {
    invoke: vi.fn().mockResolvedValue(undefined),
    on: vi.fn(),
    off: vi.fn(),
  };
  const renderAbout = (withIpc = true) =>
    render(
      <HostProvider
        host={{
          electronAPI: withIpc ? {} : null,
          ipcRenderer: withIpc ? ipcRenderer : null,
        }}
      >
        <AboutSettings />
      </HostProvider>
    );

  beforeEach(() => {
    vi.clearAllMocks();
    resetDesktopUpdateStore();
  });

  it('offers a newer version in place of the current one', () => {
    act(() =>
      useDesktopUpdateStore.getState().receive({
        type: 'offer',
        offer: { version: '2.0.0', size: 4e8, opensDownloadPage: false },
      })
    );
    renderAbout();
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('start-download');
    expect(
      screen.queryByRole('button', { name: 'Version' })
    ).not.toBeInTheDocument();
  });

  it('opens the licenses of the software the installed app includes', () => {
    const openLicenses = vi.fn();
    window.electronAPI = {
      getServerUrl: () => 'http://127.0.0.1:3100',
      openLicenses,
    } as never;
    render(
      <HostProvider host={{ electronAPI: window.electronAPI, ipcRenderer }}>
        <AboutSettings />
      </HostProvider>
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Open the open source licenses' })
    );
    expect(openLicenses).toHaveBeenCalled();
    window.electronAPI = undefined as never;
  });

  it('falls back to the version action without Electron IPC', () => {
    renderAbout(false);
    expect(screen.getByRole('button', { name: 'Version' })).toHaveTextContent(
      '1.9.0'
    );
  });
});
