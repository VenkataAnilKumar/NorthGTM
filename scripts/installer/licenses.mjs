// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Writes `licenses/licenses.txt`, which Settings opens: every package in the
// installer with the license texts it came with.

import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { packageFolders } from './app-packages.mjs';
import { PARTS, ROOT, WINDOWS } from './common.mjs';

const LICENSE_FILE = /^(licen[cs]e|copying|copyright|notice)([-_. ].*)?$/i;
const RULE = '='.repeat(78);

const read = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n').trim();
const saved = (name) =>
  read(path.join(ROOT, 'scripts/installer/licenses', `${name}.txt`));

export function writeLicenses(versions) {
  const packages = [
    ...['server/python', 'brain/python', 'tools/terminal-python'].flatMap(
      pythonPackages
    ),
    ...appPackages(),
    ...browserToolPackages(),
  ];
  const text = [
    read(path.join(ROOT, 'LICENSE')),
    section('Electron and Chromium', [
      read(path.join(ROOT, 'node_modules/electron/dist/LICENSE')),
      'The licenses of Chromium and what it contains are in chromium.html, in the folder of this file.',
    ]),
    section('PostgreSQL 18.7', [read(path.join(PARTS, 'pg/COPYRIGHT'))]),
    section('Python 3.11 and 3.12', [
      read(pythonLicense(path.join(PARTS, 'brain/python'))),
      saved('python-libraries'),
    ]),
    section(`uv ${versions.uv}`, [saved('uv')]),
    section(`Bun ${versions.bun}`, [saved('bun')]),
    ...[
      ['Hedvig Letters Serif', 'hedvig-letters-serif'],
      ['Schibsted Grotesk', 'schibsted-grotesk'],
    ].map(([title, file]) =>
      section(title, [
        read(path.join(ROOT, 'src/assets/fonts', `${file}-OFL.txt`)),
      ])
    ),
    section('Source code', [SOURCES]),
    ...grouped(packages),
    ...['GPL-2', 'GPL-3', 'LGPL-2.1', 'LGPL-3'].map((name) =>
      section(`${name} license`, [saved(name)])
    ),
  ];
  const folder = path.join(PARTS, 'licenses');
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, 'licenses.txt'), `${text.join('\n\n')}\n`);
  copyFileSync(
    path.join(ROOT, 'node_modules/electron/dist/LICENSES.chromium.html'),
    path.join(folder, 'chromium.html')
  );
}

const SOURCES = `These parts are under the GPL or LGPL. Their source code is at these addresses:

- FFmpeg 7.1.1 with x264, x265 and the libraries beside them, in the Python package av 15.1.0:
  https://github.com/PyAV-Org/pyav-ffmpeg/tree/7.1.1-6
- FLAC, in the Python package SpeechRecognition:
  https://github.com/xiph/flac
- JavaScriptCore and TinyCC, in Bun:
  https://github.com/oven-sh/WebKit and https://github.com/oven-sh/tinycc
- psycopg2 and the PostgreSQL client library in it:
  https://github.com/psycopg/psycopg2
- cssutils and encutils: the installer contains their source code.${
  WINDOWS
    ? `
- Git for Windows 2.55.0.3 (tools/mingit has its license):
  https://github.com/git-for-windows/git/tree/v2.55.0.windows.3
- Microsoft's C runtime (vcruntime140.dll) isn't open source. Microsoft lets
  programs built with Visual Studio include it.`
    : ''
}`;

function section(title, texts) {
  return `${RULE}\n${title}\n${RULE}\n\n${texts.join('\n\n')}`;
}

/** Packages with the same text share it; the rest say where theirs is. */
function grouped(packages) {
  const byText = new Map();
  for (const { name, license, home, texts } of packages) {
    const body = texts.length
      ? texts.join('\n\n')
      : `The package has no license text${license ? ` and names this license: ${license}` : ' and names no license'}.\nIts page: ${home}`;
    const names = byText.get(body) ?? new Set();
    byText.set(body, names.add(name));
  }
  return [...byText].map(([body, names]) =>
    section([...names].sort().join('\n'), [body])
  );
}

function pythonLicense(python) {
  const folder = WINDOWS
    ? python
    : path.join(
        python,
        'lib',
        readdirSync(path.join(python, 'lib')).find((name) =>
          /^python3\.\d+$/.test(name)
        )
      );
  return path.join(folder, 'LICENSE.txt');
}

function pythonPackages(part) {
  const folder = path.join(
    path.dirname(pythonLicense(path.join(PARTS, part))),
    WINDOWS ? 'Lib/site-packages' : 'site-packages'
  );
  return readdirSync(folder)
    .filter((entry) => entry.endsWith('.dist-info'))
    .map((entry) => {
      const info = path.join(folder, entry);
      const [head] = read(path.join(info, 'METADATA')).split('\n\n');
      const field = (name) =>
        head.match(new RegExp(`^${name}: (.*)$`, 'm'))?.[1].trim();
      const files = read(path.join(info, 'RECORD'))
        .split('\n')
        .map((line) => line.replace(/^"(.*?)".*|^([^,]*),.*$/, '$1$2'))
        .filter(
          (file) =>
            LICENSE_FILE.test(path.posix.basename(file)) ||
            file.includes('.dist-info/licenses/')
        )
        .filter((file) => !file.endsWith('.py'));
      const name = field('Name');
      return {
        name: `${name} ${field('Version')}`,
        license:
          field('License-Expression') ??
          head.match(/^Classifier: License :: .*:: (.*)$/m)?.[1] ??
          field('License'),
        home: `https://pypi.org/project/${name}/${field('Version')}/`,
        texts: textsOf(files.map((file) => path.join(folder, file))),
      };
    });
}

/** What the app's page and main process are built from. */
function appPackages() {
  const { dependencies } = JSON.parse(read(path.join(ROOT, 'package.json')));
  const imported = execFileSync(
    'git',
    [
      'grep',
      '-hoE',
      `(from|import) '(@[^/']+/[^/']+|[^@./'][^/']*)`,
      '--',
      'src',
      'electron',
      ':!*.test.*',
      ':!*.stories.*',
      ':!*.config.*',
    ],
    { cwd: ROOT, encoding: 'utf8' }
  )
    .split('\n')
    .map((line) => line.replace(/^.*'/, ''));
  const names = [...Object.keys(dependencies), ...imported];
  return packageFolders(names.filter((name) => name !== 'electron')).flatMap(
    (place) => nodePackage(path.join(ROOT, place))
  );
}

function browserToolPackages() {
  const python = path.dirname(pythonLicense(path.join(PARTS, 'brain/python')));
  const folder = path.join(
    python,
    WINDOWS ? 'Lib/site-packages' : 'site-packages',
    'camel/toolkits/hybrid_browser_toolkit/ts/node_modules'
  );
  return readdirSync(folder)
    .filter((name) => !name.startsWith('.'))
    .flatMap((name) => nodePackage(path.join(folder, name)));
}

function nodePackage(folder) {
  // Packages for other systems are in the lock file but aren't installed.
  if (!existsSync(path.join(folder, 'package.json'))) return [];
  const { name, version, license } = JSON.parse(
    read(path.join(folder, 'package.json'))
  );
  return [
    {
      name: `${name} ${version}`,
      license: typeof license === 'string' ? license : license?.type,
      home: `https://www.npmjs.com/package/${name}/v/${version}`,
      texts: textsOf(
        readdirSync(folder)
          .filter((file) => LICENSE_FILE.test(file))
          .map((file) => path.join(folder, file))
      ),
    },
  ];
}

function textsOf(files) {
  return [
    ...new Set(files.filter((file) => existsSync(file)).map(read)),
  ].filter(Boolean);
}
