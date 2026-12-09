// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { expect, it } from 'vitest';
import { TerminalProcessTree } from '../../../../electron/main/terminalProcessTree';

it.skipIf(process.platform === 'win32')(
  'cleans its own TERM-ignoring child after the fixture parent exits',
  async () => {
    // No shell, profile, provider, workspace command or inherited credentials.
    // Both fixture processes self-expire even if an assertion/cleanup fails.
    const parent = spawn(
      process.execPath,
      [path.resolve('test/fixtures/terminal-stop-parent.cjs')],
      { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], env: {} }
    );
    let tree: TerminalProcessTree | undefined;
    let childTree: TerminalProcessTree | undefined;
    try {
      const [message] = await once(parent, 'message');
      const childPid = (message as { childPid: number }).childPid;
      tree = new TerminalProcessTree(parent.pid!);
      childTree = new TerminalProcessTree(childPid);
      const parentExit = once(parent, 'exit');
      await tree.signal('SIGTERM');
      await parentExit;
      expect(await tree.isRunning()).toBe(true);
      await tree.signal('SIGKILL');
      await expect.poll(() => tree!.isRunning()).toBe(false);
      expect(await childTree.isRunning()).toBe(false);
    } finally {
      await Promise.allSettled([
        tree?.signal('SIGKILL'),
        childTree?.signal('SIGKILL'),
      ]);
      if (parent.exitCode === null && parent.signalCode === null)
        parent.kill('SIGKILL');
    }
  },
  15000
);
