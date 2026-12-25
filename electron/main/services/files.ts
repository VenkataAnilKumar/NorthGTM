// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';

/** Whole or not at all, also when the power fails just after. */
export function writeWhole(file: string, text: string, mode = 0o666) {
  const partial = `${file}.new`;
  fs.writeFileSync(partial, text, { mode, flush: true });
  fs.renameSync(partial, file);
}
