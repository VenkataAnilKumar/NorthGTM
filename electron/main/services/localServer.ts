// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChildProcess } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import type { DataFolders, InstalledPrograms } from './paths';
import { savedPort } from './ports';
import { killTree, waitUntilGone } from './processes';
import { runProgram, startProgram } from './programs';
import { stoppedError } from './reasons';
import type { ServerSecrets } from './secrets';

export const SERVER_PORTS = { from: 3100, to: 3199 };

// Everything else a person has set stays out: the server reads names such as
// `debug` and `database_url`, and Windows ignores their case.
const PASSED_ON =
  /^(PATH|HOME|USERPROFILE|SYSTEMROOT|WINDIR|TEMP|TMP|TMPDIR|LANG|TZ|SSL_CERT_FILE|(HTTPS?|NO|ALL)_PROXY)$/i;

export interface LocalServerOptions {
  programs: InstalledPrograms;
  folders: DataFolders;
  secrets: () => ServerSecrets;
  capability: string;
  databaseUrl: () => string;
  onOutput: (text: string) => void;
  /** Called when it stops without being asked to. */
  onStopped: (error: Error) => void;
}

interface HealthParts {
  process_id: number;
  scheduler_running: boolean;
  scheduler_last_pass_at: string | null;
}

export class LocalServer {
  private child: ChildProcess | null = null;
  private failure: Error | null = null;
  port = 0;
  previousPort: number | null = null;

  constructor(private readonly options: LocalServerOptions) {}

  get pid() {
    return this.child?.pid ?? null;
  }

  get url() {
    return `http://127.0.0.1:${this.port}`;
  }

  /** Brings the database to what this version needs. */
  migrate() {
    const { programs, folders, onOutput } = this.options;
    return runProgram(programs.serverPython, [programs.serverMain, 'migrate'], {
      env: this.environment(),
      cwd: folders.run,
      onOutput,
    });
  }

  async start() {
    const { programs, folders, onOutput, onStopped } = this.options;
    const { port, previous } = await savedPort(
      path.join(folders.server, 'port'),
      SERVER_PORTS.from,
      SERVER_PORTS.to
    );
    this.port = port;
    this.previousPort = previous;
    this.failure = null;
    const { child, tail } = await startProgram(
      programs.serverPython,
      [programs.serverMain, 'serve', String(port)],
      {
        env: this.environment(),
        cwd: folders.run,
        onOutput,
        holdInput: true,
      }
    );
    this.child = child;
    let ready = false;
    child.once('exit', (code, signal) => {
      this.failure = stoppedError('The local server', code ?? signal);
      this.failure.message += `\n${tail()}`;
      if (this.child !== child) return;
      this.child = null;
      if (ready) onStopped(this.failure);
    });
    await this.until(() => true);
    ready = true;
  }

  /** The scheduler runs inside the server and is ready after one pass. */
  waitForScheduler() {
    return this.until((parts) => parts.scheduler_last_pass_at !== null);
  }

  async stop(limitMs: number) {
    const child = this.child;
    this.child = null;
    if (!child?.pid) return;
    child.stdin?.end();
    if (!(await waitUntilGone(child.pid, limitMs)))
      await killTree(child.pid, 'SIGKILL');
  }

  private async until(done: (parts: HealthParts) => boolean) {
    for (;;) {
      if (this.failure) throw this.failure;
      const parts = await getJson<HealthParts>(`${this.url}/health/parts`);
      // Another NorthGTM can take the port just before this server does.
      if (parts?.process_id === this.pid && done(parts)) return;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  private environment(): Record<string, string | undefined> {
    const { folders, capability, databaseUrl } = this.options;
    const secrets = this.options.secrets();
    return {
      ...Object.fromEntries(
        Object.entries(process.env).filter(([name]) => PASSED_ON.test(name))
      ),
      database_url: databaseUrl(),
      redis_url: 'memory://',
      SESSION_REDIS_URL: 'memory://',
      celery_broker_url: 'memory://',
      celery_result_url: 'cache+memory://',
      IN_PROCESS_SCHEDULER: '1',
      secret_key: secrets.tokenSigning,
      CHAT_SHARE_SECRET_KEY: secrets.chatShareSecret,
      CHAT_SHARE_SALT: secrets.chatShareSalt,
      TOKEN_ISSUER: 'northgtm-desktop',
      NORTHGTM_LOCAL_CONTROL_CAPABILITY: capability,
      url_prefix: '/api',
      NORTHGTM_SERVER_LOG_DIR: folders.logs,
      PUBLIC_DIR: path.join(folders.server, 'public'),
      PYTHONPYCACHEPREFIX: path.join(folders.cache, 'pyc'),
      PYTHONIOENCODING: 'utf-8',
      PYTHONUNBUFFERED: '1',
      PYTHONNOUSERSITE: '1',
    };
  }
}

/** The answer's JSON, or null while nothing answers yet. */
export function getJson<T>(url: string, timeoutMs = 2000): Promise<T | null> {
  return new Promise((resolve) => {
    const request = http.get(url, { timeout: timeoutMs }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => (body += chunk));
      response.on('error', () => resolve(null));
      response.on('end', () => {
        try {
          resolve(response.statusCode === 200 ? JSON.parse(body) : null);
        } catch {
          resolve(null);
        }
      });
    });
    request.on('timeout', () => request.destroy());
    request.on('error', () => resolve(null));
  });
}
