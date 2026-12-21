// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { usePagedList, type FetchedPage } from './pagedList';

/** A Brain list, newest first; the cursor is the id of the last row read. */
function brain(count: number) {
  const rows = Array.from({ length: count }, (_, i) => `r${i}`);
  const gates: Array<() => void> = [];
  const fetchPage = async (
    after: string | null,
    limit: number
  ): Promise<FetchedPage<string>> => {
    if (brainState.gated) await new Promise<void>((go) => gates.push(go));
    const start = after === null ? 0 : rows.indexOf(after) + 1;
    const items = rows.slice(start, start + limit);
    const end = start + items.length;
    return {
      items,
      total: rows.length,
      next_after: end < rows.length ? rows[end - 1] : null,
    };
  };
  const brainState = { gated: false };
  return {
    rows,
    fetchPage,
    gate: () => {
      brainState.gated = true;
    },
    open: () => {
      brainState.gated = false;
      gates.splice(0).forEach((go) => go());
    },
  };
}

function useList(fetchPage: ReturnType<typeof brain>['fetchPage']) {
  return usePagedList<string>({
    key: 'list',
    fetchPage,
    maxLimit: 1000,
    keyOf: (row) => row,
    pollMs: () => 60_000,
  });
}

describe('usePagedList', () => {
  it('keeps a Show more page when a refresh starts while it loads', async () => {
    const server = brain(300);
    const { result } = renderHook(() => useList(server.fetchPage));
    await waitFor(() => expect(result.current.items).toHaveLength(100));

    server.gate();
    let more!: Promise<void>;
    let refreshed!: Promise<void>;
    act(() => {
      more = result.current.showMore();
      refreshed = result.current.refresh();
    });
    await act(async () => {
      server.open();
      await more;
      await refreshed;
    });
    expect(result.current.items).toHaveLength(200);
    expect(result.current.items[199]).toBe('r199');
  });

  it('keeps every loaded row past 1,000 when a record arrives at the top', async () => {
    const server = brain(1200);
    const { result } = renderHook(() => useList(server.fetchPage));
    await waitFor(() => expect(result.current.items).toHaveLength(100));
    for (let shown = 100; shown < 1200; shown += 100) {
      await act(() => result.current.showMore());
    }
    expect(result.current.items).toHaveLength(1200);

    server.rows.unshift('new');
    await act(() => result.current.refresh());
    expect(result.current.items).toHaveLength(1201);
    expect(result.current.items[0]).toBe('new');
    expect(new Set(result.current.items).size).toBe(1201);
    expect(result.current.items).toContain('r999');
    expect(result.current.total).toBe(1201);
  });

  it('drops a row deleted elsewhere on refresh', async () => {
    const server = brain(150);
    const { result } = renderHook(() => useList(server.fetchPage));
    await waitFor(() => expect(result.current.items).toHaveLength(100));
    await act(() => result.current.showMore());
    server.rows.splice(5, 1);
    await act(() => result.current.refresh());
    expect(result.current.items).toHaveLength(149);
    expect(result.current.items).not.toContain('r5');
  });

  it('drops every row past the end when most of the list is deleted', async () => {
    const server = brain(150);
    const { result } = renderHook(() => useList(server.fetchPage));
    await waitFor(() => expect(result.current.items).toHaveLength(100));
    server.rows.splice(1);
    await act(() => result.current.refresh());
    expect(result.current.items).toEqual(['r0']);
    expect(result.current.total).toBe(1);
    expect(result.current.moreCount).toBe(0);
  });
});
