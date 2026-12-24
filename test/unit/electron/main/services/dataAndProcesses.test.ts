// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  compareVersions,
  DataVersion,
} from '../../../../../electron/main/services/dataVersion';
import { dataFolders } from '../../../../../electron/main/services/paths';
import {
  firstFreePort,
  savedPort,
} from '../../../../../electron/main/services/ports';
import {
  inspectProcess,
  ProcessRegistry,
} from '../../../../../electron/main/services/processes';
import {
  StartupError,
  startupReason,
  stoppedError,
} from '../../../../../electron/main/services/reasons';
import {
  loadServerSecrets,
  redactor,
} from '../../../../../electron/main/services/secrets';

let home: string;
const write = (name: string, text: string) => {
  const file = path.join(home, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const read = (name: string) => fs.readFileSync(path.join(home, name), 'utf8');

beforeEach(() => {
  home = fs.mkdtempSync(path.join(os.tmpdir(), 'northgtm-services-'));
});
afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

describe('compareVersions', () => {
  it.each([
    ['1.0.9', '1.0.10', -1],
    ['1.1.0', '1.1.0', 0],
    ['2.0.0', '1.9.9', 1],
    ['1.1.0-beta.1', '1.1.0', -1],
    ['1.1.0-beta.2', '1.1.0-beta.10', -1],
  ])('%s against %s', (a, b, expected) => {
    expect(Math.sign(compareVersions(a, b))).toBe(expected);
  });
});

describe('DataVersion', () => {
  const version = () => new DataVersion(dataFolders(home), '1.1.0');
  beforeEach(() => {
    write('server/db/PG_VERSION', '18');
    write('.northgtm/gtm.sqlite3', 'old accounts');
    write('.northgtm/skills/one.md', 'not a database');
  });

  it('puts back exactly what the update changed', async () => {
    await version().backUp('1.0.0');
    expect(version().read()).toEqual({
      version: '1.0.0',
      updatingTo: '1.1.0',
    });
    write('server/db/PG_VERSION', 'changed');
    write('server/db/new-table', 'changed');
    write('.northgtm/gtm.sqlite3', 'changed');
    write('.northgtm/gtm.sqlite3-wal', 'changed');

    await version().restore('1.0.0');
    expect(read('server/db/PG_VERSION')).toBe('18');
    expect(fs.existsSync(path.join(home, 'server/db/new-table'))).toBe(false);
    expect(read('.northgtm/gtm.sqlite3')).toBe('old accounts');
    expect(fs.existsSync(path.join(home, '.northgtm/gtm.sqlite3-wal'))).toBe(
      false
    );
    expect(read('.northgtm/skills/one.md')).toBe('not a database');
    expect(version().read()).toEqual({ version: '1.0.0' });
  });

  it('refuses a backup that was cut short', async () => {
    await version().backUp('1.0.0');
    fs.rmSync(path.join(home, 'backups/1.0.0/complete'));
    await expect(version().restore('1.0.0')).rejects.toThrow('complete');
    expect(read('server/db/PG_VERSION')).toBe('18');
  });

  it('keeps no backup once the version is confirmed', async () => {
    await version().backUp('1.0.0');
    version().confirm();
    expect(version().read()).toEqual({ version: '1.1.0' });
    expect(fs.existsSync(path.join(home, 'backups'))).toBe(false);
  });
});

describe('server secrets', () => {
  it('makes them once, for this user only', () => {
    const first = loadServerSecrets(home);
    expect(new Set(Object.values(first)).size).toBe(4);
    expect(Object.values(first).every((one) => one.length === 64)).toBe(true);
    expect(loadServerSecrets(home)).toEqual(first);
    if (process.platform !== 'win32')
      expect(fs.statSync(path.join(home, 'secrets.json')).mode & 0o777).toBe(
        0o600
      );
  });

  it('keeps them out of a log line', () => {
    expect(redactor(['abc', 'xyz'])('url://abc@host xyz abc')).toBe(
      'url://***@host *** ***'
    );
  });
});

describe('ports', () => {
  it('keeps the saved port and moves only when it is taken', async () => {
    const holder = net.createServer();
    const taken = await new Promise<number>((resolve) =>
      holder.listen(0, '127.0.0.1', () =>
        resolve((holder.address() as net.AddressInfo).port)
      )
    );
    const file = path.join(home, 'port');
    fs.writeFileSync(file, String(taken));
    const moved = await savedPort(file, 3100, 3199);
    expect(moved.previous).toBe(taken);
    expect(moved.port).toBeGreaterThanOrEqual(3100);
    expect(await savedPort(file, 3100, 3199)).toEqual({
      port: moved.port,
      previous: moved.port,
    });
    await expect(firstFreePort(taken, taken)).rejects.toMatchObject({
      reason: { kind: 'no-free-port', from: taken, to: taken },
    });
    await new Promise((resolve) => holder.close(resolve));
  });
});

describe('startupReason', () => {
  const reason = (error: unknown) => startupReason(error, home);
  const systemError = (code: string, file?: string) =>
    Object.assign(new Error(code), { code, path: file });

  it('names the cause a person can act on', () => {
    const inside = path.join(home, 'server');
    expect(reason(systemError('ENOSPC')).kind).toBe('disk-full');
    expect(reason(systemError('EACCES', inside))).toEqual({
      kind: 'not-writable',
      folder: inside,
    });
    expect(reason(systemError('ENOENT', '/opt/NorthGTM/postgres'))).toEqual({
      kind: 'missing-file',
      file: '/opt/NorthGTM/postgres',
    });
    expect(reason(systemError('EACCES', '/opt/NorthGTM/postgres')).kind).toBe(
      'missing-file'
    );
    expect(reason(stoppedError('postgres', 3))).toEqual({
      kind: 'stopped',
      code: '3',
    });
  });

  it('reads a full disk from what a part wrote', () => {
    const error = stoppedError('postgres', 1);
    error.message += '\nFATAL: could not write: No space left on device';
    expect(reason(error).kind).toBe('disk-full');
    const port = new StartupError(
      { kind: 'no-free-port', from: 1, to: 2 },
      'permission denied'
    );
    expect(reason(port).kind).toBe('no-free-port');
  });
});

describe('ProcessRegistry', () => {
  it('claims only a process with the same id, start time and program', async () => {
    const file = path.join(home, 'processes.json');
    const folder = path.dirname(fs.realpathSync(process.execPath));
    const registry = new ProcessRegistry(file, folder);
    await registry.add('brain', process.pid);
    expect(Object.keys(await registry.leftovers())).toEqual(['brain']);

    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    saved.brain.started = 'another time';
    fs.writeFileSync(file, JSON.stringify(saved));
    expect(await registry.leftovers()).toEqual({});

    await registry.add('brain', process.pid);
    expect(await new ProcessRegistry(file, home).leftovers()).toEqual({});
  });

  it('knows when a process is gone', async () => {
    expect(await inspectProcess(2 ** 22 + 1)).toBeNull();
  });
});
