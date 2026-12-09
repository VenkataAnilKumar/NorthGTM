// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export interface WorkspaceConfigurationNavigationGuard {
  hasPendingChanges: () => boolean;
  flushSave: () => Promise<boolean>;
}

let activeGuard: WorkspaceConfigurationNavigationGuard | null = null;
let activeFlush: Promise<boolean> | null = null;

export function registerWorkspaceConfigurationNavigationGuard(
  guard: WorkspaceConfigurationNavigationGuard
): () => void {
  activeGuard = guard;
  return () => {
    if (activeGuard === guard) activeGuard = null;
  };
}

export function hasPendingWorkspaceConfigurationChanges(): boolean {
  return activeGuard?.hasPendingChanges() ?? false;
}

export async function flushWorkspaceConfigurationBeforeNavigation(): Promise<boolean> {
  const guard = activeGuard;
  if (!guard || !guard.hasPendingChanges()) return true;
  if (activeFlush) return activeFlush;

  const flush = guard.flushSave();
  activeFlush = flush;
  try {
    return await flush;
  } finally {
    if (activeFlush === flush) activeFlush = null;
  }
}

export async function runAfterWorkspaceConfigurationSave(
  action: () => void | Promise<void>
): Promise<boolean> {
  if (!(await flushWorkspaceConfigurationBeforeNavigation())) return false;
  await action();
  return true;
}
