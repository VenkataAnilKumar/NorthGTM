// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSessionControlsStore } from '@/store/sessionControlsStore';
import { beforeEach, describe, expect, it } from 'vitest';

const store = () => useSessionControlsStore.getState();
const STORAGE_KEY = 'northgtm-unread-sessions';

describe('Session unread state', () => {
  beforeEach(() => {
    localStorage.removeItem(STORAGE_KEY);
    useSessionControlsStore.setState({ unreadProjectIds: [] });
  });

  it('saves marks across restarts', () => {
    store().setSessionUnread('session-1', true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      'session-1',
    ]);

    store().setSessionUnread('session-1', false);
    expect(store().unreadProjectIds).toEqual([]);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([]);
  });

  it('records a Session once', () => {
    store().setSessionUnread('session-1', true);
    store().setSessionUnread('session-1', true);
    expect(store().unreadProjectIds).toEqual(['session-1']);
  });
});
