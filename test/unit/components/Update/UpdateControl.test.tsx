// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { UpdateControl } from '@/components/Update/UpdateControl';
import { TooltipProvider } from '@/components/ui/tooltip';
import { HostProvider } from '@/host';
import '@/i18n';
import {
  resetDesktopUpdateStore,
  useDesktopUpdateStore,
} from '@/store/updateStore';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const offer = { version: '1.2.0', size: 431_600_000, opensDownloadPage: false };

describe('UpdateControl', () => {
  const ipcRenderer = { invoke: vi.fn(), on: vi.fn(), off: vi.fn() };
  const electronAPI = {
    getPlatform: vi.fn(() => 'win32'),
    openExternal: vi.fn(),
  };
  const { receive } = useDesktopUpdateStore.getState();

  const show = (host: object = { ipcRenderer, electronAPI }) =>
    render(
      <HostProvider host={host as never}>
        <TooltipProvider>
          <UpdateControl fallback="1.1.0" />
        </TooltipProvider>
      </HostProvider>
    );
  const tooltip = async (name: string) => {
    fireEvent.focus(screen.getByRole('button', { name }));
    return (await screen.findByRole('tooltip')).textContent;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    resetDesktopUpdateStore();
  });

  it('shows the fallback until there’s something newer, and in a browser', () => {
    const view = show();
    expect(screen.getByText('1.1.0')).toBeInTheDocument();
    view.unmount();
    receive({ type: 'offer', offer });
    show({ ipcRenderer: null, electronAPI: null });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says what it downloads, then downloads it', async () => {
    receive({ type: 'offer', offer });
    show();
    expect(await tooltip('Update')).toBe('Download NorthGTM 1.2.0 (432 MB)');
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('start-download');
    act(() => receive({ type: 'progress', percent: 42.4 }));
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '42'
    );
  });

  it('tries a failed download again', () => {
    receive({ type: 'offer', offer });
    receive({ type: 'failed', message: 'offline' });
    show();
    fireEvent.click(
      screen.getByRole('button', { name: 'Update failed — click to retry' })
    );
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('start-download');
  });

  it.each([
    ['win32', 'Closes NorthGTM, installs 1.2.0 and opens it again.'],
    [
      'linux',
      'Closes NorthGTM, installs 1.2.0 and opens it again. Ubuntu asks for your password.',
    ],
  ])('restarts to install on %s', async (platform, text) => {
    electronAPI.getPlatform.mockReturnValue(platform);
    receive({ type: 'offer', offer });
    receive({ type: 'downloaded' });
    show();
    expect(await tooltip('Restart to update')).toBe(text);
    fireEvent.click(screen.getByRole('button', { name: 'Restart to update' }));
    expect(ipcRenderer.invoke).toHaveBeenCalledWith('quit-and-install');
  });

  it('opens the release when the app can’t replace itself', async () => {
    receive({ type: 'offer', offer: { ...offer, opensDownloadPage: true } });
    show();
    expect(await tooltip('Update')).toBe(
      'Opens the download page for NorthGTM 1.2.0'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    expect(electronAPI.openExternal).toHaveBeenCalledWith(
      'https://github.com/VenkataAnilKumar/NorthGTM/releases/tag/v1.2.0'
    );
    expect(ipcRenderer.invoke).not.toHaveBeenCalled();
  });
});
