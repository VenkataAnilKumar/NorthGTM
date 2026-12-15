// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { IpcMain, IpcMainInvokeEvent } from 'electron';
import type { WorkspaceSecretLookup, WorkspaceSecretPutRequest } from './types';
import type { WorkspaceSecretVault } from './vault';

export type WorkspaceSecretIpcGuard = (event: IpcMainInvokeEvent) => void;

export function registerWorkspaceSecretIpcHandlers(
  ipcMain: IpcMain,
  vault: WorkspaceSecretVault,
  guard: WorkspaceSecretIpcGuard
): void {
  ipcMain.handle(
    'workspace-secret:put',
    (event, request: WorkspaceSecretPutRequest) => {
      guard(event);
      return vault.put(request);
    }
  );
  ipcMain.handle(
    'workspace-secret:status',
    (event, request: WorkspaceSecretLookup) => {
      guard(event);
      return vault.status(request);
    }
  );
  ipcMain.handle('workspace-secret:encryption-available', (event) => {
    guard(event);
    return vault.encryptionAvailable();
  });
  ipcMain.handle(
    'workspace-secret:delete',
    (event, request: WorkspaceSecretLookup) => {
      guard(event);
      return vault.delete(request);
    }
  );
}
