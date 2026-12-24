// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import path from 'node:path';

const python = (home: string) =>
  process.platform === 'win32'
    ? path.join(home, 'python.exe')
    : path.join(home, 'bin', 'python3');

/** Programs the installer brought. They run where they're installed. */
export function installedPrograms(resources: string) {
  const exe = process.platform === 'win32' ? '.exe' : '';
  const pg = (name: string) => path.join(resources, 'pg', 'bin', name + exe);
  const server = path.join(resources, 'server');
  const brain = path.join(resources, 'brain');
  const brainPackages = path.join(
    brain,
    'python',
    process.platform === 'win32' ? 'Lib' : 'lib/python3.11',
    'site-packages'
  );
  const tools = path.join(resources, 'tools');
  return {
    initdb: pg('initdb'),
    pgCtl: pg('pg_ctl'),
    serverPython: python(path.join(server, 'python')),
    serverMain: path.join(server, 'source', 'desktop.py'),
    brainPython: python(path.join(brain, 'python')),
    brainMain: path.join(brain, 'source', 'backend', 'desktop.py'),
    terminalPython: python(path.join(tools, 'terminal-python')),
    toolsBin: path.join(tools, 'bin'),
    // Node comes as a Python package of the Brain's.
    nodeBin: path.join(
      brainPackages,
      'nodejs_wheel',
      process.platform === 'win32' ? '' : 'bin'
    ),
    playwright: path.join(
      brainPackages,
      'camel/toolkits/hybrid_browser_toolkit/ts/node_modules/playwright-core'
    ),
    git: path.join(tools, 'mingit', 'cmd'),
  };
}
export type InstalledPrograms = ReturnType<typeof installedPrograms>;

/** The installed app's folders, beside `.northgtm` and `northgtm`. */
export function dataFolders(home: string) {
  return {
    home,
    server: path.join(home, 'server'),
    database: path.join(home, 'server', 'db'),
    backups: path.join(home, 'backups'),
    logs: path.join(home, 'logs'),
    cache: path.join(home, 'cache'),
    run: path.join(home, 'run'),
    versionFile: path.join(home, 'data-version.json'),
    brain: path.join(home, '.northgtm'),
  };
}
export type DataFolders = ReturnType<typeof dataFolders>;
