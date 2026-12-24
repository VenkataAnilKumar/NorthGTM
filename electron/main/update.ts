// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import log from 'electron-log';
import type { AppUpdater, UpdateInfo } from 'electron-updater';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { UpdateEvent, UpdateOffer } from '../../src/shared/update';
import {
  DEFAULT_CDN_RELEASE_BASE_URL,
  getGitHubReleaseChannel,
  getUpdatePlatformDirectory,
  GitHubReleaseCdnProvider,
} from './githubReleaseCdnProvider';

const CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

const INSTALLER_EXTENSION: Partial<Record<NodeJS.Platform, string>> = {
  win32: '.exe',
  linux: '.deb',
  darwin: '.zip',
};

/** Only an app signed by a developer can replace itself on macOS. */
export function isSignedMacApp(): Promise<boolean> {
  const bundle = path.resolve(process.execPath, '../../..');
  return new Promise((resolve) =>
    execFile(
      '/usr/bin/codesign',
      ['-dv', '--verbose=2', bundle],
      (error, _stdout, stderr) =>
        resolve(!error && stderr.includes('Authority=Developer ID Application'))
    )
  );
}

/** Reads releases from GitHub, or from a mirror when one is set. */
export function createUpdater(): AppUpdater {
  const updater: AppUpdater = createRequire(import.meta.url)(
    'electron-updater'
  ).autoUpdater;
  const release = {
    owner: 'VenkataAnilKumar',
    repo: 'NorthGTM',
    releaseType: 'release' as const,
    channel: getGitHubReleaseChannel(process.platform, process.arch),
  };
  const cdnBaseUrl =
    process.env.NORTHGTM_UPDATER_CDN_BASE_URL || DEFAULT_CDN_RELEASE_BASE_URL;
  const platformDir = getUpdatePlatformDirectory(
    process.platform,
    process.arch
  );
  updater.logger = log;
  updater.setFeedURL(
    cdnBaseUrl && platformDir
      ? ({
          provider: 'custom',
          updateProvider: GitHubReleaseCdnProvider,
          ...release,
          cdnBaseUrl,
          platformDir,
        } as unknown as Parameters<AppUpdater['setFeedURL']>[0])
      : { provider: 'github', ...release }
  );
  return updater;
}

/** Finds newer versions, and downloads and installs one when asked to. */
export class Updates {
  private offer: UpdateOffer | null = null;
  private state: 'idle' | 'downloading' | 'downloaded' = 'idle';
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly updater: AppUpdater,
    private readonly send: (event: UpdateEvent) => void,
    private readonly canInstall: () => Promise<boolean> = async () =>
      process.platform !== 'darwin' || (await isSignedMacApp())
  ) {
    updater.autoDownload = false;
    // A quit is only a quit: Ubuntu would ask for a password.
    updater.autoInstallOnAppQuit = false;
    updater.on('download-progress', ({ percent }) =>
      this.send({ type: 'progress', percent })
    );
    updater.on('error', (error) =>
      log.warn(`[UPDATE] ${error.message.split('\n')[0]}`)
    );
  }

  /** Tells a window what's known, then looks for something newer. */
  async check(): Promise<void> {
    this.timer ??= setInterval(() => void this.check(), CHECK_EVERY_MS);
    if (this.state === 'idle') await this.look();
    if (this.offer) this.send({ type: 'offer', offer: this.offer });
    if (this.state === 'downloaded') this.send({ type: 'downloaded' });
  }

  private async look(): Promise<void> {
    // Offline or no release yet: the next check may find one.
    const result = await this.updater.checkForUpdates().catch(() => null);
    if (!result) return;
    if (!result.isUpdateAvailable) return this.deleteDownload();
    this.offer = {
      version: result.updateInfo.version,
      size: installerSize(result.updateInfo),
      opensDownloadPage: !(await this.canInstall()),
    };
  }

  /** The updater keeps the installer, over 600 MB, after installing it. */
  private async deleteDownload(): Promise<void> {
    const updater = this.updater as unknown as {
      getOrCreateDownloadHelper(): Promise<{ clear(): Promise<void> }>;
    };
    await (await updater.getOrCreateDownloadHelper()).clear();
  }

  async download(): Promise<void> {
    if (this.state !== 'idle') return;
    this.state = 'downloading';
    try {
      await this.updater.downloadUpdate();
      this.state = 'downloaded';
      this.send({ type: 'downloaded' });
    } catch (error) {
      this.state = 'idle';
      this.send({
        type: 'failed',
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  get isDownloaded(): boolean {
    return this.state === 'downloaded';
  }

  /**
   * Installs the download and opens NorthGTM again. The updater quits the app
   * when that works; `onFailure` runs when it doesn't.
   */
  install(onFailure: () => void): void {
    this.updater.once('error', onFailure);
    this.updater.quitAndInstall(true, true);
  }
}

function installerSize(info: UpdateInfo): number | null {
  const extension = INSTALLER_EXTENSION[process.platform];
  const file = info.files.find(
    ({ url }) => extension && url.endsWith(extension)
  );
  return file?.size ?? null;
}
