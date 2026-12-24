import { app } from 'electron';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const INSTALLED_DATA_FOLDER = '.northgtm-desktop';

/**
 * The folder that holds `.northgtm` and `northgtm`. The installed app has its
 * own, so it never reads or changes a source version's data; from source it's
 * the home folder.
 */
export function dataHome(): string {
  return app.isPackaged
    ? path.join(os.homedir(), INSTALLED_DATA_FOLDER)
    : os.homedir();
}

// Set while modules load: some read userData then, and the single-instance
// lock belongs to this folder, so the source version can be open as well.
if (app.isPackaged) {
  fs.mkdirSync(dataHome(), { recursive: true });
  // Drafts, sign-ins and the database are for this person only.
  fs.chmodSync(dataHome(), 0o700);
  app.setPath('userData', path.join(dataHome(), 'app'));
}
