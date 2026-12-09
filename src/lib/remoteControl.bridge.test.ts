// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { beforeEach, describe, expect, it } from 'vitest';

import {
  getRemoteControlBridgeError,
  setRemoteControlBridgeConnected,
  waitForRemoteControlBridgeConnected,
} from './remoteControl';

describe('remote control bridge state', () => {
  beforeEach(() => {
    setRemoteControlBridgeConnected(false, null);
  });

  it('resolves waiters immediately when registration is terminally rejected', async () => {
    const waiting = waitForRemoteControlBridgeConnected(5_000);

    setRemoteControlBridgeConnected(false, {
      code: 'device_owner_mismatch',
      message: 'Desktop device belongs to another user',
      retryable: false,
    });

    await expect(waiting).resolves.toBe(false);
    expect(getRemoteControlBridgeError()?.code).toBe('device_owner_mismatch');
  });

  it('clears a previous bridge error after registration succeeds', () => {
    setRemoteControlBridgeConnected(false, {
      code: 'device_owner_mismatch',
      message: 'Desktop device belongs to another user',
      retryable: false,
    });

    setRemoteControlBridgeConnected(true);

    expect(getRemoteControlBridgeError()).toBeNull();
  });
});
