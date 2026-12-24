// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/* global process */

// Puts together what the installer contains besides Electron and PostgreSQL,
// for the system it runs on: the platform server and the Brain with their
// Pythons, and the tools agents use. Needs uv, npm and Git.

import AdmZip from 'adm-zip';
import { execFileSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { download, MAC, PARTS, ROOT, run, WINDOWS } from './common.mjs';
import { writeLicenses } from './licenses.mjs';

const UV_VERSION = '0.11.32';
const BUN_VERSION = '1.5.0';
const MINGIT = {
  url: 'https://github.com/git-for-windows/git/releases/download/v2.55.0.windows.3/MinGit-2.55.0.3-64-bit.zip',
  sha256: 'f48e2d2dc74a24454adc6d8fd0ac25bf9c2386f19cfb06202b9465aaad4f9f05',
};
// Bun's x64 builds are the ones for processors without AVX2 too.
const TOOLS = {
  'linux-x64': {
    uv: 'uv-x86_64-unknown-linux-gnu.tar.gz',
    uvSha256:
      'aab924fd522efd06f1c5f3b93a243864fc453132c94b2dc49f1371b528a4b967',
    bun: 'bun-linux-x64-baseline.zip',
    bunSha256:
      '95e57eecbe15d4570b0353bad0e9eee33656c8a4e533aee867781adbe2da701d',
  },
  'win32-x64': {
    uv: 'uv-x86_64-pc-windows-msvc.zip',
    uvSha256:
      'acfde570451cfdb8689fa159a138ee805ba4e241c466432750302c86254b0984',
    bun: 'bun-windows-x64-baseline.zip',
    bunSha256:
      'b6f2774ac46a886adfc51882b1246fb2bc7ea54eda23de045877c09c65990238',
  },
  'darwin-arm64': {
    uv: 'uv-aarch64-apple-darwin.tar.gz',
    uvSha256:
      'ed336d0ba49db8ef89b2b41fffa372ce63bd032f22a56f001c265891aec32829',
    bun: 'bun-darwin-aarch64.zip',
    bunSha256:
      'f194c2c97c18cf3b1e55b5be86bcc6f31d8fb614e196da266986df44027e6e67',
  },
  'darwin-x64': {
    uv: 'uv-x86_64-apple-darwin.tar.gz',
    uvSha256:
      '77f5ca26c0de20e992a3677a174fe1121ee25c36f9b1434a863f75bf077a05eb',
    bun: 'bun-darwin-x64-baseline.zip',
    bunSha256:
      '4a680c67c2534ead464546ef32f541a74de6559790ff9876e029e937d0dfc4ec',
  },
}[`${process.platform}-${process.arch}`];

const work = mkdtempSync(path.join(os.tmpdir(), 'northgtm-parts-'));
for (const part of ['server', 'brain', 'tools', 'licenses'])
  rmSync(path.join(PARTS, part), { recursive: true, force: true });

const serverPython = installPython(
  '3.12',
  'server/python',
  lockedPackages('server', ['--extra', 'desktop'])
);
copySource('server', 'server/source', ['server'], (file) =>
  /^(app|alembic|lang)\/|^(alembic\.ini|desktop\.py|main\.py)$/.test(file)
);
compileMessages(serverPython, 'server/source');

const brainPython = installPython(
  '3.11',
  'brain/python',
  lockedPackages('backend')
);
copySource(
  '',
  'brain/source',
  ['backend', 'libs', 'content/playbooks'],
  (file) =>
    /^backend\/((app|config|lang)\/|(desktop|main)\.py$)|^libs\/\w+\/src\/|^content\//.test(
      file
    )
);
compileMessages(brainPython, 'brain/source/backend');
buildBrowserTools();
if (MAC) raiseFlacVersion();

installPython(
  '3.12',
  'tools/terminal-python',
  path.join(ROOT, 'scripts/installer/terminal-packages.txt')
);
await installTools();
writeLicenses({ uv: UV_VERSION, bun: BUN_VERSION });
rmSync(work, { recursive: true, force: true });

/** The packages `uv.lock` names, with their hashes, as a requirements file. */
function lockedPackages(project, options = []) {
  const file = path.join(work, `${project}.txt`);
  run(
    'uv',
    [
      'export',
      '--quiet',
      '--frozen',
      '--no-dev',
      '--no-emit-local',
      '--no-emit-project',
      ...options,
      '--output-file',
      file,
    ],
    { cwd: path.join(ROOT, project), stdio: ['ignore', 'ignore', 'inherit'] }
  );
  return file;
}

/** A Python that runs from any folder, with the packages in it. */
function installPython(version, part, requirements) {
  const downloads = path.join(work, path.basename(path.dirname(part)));
  run('uv', [
    'python',
    'install',
    version,
    '--no-bin',
    '--no-registry',
    '--install-dir',
    downloads,
  ]);
  const name = readdirSync(downloads).find((entry) =>
    entry.startsWith(`cpython-${version}.`)
  );
  const target = path.join(PARTS, part);
  cpSync(path.join(downloads, name), target, {
    recursive: true,
    verbatimSymlinks: true,
  });
  const python = pythonIn(target);
  run('uv', [
    'pip',
    'install',
    '--python',
    python,
    '--break-system-packages',
    '--link-mode',
    'copy',
    '--require-hashes',
    '--no-deps',
    '--requirements',
    requirements,
  ]);
  // Their first line names the folder they were made in.
  const scripts = path.join(target, WINDOWS ? 'Scripts' : 'bin');
  if (existsSync(scripts))
    for (const script of readdirSync(scripts))
      if (!script.startsWith('python')) rmSync(path.join(scripts, script));
  return python;
}

function pythonIn(folder) {
  return path.join(folder, WINDOWS ? 'python.exe' : 'bin/python3');
}

/** Copies only what Git tracks, so nothing from this computer is included. */
function copySource(folder, part, paths, wanted) {
  const files = execFileSync('git', ['ls-files', '-z', '--', ...paths], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  for (const file of files.split('\0').filter(Boolean)) {
    const name = path.posix.relative(folder, file);
    if (!wanted(name)) continue;
    const to = path.join(PARTS, part, name);
    mkdirSync(path.dirname(to), { recursive: true });
    copyFileSync(path.join(ROOT, file), to);
  }
}

function compileMessages(python, part) {
  run(python, ['-m', 'babel.messages.frontend', 'compile', '-d', 'lang'], {
    cwd: path.join(PARTS, part),
    env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
  });
}

/** Builds the browser tools' own Node program, which Python packages lack. */
function buildBrowserTools() {
  const folder = path.join(
    sitePackages(path.join(PARTS, 'brain/python')),
    'camel/toolkits/hybrid_browser_toolkit/ts'
  );
  const npm = (...args) =>
    run(WINDOWS ? 'npm.cmd' : 'npm', args, { cwd: folder, shell: WINDOWS });
  npm('ci', '--no-audit', '--no-fund');
  npm('run', 'build');
  npm('prune', '--omit=dev', '--no-audit', '--no-fund');
  // Without this file the tools try to download browsers at first use.
  writeFileSync(path.join(folder, '.playwright_installed'), 'installed\n');
}

/** Apple doesn't notarize a program that says it's for macOS before 10.9. */
function raiseFlacVersion() {
  const flac = path.join(
    sitePackages(path.join(PARTS, 'brain/python')),
    'speech_recognition/flac-mac'
  );
  const version = ['-set-version-min', 'macos', '10.9', '10.9'];
  run('xcrun', ['vtool', ...version, '-replace', '-output', flac, flac]);
}

function sitePackages(python) {
  return WINDOWS
    ? path.join(python, 'Lib/site-packages')
    : path.join(
        python,
        'lib',
        readdirSync(path.join(python, 'lib')).find((name) =>
          /^python3\.\d+$/.test(name)
        ),
        'site-packages'
      );
}

async function installTools() {
  const bin = path.join(PARTS, 'tools/bin');
  mkdirSync(bin, { recursive: true });
  const archives = [
    [
      `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}/${TOOLS.uv}`,
      TOOLS.uvSha256,
      ['uv', 'uvx'],
    ],
    [
      `https://github.com/oven-sh/bun/releases/download/bun-v${BUN_VERSION}/${TOOLS.bun}`,
      TOOLS.bunSha256,
      ['bun'],
    ],
  ];
  for (const [url, sha256, programs] of archives) {
    const folder = path.join(work, programs[0]);
    await extract(url, sha256, folder);
    const files = readdirSync(folder, { recursive: true });
    for (const program of programs) {
      const name = WINDOWS ? `${program}.exe` : program;
      const file = files.find((entry) => path.basename(entry) === name);
      copyFileSync(path.join(folder, file), path.join(bin, name));
      chmodSync(path.join(bin, name), 0o755);
    }
  }
  if (WINDOWS)
    await extract(MINGIT.url, MINGIT.sha256, path.join(PARTS, 'tools/mingit'));
  // Node's own `npm` and `npx` are links, which its Python package can't hold.
  else
    for (const program of ['npm', 'npx']) {
      writeFileSync(
        path.join(bin, program),
        `#!/bin/sh
node="$(dirname "$0")/../../brain/python/lib/python3.11/site-packages/nodejs_wheel"
exec "$node/bin/node" "$node/lib/node_modules/npm/bin/${program}-cli.js" "$@"
`,
        { mode: 0o755 }
      );
    }
}

async function extract(url, sha256, folder) {
  const archive = await download(
    url,
    sha256,
    path.join(work, path.basename(url))
  );
  mkdirSync(folder, { recursive: true });
  if (archive.endsWith('.zip')) new AdmZip(archive).extractAllTo(folder, true);
  else run('tar', ['-xzf', archive, '-C', folder]);
}
