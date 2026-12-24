// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { state, tools, runInstallScript } = vi.hoisted(() => ({
  state: { folder: '' },
  tools: new Set<string>(),
  runInstallScript: vi.fn(),
}));

vi.mock('electron', () => ({
  app: {
    isPackaged: false,
    getPath: () => state.folder,
    getVersion: () => '1.1.0',
  },
}));
vi.mock('electron-log', () => ({
  default: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));
vi.mock('../../../electron/main/utils/process', () => ({
  getBackendPath: () => state.folder,
  getVenvPath: (version: string) => path.join(state.folder, `venv-${version}`),
  isBinaryExists: async (name: string) => tools.has(name),
  runInstallScript,
}));

describe('installing the Python packages', () => {
  const versionFile = () => path.join(state.folder, 'version.txt');
  const writeVenv = (version: string) => {
    const venv = path.join(state.folder, `venv-${version}`);
    fs.mkdirSync(venv);
    fs.writeFileSync(path.join(venv, 'pyvenv.cfg'), '');
  };
  const load = async () => {
    vi.resetModules();
    return import('../../../electron/main/install-deps');
  };

  beforeEach(() => {
    state.folder = fs.mkdtempSync(path.join(os.tmpdir(), 'install-deps-'));
    tools.clear();
    tools.add('uv').add('bun');
    fs.writeFileSync(versionFile(), '1.1.0\n');
    writeVenv('1.1.0');
    runInstallScript.mockReset();
  });
  afterEach(() => fs.rmSync(state.folder, { recursive: true }));

  it('has nothing to do once they are there for this version', async () => {
    expect(await (await load()).needsPackageInstall()).toBe(false);
  });

  it.each([
    ['on the first start', () => fs.rmSync(versionFile())],
    ['after an update', () => fs.writeFileSync(versionFile(), '1.0.0')],
    ['when uv is gone', () => tools.delete('uv')],
    ['when bun is gone', () => tools.delete('bun')],
    [
      'when the packages were deleted',
      () => fs.rmSync(path.join(state.folder, 'venv-1.1.0', 'pyvenv.cfg')),
    ],
  ])('installs %s', async (_when, change) => {
    change();
    expect(await (await load()).needsPackageInstall()).toBe(true);
  });

  it('gets the tools that are missing', async () => {
    tools.clear();
    runInstallScript.mockImplementation(async (script: string) => {
      tools.add(script.includes('uv') ? 'uv' : 'bun');
    });
    const result = await (await load()).installCommandTool();
    expect(result.success).toBe(true);
    expect(runInstallScript).toHaveBeenCalledTimes(2);
  });

  it('says so when a tool cannot be installed', async () => {
    tools.delete('bun');
    runInstallScript.mockRejectedValue(new Error('no network'));
    const result = await (await load()).installCommandTool();
    expect(result.success).toBe(false);
  });
});
