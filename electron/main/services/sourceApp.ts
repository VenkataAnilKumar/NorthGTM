// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import log from 'electron-log';
import type { ChildProcess } from 'node:child_process';
import type {
  StartupPartId,
  StartupProblem,
  StartupStatus,
} from '../../../src/shared/startup';
import { startBackend } from '../init';
import { installPackages } from '../install-deps';
import { dataHome } from '../utils/dataHome';
import { killTree, waitUntilGone } from './processes';
import { startupReason, stoppedError } from './reasons';
import { Supervisor } from './supervisor';

const STOP_LIMIT_MS = 1000;

export interface SourceAppOptions {
  installsPackages: boolean;
  /** What the Brain gets from the app, read at each start. */
  brainEnvironment: () => Promise<Record<string, string>>;
  publish: (status: StartupStatus) => void;
}

/**
 * The app run from source. The person starts the platform server, so only the
 * Python packages and the Brain are its own.
 */
export class SourceApp {
  readonly supervisor: Supervisor;
  brainPort = 5001;
  /** Known from its first moment, so quitting while it starts stops it. */
  private brain: ChildProcess | null = null;
  brainRunning = false;

  constructor(private readonly options: SourceAppOptions) {
    this.supervisor = new Supervisor({
      parts: [
        ...(options.installsPackages
          ? [
              {
                id: 'python-packages' as const,
                start: installPackages,
                stop: async () => {},
              },
            ]
          : []),
        {
          id: 'brain',
          start: () => this.startBrain(),
          stop: () => this.stopBrain(),
        },
      ],
      describe: (part, error) => this.describe(part, error),
      publish: options.publish,
    });
  }

  homeOpened() {}

  stop() {
    return this.supervisor.stop();
  }

  private async startBrain() {
    const child: ChildProcess = await startBackend(
      (port) => (this.brainPort = port),
      await this.options.brainEnvironment(),
      (spawned) => (this.brain = spawned)
    );
    this.brainRunning = true;
    this.supervisor.set({ brainUrl: `http://localhost:${this.brainPort}` });
    child.once('exit', (code, signal) => {
      log.info('Brain exited', { code, signal });
      if (this.brain !== child) return;
      this.brain = null;
      this.brainRunning = false;
      this.supervisor.partStopped(
        'brain',
        stoppedError('The Brain', code ?? signal)
      );
    });
  }

  private async stopBrain() {
    const pid = this.brain?.pid;
    this.brain = null;
    this.brainRunning = false;
    if (!pid) return;
    await killTree(pid, 'SIGTERM');
    if (!(await waitUntilGone(pid, STOP_LIMIT_MS)))
      await killTree(pid, 'SIGKILL');
  }

  private async describe(
    part: StartupPartId,
    error: unknown
  ): Promise<StartupProblem> {
    log.error(`[STARTUP] ${part} didn't start`, error);
    return { kind: 'part', part, reason: startupReason(error, dataHome()) };
  }
}
