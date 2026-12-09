// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  useInstallationStore,
  waitForBackendReadiness,
} from '@/store/installationStore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('waitForBackendReadiness', () => {
  beforeEach(() => {
    useInstallationStore.getState().reset();
  });

  it('resolves immediately when the local Brain is already ready', async () => {
    useInstallationStore.getState().setSuccess();

    await expect(waitForBackendReadiness()).resolves.toBeUndefined();
  });

  it('waits for the shared readiness transition without polling', async () => {
    const resolved = vi.fn();
    const readiness = waitForBackendReadiness().then(resolved);

    await Promise.resolve();
    expect(resolved).not.toHaveBeenCalled();

    useInstallationStore.getState().setSuccess();
    await readiness;

    expect(resolved).toHaveBeenCalledTimes(1);
  });
});
