// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  useHomeVisitStore,
  useHomeVisitTracking,
} from '@/components/Home/homeVisit';
import { useSpaceStore, type Space } from '@/store/spaceStore';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

const space = (id: string, updatedAt = 1): Space =>
  ({ id, name: id, status: 'active', createdAt: 1, updatedAt }) as Space;

describe('useHomeVisitTracking', () => {
  beforeEach(() => {
    useSpaceStore.setState({ spaces: {}, projectsBySpaceId: {} });
    useHomeVisitStore.setState({
      visit: 0,
      activity: { spaces: {}, sessions: {} },
    });
  });

  it('sorts the first Spaces to arrive, without starting another visit', () => {
    renderHook(() => useHomeVisitTracking(true));
    expect(useHomeVisitStore.getState().visit).toBe(1);

    act(() => useSpaceStore.setState({ spaces: { a: space('a') } }));

    expect(useHomeVisitStore.getState().activity.spaces).toHaveProperty('a');
    expect(useHomeVisitStore.getState().visit).toBe(1);
  });

  it('then leaves the order alone for the rest of the visit', () => {
    renderHook(() => useHomeVisitTracking(true));
    act(() => useSpaceStore.setState({ spaces: { a: space('a', 1) } }));
    const sorted = useHomeVisitStore.getState().activity;

    act(() =>
      useSpaceStore.setState({
        spaces: { a: space('a', 99), b: space('b', 99) },
      })
    );

    expect(useHomeVisitStore.getState().activity).toBe(sorted);
  });

  it('waits for nothing when Spaces are already here', () => {
    useSpaceStore.setState({ spaces: { a: space('a') } });
    renderHook(() => useHomeVisitTracking(true));
    const sorted = useHomeVisitStore.getState().activity;
    expect(sorted.spaces).toHaveProperty('a');

    act(() =>
      useSpaceStore.setState({ spaces: { a: space('a'), b: space('b') } })
    );

    expect(useHomeVisitStore.getState().activity).toBe(sorted);
  });

  it('stops waiting when Home is left', () => {
    const { rerender } = renderHook(
      ({ selected }) => useHomeVisitTracking(selected),
      { initialProps: { selected: true } }
    );
    rerender({ selected: false });

    act(() => useSpaceStore.setState({ spaces: { a: space('a') } }));

    expect(useHomeVisitStore.getState().activity.spaces).toEqual({});
  });
});
