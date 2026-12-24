// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import { stoppedError } from './reasons';

const MAX_LOG_BYTES = 5 * 1024 * 1024;

/** Keeps one older file, so a part's log can't fill the disk. */
export function rotateLog(file: string) {
  if (fs.existsSync(file) && fs.statSync(file).size > MAX_LOG_BYTES)
    fs.renameSync(file, `${file}.old`);
}

/** Resolves once the program runs; its last output lines stay readable. */
export function startProgram(
  program: string,
  args: string[],
  options: {
    env: Record<string, string | undefined>;
    cwd: string;
    onOutput: (text: string) => void;
    /** A pipe the program watches, to stop when the app does. */
    holdInput?: boolean;
  }
): Promise<{ child: ChildProcess; tail: () => string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      env: options.env as NodeJS.ProcessEnv,
      cwd: options.cwd,
      stdio: [options.holdInput ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    let tail = '';
    const collect = (data: Buffer) => {
      const text = data.toString();
      tail = (tail + text).slice(-4000);
      options.onOutput(text);
    };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    // The program can end before the pipe is written to or closed.
    child.stdin?.on('error', () => {});
    child.once('error', reject);
    child.once('spawn', () => resolve({ child, tail: () => tail }));
  });
}

/** Runs a program to its end and fails with what it wrote. */
export async function runProgram(
  program: string,
  args: string[],
  options: {
    env: Record<string, string | undefined>;
    cwd: string;
    onOutput: (text: string) => void;
  }
) {
  const { child, tail } = await startProgram(program, args, options);
  // Not `close`: a program this one leaves running can hold the pipes open.
  const code = await new Promise<number | string | null>((resolve) =>
    child.once('exit', (exit, signal) => resolve(exit ?? signal))
  );
  await new Promise((resolve) => setTimeout(resolve, 50));
  child.stdout?.destroy();
  child.stderr?.destroy();
  if (code !== 0) {
    const error = stoppedError(program, code);
    error.message += `\n${tail()}`;
    throw error;
  }
}
