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

const http = vi.hoisted(() => ({ fetchGet: vi.fn() }));
vi.mock('@/api/http', () => http);

import { GtmApiError } from './api';
import { getSpaceUsage, useSpaceUsages, type SpaceUsage } from './usage';

function usage(overrides: Partial<SpaceUsage> = {}): SpaceUsage {
  return {
    space_id: 'space_a',
    accounts: 2,
    runs: { running: 1, completed: 3, failed: 1, cancelled: 0, total: 5 },
    drafts: { pending: 1, approved: 1, rejected: 1, total: 3 },
    ...overrides,
  };
}

beforeEach(() => {
  http.fetchGet.mockReset();
});

describe('getSpaceUsage', () => {
  it('reads one Space with its id encoded', async () => {
    http.fetchGet.mockResolvedValue(usage({ space_id: 'space a' }));
    await expect(getSpaceUsage('space a')).resolves.toMatchObject({
      accounts: 2,
    });
    expect(http.fetchGet).toHaveBeenCalledWith('/gtm/spaces/space%20a/usage');
  });

  it('turns the validation envelope and odd shapes into errors', async () => {
    http.fetchGet.mockResolvedValueOnce({
      code: 100,
      error: [{ loc: ['path', 'space_id'], msg: 'String should match' }],
    });
    await expect(getSpaceUsage('x')).rejects.toMatchObject({
      kind: 'validation',
      message: 'space_id: String should match',
    });
    http.fetchGet.mockResolvedValueOnce([]);
    await expect(getSpaceUsage('x')).rejects.toBeInstanceOf(GtmApiError);
    http.fetchGet.mockRejectedValueOnce(new Error('Brain offline'));
    await expect(getSpaceUsage('x')).rejects.toMatchObject({
      kind: 'request',
      message: 'Brain offline',
    });
  });
});

describe('useSpaceUsages', () => {
  it('reads every Space and keeps failures apart', async () => {
    http.fetchGet.mockImplementation(async (path: string) => {
      if (path.includes('space_b')) throw new Error('Brain offline');
      return usage();
    });
    const { result } = renderHook(() => useSpaceUsages(['space_a', 'space_b']));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.bySpace.space_a.accounts).toBe(2);
    expect(result.current.bySpace.space_b).toBeUndefined();
    expect(result.current.errors.space_b).toBe('Brain offline');
  });

  it('fetches nothing without Spaces or when disabled', async () => {
    const { result } = renderHook(() => useSpaceUsages(['space_a'], false));
    await waitFor(() => expect(result.current.loading).toBe(false));
    renderHook(() => useSpaceUsages([]));
    expect(http.fetchGet).not.toHaveBeenCalled();
  });
});
