// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Connection config for Phase 2: Brain endpoint, channel, session.
 * Used by ConnectionProvider and http.ts getBaseURL.
 */

import { createHost } from '@/host/createHost';

export type ConnectionChannel =
  | 'desktop'
  | 'web'
  | 'cli'
  | 'whatsapp'
  | 'telegram'
  | 'slack'
  | 'discord'
  | 'lark'
  | 'browser_extension'
  | 'remote_control';

export interface ConnectionConfig {
  brainEndpoint: string;
  channel: ConnectionChannel;
  sessionId?: string;
  authToken?: string;
}

const SESSION_STORAGE_KEY = 'northgtm_session_id';

function isWebRuntime(): boolean {
  const host = createHost();
  return !host.electronAPI && !host.ipcRenderer;
}

function readStoredSessionId(): string | undefined {
  if (!isWebRuntime()) {
    return undefined;
  }

  try {
    return localStorage.getItem(SESSION_STORAGE_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function persistStoredSessionId(sessionId?: string): void {
  if (!isWebRuntime()) {
    return;
  }

  try {
    if (sessionId) {
      localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in private mode or restricted environments.
  }
}

let connectionConfig: ConnectionConfig = {
  brainEndpoint: '',
  channel: 'desktop',
  sessionId: readStoredSessionId(),
};

// A resolved desktop port fills an empty endpoint without changing its owner.
// Reconfiguration/restart retires control operations issued to the old Brain.
let brainConnectionGeneration = 0;
export function getBrainConnectionGeneration(): number {
  return brainConnectionGeneration;
}

export function setConnectionConfig(config: Partial<ConnectionConfig>): void {
  if (
    config.brainEndpoint !== undefined &&
    connectionConfig.brainEndpoint &&
    config.brainEndpoint !== connectionConfig.brainEndpoint
  ) {
    brainConnectionGeneration += 1;
  }
  connectionConfig = { ...connectionConfig, ...config };

  if (connectionConfig.channel === 'web' && 'sessionId' in config) {
    persistStoredSessionId(connectionConfig.sessionId);
  }
}

export function getConnectionConfig(): ConnectionConfig {
  return { ...connectionConfig };
}

export function resetConnectionConfig(): void {
  brainConnectionGeneration += 1;
  connectionConfig = {
    brainEndpoint: '',
    channel: 'desktop',
    sessionId: undefined,
  };
  persistStoredSessionId(undefined);
}
