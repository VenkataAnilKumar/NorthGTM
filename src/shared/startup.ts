// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export type StartupPartId =
  'python-packages' | 'database' | 'local-server' | 'scheduler' | 'brain';

export type StartupPartState =
  'waiting' | 'starting' | 'backing-up' | 'updating' | 'ready' | 'failed';

export type StartupReason =
  | { kind: 'disk-full'; drive: string }
  | { kind: 'not-writable'; folder: string }
  | { kind: 'missing-file'; file: string }
  | { kind: 'damaged-version'; file: string }
  | { kind: 'no-free-port'; from: number; to: number }
  | { kind: 'package-install' }
  | { kind: 'stopped'; code: string };

export type StartupProblem =
  | { kind: 'part'; part: StartupPartId; reason: StartupReason }
  | { kind: 'newer-data'; dataVersion: string; appVersion: string }
  | { kind: 'update-failed'; previousVersion: string }
  | { kind: 'restore-failed'; folder: string };

export interface StartupStatus {
  /** The panel covers the window until this is `ready`. */
  phase: 'starting' | 'ready' | 'problem';
  parts: { id: StartupPartId; state: StartupPartState }[];
  /** When this attempt began, for the 2-minute notice. */
  startedAt: number;
  firstLaunch: boolean;
  updatingTo: string | null;
  /** The installed app's own server. Null when the app runs from source. */
  serverUrl: string | null;
  /** Set once the Brain has started. */
  brainUrl: string | null;
  /** Set when the saved port was taken, so webhook addresses changed. */
  portChange: { from: number; to: number } | null;
  problem: StartupProblem | null;
}

/** A folder the panel can open. */
export type StartupFolder = 'logs' | 'backup';

export const STARTUP_STATUS_CHANNEL = 'startup-status';
export const STARTUP_GET_CHANNEL = 'startup-get-status';
export const STARTUP_RETRY_CHANNEL = 'startup-retry';
export const STARTUP_HOME_OPENED_CHANNEL = 'startup-home-opened';
export const STARTUP_OPEN_FOLDER_CHANNEL = 'startup-open-folder';
