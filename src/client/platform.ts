// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors
// Client platform detection. See docs/design/04-client.md.

import { createHost } from '@/host/createHost';

export type ClientType =
  | 'desktop'
  | 'web'
  | 'cli'
  | 'browser_extension'
  | 'whatsapp'
  | 'telegram'
  | 'slack'
  | 'discord'
  | 'lark';

/** True when running inside Electron (desktop app). */
export function isElectron(): boolean {
  const host = createHost();
  return !!host.electronAPI && !!host.ipcRenderer;
}

/** Current client type. Web build = 'web'; Electron = 'desktop'. */
export function getClientType(): ClientType {
  if (typeof window === 'undefined') return 'web';
  if (isElectron()) return 'desktop';
  return 'web';
}

export function isDesktop(): boolean {
  return getClientType() === 'desktop';
}

export function isWeb(): boolean {
  return getClientType() === 'web';
}
