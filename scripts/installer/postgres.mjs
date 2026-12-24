// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Builds the PostgreSQL that the installer contains into `installer-parts/pg`.
// Needs a C compiler, Bison, Flex and Perl. On Windows, run it in a Visual
// Studio x64 command prompt, with Meson and Ninja.

import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { download, MAC, PARTS, run, WINDOWS } from './common.mjs';

const VERSION = '18.7';
const SHA256 =
  '441dfae4280cae3e0425e5f876f80559fb0731c140f1aae22b3e5a54d0411bfd';
const PROGRAMS = ['initdb', 'pg_ctl', 'postgres'];

// Without "postgres" in its path, the build puts modules in `lib/postgresql`.
const work = mkdtempSync(path.join(os.tmpdir(), 'northgtm-database-'));
const source = path.join(work, `postgresql-${VERSION}`);
const built = path.join(work, 'built');
const target = path.join(PARTS, 'pg');

await download(
  `https://ftp.postgresql.org/pub/source/v${VERSION}/postgresql-${VERSION}.tar.bz2`,
  SHA256,
  path.join(work, 'source.tar.bz2')
);
run('tar', ['-xjf', 'source.tar.bz2'], { cwd: work });

if (WINDOWS) buildWithMeson();
else buildWithMake();

rmSync(target, { recursive: true, force: true });
mkdirSync(path.join(target, 'bin'), { recursive: true });
for (const name of readdirSync(path.join(built, 'bin')))
  if (
    PROGRAMS.includes(path.parse(name).name) ||
    // Windows finds libraries beside the program.
    name.endsWith('.dll')
  )
    copy('bin', name);
for (const name of readdirSync(path.join(built, 'lib')))
  if (/^libpq\.(so|\d*\.?dylib)/.test(name)) copy('lib', name);
copy('lib/postgresql');
rmSync(path.join(target, 'lib/postgresql/pgxs'), {
  recursive: true,
  force: true,
});
copy('share');
if (WINDOWS) copyRuntime();
cpSync(path.join(source, 'COPYRIGHT'), path.join(target, 'COPYRIGHT'));
if (MAC) useRelativeLibraries();
rmSync(work, { recursive: true, force: true });

run(path.join(target, 'bin', 'postgres'), ['--version']);

function copy(...parts) {
  cpSync(path.join(built, ...parts), path.join(target, ...parts), {
    recursive: true,
    verbatimSymlinks: true,
  });
}

function buildWithMake() {
  run(
    './configure',
    [
      `--prefix=${built}`,
      '--without-icu',
      '--without-readline',
      '--without-zlib',
      '--disable-rpath',
      // Lets the programs find their library wherever the app is installed.
      ...(MAC ? [] : [`LDFLAGS=-Wl,-rpath,'$$ORIGIN/../lib'`]),
    ],
    { cwd: source }
  );
  const jobs = `-j${os.availableParallelism()}`;
  run('make', ['-s', jobs], { cwd: source });
  run('make', ['-s', 'install'], { cwd: source });
}

function buildWithMeson() {
  run(
    'meson',
    [
      'setup',
      'build',
      `--prefix=${built}`,
      '--buildtype=release',
      '--auto-features=disabled',
      '-DFLEX=win_flex',
      '-DBISON=win_bison',
    ],
    { cwd: source }
  );
  run('ninja', ['-C', 'build', 'install'], { cwd: source });
}

/** Puts Microsoft's C runtime beside the programs; Windows lacks it. */
function copyRuntime() {
  const redist = path.join(process.env.VCToolsRedistDir, 'x64');
  const folder = readdirSync(redist).find((name) => name.endsWith('.CRT'));
  for (const name of ['vcruntime140.dll', 'vcruntime140_1.dll'])
    cpSync(path.join(redist, folder, name), path.join(target, 'bin', name));
}

function useRelativeLibraries() {
  const library = readdirSync(path.join(target, 'lib')).find((name) =>
    /^libpq\.\d+\.dylib$/.test(name)
  );
  const change = (file, from) => {
    const linked = execFileSync('otool', ['-L', file], { encoding: 'utf8' });
    const old = path.join(built, 'lib', library);
    if (linked.includes(old))
      run('install_name_tool', ['-change', old, `${from}/${library}`, file]);
  };
  for (const name of PROGRAMS)
    change(path.join(target, 'bin', name), '@loader_path/../lib');
  for (const name of readdirSync(path.join(target, 'lib/postgresql')))
    if (name.endsWith('.dylib'))
      change(path.join(target, 'lib/postgresql', name), '@loader_path/..');
}
