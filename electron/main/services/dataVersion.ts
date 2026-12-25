// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import path from 'node:path';
import { writeWhole } from './files';
import type { DataFolders } from './paths';
import { StartupError } from './reasons';

interface SavedVersion {
  /** The version the data is known to work with. */
  version: string;
  /** Set while a newer version changes the data. */
  updatingTo?: string;
}

/** Which app version the data belongs to, and the copy an update can undo. */
export class DataVersion {
  constructor(
    private readonly folders: DataFolders,
    private readonly appVersion: string
  ) {}

  read(): SavedVersion | null {
    const file = this.folders.versionFile;
    if (!fs.existsSync(file)) return null;
    const text = fs.readFileSync(file, 'utf8');
    try {
      const saved = JSON.parse(text);
      if (typeof saved.version === 'string') return saved;
    } catch {
      // Reported below.
    }
    throw new StartupError(
      { kind: 'damaged-version', file },
      `${file} doesn't name a version`
    );
  }

  /** Called when the app works: this version's data has no way back. */
  confirm() {
    this.write({ version: this.appVersion });
    fs.rmSync(this.folders.backups, { recursive: true, force: true });
  }

  async backUp(version: string) {
    const { backups, database, brain } = this.folders;
    const target = this.backupFolder(version);
    // One without its marker was cut short, before any data changed.
    fs.rmSync(backups, { recursive: true, force: true });
    const files = brainDatabases(brain);
    const size =
      folderSize(database) +
      files.reduce((sum, file) => sum + fs.statSync(file).size, 0);
    fs.mkdirSync(path.join(target, 'brain'), { recursive: true });
    const disk = await fs.promises.statfs(target);
    if (disk.bavail * disk.bsize < size * 2)
      throw new StartupError(
        { kind: 'disk-full', drive: path.parse(target).root },
        `A backup needs ${size * 2} bytes free`
      );
    await copy(database, path.join(target, 'db'));
    for (const file of files)
      await copy(file, path.join(target, 'brain', path.basename(file)));
    fs.writeFileSync(path.join(target, 'complete'), '');
    this.write({ version, updatingTo: this.appVersion });
  }

  /** Puts back what `backUp` copied. Safe to repeat if it's cut short. */
  async restore(version: string) {
    const { database, brain } = this.folders;
    const source = this.backupFolder(version);
    if (!fs.existsSync(path.join(source, 'complete')))
      throw new Error(`${source} isn't a complete backup`);
    const partial = `${database}.new`;
    fs.rmSync(partial, { recursive: true, force: true });
    await copy(path.join(source, 'db'), partial);
    fs.rmSync(database, { recursive: true, force: true });
    fs.renameSync(partial, database);
    // Including a journal file the backup doesn't have: SQLite would apply it.
    for (const file of brainDatabases(brain)) fs.rmSync(file, { force: true });
    for (const name of fs.readdirSync(path.join(source, 'brain')))
      await copy(path.join(source, 'brain', name), path.join(brain, name));
    this.write({ version });
  }

  backupFolder(version: string) {
    return path.join(this.folders.backups, version);
  }

  private write(saved: SavedVersion) {
    writeWhole(this.folders.versionFile, JSON.stringify(saved));
  }
}

/** Negative when `a` is older than `b`. */
export function compareVersions(a: string, b: string): number {
  const [coreA, preA] = split(a);
  const [coreB, preB] = split(b);
  const core = coreA.localeCompare(coreB, 'en', { numeric: true });
  if (core || preA === preB) return core;
  // 1.2.0-beta.1 comes before 1.2.0.
  if (!preA || !preB) return preA ? -1 : 1;
  return preA.localeCompare(preB, 'en', { numeric: true });
}

function split(version: string): [string, string] {
  const [core, ...pre] = version.split('+')[0].split('-');
  return [core, pre.join('-')];
}

function brainDatabases(folder: string): string[] {
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .filter((name) => /\.sqlite3(-wal|-shm)?$/.test(name))
    .map((name) => path.join(folder, name));
}

function folderSize(folder: string): number {
  return fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .reduce(
      (sum, entry) =>
        sum + fs.statSync(path.join(entry.parentPath, entry.name)).size,
      0
    );
}

function copy(from: string, to: string) {
  return fs.promises.cp(from, to, {
    recursive: true,
    force: true,
    mode: fs.constants.COPYFILE_FICLONE,
    preserveTimestamps: true,
  });
}
