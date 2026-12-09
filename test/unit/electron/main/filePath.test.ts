// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { normalizeLegacySandboxPath } from '../../../../electron/main/utils/filePath';

describe('normalizeLegacySandboxPath', () => {
  it('removes sandbox schemes from absolute local paths', () => {
    expect(
      normalizeLegacySandboxPath(
        'sandbox:/Users/test/project/simple_greeting.py',
        'darwin'
      )
    ).toBe('/Users/test/project/simple_greeting.py');
    expect(
      normalizeLegacySandboxPath(
        'sandbox:C:\\Users\\test\\project\\report.csv',
        'win32'
      )
    ).toBe('C:\\Users\\test\\project\\report.csv');
  });

  it('repairs x-prefixed POSIX paths on non-Windows platforms', () => {
    expect(
      normalizeLegacySandboxPath('x:/Users/test/report.csv', 'darwin')
    ).toBe('/Users/test/report.csv');
    expect(
      normalizeLegacySandboxPath('x:\\home\\test\\report.csv', 'linux')
    ).toBe('/home/test/report.csv');
  });

  it('preserves valid Windows drive paths on Windows', () => {
    expect(
      normalizeLegacySandboxPath('X:/Users/test/report.csv', 'win32')
    ).toBe('X:/Users/test/report.csv');
  });

  it('does not change other local paths or remote URLs', () => {
    expect(normalizeLegacySandboxPath('/Users/test/report.csv', 'darwin')).toBe(
      '/Users/test/report.csv'
    );
    expect(
      normalizeLegacySandboxPath('https://example.com/report.csv', 'darwin')
    ).toBe('https://example.com/report.csv');
    expect(
      normalizeLegacySandboxPath('sandbox:relative/report.csv', 'darwin')
    ).toBe('sandbox:relative/report.csv');
  });
});
