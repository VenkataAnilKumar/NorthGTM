// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createHost } from '@/host/createHost';

const SOURCE_SERVER_URL = 'http://localhost:3001';

/**
 * The platform server's address. The installed app's own server can change
 * its port, so ask each time rather than keeping the answer.
 */
export function getServerUrl(): string {
  return (
    installedServerUrl() ??
    String(import.meta.env.VITE_PROXY_URL || SOURCE_SERVER_URL).replace(
      /\/$/,
      ''
    )
  );
}

/** Set only when the installed app runs its own server. */
export function installedServerUrl(): string | null {
  if (typeof window === 'undefined') return null;
  return createHost().electronAPI?.getServerUrl?.() ?? null;
}
