// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { dependencies } from '../../../package.json';
import { MAIN_PROCESS_PACKAGES } from '../../../scripts/installer/app-packages.mjs';

it('ships every package that electron/ loads, and no other', () => {
  const root = path.resolve(__dirname, '../../../electron');
  const loaded = new Set(
    readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.(ts|js|mjs)$/.test(file))
      .flatMap((file) =>
        [
          ...readFileSync(path.join(root, file), 'utf8').matchAll(
            /['"]((?:@[^/'"]+\/)?[a-z][^/'"\n]*)(?:\/[^'"\n]*)?['"]/g
          ),
        ].map((match) => match[1])
      )
      .filter((name) => name in dependencies)
  );
  expect([...loaded].sort()).toEqual(MAIN_PROCESS_PACKAGES);
});
