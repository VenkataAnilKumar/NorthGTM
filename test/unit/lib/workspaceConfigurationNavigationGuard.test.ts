// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  registerWorkspaceConfigurationNavigationGuard,
  runAfterWorkspaceConfigurationSave,
} from '@/lib/workspaceConfigurationNavigationGuard';
import { expect, it, vi } from 'vitest';

it('blocks navigation when the pending Workspace Configuration cannot save', async () => {
  const action = vi.fn();
  const unregister = registerWorkspaceConfigurationNavigationGuard({
    hasPendingChanges: () => true,
    flushSave: vi.fn().mockResolvedValue(false),
  });

  await expect(runAfterWorkspaceConfigurationSave(action)).resolves.toBe(false);
  expect(action).not.toHaveBeenCalled();
  unregister();
});

it('coalesces concurrent navigation attempts behind one flush', async () => {
  let resolveFlush!: (saved: boolean) => void;
  const flushSave = vi.fn(
    () =>
      new Promise<boolean>((resolve) => {
        resolveFlush = resolve;
      })
  );
  const firstAction = vi.fn();
  const secondAction = vi.fn();
  const unregister = registerWorkspaceConfigurationNavigationGuard({
    hasPendingChanges: () => true,
    flushSave,
  });

  const first = runAfterWorkspaceConfigurationSave(firstAction);
  const second = runAfterWorkspaceConfigurationSave(secondAction);
  expect(flushSave).toHaveBeenCalledTimes(1);

  resolveFlush(true);
  await expect(first).resolves.toBe(true);
  await expect(second).resolves.toBe(true);
  expect(firstAction).toHaveBeenCalledTimes(1);
  expect(secondAction).toHaveBeenCalledTimes(1);
  unregister();
});
