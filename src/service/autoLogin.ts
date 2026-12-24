// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { proxyFetchPost } from '@/api/http';
import { createHost } from '@/host/createHost';
import { installedServerUrl } from '@/lib/serverUrl';

/** Local mode signs in by itself. */
export async function autoLogin() {
  // The installed app's server signs in only the app that started it.
  const headers = installedServerUrl()
    ? {
        'X-NorthGTM-Local-Capability':
          await createHost().electronAPI.getLocalControlCapability(),
      }
    : undefined;
  return proxyFetchPost('/api/v1/user/auto-login', {}, headers);
}
