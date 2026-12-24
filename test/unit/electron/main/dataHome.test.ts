import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';

const app = vi.hoisted(() => ({ isPackaged: false, setPath: vi.fn() }));
vi.mock('electron', () => ({ app }));

describe('dataHome', () => {
  beforeEach(() => {
    vi.resetModules();
    app.setPath.mockClear();
  });

  it('is the home folder when the app runs from source', async () => {
    app.isPackaged = false;
    const { dataHome } =
      await import('../../../../electron/main/utils/dataHome');
    expect(dataHome()).toBe(os.homedir());
    expect(app.setPath).not.toHaveBeenCalled();
  });

  it("is the installed app's own folder, with Electron's data inside", async () => {
    app.isPackaged = true;
    const home = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'home-')));
    onTestFinished(() => rmSync(home, { recursive: true }));
    vi.spyOn(os, 'homedir').mockReturnValue(home);
    const { dataHome } =
      await import('../../../../electron/main/utils/dataHome');
    const folder = path.join(home, '.northgtm-desktop');
    expect(dataHome()).toBe(folder);
    expect(app.setPath).toHaveBeenCalledWith(
      'userData',
      path.join(folder, 'app')
    );
    if (process.platform !== 'win32')
      expect(statSync(folder).mode & 0o777).toBe(0o700);
    vi.mocked(os.homedir).mockRestore();
  });

  it('is the only way the main process names the data folders', () => {
    const root = path.resolve(__dirname, '../../../../electron/main');
    const files = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const file = path.join(dir, name);
        if (statSync(file).isDirectory()) return files(file);
        return file.endsWith('.ts') ? [file] : [];
      });
    const offenders = files(root).filter((file) =>
      /(homedir\(\)|getPath\('home'\)),\s*'\.?northgtm'/.test(
        readFileSync(file, 'utf8')
      )
    );
    expect(offenders).toEqual([]);
  });
});
