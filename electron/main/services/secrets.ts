// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const NAMES = [
  'tokenSigning',
  'databasePassword',
  'chatShareSecret',
  'chatShareSalt',
] as const;
export type ServerSecrets = Record<(typeof NAMES)[number], string>;

/** Reads this computer's own secrets, making them the first time. */
export function loadServerSecrets(folder: string): ServerSecrets {
  const file = path.join(folder, 'secrets.json');
  if (fs.existsSync(file)) {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (NAMES.every((name) => typeof saved[name] === 'string')) return saved;
    throw new Error(`${file} doesn't hold every secret`);
  }
  const secrets = Object.fromEntries(
    NAMES.map((name) => [name, crypto.randomBytes(32).toString('hex')])
  ) as ServerSecrets;
  // Written whole or not at all: a half-written file would lock out the data.
  const partial = `${file}.new`;
  fs.writeFileSync(partial, JSON.stringify(secrets), { mode: 0o600 });
  fs.renameSync(partial, file);
  return secrets;
}

/** Replaces the given values in a line that is about to be logged. */
export function redactor(values: string[]) {
  return (line: string) =>
    values.reduce((text, value) => text.replaceAll(value, '***'), line);
}
