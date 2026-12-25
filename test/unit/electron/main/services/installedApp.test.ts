// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InstalledBrain } from '../../../../../electron/main/services/brain';
import { Database } from '../../../../../electron/main/services/database';
import { InstalledApp } from '../../../../../electron/main/services/installedApp';
import { LocalServer } from '../../../../../electron/main/services/localServer';

let home: string;
let app: InstalledApp;
const file = (name: string) => path.join(home, name);
const problem = () => app.supervisor.getStatus().problem;

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'installed-app-'));
  vi.spyOn(Database.prototype, 'start').mockImplementation(async function (
    this: Database
  ) {
    this.pid = process.pid;
  });
  vi.spyOn(Database.prototype, 'stop').mockResolvedValue();
  vi.spyOn(LocalServer.prototype, 'start').mockResolvedValue();
  vi.spyOn(LocalServer.prototype, 'waitForScheduler').mockResolvedValue();
  vi.spyOn(LocalServer.prototype, 'migrate').mockImplementation(async () =>
    fs.writeFileSync(file('server/db/rows'), 'changed')
  );
  vi.spyOn(InstalledBrain.prototype, 'start').mockResolvedValue(process.pid);
  app = new InstalledApp({
    resources: home,
    dataHome: home,
    appVersion: '1.1.0',
    capability: 'c',
    brainEnvironment: async () => ({}),
    publish: () => {},
    onSecrets: () => {},
  });
});
afterEach(async () => {
  await app.stop();
  vi.restoreAllMocks();
  fs.rmSync(home, { recursive: true, force: true });
});

describe('InstalledApp', () => {
  it('keeps the backup when the database restarts before Home opens', async () => {
    fs.mkdirSync(file('server/db'), { recursive: true });
    fs.writeFileSync(file('server/db/rows'), 'old');
    fs.writeFileSync(file('data-version.json'), '{"version":"1.0.0"}');
    await app.supervisor.start();
    expect(problem()).toBeNull();
    expect(fs.readFileSync(file('server/db/rows'), 'utf8')).toBe('changed');

    app.supervisor.partStopped('database', new Error('gone'));
    await vi.waitFor(() => {
      expect(Database.prototype.start).toHaveBeenCalledTimes(2);
      expect(app.supervisor.getStatus().parts[0].state).toBe('ready');
    });
    expect(fs.readFileSync(file('backups/1.0.0/db/rows'), 'utf8')).toBe('old');
  });

  it.each(['', '\0\0\0', '{}'])(
    'says that the version file is damaged: %j',
    async (text) => {
      fs.writeFileSync(file('data-version.json'), text);
      await app.supervisor.start();
      expect(problem()).toEqual({
        kind: 'part',
        part: 'database',
        reason: { kind: 'damaged-version', file: file('data-version.json') },
      });
      expect(Database.prototype.start).not.toHaveBeenCalled();

      fs.rmSync(file('data-version.json'));
      fs.mkdirSync(file('server/db'), { recursive: true });
      await app.supervisor.retry();
      expect(app.supervisor.getStatus()).toMatchObject({
        phase: 'ready',
        problem: null,
      });
    }
  );
});
