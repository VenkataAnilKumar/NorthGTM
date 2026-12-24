// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useStartupStore, waitForBackendReadiness } from '@/store/startupStore';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('waitForBackendReadiness', () => {
  beforeEach(() => {
    useStartupStore.getState().setBackendNotReady();
  });

  it('resolves immediately when the local Brain is already ready', async () => {
    useStartupStore.getState().setBackendReady();

    await expect(waitForBackendReadiness()).resolves.toBeUndefined();
  });

  it('waits for the shared readiness transition without polling', async () => {
    const resolved = vi.fn();
    const readiness = waitForBackendReadiness().then(resolved);

    await Promise.resolve();
    expect(resolved).not.toHaveBeenCalled();

    useStartupStore.getState().setBackendReady();
    await readiness;

    expect(resolved).toHaveBeenCalledTimes(1);
  });
});
