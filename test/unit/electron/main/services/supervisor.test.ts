// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Supervisor,
  type Part,
} from '../../../../../electron/main/services/supervisor';
import type {
  StartupPartId,
  StartupStatus,
} from '../../../../../src/shared/startup';

let calls: string[];
let failing: Set<StartupPartId>;
let published: StartupStatus[];

function part(id: StartupPartId): Part {
  return {
    id,
    start: async () => {
      calls.push(`start ${id}`);
      if (failing.has(id)) throw new Error(`${id} broke`);
    },
    stop: async () => {
      calls.push(`stop ${id}`);
    },
  };
}

function supervisor(prepare?: () => Promise<StartupStatus['problem']>) {
  return new Supervisor({
    parts: [part('database'), part('local-server'), part('brain')],
    prepare,
    describe: async (id, error) => ({
      kind: 'part',
      part: id,
      reason: { kind: 'stopped', code: (error as Error).message },
    }),
    dependents: (id) => (id === 'database' ? ['local-server'] : []),
    publish: (status) => published.push(status),
  });
}

const states = (status: StartupStatus) =>
  status.parts.map(({ state }) => state);

beforeEach(() => {
  calls = [];
  failing = new Set();
  published = [];
  vi.useRealTimers();
});

describe('Supervisor', () => {
  it('starts parts in order and says so', async () => {
    const app = supervisor();
    await app.start();
    expect(calls).toEqual([
      'start database',
      'start local-server',
      'start brain',
    ]);
    expect(app.getStatus().phase).toBe('ready');
    expect(published.map(states)).toContainEqual([
      'ready',
      'starting',
      'waiting',
    ]);
  });

  it('starts the failed part and the ones after it on Try again', async () => {
    failing.add('local-server');
    const app = supervisor();
    await app.start();
    expect(app.getStatus()).toMatchObject({
      phase: 'problem',
      problem: { part: 'local-server', reason: { code: 'local-server broke' } },
    });
    expect(states(app.getStatus())).toEqual(['ready', 'failed', 'waiting']);

    failing.clear();
    calls = [];
    await app.start();
    expect(calls).toEqual(['start local-server', 'start brain']);
    expect(app.getStatus()).toMatchObject({ phase: 'ready', problem: null });
  });

  it('starts nothing when preparing finds a problem', async () => {
    const problem = {
      kind: 'newer-data',
      dataVersion: '2.0.0',
      appVersion: '1.1.0',
    } as const;
    const app = supervisor(async () => problem);
    await app.start();
    expect(calls).toEqual([]);
    expect(app.getStatus()).toMatchObject({ phase: 'problem', problem });
  });

  it('restarts a part that stopped, and what depends on it', async () => {
    const app = supervisor();
    await app.start();
    calls = [];
    app.partStopped('database', new Error('gone'));
    await vi.waitFor(() =>
      expect(states(app.getStatus())).toEqual(['ready', 'ready', 'ready'])
    );
    expect(calls).toEqual([
      'stop database',
      'start database',
      'stop local-server',
      'start local-server',
    ]);
    expect(app.getStatus().phase).toBe('ready');
  });

  it('gives up on the third stop within 10 minutes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const app = supervisor();
    await app.start();
    const stop = async () => {
      app.partStopped('brain', new Error('gone'));
      await vi.waitFor(() =>
        expect(states(app.getStatus())[2]).toMatch(/ready|failed/)
      );
    };
    await stop();
    await stop();
    vi.setSystemTime(Date.now() + 11 * 60 * 1000);
    await stop();
    await stop();
    expect(app.getStatus().phase).toBe('ready');
    await stop();
    expect(app.getStatus()).toMatchObject({
      phase: 'problem',
      problem: { part: 'brain' },
    });
  });

  it('stops in reverse and starts nothing afterwards', async () => {
    const app = supervisor();
    await app.start();
    calls = [];
    await app.stop();
    app.partStopped('brain', new Error('gone'));
    await app.start();
    expect(calls).toEqual(['stop brain', 'stop local-server', 'stop database']);
  });
});
