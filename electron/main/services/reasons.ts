// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import path from 'node:path';
import type { StartupReason } from '../../../src/shared/startup';

/** An error whose cause the start-up panel can name. */
export class StartupError extends Error {
  constructor(
    readonly reason: StartupReason,
    message: string
  ) {
    super(message);
  }
}

export function stoppedError(what: string, code: number | string | null) {
  return new StartupError(
    { kind: 'stopped', code: String(code ?? '?') },
    `${what} stopped with exit code ${code}`
  );
}

/** What went wrong, from an error or from the last lines a part wrote. */
export function startupReason(error: unknown, dataFolder: string) {
  if (error instanceof StartupError) {
    const fromOutput = reasonFromOutput(error.message, dataFolder);
    return error.reason.kind === 'stopped' && fromOutput
      ? fromOutput
      : error.reason;
  }
  const { code, path: file } = error as NodeJS.ErrnoException;
  switch (code) {
    case 'ENOSPC':
      return diskFull(dataFolder);
    case 'EACCES':
    case 'EPERM':
    case 'EROFS':
      return isInside(dataFolder, file)
        ? notWritable(file ?? dataFolder)
        : missing(file);
    case 'ENOENT':
      return missing(file);
    default:
      return { kind: 'stopped', code: code ?? '?' } satisfies StartupReason;
  }
}

function reasonFromOutput(
  output: string,
  dataFolder: string
): StartupReason | null {
  if (/no space left on device|ENOSPC|disk full/i.test(output))
    return diskFull(dataFolder);
  if (/permission denied|read-only file system/i.test(output))
    return notWritable(dataFolder);
  return null;
}

function diskFull(folder: string): StartupReason {
  return { kind: 'disk-full', drive: path.parse(folder).root };
}

function notWritable(file: string): StartupReason {
  return { kind: 'not-writable', folder: file };
}

function missing(file: string | undefined): StartupReason {
  return { kind: 'missing-file', file: file ?? '?' };
}

function isInside(folder: string, file: string | undefined): boolean {
  if (!file) return true;
  const relative = path.relative(folder, file);
  return !relative.startsWith('..') && !path.isAbsolute(relative);
}
