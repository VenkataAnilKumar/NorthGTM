// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/* global console, process */

// npm strips the execute bit from node-pty's prebuilt `spawn-helper` on
// macOS, which makes every pty.spawn() fail with "posix_spawnp failed".
// Restore it after install. No-op on other platforms / missing files.
import { chmodSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') {
  const root = dirname(dirname(fileURLToPath(import.meta.url)));
  const prebuilds = join(root, 'node_modules', 'node-pty', 'prebuilds');
  if (existsSync(prebuilds)) {
    for (const target of readdirSync(prebuilds)) {
      const helper = join(prebuilds, target, 'spawn-helper');
      if (existsSync(helper)) {
        try {
          chmodSync(helper, 0o755);
          console.log(`[fix-node-pty] chmod +x ${helper}`);
        } catch (error) {
          console.warn(`[fix-node-pty] failed for ${helper}:`, error.message);
        }
      }
    }
  }
}
