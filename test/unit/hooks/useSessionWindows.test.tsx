// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const channel = vi.hoisted(() => ({ post: vi.fn() }));
const space = vi.hoisted(() => {
  type State = { projectIdIndex: Record<string, string> };
  let state: State = { projectIdIndex: {} };
  const listeners = new Set<(next: State, previous: State) => void>();
  return {
    setIndex(projectIdIndex: Record<string, string>) {
      const previous = state;
      state = { projectIdIndex };
      listeners.forEach((listener) => listener(state, previous));
    },
    store: {
      getState: () => state,
      subscribe: (listener: (next: State, previous: State) => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  };
});

vi.mock('@/lib/sessionWindows', () => ({
  listOpenSessionWindows: vi.fn().mockResolvedValue(null),
  onSessionWindowMessage: vi.fn(() => () => undefined),
  postSessionWindowMessage: channel.post,
}));
vi.mock('@/store/spaceStore', () => ({ useSpaceStore: space.store }));
vi.mock('@/store/projectRuntimeStore', () => ({
  useProjectRuntimeStore: { getState: () => ({ activeProjectId: null }) },
}));
// The hook watches the account; the real auth store would hydrate the
// mocked Space store on load.
vi.mock('@/store/authStore', () => {
  const account = { token: 't', user_id: 1, email: 'a@x' };
  return {
    useAuthStore: {
      getState: () => account,
      subscribe: () => () => undefined,
    },
    getAuthStore: () => account,
  };
});
vi.mock('@/service/orchestration/projectRuntimeHydration', () => ({
  ensureProjectRuntimeLoaded: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/store/sessionControlsStore', () => ({
  useSessionControlsStore: { getState: () => ({}) },
}));

import {
  DELETE_CONFIRM_DELAY_MS,
  useMainWindowSessionWindows,
} from '@/hooks/useSessionWindows';
import { useSessionSplitViewStore } from '@/store/sessionSplitViewStore';
import { useSessionWindowsStore } from '@/store/sessionWindowsStore';

const panes = () => useSessionSplitViewStore.getState().panesBySpaceId.one;

describe('main window Session deletion', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    channel.post.mockClear();
    space.setIndex({ a: 'one', b: 'one' });
    useSessionSplitViewStore.setState({ panesBySpaceId: { one: ['a', 'b'] } });
    useSessionWindowsStore.setState({ openProjectIds: ['b'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps a pane whose Session is recreated while its history reloads', () => {
    renderHook(() => useMainWindowSessionWindows());
    // loadProjectFromHistory: removeProject(id) then createProject(id).
    act(() => space.setIndex({ a: 'one' }));
    act(() => space.setIndex({ a: 'one', b: 'one' }));
    act(() => vi.advanceTimersByTime(DELETE_CONFIRM_DELAY_MS));
    expect(panes()).toEqual(['a', 'b']);
    expect(channel.post).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'close-window' })
    );
  });

  it('drops a deleted Session from the split and closes its window', () => {
    renderHook(() => useMainWindowSessionWindows());
    act(() => space.setIndex({ a: 'one' }));
    expect(panes()).toEqual(['a', 'b']);
    act(() => vi.advanceTimersByTime(DELETE_CONFIRM_DELAY_MS));
    expect(panes()).toBeUndefined();
    expect(channel.post).toHaveBeenCalledWith({
      type: 'close-window',
      spaceId: 'one',
      projectId: 'b',
    });
  });
});
