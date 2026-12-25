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
  private readonly downloads: string;
  private readonly env: NodeJS.ProcessEnv;

  constructor(
    private readonly programs: InstalledPrograms,
    folders: DataFolders
  ) {
    this.node = path.join(
      programs.nodeBin,
      process.platform === 'win32' ? 'node.exe' : 'node'
    );
    this.downloads = path.join(folders.cache, 'ms-playwright');
    this.env = {
      ...process.env,
      PLAYWRIGHT_BROWSERS_PATH: this.downloads,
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
    const program = await this.program();
    const [folder] = path.relative(this.downloads, program).split(path.sep);
    // Playwright writes this last. The program is there before it's all
    // unpacked.
    return fs.existsSync(
      path.join(this.downloads, folder, 'INSTALLATION_COMPLETE')
    );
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
