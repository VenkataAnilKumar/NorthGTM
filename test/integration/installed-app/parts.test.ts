// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Runs the real PostgreSQL and platform server that an installer contains.
 * Give their `resources` folder in NORTHGTM_TEST_RESOURCES; without it the
 * tests are skipped. PostgreSQL refuses to run as root.
 */
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstalledApp } from '../../../electron/main/services/installedApp';
import { LocalServer } from '../../../electron/main/services/localServer';
import type { StartupStatus } from '../../../src/shared/startup';

vi.unmock('electron-log');

const resources = process.env.NORTHGTM_TEST_RESOURCES ?? '';
const CAPABILITY = 'c'.repeat(43);

let home: string;
let apps: InstalledApp[];
let published: StartupStatus[];
let logged: string[];

function open(appVersion = '1.1.0') {
  const app = new InstalledApp({
    resources,
    dataHome: path.join(home, '.northgtm-desktop'),
    appVersion,
    capability: CAPABILITY,
    brainEnvironment: async () => ({
      NORTHGTM_LOCAL_CONTROL_CAPABILITY: CAPABILITY,
    }),
    publish: (status) => published.push(status),
    onSecrets: (values) => logged.push(...values),
  });
  apps.push(app);
  return app;
}

const statusOf = (app: InstalledApp) => app.supervisor.getStatus();
const parts = (app: InstalledApp) =>
  Object.fromEntries(statusOf(app).parts.map(({ id, state }) => [id, state]));

async function signIn(app: InstalledApp, capability?: string) {
  const answer = await fetch(
    `${statusOf(app).serverUrl}/api/v1/user/auto-login`,
    {
      method: 'POST',
      headers: capability ? { 'X-NorthGTM-Local-Capability': capability } : {},
    }
  );
  return { status: answer.status, body: await answer.json() };
}

function running(part: 'local-server' | 'brain') {
  const saved = JSON.parse(
    fs.readFileSync(
      path.join(home, '.northgtm-desktop/run/processes.json'),
      'utf8'
    )
  );
  return saved[part].pid as number;
}
const databasePid = () =>
  Number(
    fs
      .readFileSync(
        path.join(home, '.northgtm-desktop/server/db/postmaster.pid'),
        'utf8'
      )
      .split('\n')[0]
  );

async function quit(app: InstalledApp) {
  await app.stop();
  apps = apps.filter((one) => one !== app);
}

/** Leaves the parts running, as when the app is killed. */
function abandon(app: InstalledApp) {
  (app.supervisor as unknown as { stopping: boolean }).stopping = true;
  apps = apps.filter((one) => one !== app);
}

function holdPort(port: number) {
  return new Promise<net.Server>((resolve, reject) => {
    const holder = net.createServer();
    holder.once('error', reject);
    holder.listen(port, '127.0.0.1', () => resolve(holder));
  });
}

describe.skipIf(!resources)('the installed app’s parts', () => {
  beforeEach(() => {
    home = fs.mkdtempSync(path.join(os.tmpdir(), 'northgtm installed '));
    apps = [];
    published = [];
    logged = [];
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    for (const app of apps) await app.stop();
    fs.rmSync(home, { recursive: true, force: true });
  });

  it('starts from nothing, signs only the app in and keeps secrets', async () => {
    // The source version's ports: taken by it, or held here.
    const holders = await Promise.all(
      [3001, 5432, 6379].map((port) =>
        holdPort(port).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'EADDRINUSE') throw error;
          return null;
        })
      )
    );
    const app = open();
    await app.supervisor.start();
    expect(statusOf(app).problem).toBeNull();
    expect(statusOf(app)).toMatchObject({ phase: 'ready', firstLaunch: true });
    expect(parts(app)).toEqual({
      database: 'ready',
      'local-server': 'ready',
      scheduler: 'ready',
      brain: 'ready',
    });
    expect((await signIn(app)).status).toBe(401);
    expect((await signIn(app, 'wrong')).status).toBe(401);
    const { status, body } = await signIn(app, CAPABILITY);
    expect(status).toBe(200);
    expect(body.token).toBeTruthy();

    app.homeOpened();
    await quit(app);
    const data = path.join(home, '.northgtm-desktop');
    expect(logged).toHaveLength(4);
    for (const entry of fs.readdirSync(path.join(data, 'logs'))) {
      const text = fs.readFileSync(path.join(data, 'logs', entry), 'utf8');
      for (const secret of [...logged, CAPABILITY, body.token])
        expect(text.includes(secret), entry).toBe(false);
    }
    if (process.platform !== 'win32') {
      expect(fs.statSync(data).mode & 0o777).toBe(0o700);
      expect(fs.statSync(path.join(data, 'server/db')).mode & 0o777).toBe(
        0o700
      );
    }
    holders.forEach((holder) => holder?.close());

    // The next start keeps the port and the person signed in.
    const again = open();
    const port = statusOf(app).serverUrl;
    await again.supervisor.start();
    expect(statusOf(again)).toMatchObject({
      phase: 'ready',
      firstLaunch: false,
      portChange: null,
      serverUrl: port,
    });
    const spaces = await fetch(`${port}/api/v1/spaces`, {
      headers: { Authorization: `Bearer ${body.token}` },
    });
    expect(spaces.status).toBe(200);
  }, 120_000);

  it('starts parts again after a crash and after a forced quit', async () => {
    const app = open();
    await app.supervisor.start();
    const { token } = (await signIn(app, CAPABILITY)).body;
    const allReady = () =>
      expect(Object.values(parts(app)).every((one) => one === 'ready')).toBe(
        true
      );

    const server = running('local-server');
    process.kill(server, 'SIGKILL');
    await vi.waitFor(() =>
      expect(parts(app)['local-server']).not.toBe('ready')
    );
    await vi.waitFor(allReady, { timeout: 30_000, interval: 100 });
    expect(running('local-server')).not.toBe(server);

    const database = databasePid();
    process.kill(database, 'SIGKILL');
    await vi.waitFor(() => expect(parts(app).database).not.toBe('ready'), {
      timeout: 5000,
    });
    await vi.waitFor(allReady, { timeout: 60_000, interval: 100 });
    expect(databasePid()).not.toBe(database);
    expect(statusOf(app).phase).toBe('ready');

    const brain = running('brain');
    process.kill(brain, 'SIGKILL');
    await vi.waitFor(() => expect(parts(app).brain).not.toBe('ready'));
    await vi.waitFor(allReady, { timeout: 60_000, interval: 100 });
    expect(running('brain')).not.toBe(brain);

    const left = databasePid();
    abandon(app);
    const next = open();
    await next.supervisor.start();
    expect(statusOf(next).problem).toBeNull();
    expect(databasePid()).not.toBe(left);
    const spaces = await fetch(`${statusOf(next).serverUrl}/api/v1/spaces`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(spaces.status).toBe(200);
  }, 180_000);

  it('undoes a failed update, then updates, and refuses older versions', async () => {
    const first = open('1.0.0');
    await first.supervisor.start();
    const user = (await signIn(first, CAPABILITY)).body.email;
    first.homeOpened();
    await quit(first);

    const migrate = vi
      .spyOn(LocalServer.prototype, 'migrate')
      .mockRejectedValue(new Error('the change failed'));
    const app = open('1.1.0');
    await app.supervisor.start();
    expect(statusOf(app)).toMatchObject({
      phase: 'problem',
      updatingTo: '1.1.0',
      problem: { kind: 'update-failed', previousVersion: '1.0.0' },
    });
    const seen = published.map(
      (status) => status.parts.find(({ id }) => id === 'database')!.state
    );
    expect(seen).toContain('backing-up');
    expect(seen).toContain('updating');

    migrate.mockRestore();
    await app.supervisor.start();
    expect(statusOf(app)).toMatchObject({ phase: 'ready', problem: null });
    expect((await signIn(app, CAPABILITY)).body.email).toBe(user);

    // The backup is the way back until Home opens, whatever restarts.
    const data = path.join(home, '.northgtm-desktop');
    const backup = path.join(data, 'backups/1.0.0/complete');
    const { ino, mtimeMs } = fs.statSync(backup);
    const database = databasePid();
    process.kill(database, 'SIGKILL');
    await vi.waitFor(
      () => {
        expect(databasePid()).not.toBe(database);
        expect(Object.values(parts(app))).toEqual(Array(4).fill('ready'));
      },
      { timeout: 60_000, interval: 100 }
    );
    expect(fs.statSync(backup)).toMatchObject({ ino, mtimeMs });
    app.homeOpened();
    expect(fs.existsSync(path.join(data, 'backups'))).toBe(false);
    await quit(app);

    const older = open('1.0.0');
    await older.supervisor.start();
    expect(statusOf(older)).toMatchObject({
      phase: 'problem',
      problem: { kind: 'newer-data', dataVersion: '1.1.0' },
    });
    expect(parts(older).database).toBe('waiting');
  }, 180_000);

  it('goes on when the database stops while the server starts', async () => {
    const app = open();
    const started = app.supervisor.start();
    await vi.waitFor(
      () => expect(parts(app)['local-server']).toBe('starting'),
      { timeout: 60_000, interval: 5 }
    );
    process.kill(databasePid(), 'SIGKILL');
    await started;
    await vi.waitFor(() => expect(statusOf(app).phase).toBe('ready'), {
      timeout: 90_000,
      interval: 100,
    });
    expect(published.map(({ phase }) => phase)).not.toContain('problem');
    expect((await signIn(app, CAPABILITY)).status).toBe(200);
  }, 180_000);

  it('moves to another port when its own is taken, and says so', async () => {
    const app = open();
    await app.supervisor.start();
    const port = Number(new URL(statusOf(app).serverUrl!).port);
    await quit(app);
    const holder = await holdPort(port);
    const next = open();
    await next.supervisor.start();
    const { portChange, serverUrl } = statusOf(next);
    expect(portChange?.from).toBe(port);
    expect(serverUrl).toBe(`http://127.0.0.1:${portChange?.to}`);
    holder.close();
  }, 120_000);

  it('names the program that is missing', async () => {
    const app = new InstalledApp({
      resources: home,
      dataHome: path.join(home, '.northgtm-desktop'),
      appVersion: '1.1.0',
      capability: CAPABILITY,
      brainEnvironment: async () => ({}),
      publish: () => {},
      onSecrets: () => {},
    });
    await app.supervisor.start();
    const { problem } = statusOf(app);
    expect(problem).toMatchObject({
      part: 'database',
      reason: { kind: 'missing-file' },
    });
  });
});
