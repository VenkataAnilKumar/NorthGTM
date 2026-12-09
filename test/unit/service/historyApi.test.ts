// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchGroupedHistoryProjects } from '@/service/historyApi';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { proxyFetchGetMock } = vi.hoisted(() => ({
  proxyFetchGetMock: vi.fn(),
}));

vi.mock('@/api/http', () => ({
  proxyFetchGet: proxyFetchGetMock,
}));

describe('fetchGroupedHistoryProjects', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('coalesces concurrent requests for the same history scope', async () => {
    let resolveRequest:
      | ((value: { projects: Array<{ project_id: string }> }) => void)
      | undefined;
    proxyFetchGetMock.mockReturnValue(
      new Promise((resolve) => {
        resolveRequest = resolve;
      })
    );

    const first = fetchGroupedHistoryProjects({ spaceId: 'space_one' });
    const second = fetchGroupedHistoryProjects({ spaceId: 'space_one' });

    expect(proxyFetchGetMock).toHaveBeenCalledTimes(1);
    resolveRequest?.({ projects: [{ project_id: 'project_one' }] });

    await expect(first).resolves.toEqual([{ project_id: 'project_one' }]);
    await expect(second).resolves.toEqual([{ project_id: 'project_one' }]);
  });
});
