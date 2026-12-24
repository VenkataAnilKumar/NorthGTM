// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import kill from 'tree-kill';

const run = promisify(execFile);

export interface ProcessRecord {
  pid: number;
  /** When it started, as the system reports it: a reused id differs. */
  started: string;
  program: string;
}

/** What the system says about a process, or null when it's gone. */
export async function inspectProcess(
  pid: number
): Promise<ProcessRecord | null> {
  try {
    if (process.platform === 'linux') {
      const stat = await fs.promises.readFile(`/proc/${pid}/stat`, 'utf8');
      // The name in brackets can hold spaces, so count from its end.
      const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      if (fields[0] === 'Z') return null;
      const program = await fs.promises.readlink(`/proc/${pid}/exe`);
      // An update replaces a program that may still be running.
      return {
        pid,
        started: fields[19],
        program: program.replace(/ \(deleted\)$/, ''),
      };
    }
    const { stdout } =
      process.platform === 'win32'
        ? await run('powershell.exe', [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            `$p = Get-Process -Id ${pid} -ErrorAction Stop; ` +
              '[string]$p.StartTime.Ticks + "|" + $p.Path',
          ])
        : await run('/bin/ps', ['-p', String(pid), '-o', 'lstart=,comm='], {
            env: { ...process.env, LC_ALL: 'C' },
          });
    const line = stdout.trim();
    // `ps` prints the start time in 24 characters, then the program.
    const split = process.platform === 'win32' ? line.indexOf('|') : 24;
    return {
      pid,
      started: line.slice(0, split).trim(),
      program: line.slice(split + 1).trim(),
    };
  } catch {
    return null;
  }
}

export function killTree(pid: number, signal: 'SIGTERM' | 'SIGKILL') {
  return new Promise<void>((resolve) => kill(pid, signal, () => resolve()));
}

export async function waitUntilGone(pid: number, limitMs: number) {
  const end = Date.now() + limitMs;
  while (Date.now() < end) {
    try {
      process.kill(pid, 0);
    } catch {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return false;
}

/** Remembers which processes are this app's, so no other is ever stopped. */
export class ProcessRegistry {
  private readonly records = new Map<string, ProcessRecord>();

  constructor(
    private readonly file: string,
    private readonly installFolder: string
  ) {}

  async add(part: string, pid: number) {
    const record = await inspectProcess(pid);
    if (!record) return;
    this.records.set(part, record);
    this.save();
  }

  remove(part: string) {
    if (this.records.delete(part)) this.save();
  }

  /** Processes the last session left running and that are still the same. */
  async leftovers(): Promise<Record<string, ProcessRecord>> {
    let saved: Record<string, ProcessRecord>;
    try {
      saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    } catch {
      return {};
    }
    const same: Record<string, ProcessRecord> = {};
    for (const [part, record] of Object.entries(saved)) {
      const now = await inspectProcess(record.pid);
      if (
        now?.started === record.started &&
        now.program === record.program &&
        this.isInstalled(now.program)
      )
        same[part] = record;
    }
    return same;
  }

  isInstalled(program: string) {
    const relative = path.relative(
      fs.realpathSync(this.installFolder),
      program
    );
    return !relative.startsWith('..') && !path.isAbsolute(relative);
  }

  private save() {
    fs.writeFileSync(
      this.file,
      JSON.stringify(Object.fromEntries(this.records))
    );
  }
}
