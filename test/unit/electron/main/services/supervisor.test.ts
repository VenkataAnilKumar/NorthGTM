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

  it('starts a slow part again without showing a failure', async () => {
    let stopSlowStart = () => {};
    let attempts = 0;
    const slow: Part = {
      id: 'brain',
      start: () => {
        attempts += 1;
        if (attempts > 1) return Promise.resolve();
        return new Promise((_, reject) => {
          stopSlowStart = () => reject(new Error('stopped'));
        });
      },
      stop: async () => stopSlowStart(),
    };
    const app = new Supervisor({
      parts: [slow],
      describe: vi.fn(),
      publish: (status) => published.push(status),
    });
    const started = app.start();
    await vi.waitFor(() => expect(attempts).toBe(1));
    await app.retry();
    await started;
    expect(attempts).toBe(2);
    expect(app.getStatus().phase).toBe('ready');
    expect(published.map(({ phase }) => phase)).not.toContain('problem');
  });

  it('starts the server again for a scheduler that failed', async () => {
    failing.add('scheduler');
    const app = new Supervisor({
      parts: [
        part('local-server'),
        { ...part('scheduler'), inside: 'local-server' },
      ],
      describe: async (id) => ({
        kind: 'part',
        part: id,
        reason: { kind: 'stopped', code: '1' },
      }),
      publish: () => {},
    });
    await app.start();
    expect(states(app.getStatus())).toEqual(['waiting', 'failed']);
    failing.clear();
    calls = [];
    await app.retry();
    expect(calls).toEqual(['start local-server', 'start scheduler']);
    expect(app.getStatus().phase).toBe('ready');
  });

  describe('when a part stops while a later one starts', () => {
    /** A server that waits for ever, as one does without its database. */
    function withSlowServer() {
      let giveUp: (() => void) | null = null;
      let slow = true;
      const server: Part = {
        id: 'local-server',
        start: () => {
          calls.push('start local-server');
          return slow
            ? new Promise((_, reject) => {
                giveUp = () => reject(new Error('told to stop'));
              })
            : Promise.resolve();
        },
        stop: async () => {
          calls.push('stop local-server');
          giveUp?.();
        },
      };
      const app = new Supervisor({
        parts: [part('database'), server, part('brain')],
        describe: async (id) => ({
          kind: 'part',
          part: id,
          reason: { kind: 'stopped', code: '1' },
        }),
        dependents: (id) => (id === 'database' ? ['local-server'] : []),
        publish: (status) => published.push(status),
      });
      return { app, answer: () => (slow = false) };
    }

    it('starts both again and goes on', async () => {
      const { app, answer } = withSlowServer();
      void app.start();
      await vi.waitFor(() => expect(calls).toContain('start local-server'));
      answer();
      app.partStopped('database', new Error('gone'));
      await vi.waitFor(() => expect(app.getStatus().phase).toBe('ready'));
      expect(states(app.getStatus())).toEqual(['ready', 'ready', 'ready']);
      expect(published.map(({ phase }) => phase)).not.toContain('problem');
      expect(calls.filter((call) => call === 'start brain')).toHaveLength(1);
    });

    it('gives up when it keeps stopping', async () => {
      const { app } = withSlowServer();
      void app.start();
      for (let stops = 1; stops <= 3; stops += 1) {
        await vi.waitFor(() =>
          expect(states(app.getStatus())).toEqual([
            'ready',
            'starting',
            'waiting',
          ])
        );
        app.partStopped('database', new Error('gone'));
      }
      await vi.waitFor(() =>
        expect(app.getStatus()).toMatchObject({
          phase: 'problem',
          problem: { part: 'database' },
        })
      );
    });

    it('starts nothing behind a problem, until Try again', async () => {
      let report = () => {};
      failing.add('brain');
      const app = new Supervisor({
        parts: [part('database'), part('brain')],
        // The database's end is noticed while the problem is worked out.
        describe: async (id) => {
          report();
          return {
            kind: 'part',
            part: id,
            reason: { kind: 'stopped', code: '1' },
          };
        },
        publish: () => {},
      });
      report = () => app.partStopped('database', new Error('gone'));
      await app.start();
      calls = [];
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(calls).toEqual([]);
      expect(app.getStatus().phase).toBe('problem');
      failing.clear();
      await app.retry();
      expect(calls).toEqual(['start database', 'start brain']);
      expect(app.getStatus()).toMatchObject({ phase: 'ready', problem: null });
    });

    it('starts what runs inside it again too', async () => {
      let died = () => {};
      let passes = 0;
      const app = new Supervisor({
        parts: [
          part('local-server'),
          {
            id: 'scheduler',
            inside: 'local-server',
            start: () => {
              passes += 1;
              if (passes > 1) return Promise.resolve();
              return new Promise((_, reject) => {
                died = () => reject(new Error('server stopped'));
              });
            },
            stop: async () => {},
          },
        ],
        describe: vi.fn(),
        dependents: (id) => (id === 'local-server' ? ['scheduler'] : []),
        publish: (status) => published.push(status),
      });
      void app.start();
      await vi.waitFor(() => expect(passes).toBe(1));
      app.partStopped('local-server', new Error('gone'));
      died();
      await vi.waitFor(() => expect(app.getStatus().phase).toBe('ready'));
      expect(calls).toEqual([
        'start local-server',
        'stop local-server',
        'start local-server',
      ]);
      expect(published.map(({ phase }) => phase)).not.toContain('problem');
    });
  });

  it('stops a part that started after Try again told it to stop', async () => {
    let finish = () => {};
    let attempts = 0;
    let running = 0;
    const slow: Part = {
      id: 'database',
      // Like initdb: nothing to stop yet, and it goes on to start.
      start: async () => {
        attempts += 1;
        if (attempts === 1)
          await new Promise<void>((resolve) => (finish = resolve));
        if (running) throw new Error('already running');
        running += 1;
      },
      stop: async () => {
        running = 0;
      },
    };
    const app = new Supervisor({
      parts: [slow],
      describe: vi.fn(),
      publish: (status) => published.push(status),
    });
    const started = app.start();
    await vi.waitFor(() => expect(attempts).toBe(1));
    await app.retry();
    finish();
    await started;
    expect(running).toBe(1);
    expect(app.getStatus().phase).toBe('ready');
    expect(published.map(({ phase }) => phase)).not.toContain('problem');
  });
});
