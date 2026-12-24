// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/* global fetch */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..'
);
/** Everything the installer adds to Electron; becomes `resources`. */
export const PARTS = path.join(ROOT, 'installer-parts');
export const WINDOWS = process.platform === 'win32';
export const MAC = process.platform === 'darwin';

export function run(command, args, options = {}) {
  console.log(`$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { stdio: 'inherit', ...options });
}

/** Downloads a file and refuses it if it isn't the one whose hash is known. */
export async function download(url, sha256, to) {
  console.log(`Downloading ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const body = Buffer.from(await response.arrayBuffer());
  const actual = createHash('sha256').update(body).digest('hex');
  if (actual !== sha256)
    throw new Error(`${url}: expected SHA-256 ${sha256}, got ${actual}`);
  mkdirSync(path.dirname(to), { recursive: true });
  writeFileSync(to, body);
  return to;
}
