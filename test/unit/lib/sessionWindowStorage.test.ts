// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
// Same module order as the app entry: i18n before the stores. The policy
// module loads the stores, so it is imported inside the test, after i18n.
import '../../../src/i18n';

type PersistApi = {
  persist: {
    getOptions: () => {
      name?: string;
      storage?: { setItem: (name: string, value: unknown) => unknown };
    };
  };
};

const storeDir = path.resolve(process.cwd(), 'src/store');

describe('Session window storage policy', () => {
  it('makes every persisted store read-only, including ones added later', async () => {
    const { applySessionWindowStoragePolicy } =
      await import('@/service/orchestration/sessionWindowStorage');
    applySessionWindowStoragePolicy({ spaceId: 'space', projectId: 'p' });

    // Every store module, loaded the way Vite resolves them in the app.
    const storeModules = import.meta.glob<Record<string, unknown>>(
      '../../../src/store/*.ts'
    );
    const persisted: string[] = [];
    for (const [modulePath, load] of Object.entries(storeModules)) {
      const file = path.basename(modulePath);
      if (
        !fs.readFileSync(path.join(storeDir, file), 'utf8').includes('persist(')
      )
        continue;
      const module = await load();
      for (const [exportName, value] of Object.entries(module)) {
        const api = value as Partial<PersistApi> | null;
        if (typeof value !== 'function' || !api?.persist?.getOptions) continue;
        const { name, storage } = api.persist.getOptions();
        persisted.push(`${file}:${exportName}`);
        const probe = `session-window-probe:${name}`;
        storage?.setItem(probe, { state: {}, version: 0 });
        expect(localStorage.getItem(probe), `${file} ${exportName}`).toBeNull();
      }
    }
    // Guard the scan itself: it must have found the stores it protects.
    expect(persisted.length).toBeGreaterThanOrEqual(8);
  });
});
