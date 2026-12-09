// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const remoteControlMocks = vi.hoisted(() => ({
  getRemoteControlDesktopInstanceId: vi.fn(() =>
    Promise.resolve('desktop-instance')
  ),
  getRemoteControlWebSocketUrl: vi.fn(() =>
    Promise.resolve('wss://example.test/bridge')
  ),
  setRemoteControlBridgeConnected: vi.fn(),
}));

vi.mock('@/client/platform', () => ({
  isDesktop: () => true,
}));

vi.mock('@/lib/remoteControl', () => remoteControlMocks);

import { useRemoteControlBridge } from '@/hooks/useRemoteControlBridge';

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 3;

  readonly url: string;
  readyState = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  send = vi.fn();
  close = vi.fn(() => {
    this.readyState = MockWebSocket.CLOSED;
  });

  constructor(url: string) {
    this.url = url;
    sockets.push(this);
  }
}

let sockets: MockWebSocket[] = [];

describe('useRemoteControlBridge backend readiness', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sockets = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not advertise or connect the bridge until local Brain is ready', async () => {
    const { rerender, unmount } = renderHook(
      ({ backendReady }) =>
        useRemoteControlBridge('desktop-token', backendReady),
      { initialProps: { backendReady: false } }
    );

    await Promise.resolve();
    expect(sockets).toHaveLength(0);
    expect(
      remoteControlMocks.getRemoteControlDesktopInstanceId
    ).not.toHaveBeenCalled();

    rerender({ backendReady: true });

    await waitFor(() => {
      expect(sockets).toHaveLength(1);
    });
    expect(sockets[0].url).toBe('wss://example.test/bridge');

    rerender({ backendReady: false });
    expect(sockets[0].close).toHaveBeenCalledTimes(1);
    unmount();
  });
});
