// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { StartupPanel } from '@/components/Startup/StartupPanel';
import { HostProvider } from '@/host';
import '@/i18n';
import type { StartupProblem, StartupStatus } from '@/shared/startup';
import { useSceneStore } from '@/store/sceneStore';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const RELEASES = 'https://github.com/VenkataAnilKumar/NorthGTM/releases';

const electronAPI = {
  getPlatform: () => 'linux',
  retryStartup: vi.fn(),
  openStartupFolder: vi.fn(),
  openExternal: vi.fn(),
  closeWindow: vi.fn(),
  minimizeWindow: vi.fn(),
};

const starting: StartupStatus = {
  phase: 'starting',
  parts: [
    { id: 'database', state: 'ready' },
    { id: 'local-server', state: 'starting' },
    { id: 'scheduler', state: 'waiting' },
    { id: 'brain', state: 'waiting' },
  ],
  startedAt: 0,
  firstLaunch: false,
  updatingTo: null,
  serverUrl: null,
  brainUrl: null,
  portChange: null,
  problem: null,
};

function panel(status: StartupStatus, api: unknown = electronAPI) {
  return (
    <HostProvider host={{ electronAPI: api, ipcRenderer: null }}>
      <StartupPanel status={status} />
    </HostProvider>
  );
}

const failed = (problem: StartupProblem): StartupStatus => ({
  ...starting,
  phase: 'problem',
  problem,
});

const button = (name: string) => screen.getByRole('button', { name });

describe('StartupPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('shows each part and what it is doing', () => {
    render(panel(starting));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Starting NorthGTM' })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(
      ['Database', 'Local server', 'Scheduler', 'Brain']
    );
    expect(
      screen.getAllByRole('definition').map((state) => state.textContent)
    ).toEqual(['Ready', 'Starting', 'Waiting', 'Waiting']);
    expect(screen.getByRole('status')).toHaveTextContent('Database ready.');
  });

  it('is on the full scene with the windows dark, and gives it back', () => {
    const view = render(panel(starting));
    expect(useSceneStore.getState()).toMatchObject({
      placement: 'full',
      lit: false,
    });
    view.unmount();
    expect(useSceneStore.getState().placement).toBe('frame');
  });

  it('says what a first launch and an update take', () => {
    const view = render(panel({ ...starting, firstLaunch: true }));
    expect(
      screen.getByText('First launch takes up to 2 minutes.')
    ).toBeInTheDocument();
    view.rerender(panel({ ...starting, updatingTo: '1.1.0' }));
    expect(
      screen.getByText(
        "Updating your data for version 1.1.0. Don't turn off the computer."
      )
    ).toBeInTheDocument();
  });

  it('keeps the window buttons working', () => {
    render(panel(starting));
    fireEvent.click(button('Minimize'));
    fireEvent.click(button('Close'));
    expect(electronAPI.minimizeWindow).toHaveBeenCalled();
    expect(electronAPI.closeWindow).toHaveBeenCalledWith(false);
  });

  it('offers a way on after 2 minutes, and starts counting again', () => {
    const view = render(panel(starting));
    act(() => vi.advanceTimersByTime(119_000));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Local server is taking longer than 2 minutes. NorthGTM is still trying.'
    );
    fireEvent.click(button('Try again'));
    expect(electronAPI.retryStartup).toHaveBeenCalled();
    fireEvent.click(button('Open logs'));
    expect(electronAPI.openStartupFolder).toHaveBeenCalledWith('logs');
    view.rerender(panel({ ...starting, startedAt: 120_000 }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('never offers to cut a data update short', () => {
    render(
      panel({ ...starting, parts: [{ id: 'database', state: 'updating' }] })
    );
    act(() => vi.advanceTimersByTime(120_000));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Try again' })
    ).not.toBeInTheDocument();
  });

  it('only says so in a browser, which can’t restart the Brain', () => {
    render(
      panel({ ...starting, parts: [{ id: 'brain', state: 'starting' }] }, null)
    );
    act(() => vi.advanceTimersByTime(120_000));
    expect(screen.getByRole('alert')).toHaveTextContent('Brain is taking');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    [
      { kind: 'disk-full', drive: '/' },
      'The disk is full. Free some space on /, then try again.',
    ],
    [
      { kind: 'not-writable', folder: '/data' },
      "NorthGTM can't write to /data. Check that your user account can change it, then try again.",
    ],
    [
      { kind: 'missing-file', file: 'postgres' },
      'postgres is missing or was blocked. Antivirus software can cause this. Install NorthGTM again; your data is kept.',
    ],
    [
      { kind: 'damaged-version', file: '/data/data-version.json' },
      "NorthGTM can't read /data/data-version.json. Delete that file, then try again. Your data is kept.",
    ],
    [
      { kind: 'no-free-port', from: 3100, to: 3199 },
      'No free port from 3100 to 3199. Close another program, then try again.',
    ],
    [
      { kind: 'stopped', code: '1' },
      'It stopped while starting (exit code 1). The logs say why.',
    ],
    [
      { kind: 'package-install' },
      "Couldn't install the Python packages. The logs say why.",
    ],
  ] as const)('explains a part that fails: %o', (reason, text) => {
    render(panel(failed({ kind: 'part', part: 'local-server', reason })));
    expect(
      screen.getByRole('heading', { name: "NorthGTM couldn't start" })
    ).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent(
      `Local server: ${text}`
    );
    fireEvent.click(button('Try again'));
    expect(electronAPI.retryStartup).toHaveBeenCalled();
  });

  it('won’t open data from a newer version', () => {
    render(
      panel(
        failed({
          kind: 'newer-data',
          dataVersion: '1.2.0',
          appVersion: '1.1.0',
        })
      )
    );
    expect(
      screen.getByRole('heading', {
        name: 'This data is from a newer version',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "NorthGTM 1.2.0 last used your data. This is 1.1.0, which can't open it. Nothing was changed. Install 1.2.0 or later."
      )
    ).toBeInTheDocument();
    expect(screen.queryByRole('term')).not.toBeInTheDocument();
    fireEvent.click(button('Open download page'));
    expect(electronAPI.openExternal).toHaveBeenCalledWith(RELEASES);
    fireEvent.click(button('Quit'));
    expect(electronAPI.closeWindow).toHaveBeenCalled();
  });

  it('says the data is as it was after a failed update', () => {
    render(panel(failed({ kind: 'update-failed', previousVersion: '1.0.0' })));
    expect(
      screen.getByText(
        'Your data is back as it was before the update. Try again, or install version 1.0.0 again.'
      )
    ).toBeInTheDocument();
    for (const name of ['Try again', 'Open download page', 'Open logs'])
      expect(button(name)).toBeInTheDocument();
  });

  it('protects a backup that couldn’t be put back', () => {
    render(panel(failed({ kind: 'restore-failed', folder: '/data/backup' })));
    expect(
      screen.getByText(/Don't delete \/data\/backup: it holds the backup\./u)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Try again' })
    ).not.toBeInTheDocument();
    fireEvent.click(button('Open folder'));
    expect(electronAPI.openStartupFolder).toHaveBeenCalledWith('backup');
  });
});
