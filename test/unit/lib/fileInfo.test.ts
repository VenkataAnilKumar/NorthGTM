// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fileInfoFromPath } from '@/lib/fileInfo';
import { describe, expect, it } from 'vitest';

describe('fileInfoFromPath', () => {
  it('turns sandbox file links into local file paths', () => {
    expect(
      fileInfoFromPath('sandbox:/Users/test/project/simple_greeting.py')
    ).toEqual({
      name: 'simple_greeting.py',
      path: '/Users/test/project/simple_greeting.py',
      type: 'py',
      isRemote: false,
    });
  });

  it('preserves remote URLs', () => {
    expect(fileInfoFromPath('https://example.com/report.csv')).toMatchObject({
      path: 'https://example.com/report.csv',
      type: 'csv',
      isRemote: true,
    });
  });
});
