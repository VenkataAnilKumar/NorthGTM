// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve('src/style/index.css'), 'utf8');

describe('typefaces by language', () => {
  it('names each language in its own :lang(), as Chromium drops a list', () => {
    expect(css).not.toMatch(/:lang\([^)]*,/);
    for (const language of ['ru', 'ar', 'ja', 'ko', 'zh']) {
      expect(css).toContain(`:lang(${language})`);
    }
  });
});
