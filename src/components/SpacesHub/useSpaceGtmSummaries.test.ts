// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { summaryFromUsage, useSpaceGtmSummaries } from './useSpaceGtmSummaries';

const http = vi.hoisted(() => ({ fetchGet: vi.fn() }));
vi.mock('@/api/http', () => http);
const platform = vi.hoisted(() => ({ desktop: true }));
vi.mock('@/client/platform', () => ({ isDesktop: () => platform.desktop }));

const USAGE = {
  space_id: 'space_a',
  accounts: 4,
  runs: { running: 0, completed: 5, failed: 0, cancelled: 0, total: 5 },
  drafts: { pending: 2, approved: 3, rejected: 0, total: 5 },
};

beforeEach(() => {
  http.fetchGet.mockReset();
  platform.desktop = true;
});

describe('All Spaces GTM summaries', () => {
  it('reads accounts and pending drafts from the usage reply', () => {
    expect(summaryFromUsage(USAGE)).toEqual({ accounts: 4, pendingDrafts: 2 });
    expect(summaryFromUsage({ code: 100, error: [] })).toBeNull();
    expect(summaryFromUsage(null)).toBeNull();
  });

  it('leaves out a Space whose counts cannot be read', async () => {
    http.fetchGet.mockImplementation(async (path: string) => {
      if (path.includes('space_b')) throw new Error('offline');
      return USAGE;
    });
    const { result } = renderHook(() =>
      useSpaceGtmSummaries(['space_a', 'space_b'])
    );
    await waitFor(() =>
      expect(result.current).toEqual({
        space_a: { accounts: 4, pendingDrafts: 2 },
      })
    );
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/spaces/space_a/usage');
  });

  it('asks nothing in the web build, which has no local Brain', async () => {
    platform.desktop = false;
    const { result } = renderHook(() => useSpaceGtmSummaries(['space_a']));
    await waitFor(() => expect(result.current).toEqual({}));
    expect(http.fetchGet).not.toHaveBeenCalled();
  });
});
