// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { getJson } from './localServer';
import type { DataFolders, InstalledPrograms } from './paths';
import { firstFreePort } from './ports';
import { killTree, waitUntilGone } from './processes';
import { startProgram } from './programs';
import { stoppedError } from './reasons';

export const BRAIN_PORTS = { from: 5001, to: 5050 };

export interface InstalledBrainOptions {
  programs: InstalledPrograms;
  folders: DataFolders;
  /** What the app adds: proxy, sign-ins, capabilities. Read at each start. */
  environment: () => Promise<Record<string, string>>;
  onOutput: (text: string) => void;
  onStopped: (error: Error) => void;
}

/** The Brain, in the Python the installer brought. */
export class InstalledBrain {
  private child: ChildProcess | null = null;
  /** The child that has answered; one still starting can't run work. */
  private readyChild: ChildProcess | null = null;
  port = 0;

  constructor(private readonly options: InstalledBrainOptions) {}

  get running() {
    return this.child !== null && this.child === this.readyChild;
  }

  /** Resolves with the process id once it answers. */
  async start(serverUrl: string): Promise<number> {
    const { programs, folders, onOutput, onStopped } = this.options;
    this.port = await firstFreePort(BRAIN_PORTS.from, BRAIN_PORTS.to);
    const { child, tail } = await startProgram(
      programs.brainPython,
      [programs.brainMain],
      {
        env: await this.environment(serverUrl),
        cwd: folders.run,
        onOutput,
        holdInput: true,
      }
    );
    this.child = child;
    let ready = false;
    let failure: Error | null = null;
    child.once('exit', (code, signal) => {
      failure = stoppedError('The Brain', code ?? signal);
      failure.message += `\n${tail()}`;
      if (this.child !== child) return;
      this.child = null;
      if (ready) onStopped(failure);
    });
    const health = `http://127.0.0.1:${this.port}/health`;
    // Another NorthGTM can take the port just before this Brain does.
    while (
      (await getJson<{ process_id: number }>(health))?.process_id !== child.pid
    ) {
      if (failure) throw failure;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    ready = true;
    this.readyChild = child;
    return child.pid!;
  }

  async stop(limitMs: number) {
    const child = this.child;
    this.child = null;
    if (!child?.pid) return;
    // Windows can only end a program by force, so it's asked through its pipe.
    if (process.platform === 'win32') child.stdin?.end();
    else await killTree(child.pid, 'SIGTERM');
    if (!(await waitUntilGone(child.pid, limitMs)))
      await killTree(child.pid, 'SIGKILL');
  }

  private async environment(serverUrl: string) {
    const { programs, folders, environment } = this.options;
    const git = fs.existsSync(programs.git) ? programs.git : null;
    const added = {
      SERVER_URL: serverUrl,
      NORTHGTM_BRAIN_PORT: String(this.port),
      NORTHGTM_RUNTIME: 'electron',
      NORTHGTM_DATA_HOME: folders.home,
      NORTHGTM_APP_PROGRAM: process.execPath,
      NORTHGTM_TOOLS_BIN: programs.toolsBin,
      NORTHGTM_TERMINAL_PYTHON: programs.terminalPython,
      ...(git ? { NORTHGTM_BUNDLED_GIT: path.join(git, 'git.exe') } : {}),
      MCP_REMOTE_CONFIG_DIR: path.join(folders.home, 'mcp-auth'),
      PYTHONPYCACHEPREFIX: path.join(folders.cache, 'pyc'),
      PYTHONIOENCODING: 'utf-8',
      PYTHONUNBUFFERED: '1',
      PYTHONNOUSERSITE: '1',
      npm_config_cache: path.join(folders.cache, 'npm'),
      UV_PYTHON_INSTALL_DIR: path.join(folders.cache, 'uv_python'),
      UV_TOOL_DIR: path.join(folders.cache, 'uv_tool'),
      PATH: [
        ...(git ? [git] : []),
        programs.toolsBin,
        programs.nodeBin,
        process.env.PATH ?? '',
      ].join(path.delimiter),
      ...(await environment()),
    };
    // Windows ignores the case of names, and would keep both `Path` and `PATH`.
    const names = new Set(Object.keys(added).map((name) => name.toUpperCase()));
    // PYTHONPATH, PYTHONHOME and the like are for a person's own Python.
    const own = Object.entries(process.env).filter(
      ([name]) => !names.has(name.toUpperCase()) && !/^PYTHON/i.test(name)
    );
    return { ...Object.fromEntries(own), ...added };
  }
}
