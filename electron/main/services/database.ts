// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import path from 'node:path';
import type { DataFolders, InstalledPrograms } from './paths';
import { anyFreePort, isPortFree } from './ports';
import { waitUntilGone } from './processes';
import { rotateLog, runProgram } from './programs';

const USER = 'northgtm';
// After its main process is killed, PostgreSQL's others take a moment to
// leave, and it doesn't start until they have.
const LEFTOVER_WAIT_MS = 30_000;

export interface DatabaseOptions {
  programs: InstalledPrograms;
  folders: DataFolders;
  password: () => string;
  onOutput: (text: string) => void;
}

export class Database {
  private port = 0;
  pid: number | null = null;

  constructor(private readonly options: DatabaseOptions) {}

  get url() {
    const password = this.options.password();
    return `postgresql://${USER}:${password}@127.0.0.1:${this.port}/postgres`;
  }

  async start() {
    const { database, logs } = this.options.folders;
    if (!fs.existsSync(path.join(database, 'PG_VERSION'))) await this.create();
    const unclean = fs.existsSync(path.join(database, 'postmaster.pid'));
    if (!this.port || !(await isPortFree(this.port)))
      this.port = await anyFreePort();
    fs.writeFileSync(
      path.join(database, 'northgtm.conf'),
      [
        `port = ${this.port}`,
        "listen_addresses = '127.0.0.1'",
        "unix_socket_directories = ''",
        '',
      ].join('\n')
    );
    const log = path.join(logs, 'database.log');
    rotateLog(log);
    const end = Date.now() + (unclean ? LEFTOVER_WAIT_MS : 0);
    for (;;) {
      try {
        await this.pgCtl('start', '-w', '-t', '60', '-l', log);
        break;
      } catch (error) {
        if (Date.now() >= end) throw error;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    this.pid = this.recordedPid();
  }

  /** The process id PostgreSQL wrote down, running or not. */
  recordedPid(): number | null {
    const file = path.join(this.options.folders.database, 'postmaster.pid');
    return fs.existsSync(file)
      ? Number(fs.readFileSync(file, 'utf8').split('\n')[0])
      : null;
  }

  /** For a file from before a restart, whose id is another program's now. */
  forgetRecordedPid() {
    fs.rmSync(path.join(this.options.folders.database, 'postmaster.pid'));
  }

  /** Also stops a database that an earlier session of the app left running. */
  async stop(limitMs: number) {
    const pid = this.recordedPid();
    this.pid = null;
    if (!pid) return;
    const seconds = String(Math.ceil(limitMs / 1000));
    try {
      await this.pgCtl('stop', '-m', 'fast', '-w', '-t', seconds);
    } catch {
      await this.pgCtl('stop', '-m', 'immediate', '-w', '-t', '5').catch(
        () => {}
      );
    }
    await waitUntilGone(pid, 1000);
  }

  private async create() {
    const { folders, password, programs } = this.options;
    // Made beside its place and moved there whole, so a first launch that was
    // cut short starts over.
    const partial = `${folders.database}.new`;
    fs.rmSync(partial, { recursive: true, force: true });
    const passwordFile = path.join(folders.run, 'database-password');
    fs.writeFileSync(passwordFile, password(), { mode: 0o600 });
    try {
      await this.run(programs.initdb, [
        '--pgdata',
        partial,
        '--username',
        USER,
        '--pwfile',
        passwordFile,
        '--auth',
        'scram-sha-256',
        '--encoding',
        'UTF8',
        '--locale',
        'C',
      ]);
    } finally {
      fs.rmSync(passwordFile, { force: true });
    }
    fs.appendFileSync(
      path.join(partial, 'postgresql.conf'),
      "\ninclude = 'northgtm.conf'\n"
    );
    fs.renameSync(partial, folders.database);
  }

  private pgCtl(action: string, ...args: string[]) {
    const { folders, programs } = this.options;
    return this.run(programs.pgCtl, [action, '-D', folders.database, ...args]);
  }

  private run(program: string, args: string[]) {
    return runProgram(program, args, {
      // PGDATA, PGPORT and the like are for a person's own PostgreSQL.
      env: Object.fromEntries([
        ...Object.entries(process.env).filter(([name]) => !/^PG/i.test(name)),
        ['LC_ALL', 'C'],
      ]),
      cwd: this.options.folders.run,
      onOutput: this.options.onOutput,
    });
  }
}
