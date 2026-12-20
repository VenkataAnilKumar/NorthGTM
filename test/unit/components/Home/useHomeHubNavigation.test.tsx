// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useHomeHubNavigation } from '@/components/Home/hooks/useHomeHubNavigation';
import { usePageTabStore } from '@/store/pageTabStore';
import { useSpaceStore } from '@/store/spaceStore';
import { TriggerStatus, TriggerType, type Trigger } from '@/types';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const navigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => navigate,
  useLocation: () => ({
    pathname: '/home',
    search: '?section=spaces&spaceId=space-ops',
    state: null,
  }),
}));

const trigger = (config: Trigger['config'], project_id: string | null) =>
  ({
    id: 8,
    user_id: '7',
    space_id: 'space-ops',
    project_id,
    name: 'Weekly digest',
    description: '',
    trigger_type: TriggerType.Schedule,
    status: TriggerStatus.Active,
    execution_count: 0,
    config,
    created_at: '2026-12-14T10:00:00Z',
  }) as unknown as Trigger;

describe('useHomeHubNavigation.openTrigger', () => {
  beforeEach(() => {
    navigate.mockReset();
  });

  it('opens a GTM schedule on its GTM page with its dialog', async () => {
    const setActiveSpace = vi.spyOn(useSpaceStore.getState(), 'setActiveSpace');
    const setTab = vi.spyOn(
      usePageTabStore.getState(),
      'setActiveWorkspaceTab'
    );
    const { result } = renderHook(() => useHomeHubNavigation());

    await act(() =>
      result.current.openTrigger(
        trigger({ gtm: { kind: 'hubspot_digest' } }, null)
      )
    );

    expect(setActiveSpace).toHaveBeenCalledWith('space-ops');
    expect(navigate).toHaveBeenCalledWith('/gtm?view=deals&schedule=8', {
      state: { from: '/home?section=spaces&spaceId=space-ops' },
    });
    expect(setTab).not.toHaveBeenCalled();
  });

  it('still opens a Session automation in the workspace', async () => {
    const setTab = vi.spyOn(
      usePageTabStore.getState(),
      'setActiveWorkspaceTab'
    );
    const { result } = renderHook(() => useHomeHubNavigation());

    await act(() => result.current.openTrigger(trigger({}, 'project-1')));

    expect(setTab).toHaveBeenCalledWith('triggers');
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
