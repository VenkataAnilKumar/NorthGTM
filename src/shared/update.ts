// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** A newer version this computer can install. */
export interface UpdateOffer {
  version: string;
  /** Size of the download in bytes. */
  size: number | null;
  /** macOS doesn't let an unsigned app update itself; a person installs it. */
  opensDownloadPage: boolean;
}

export type UpdateEvent =
  | { type: 'offer'; offer: UpdateOffer }
  | { type: 'progress'; percent: number }
  | { type: 'downloaded' }
  | { type: 'failed'; message: string };

export const UPDATE_EVENT_CHANNEL = 'update-event' as const;
