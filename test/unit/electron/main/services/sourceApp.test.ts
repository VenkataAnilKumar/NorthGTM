// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startBackend } from '../../../../../electron/main/init';
import { SourceApp } from '../../../../../electron/main/services/sourceApp';

vi.mock('../../../../../electron/main/init', () => ({ startBackend: vi.fn() }));
vi.mock('../../../../../electron/main/install-deps', () => ({}));
vi.mock('../../../../../electron/main/utils/dataHome', () => ({
  dataHome: () => '/home/a',
}));

let brain: ChildProcess;
afterEach(() => brain.kill('SIGKILL'));

describe('SourceApp', () => {
  it('stops a Brain that is still starting', async () => {
    vi.mocked(startBackend).mockImplementation((_port, _env, onSpawn) => {
      brain = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
        detached: process.platform !== 'win32',
      });
      onSpawn(brain);
      return new Promise(() => {});
    });
    const app = new SourceApp({
      installsPackages: false,
      brainEnvironment: async () => ({}),
      publish: () => {},
    });
    void app.supervisor.start();
    await vi.waitFor(() => expect(brain?.pid).toBeTruthy());
    expect(app.brainRunning).toBe(false);
    const ended = once(brain, 'exit');
    await app.stop();
    await ended;
  });
});
