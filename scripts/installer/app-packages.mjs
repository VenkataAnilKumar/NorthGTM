// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ROOT } from './common.mjs';

/** Packages `electron/` loads at run time. Vite builds the rest into files. */
export const MAIN_PROCESS_PACKAGES = [
  'archiver',
  'axios',
  'csv-parser',
  'electron-log',
  'electron-updater',
  'koffi',
  'mammoth',
  'mime',
  'node-pty',
  'tree-kill',
  'unzipper',
  'xml2js',
];

const { packages } = JSON.parse(
  readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')
);

/** Folders of these packages and of everything they depend on. */
export function packageFolders(names) {
  const found = new Set();
  const add = (name, from) => {
    // A package's own copy of a dependency comes before the shared one.
    let folder = from;
    while (folder && !packages[`${folder}/node_modules/${name}`])
      folder = folder.includes('node_modules/')
        ? folder.replace(/\/?node_modules\/(@[^/]+\/)?[^/]+$/, '')
        : '';
    const place = `${folder ? `${folder}/` : ''}node_modules/${name}`;
    const entry = packages[place];
    if (!entry) return;
    const real = entry.link ? entry.resolved : place;
    if (found.has(real)) return;
    found.add(real);
    const { dependencies, optionalDependencies } = packages[real];
    for (const next of Object.keys({
      ...dependencies,
      ...optionalDependencies,
    }))
      add(next, real);
  };
  for (const name of names) add(name, '');
  return [...found];
}

/** Top folders in `node_modules` that only the built page used. */
export function pageOnlyFolders() {
  const top = (place) => place.match(/^node_modules\/(@[^/]+\/)?[^/]+/)?.[0];
  const kept = new Set(packageFolders(MAIN_PROCESS_PACKAGES).map(top));
  return [
    ...new Set(
      Object.entries(packages)
        .filter(([place, { dev }]) => place && !dev)
        .map(([place]) => top(place))
    ),
  ].filter((folder) => folder && !kept.has(folder));
}
