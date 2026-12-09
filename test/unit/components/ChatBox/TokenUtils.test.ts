// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { formatSplittingElapsed } from '@/components/ChatBox/MessageItem/TokenUtils';
import { describe, expect, it } from 'vitest';

describe('formatSplittingElapsed', () => {
  it('formats seconds and minutes below one hour', () => {
    expect(formatSplittingElapsed(59_999)).toBe('59s');
    expect(formatSplittingElapsed(60_000)).toBe('1m 00s');
    expect(formatSplittingElapsed(3_599_999)).toBe('59m 59s');
  });

  it('rolls minutes into hours at 60 minutes', () => {
    expect(formatSplittingElapsed(3_600_000)).toBe('1h 00m 00s');
    expect(formatSplittingElapsed(3_665_000)).toBe('1h 01m 05s');
  });
});
