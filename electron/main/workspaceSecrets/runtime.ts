// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { WorkspaceSecretBroker } from './broker';
import type { WorkspaceSecretBrokerRuntime } from './types';
import { WorkspaceSecretVault } from './vault';

let defaultVault: WorkspaceSecretVault | null = null;
let defaultBroker: WorkspaceSecretBroker | null = null;
let brokerStart: Promise<WorkspaceSecretBrokerRuntime> | null = null;

export function getDefaultWorkspaceSecretVault(): WorkspaceSecretVault {
  defaultVault ??= new WorkspaceSecretVault();
  return defaultVault;
}

export function ensureWorkspaceSecretBroker(): Promise<WorkspaceSecretBrokerRuntime> {
  if (!brokerStart) {
    defaultBroker = new WorkspaceSecretBroker(getDefaultWorkspaceSecretVault());
    brokerStart = defaultBroker.start().catch((error) => {
      defaultBroker = null;
      brokerStart = null;
      throw error;
    });
  }
  return brokerStart;
}

export async function closeWorkspaceSecretBroker(): Promise<void> {
  const broker = defaultBroker;
  defaultBroker = null;
  brokerStart = null;
  await broker?.close();
}
