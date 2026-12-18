// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { TriggerListItem } from '@/components/Trigger/TriggerListItem';
import {
  TriggerStatus,
  TriggerType,
  type GtmScheduleSpec,
  type Trigger,
} from '@/types';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

const CAMPAIGN_RUN: GtmScheduleSpec = {
  kind: 'campaign_run',
  campaign_id: 'camp-1',
  run: {
    playbook_id: 'account-outreach',
    persona: 'VP Sales',
    angle: '',
    title_words: 'Sales',
    seniority: 'director',
    scope: 'without_draft',
  },
};

function gtmSchedule(
  gtm: GtmScheduleSpec,
  overrides: Partial<Trigger> = {}
): Trigger {
  return {
    id: 7,
    user_id: '1',
    name: 'Weekly outreach',
    trigger_type: TriggerType.Schedule,
    status: TriggerStatus.Active,
    is_single_execution: false,
    custom_cron_expression: '0 9 * * 1',
    project_id: null,
    space_id: 'space-1',
    config: { timezone: 'UTC', max_failure_count: 3, gtm },
    ...overrides,
  };
}

function Where() {
  const location = useLocation();
  return (
    <output data-testid="where">{`${location.pathname}${location.search}`}</output>
  );
}

function item(trigger: Trigger, readOnly = false) {
  const handlers = {
    onRunNow: vi.fn(),
    onSelect: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onToggleActive: vi.fn(),
  };
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="*"
          element={
            <>
              <TriggerListItem
                trigger={trigger}
                isSelected={false}
                readOnly={readOnly}
                {...handlers}
              />
              <Where />
            </>
          }
        />
      </Routes>
    </MemoryRouter>
  );
  return handlers;
}

describe('GTM schedules in the automations list', () => {
  it('labels a campaign run and opens its campaign page when selected', async () => {
    const handlers = item(gtmSchedule(CAMPAIGN_RUN));
    expect(screen.getByText('Campaign run')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /^Weekly outreach/ })
    );
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/gtm?view=campaigns&campaign=camp-1'
    );
    expect(handlers.onSelect).not.toHaveBeenCalled();
  });

  it('has no Run now, and Edit opens the schedule on Deals', async () => {
    const handlers = item(gtmSchedule({ kind: 'hubspot_digest' }));
    expect(
      screen.getByText('Pipeline digest from HubSpot')
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Weekly outreach' })
    );
    expect(
      screen.getAllByRole('menuitem').map((menuItem) => menuItem.textContent)
    ).toEqual(['Pause', 'Edit', 'Delete']);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/gtm?view=deals&schedule=7'
    );
    expect(handlers.onEdit).not.toHaveBeenCalled();
  });

  it('uses the GTM failure wording', () => {
    item(gtmSchedule(CAMPAIGN_RUN, { consecutive_failures: 2 }));
    expect(screen.getByText('2 of 3 failures in a row')).toBeInTheDocument();
  });

  it('says a GTM schedule turned off after 3 failures', () => {
    item(
      gtmSchedule(CAMPAIGN_RUN, {
        status: TriggerStatus.Inactive,
        auto_disabled_at: '2026-12-18T09:00:00Z',
      })
    );
    expect(screen.getByText('Turned off after 3 failures')).toBeInTheDocument();
  });

  it('has no menu in a read-only Space, and still opens the page', async () => {
    item(gtmSchedule(CAMPAIGN_RUN), true);
    expect(
      screen.queryByRole('button', { name: 'More actions for Weekly outreach' })
    ).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: /^Weekly outreach/ })
    );
    expect(screen.getByTestId('where')).toHaveTextContent(
      '/gtm?view=campaigns&campaign=camp-1'
    );
  });

  it('keeps a Session automation’s menu in a read-only Space', async () => {
    item(
      {
        ...gtmSchedule(CAMPAIGN_RUN),
        project_id: 'project-1',
        config: { timezone: 'UTC' },
      },
      true
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Weekly outreach' })
    );
    expect(
      screen.getAllByRole('menuitem').map((menuItem) => menuItem.textContent)
    ).toEqual(['Run now', 'Pause', 'Edit', 'Delete']);
  });
});
