// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { fetchGet } from '@/api/http';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sampleImportedAccount, sampleRun } from './mocks/fixtures';
import { useAccountRuns, useImportedAccount } from './runPages';
import { IDLE_POLL_INTERVAL_MS } from './runsPoll';

vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  fetchGet: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(fetchGet).mockReset();
});

describe('useAccountRuns', () => {
  it("reads the account's runs in the Space, 100 at a time", async () => {
    const runs = Array.from({ length: 100 }, (_, i) =>
      sampleRun({ id: `run-${i}` })
    );
    vi.mocked(fetchGet).mockResolvedValue({
      runs,
      total: 130,
      next_after: 'cursor',
    });
    const { result } = renderHook(() =>
      useAccountRuns('space-1', 'acme.example')
    );
    await waitFor(() => expect(result.current.runs).toEqual(runs));
    expect(result.current.moreCount).toBe(30);
    expect(fetchGet).toHaveBeenCalledTimes(1);
    expect(fetchGet).toHaveBeenCalledWith('/gtm/playbook-runs/page', {
      space_id: 'space-1',
      limit: 100,
      account_domain: 'acme.example',
    });
  });

  it('reads every Space with none, and nothing without a domain', async () => {
    vi.mocked(fetchGet).mockResolvedValue({
      runs: [],
      total: 0,
      next_after: null,
    });
    renderHook(() => useAccountRuns(null, ''));
    expect(fetchGet).not.toHaveBeenCalled();
    renderHook(() => useAccountRuns(null, 'acme.example'));
    await waitFor(() =>
      expect(fetchGet).toHaveBeenCalledWith('/gtm/playbook-runs/page', {
        limit: 100,
        account_domain: 'acme.example',
      })
    );
  });
});

describe('useImportedAccount', () => {
  it('returns the newest import of the domain, and reads again for another', async () => {
    const older = sampleImportedAccount({
      id: 'a1',
      created_at: '2026-12-01T00:00:00Z',
    });
    const newer = sampleImportedAccount({
      id: 'a2',
      created_at: '2026-12-02T00:00:00Z',
    });
    vi.mocked(fetchGet).mockResolvedValue([older, newer]);
    const { result, rerender } = renderHook(
      ({ domain }) => useImportedAccount('space-1', domain),
      { initialProps: { domain: 'acme.example' } }
    );
    await waitFor(() => expect(result.current?.id).toBe('a2'));
    expect(fetchGet).toHaveBeenCalledWith('/gtm/accounts', {
      space_id: 'space-1',
      domain: 'acme.example',
    });

    vi.mocked(fetchGet).mockResolvedValue([]);
    rerender({ domain: 'beta.example' });
    expect(result.current).toBeNull();
    await waitFor(() =>
      expect(fetchGet).toHaveBeenLastCalledWith('/gtm/accounts', {
        space_id: 'space-1',
        domain: 'beta.example',
      })
    );
  });

  it('reads again on the next poll after a failed read', async () => {
    vi.useFakeTimers();
    vi.mocked(fetchGet).mockRejectedValueOnce(new Error('Brain restarting'));
    const { result } = renderHook(() =>
      useImportedAccount('space-1', 'acme.example')
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current).toBeNull();
    vi.mocked(fetchGet).mockResolvedValue([
      sampleImportedAccount({ id: 'a1' }),
    ]);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(IDLE_POLL_INTERVAL_MS);
    });
    expect(result.current?.id).toBe('a1');
    vi.useRealTimers();
  });
});
