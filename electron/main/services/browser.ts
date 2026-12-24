// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { DataFolders, InstalledPrograms } from './paths';

const run = promisify(execFile);

/**
 * The separate browser an agent can use. It's Chrome for Testing, which isn't
 * open source, so the installer can't hold it: a click downloads it.
 */
export class SeparateBrowser {
  private readonly node: string;
  private readonly env: NodeJS.ProcessEnv;

  constructor(
    private readonly programs: InstalledPrograms,
    folders: DataFolders
  ) {
    this.node = path.join(
      programs.nodeBin,
      process.platform === 'win32' ? 'node.exe' : 'node'
    );
    this.env = {
      ...process.env,
      PLAYWRIGHT_BROWSERS_PATH: path.join(folders.cache, 'ms-playwright'),
    };
  }

  /** Where the program is, or will be after a download. */
  async program(): Promise<string> {
    const { stdout } = await this.runNode([
      '-p',
      'require(process.argv[1]).chromium.executablePath()',
      this.programs.playwright,
    ]);
    return stdout.trim();
  }

  async isDownloaded(): Promise<boolean> {
    return fs.existsSync(await this.program());
  }

  async download() {
    await this.runNode([
      path.join(this.programs.playwright, 'cli.js'),
      'install',
      '--no-shell',
      'chromium',
    ]);
  }

  private runNode(args: string[]) {
    return run(this.node, args, { env: this.env, windowsHide: true });
  }
}
