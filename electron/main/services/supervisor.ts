// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type {
  StartupPartId,
  StartupPartState,
  StartupProblem,
  StartupStatus,
} from '../../../src/shared/startup';

export interface Part {
  id: StartupPartId;
  /** The part whose program this one runs in, so they stop together. */
  inside?: StartupPartId;
  /** Resolves when it's ready. `show` names a longer step inside the start. */
  start(show: (state: StartupPartState) => void): Promise<void>;
  stop(): Promise<void>;
}

export interface SupervisorOptions {
  /** In starting order; they stop in the reverse of it. */
  parts: Part[];
  /** Runs before the parts, and can say that nothing may start. */
  prepare?: () => Promise<StartupProblem | null>;
  /** Turns a failed start into what the panel shows. */
  describe: (part: StartupPartId, error: unknown) => Promise<StartupProblem>;
  /** The parts that have to start again after this one did. */
  dependents?: (part: StartupPartId) => StartupPartId[];
  publish: (status: StartupStatus) => void;
}

const MAX_STOPS = 3;
const STOP_WINDOW_MS = 10 * 60 * 1000;

export class Supervisor {
  private status: StartupStatus;
  private readonly stops = new Map<StartupPartId, number[]>();
  /** One start, restart or stop at a time. */
  private queue: Promise<void> = Promise.resolve();
  private stopping = false;
  private current: Part | null = null;
  private retrying = false;

  constructor(private readonly options: SupervisorOptions) {
    this.status = {
      phase: 'starting',
      parts: options.parts.map(({ id }) => ({ id, state: 'waiting' })),
      startedAt: Date.now(),
      firstLaunch: false,
      updatingTo: null,
      serverUrl: null,
      brainUrl: null,
      portChange: null,
      problem: null,
    };
  }

  getStatus() {
    return this.status;
  }

  /** Starts every part that isn't ready. */
  start() {
    return this.enqueue(async () => {
      this.set({
        phase: 'starting',
        startedAt: Date.now(),
        problem: null,
        parts: this.status.parts.map((part) =>
          part.state === 'ready' ? part : { ...part, state: 'waiting' }
        ),
      });
      let current = this.options.parts[0].id;
      try {
        const problem = await this.options.prepare?.();
        if (problem) return this.set({ phase: 'problem', problem });
        for (const part of this.options.parts) {
          if (this.stateOf(part.id) === 'ready') continue;
          current = part.id;
          await this.startPart(part);
        }
        this.set({ phase: 'ready' });
      } catch (error) {
        await this.fail(current, error);
      }
    });
  }

  /** "Try again": after a failure, or for a part that is taking long. */
  async retry() {
    if (this.status.phase === 'problem') return this.start();
    // Changing the data mustn't be cut short.
    if (!this.current || this.stateOf(this.current.id) !== 'starting') return;
    this.retrying = true;
    this.set({ startedAt: Date.now() });
    await this.current.stop();
  }

  /** A part ended by itself: start it again, unless it keeps doing so. */
  partStopped(id: StartupPartId, error: unknown) {
    if (this.stopping || this.stateOf(id) !== 'ready') return;
    this.setPart(id, 'waiting');
    void this.enqueue(async () => {
      if (this.stopsTooOften(id)) return this.fail(id, error);
      const pending = [id];
      while (pending.length && !this.stopping) {
        const current = pending[0];
        try {
          const part = this.part(current);
          if (!part.inside) await part.stop();
          await this.startPart(part);
          pending.shift();
          pending.push(...(this.options.dependents?.(current) ?? []));
        } catch (failure) {
          if (this.stopsTooOften(current)) return this.fail(current, failure);
        }
      }
    });
  }

  private stopsTooOften(id: StartupPartId) {
    const now = Date.now();
    const recent = (this.stops.get(id) ?? []).filter(
      (time) => now - time < STOP_WINDOW_MS
    );
    this.stops.set(id, [...recent, now]);
    return recent.length + 1 >= MAX_STOPS;
  }

  /** Stops one part on purpose and starts it again. */
  restart(id: StartupPartId) {
    return this.enqueue(async () => {
      this.setPart(id, 'waiting');
      await this.part(id).stop();
      try {
        await this.startPart(this.part(id));
      } catch (error) {
        await this.fail(id, error);
      }
    });
  }

  /** For quitting: nothing starts again after this. */
  async stop() {
    this.stopping = true;
    await this.stopParts();
  }

  async stopParts() {
    for (const part of [...this.options.parts].reverse()) {
      this.setPart(part.id, 'waiting');
      await part.stop();
    }
  }

  private async startPart(part: Part) {
    while (!this.stopping) {
      this.setPart(part.id, 'starting');
      this.current = part;
      try {
        await part.start((state) => this.setPart(part.id, state));
      } catch (error) {
        if (!this.retrying) throw error;
      } finally {
        this.current = null;
      }
      if (!this.retrying) return this.setPart(part.id, 'ready');
      this.retrying = false;
      if (part.inside) await this.startPart(this.part(part.inside));
    }
  }

  private async fail(id: StartupPartId, error: unknown) {
    if (this.stopping) return;
    const part = this.part(id);
    await part.stop();
    if (part.inside) this.setPart(part.inside, 'waiting');
    const problem = await this.options.describe(id, error);
    if (problem.kind === 'part') this.setPart(id, 'failed');
    this.set({ phase: 'problem', problem });
  }

  private enqueue(work: () => Promise<void>) {
    const next = this.queue.then(() => (this.stopping ? undefined : work()));
    this.queue = next.catch(() => {});
    return next;
  }

  private part(id: StartupPartId) {
    return this.options.parts.find((part) => part.id === id)!;
  }

  private stateOf(id: StartupPartId) {
    return this.status.parts.find((part) => part.id === id)?.state;
  }

  private setPart(id: StartupPartId, state: StartupPartState) {
    this.set({
      parts: this.status.parts.map((part) =>
        part.id === id ? { id, state } : part
      ),
    });
  }

  /** Changes what the window is told, and tells it. */
  set(change: Partial<StartupStatus>) {
    this.status = { ...this.status, ...change };
    this.options.publish(this.status);
  }
}
