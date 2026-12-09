// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { formatHubDate } from '@/components/Home/utils';
import { describe, expect, it } from 'vitest';

describe('Space detail date formatting', () => {
  const createdAt = '2026-09-11T12:00:00.000Z';

  it('formats the Created value with the selected app language', () => {
    expect(formatHubDate(createdAt, 'en-US')).toBe('Sep 11, 2026');
    expect(formatHubDate(createdAt, 'zh-Hans')).toBe('2026年9月11日');
  });

  it.each([null, undefined, '', 'not-a-date'])(
    'returns an empty value for %s',
    (value) => {
      expect(formatHubDate(value, 'en-US')).toBe('');
    }
  );
});
