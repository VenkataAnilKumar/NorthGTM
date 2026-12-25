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

interface Failure {
  id: StartupPartId;
  error: unknown;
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
  /** Why the start in progress was told to give up. */
  private abandoned: 'try-again' | 'earlier-part-stopped' | null = null;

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
      try {
        const problem = await this.options.prepare?.();
        if (problem) return this.set({ phase: 'problem', problem });
      } catch (error) {
        return this.fail({ id: this.options.parts[0].id, error });
      }
      const failure = await this.startParts();
      if (failure) await this.fail(failure);
    });
  }

  /** "Try again": after a failure, or for a part that is taking long. */
  async retry() {
    if (this.status.phase === 'problem') return this.start();
    // Changing the data mustn't be cut short.
    if (!this.current || this.stateOf(this.current.id) !== 'starting') return;
    this.abandoned ??= 'try-again';
    this.set({ startedAt: Date.now() });
    await this.current.stop();
  }

  /** A part ended by itself: start it again, unless it keeps doing so. */
  partStopped(id: StartupPartId, error: unknown) {
    if (this.stopping || this.stateOf(id) !== 'ready') return;
    this.setPart(id, 'waiting');
    void this.enqueue(async () => {
      // Try again starts it, or a start since then already did.
      if (this.status.phase === 'problem' || this.stateOf(id) !== 'waiting')
        return;
      let failure: Failure | null = { id, error };
      while (failure) {
        if (this.stopsTooOften(failure.id)) return this.fail(failure);
        await this.stopPart(this.part(failure.id));
        failure = await this.startParts();
      }
    });
    // The start in progress may wait for this part forever.
    if (this.current && this.indexOf(id) < this.indexOf(this.current.id)) {
      this.abandoned = 'earlier-part-stopped';
      void this.current.stop();
    }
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
      await this.stopPart(this.part(id));
      const failure = await this.startParts();
      if (failure) await this.fail(failure);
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

  /** Starts every part that isn't ready, up to the first that fails. */
  private async startParts(): Promise<Failure | null> {
    for (;;) {
      if (this.stopping) return null;
      const part = this.options.parts.find(
        ({ id }) => this.stateOf(id) !== 'ready'
      );
      if (!part) break;
      const { id } = part;
      this.setPart(id, 'starting');
      this.current = part;
      const failure = await part
        .start((state) => this.setPart(id, state))
        .then(
          () => null,
          (error: unknown) => ({ id, error })
        );
      this.current = null;
      const { abandoned } = this;
      this.abandoned = null;
      if (abandoned) {
        // It can have started after it was told to stop.
        await this.stopPart(part);
        if (abandoned === 'earlier-part-stopped') return null;
        continue;
      }
      if (failure) return failure;
      this.setPart(id, 'ready');
      for (const dependent of this.options.dependents?.(id) ?? []) {
        if (this.stateOf(dependent) !== 'ready') continue;
        this.setPart(dependent, 'waiting');
        const next = this.part(dependent);
        if (!next.inside) await next.stop();
      }
    }
    this.set({ phase: 'ready', problem: null });
    return null;
  }

  private async stopPart(part: Part) {
    this.setPart(part.id, 'waiting');
    await part.stop();
    if (part.inside) this.setPart(part.inside, 'waiting');
  }

  private async fail({ id, error }: Failure) {
    if (this.stopping) return;
    await this.stopPart(this.part(id));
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

  private indexOf(id: StartupPartId) {
    return this.options.parts.findIndex((part) => part.id === id);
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
