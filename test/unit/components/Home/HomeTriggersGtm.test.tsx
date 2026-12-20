// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import Triggers from '@/components/Home/Triggers';
import { useSpaceStore } from '@/store/spaceStore';
import type { Space, Trigger } from '@/types';
import { TriggerStatus, TriggerType } from '@/types';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ openTrigger: vi.fn() }));

vi.mock('@/components/Home/context', () => ({
  useHomeHub: () => ({
    viewMode: 'list',
    searchQuery: '',
    sortBy: 'created',
    sortDirection: 'desc',
    triggers: [],
    triggersLoading: false,
    reloadTriggers: vi.fn(),
  }),
}));
vi.mock('@/components/Home/hooks/useHomeHubNavigation', () => ({
  useHomeHubNavigation: () => ({ openTrigger: mocks.openTrigger }),
}));
vi.mock('@/components/Home/hooks/useSpaceLabel', () => ({
  useSpaceLabel: () => 'Ops',
}));

function trigger(id: number, name: string, gtm?: object): Trigger {
  return {
    id,
    name,
    space_id: 'space-ops',
    trigger_type: TriggerType.Schedule,
    status: TriggerStatus.Active,
    created_at: '2026-12-18T10:00:00Z',
    config: gtm ? { gtm } : {},
  } as unknown as Trigger;
}

const TRIGGERS = [
  trigger(1, 'Weekly campaign', {
    kind: 'campaign_run',
    campaign_id: 'c-1',
  }),
  trigger(2, 'Monday digest', { kind: 'hubspot_digest' }),
  trigger(3, 'Session check'),
];

function setSpace(space: Partial<Space>) {
  useSpaceStore.setState({
    spaces: {
      'space-ops': { id: 'space-ops', status: 'active', ...space } as Space,
    },
  });
}

function rowOf(name: string) {
  return screen.getByText(name).closest('[role="row"]') as HTMLElement;
}

function renderList() {
  render(<Triggers triggersOverride={TRIGGERS} presentation="space-detail" />);
}

beforeEach(() => {
  vi.clearAllMocks();
  setSpace({});
});

describe('Space page Automations list', () => {
  it('names a GTM schedule by what it runs', () => {
    renderList();

    expect(screen.getByText('Campaign run')).toBeVisible();
    expect(screen.getByText('Pipeline digest from HubSpot')).toBeVisible();
    expect(screen.getByText('Schedule')).toBeVisible();
  });

  it('gives a GTM row its actions in an active Space', () => {
    renderList();

    fireEvent.contextMenu(rowOf('Weekly campaign'));

    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();
  });

  it.each([
    ['archived', { status: 'archived' } as Partial<Space>],
    ['legacy', { sourceType: 'legacy' } as Partial<Space>],
  ])(
    'leaves GTM rows in a %s Space without actions; they still open',
    (_, space) => {
      setSpace(space);
      renderList();

      fireEvent.contextMenu(rowOf('Weekly campaign'));
      expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
      // The Session automation keeps its actions.
      fireEvent.contextMenu(rowOf('Session check'));
      expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeVisible();

      fireEvent.click(screen.getByText('Weekly campaign'));
      expect(mocks.openTrigger).toHaveBeenCalledWith(TRIGGERS[0]);
    }
  );
});
