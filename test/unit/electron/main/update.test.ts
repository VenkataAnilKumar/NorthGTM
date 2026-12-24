// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { AppUpdater } from 'electron-updater';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Updates } from '../../../../electron/main/update';
import type { UpdateEvent } from '../../../../src/shared/update';

vi.mock('electron-log', () => ({ default: { info: vi.fn(), warn: vi.fn() } }));

const newer = {
  isUpdateAvailable: true,
  updateInfo: {
    version: '1.2.0',
    files: [
      { url: 'NorthGTM-1.2.0-windows-x64.exe', size: 300 },
      { url: 'NorthGTM-1.2.0-ubuntu-x64.deb', size: 400 },
    ],
  },
};

describe('updates', () => {
  let updater: EventEmitter & Record<string, unknown>;
  let events: UpdateEvent[];
  let updates: Updates;
  const checkForUpdates = vi.fn();
  const downloadUpdate = vi.fn();
  const quitAndInstall = vi.fn();
  const clear = vi.fn();
  const { platform } = process;

  const create = (canInstall = true) =>
    new Updates(
      updater as unknown as AppUpdater,
      (event) => events.push(event),
      async () => canInstall
    );

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    Object.defineProperty(process, 'platform', { value: 'linux' });
    checkForUpdates.mockResolvedValue(newer);
    downloadUpdate.mockResolvedValue([]);
    updater = Object.assign(new EventEmitter(), {
      checkForUpdates,
      downloadUpdate,
      quitAndInstall,
      getOrCreateDownloadHelper: async () => ({ clear }),
    });
    events = [];
    updates = create();
  });
  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: platform });
    vi.useRealTimers();
  });

  it('offers a newer version and downloads nothing by itself', async () => {
    await updates.check();
    expect(events).toEqual([
      {
        type: 'offer',
        offer: { version: '1.2.0', size: 400, opensDownloadPage: false },
      },
    ]);
    expect(updater).toMatchObject({
      autoDownload: false,
      autoInstallOnAppQuit: false,
    });
    expect(downloadUpdate).not.toHaveBeenCalled();
  });

  it('stays quiet when there is nothing newer or no network', async () => {
    checkForUpdates.mockResolvedValueOnce({
      ...newer,
      isUpdateAvailable: false,
    });
    await updates.check();
    checkForUpdates.mockRejectedValueOnce(new Error('offline'));
    await updates.check();
    expect(events).toEqual([]);
  });

  it('deletes a download once there is nothing newer to install', async () => {
    checkForUpdates.mockRejectedValueOnce(new Error('offline'));
    await updates.check();
    await updates.check();
    expect(clear).not.toHaveBeenCalled();
    checkForUpdates.mockResolvedValueOnce({
      ...newer,
      isUpdateAvailable: false,
    });
    await updates.check();
    expect(clear).toHaveBeenCalledOnce();
  });

  it('looks again every 24 hours, once however many windows asked', async () => {
    await updates.check();
    await updates.check();
    checkForUpdates.mockClear();
    await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);
    expect(checkForUpdates).toHaveBeenCalledTimes(1);
  });

  it('sends a person to the download page when it can’t install', async () => {
    updates = create(false);
    await updates.check();
    expect(events[0]).toMatchObject({ offer: { opensDownloadPage: true } });
  });

  it('downloads once and tells a reloaded window it is ready', async () => {
    await updates.check();
    downloadUpdate.mockImplementation(async () =>
      updater.emit('download-progress', { percent: 40 })
    );
    await Promise.all([updates.download(), updates.download()]);
    expect(downloadUpdate).toHaveBeenCalledTimes(1);
    expect(events.slice(1)).toEqual([
      { type: 'progress', percent: 40 },
      { type: 'downloaded' },
    ]);
    expect(updates.isDownloaded).toBe(true);

    events = [];
    checkForUpdates.mockClear();
    await updates.check();
    expect(events.map(({ type }) => type)).toEqual(['offer', 'downloaded']);
    expect(checkForUpdates).not.toHaveBeenCalled();
  });

  it('says when a download fails and tries again when asked', async () => {
    downloadUpdate.mockRejectedValueOnce(new Error('disk full'));
    await updates.download();
    expect(events).toEqual([{ type: 'failed', message: 'disk full' }]);
    await updates.download();
    expect(events[1]).toEqual({ type: 'downloaded' });
  });

  it('opens NorthGTM again when the installer doesn’t run', () => {
    const onFailure = vi.fn();
    updates.install(onFailure);
    expect(quitAndInstall).toHaveBeenCalledWith(true, true);
    expect(onFailure).not.toHaveBeenCalled();
    updater.emit('error', new Error('password dialog closed'));
    expect(onFailure).toHaveBeenCalledTimes(1);
  });
});
