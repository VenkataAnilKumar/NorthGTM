// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import log from 'electron-log';
import fs from 'node:fs';
import path from 'node:path';
import type {
  StartupPartId,
  StartupPartState,
  StartupProblem,
  StartupStatus,
} from '../../../src/shared/startup';
import { InstalledBrain } from './brain';
import { Database } from './database';
import { compareVersions, DataVersion } from './dataVersion';
import { LocalServer } from './localServer';
import { dataFolders, installedPrograms, type DataFolders } from './paths';
import {
  inspectProcess,
  killTree,
  ProcessRegistry,
  waitUntilGone,
} from './processes';
import { startupReason, stoppedError } from './reasons';
import { loadServerSecrets, type ServerSecrets } from './secrets';
import { Supervisor } from './supervisor';

const DATABASE_CHECK_MS = 1000;
const STOP_LIMIT_MS = { brain: 5000, server: 3000, database: 5000 };

export interface InstalledAppOptions {
  /** The app's `resources` folder, which holds every program. */
  resources: string;
  dataHome: string;
  appVersion: string;
  /** Lets this app, and nothing else on the computer, sign in. */
  capability: string;
  /** What the Brain gets from the app, read at each start. */
  brainEnvironment: () => Promise<Record<string, string>>;
  publish: (status: StartupStatus) => void;
  /** Called once, before any part starts, with values no log may show. */
  onSecrets: (values: string[]) => void;
}

/** The installed app's parts, and what its data needs before they start. */
export class InstalledApp {
  readonly folders: DataFolders;
  readonly supervisor: Supervisor;
  private readonly database: Database;
  private readonly server: LocalServer;
  private readonly brain: InstalledBrain;
  private readonly version: DataVersion;
  private readonly registry: ProcessRegistry;
  private secrets: ServerSecrets | null = null;
  private previousVersion: string | null = null;
  private databaseCheck: NodeJS.Timeout | null = null;
  private confirmed = false;
  /** The address the running Brain was given. */
  private brainServerUrl = '';

  constructor(private readonly options: InstalledAppOptions) {
    const programs = installedPrograms(options.resources);
    this.folders = dataFolders(options.dataHome);
    this.version = new DataVersion(this.folders, options.appVersion);
    this.registry = new ProcessRegistry(
      path.join(this.folders.run, 'processes.json'),
      options.resources
    );
    const secrets = () => this.secrets!;
    this.database = new Database({
      programs,
      folders: this.folders,
      password: () => secrets().databasePassword,
      onOutput: (text) => log.info(`DATABASE: ${text.trimEnd()}`),
    });
    this.server = new LocalServer({
      programs,
      folders: this.folders,
      secrets,
      capability: options.capability,
      databaseUrl: () => this.database.url,
      onOutput: (text) => log.info(`SERVER: ${text.trimEnd()}`),
      onStopped: (error) => this.supervisor.partStopped('local-server', error),
    });
    this.brain = new InstalledBrain({
      programs,
      folders: this.folders,
      environment: options.brainEnvironment,
      onOutput: (text) => log.info(`BRAIN: ${text.trimEnd()}`),
      onStopped: (error) => this.supervisor.partStopped('brain', error),
    });
    this.supervisor = new Supervisor({
      parts: [
        {
          id: 'database',
          start: (show) => this.startDatabase(show),
          stop: () => this.stopDatabase(),
        },
        {
          id: 'local-server',
          start: () => this.startServer(),
          stop: () => this.server.stop(STOP_LIMIT_MS.server),
        },
        {
          id: 'scheduler',
          inside: 'local-server',
          start: () => this.server.waitForScheduler(),
          stop: () => this.server.stop(STOP_LIMIT_MS.server),
        },
        {
          id: 'brain',
          start: () => this.startBrain(),
          stop: () => this.brain.stop(STOP_LIMIT_MS.brain),
        },
      ],
      prepare: () => this.prepare(),
      describe: (part, error) => this.describe(part, error),
      dependents: (part) => this.dependents(part),
      publish: options.publish,
    });
  }

  get brainPort() {
    return this.brain.port;
  }

  get brainRunning() {
    return this.brain.running;
  }

  /** The window reached Home, so this version works with the data. */
  homeOpened() {
    if (this.confirmed) return;
    this.confirmed = true;
    this.previousVersion = null;
    this.version.confirm();
    this.supervisor.set({ firstLaunch: false, updatingTo: null });
  }

  async stop() {
    await this.supervisor.stop();
    fs.rmSync(path.join(this.folders.run, 'processes.json'), { force: true });
  }

  private async prepare(): Promise<StartupProblem | null> {
    const { appVersion } = this.options;
    const saved = this.version.read();
    if (saved && compareVersions(saved.version, appVersion) > 0)
      return { kind: 'newer-data', dataVersion: saved.version, appVersion };

    const { home, server, logs, cache, run } = this.folders;
    for (const folder of [home, server, logs, cache, run])
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    await this.stopLeftovers();
    if (!this.secrets) {
      this.secrets = loadServerSecrets(server);
      this.options.onSecrets(Object.values(this.secrets));
    }
    if (saved?.updatingTo) {
      const problem = await this.restore(saved.version);
      if (problem.kind === 'restore-failed') return problem;
    }
    this.previousVersion =
      saved && saved.version !== appVersion ? saved.version : null;
    this.supervisor.set({
      firstLaunch: !saved,
      updatingTo: this.previousVersion && appVersion,
    });
    return null;
  }

  private async stopLeftovers() {
    // Parts that this session already runs aren't leftovers.
    if (this.database.pid) return;
    const pid = this.database.recordedPid();
    const running = pid ? await inspectProcess(pid) : null;
    if (running && this.registry.isInstalled(running.program))
      await this.database.stop(STOP_LIMIT_MS.database);
    else if (running) this.database.forgetRecordedPid();
    for (const { pid } of Object.values(await this.registry.leftovers())) {
      await killTree(pid, 'SIGKILL');
      await waitUntilGone(pid, 5000);
    }
  }

  private async startDatabase(show: (state: StartupPartState) => void) {
    const { firstLaunch } = this.supervisor.getStatus();
    if (this.previousVersion) {
      show('backing-up');
      await this.version.backUp(this.previousVersion);
      show('updating');
    }
    await this.database.start();
    const { pid } = this.database;
    this.databaseCheck = setInterval(() => {
      try {
        process.kill(pid!, 0);
      } catch {
        this.clearDatabaseCheck();
        this.supervisor.partStopped(
          'database',
          stoppedError('The database', null)
        );
      }
    }, DATABASE_CHECK_MS);
    if (firstLaunch || this.previousVersion) await this.server.migrate();
    // It stopped while it wasn't ready yet, which nobody hears of.
    if (!this.databaseCheck) throw stoppedError('The database', null);
    // A restart before Home opens mustn't back up the changed data.
    this.previousVersion = null;
  }

  private async stopDatabase() {
    this.clearDatabaseCheck();
    await this.database.stop(STOP_LIMIT_MS.database);
  }

  private clearDatabaseCheck() {
    if (this.databaseCheck) clearInterval(this.databaseCheck);
    this.databaseCheck = null;
  }

  private async startServer() {
    await this.server.start();
    const { pid, port, previousPort, url } = this.server;
    if (pid) await this.registry.add('local-server', pid);
    this.supervisor.set({
      serverUrl: url,
      portChange:
        previousPort && previousPort !== port
          ? { from: previousPort, to: port }
          : this.supervisor.getStatus().portChange,
    });
  }

  private async startBrain() {
    this.brainServerUrl = this.server.url;
    const pid = await this.brain.start(this.brainServerUrl);
    await this.registry.add('brain', pid);
    this.supervisor.set({ brainUrl: `http://localhost:${this.brain.port}` });
  }

  private dependents(part: StartupPartId): StartupPartId[] {
    if (part === 'database') return ['local-server'];
    if (part !== 'local-server') return [];
    return this.server.url === this.brainServerUrl
      ? ['scheduler']
      : ['scheduler', 'brain'];
  }

  private async describe(
    part: StartupPartId,
    error: unknown
  ): Promise<StartupProblem> {
    log.error(`[STARTUP] ${part} didn't start`, error);
    const { home } = this.folders;
    try {
      const saved = this.version.read();
      if (saved?.updatingTo) {
        await this.supervisor.stopParts();
        return await this.restore(saved.version);
      }
    } catch (unreadable) {
      return { kind: 'part', part, reason: startupReason(unreadable, home) };
    }
    return { kind: 'part', part, reason: startupReason(error, home) };
  }

  private async restore(version: string): Promise<StartupProblem> {
    try {
      await this.version.restore(version);
      return { kind: 'update-failed', previousVersion: version };
    } catch (error) {
      log.error('[STARTUP] The backup was not put back', error);
      return {
        kind: 'restore-failed',
        folder: this.version.backupFolder(version),
      };
    }
  }
}
