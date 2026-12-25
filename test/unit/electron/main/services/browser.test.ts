// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { SeparateBrowser } from '../../../../../electron/main/services/browser';
import {
  dataFolders,
  installedPrograms,
} from '../../../../../electron/main/services/paths';

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'separate-browser-'));
afterEach(() => fs.rmSync(home, { recursive: true, force: true }));

it.skipIf(process.platform === 'win32')(
  'takes a download for finished once all of it is there',
  async () => {
    const programs = {
      ...installedPrograms(home),
      nodeBin: path.dirname(process.execPath),
      playwright: path.resolve('node_modules/playwright-core'),
    };
    const browser = new SeparateBrowser(programs, dataFolders(home));
    expect(await browser.isDownloaded()).toBe(false);

    const program = await browser.program();
    fs.mkdirSync(path.dirname(program), { recursive: true });
    fs.writeFileSync(program, '');
    expect(await browser.isDownloaded()).toBe(false);

    const [folder] = path
      .relative(path.join(dataFolders(home).cache, 'ms-playwright'), program)
      .split(path.sep);
    fs.writeFileSync(
      path.join(
        dataFolders(home).cache,
        'ms-playwright',
        folder,
        'INSTALLATION_COMPLETE'
      ),
      ''
    );
    expect(await browser.isDownloaded()).toBe(true);
  }
);
