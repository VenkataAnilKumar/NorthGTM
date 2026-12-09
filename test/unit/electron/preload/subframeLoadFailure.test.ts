// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  SUBFRAME_LOAD_FAILED_CHANNEL,
  type SubframeLoadFailure,
} from '@/shared/subframeLoadFailure';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  exposeInMainWorld: vi.fn(),
  off: vi.fn(),
  on: vi.fn(),
}));

vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: mocks.exposeInMainWorld },
  ipcRenderer: {
    invoke: vi.fn(),
    off: mocks.off,
    on: mocks.on,
    removeAllListeners: vi.fn(),
    send: vi.fn(),
  },
  webUtils: { getPathForFile: vi.fn() },
}));

let electronAPI: {
  onSubframeLoadFailed: (
    callback: (failure: SubframeLoadFailure) => void
  ) => () => void;
};

beforeAll(async () => {
  await import('../../../../electron/preload/index');
  electronAPI = mocks.exposeInMainWorld.mock.calls.find(
    ([name]) => name === 'electronAPI'
  )?.[1];
});

describe('preload subframe load failure bridge', () => {
  it('forwards valid failures and removes its own listener', () => {
    const callback = vi.fn();
    const unsubscribe = electronAPI.onSubframeLoadFailed(callback);
    const listener = mocks.on.mock.calls.find(
      ([channel]) => channel === SUBFRAME_LOAD_FAILED_CHANNEL
    )?.[1];
    expect(listener).toEqual(expect.any(Function));

    const failure = {
      url: 'http://localhost:5001/files/stream?path=report.pdf',
      errorCode: -27,
    };
    listener({}, failure);
    listener({}, { url: failure.url });
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith(failure);

    unsubscribe();
    expect(mocks.off).toHaveBeenCalledWith(
      SUBFRAME_LOAD_FAILED_CHANNEL,
      listener
    );
  });
});
