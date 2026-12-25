// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors
// Host abstraction: desktop (Electron) vs web. No explicit platform checks.
// See docs/design/04-client.md.

import type { AppCommandId } from '@/shared/appCommands';
import type { NativeMenuLocale } from '@/shared/nativeMenu';
import type { StartupFolder, StartupStatus } from '@/shared/startup';
import type { SubframeLoadFailure } from '@/shared/subframeLoadFailure';
import type {
  WindowCloseRequest,
  WindowCloseResponse,
} from '@/shared/windowClose';

/** Typed slice for new app-shell IPC without widening the legacy host surface. */
export interface AppShellElectronAPI {
  closeWindow?: (isForceQuit?: boolean) => void;
  getPlatform?: () => string;
  onAppCommand?: (callback: (command: AppCommandId) => void) => () => void;
  onCloseRequest?: (
    callback: (request: WindowCloseRequest) => void
  ) => () => void;
  respondToCloseRequest?: (response: WindowCloseResponse) => void;
  setNativeMenuLocale?: (locale: NativeMenuLocale) => void;
  onPreviewGuestPressed?: (
    callback: (webContentsId: number) => void
  ) => () => void;
  onSubframeLoadFailed?: (
    callback: (failure: SubframeLoadFailure) => void
  ) => () => void;
}

/** What the desktop app says about the parts it starts. */
export interface StartupElectronAPI {
  /** The installed app's own server; null when it runs from source. */
  getServerUrl: () => string | null;
  getStartupStatus: () => Promise<StartupStatus>;
  onStartupStatus: (callback: (status: StartupStatus) => void) => () => void;
  retryStartup: () => Promise<void>;
  startupHomeOpened: () => Promise<void>;
  openStartupFolder: (folder: StartupFolder) => Promise<string>;
}

export interface AppHost {
  electronAPI: any;
  ipcRenderer: any;
}
