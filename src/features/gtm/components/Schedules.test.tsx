// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import {
  ExecutionStatus,
  ExecutionType,
  TriggerStatus,
  TriggerType,
  type GtmScheduleSpec,
  type Trigger,
  type TriggerExecution,
} from '@/types';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Campaign, ScheduleFiring } from '../types';

// Radix Select reads these; jsdom doesn't have them.
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.releasePointerCapture ??= () => undefined;
Element.prototype.scrollIntoView ??= () => undefined;

const triggerApi = vi.hoisted(() => ({
  proxyCreateTrigger: vi.fn(),
  proxyUpdateTrigger: vi.fn(),
  proxyDeleteTrigger: vi.fn(),
  proxyActivateTrigger: vi.fn(),
  proxyDeactivateTrigger: vi.fn(),
  proxyFetchExecutions: vi.fn(),
}));
vi.mock('@/service/triggerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/service/triggerApi')>()),
  ...triggerApi,
}));

const api = vi.hoisted(() => ({
  previewCampaignRun: vi.fn(),
  getScheduleFiring: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  ...api,
}));

const model = vi.hoisted(() => ({
  state: {
    loading: false,
    error: false,
    provider: { id: 1 } as { id: number } | null,
    invalidOnly: false,
    label: 'OpenAI · gpt-test',
    refresh: async () => undefined,
  },
}));
vi.mock('../onboarding', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../onboarding')>()),
  useGtmModel: () => model.state,
}));
vi.mock('../searchSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../searchSettings')>()),
  useSearchConfigured: () => true,
}));

import ScheduleDialog from './ScheduleDialog';
import SchedulesSection from './SchedulesSection';

const CAMPAIGN_SPEC: GtmScheduleSpec = {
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

const campaign: Campaign = {
  id: 'camp-1',
  space_id: 'space_a',
  name: 'Q1 logistics',
  created_at: '2026-12-16T08:00:00Z',
  updated_at: '2026-12-16T08:00:00Z',
  accounts: 2,
  latest_run: null,
};

function schedule(id: number, overrides: Partial<Trigger> = {}): Trigger {
  return {
    id,
    user_id: '1',
    name: `Schedule ${id}`,
    trigger_type: TriggerType.Schedule,
    status: TriggerStatus.Active,
    is_single_execution: false,
    custom_cron_expression: '0 9 * * 1',
    space_id: 'space_a',
    project_id: null,
    created_at: '2026-12-16T08:00:00Z',
    config: { timezone: 'UTC', max_failure_count: 3, gtm: CAMPAIGN_SPEC },
    ...overrides,
  };
}

function execution(
  status: ExecutionStatus,
  gtm?: Record<string, unknown>
): TriggerExecution {
  return {
    id: 1,
    trigger_id: 1,
    execution_id: 'ex-1',
    execution_type: ExecutionType.Scheduled,
    status,
    attempts: 0,
    max_retries: 0,
    input_data: { scheduled_at: '2026-12-14T09:00:00Z' },
    output_data: gtm
      ? {
          gtm: {
            reason: null,
            params: {},
            campaign_run_id: null,
            queued: null,
            run_id: null,
            review_item_id: null,
            ...gtm,
          },
        }
      : undefined,
  };
}

interface Row {
  trigger: Trigger;
  last: TriggerExecution | null;
  running?: ScheduleFiring | null;
}

function section(rows: Row[], overrides = {}) {
  const props = {
    spaceId: 'space_a' as string | null,
    schedules: {
      rows: rows.map((row) => ({
        trigger: row.trigger,
        spec: row.trigger.config!.gtm as GtmScheduleSpec,
        last: row.last,
        running: row.running ?? null,
      })),
      loading: false,
      error: null,
      refresh: vi.fn(async () => undefined),
    },
    readOnly: false,
    campaign,
    creating: false,
    onCreatingChange: vi.fn(),
    editId: null as string | null,
    onEditHandled: vi.fn(),
    scheduleButton: () => null,
    onAnnounce: vi.fn(),
    onOpenReview: vi.fn(),
    ...overrides,
  };
  render(<SchedulesSection {...props} />);
  return props;
}

const rowOf = (name: string) =>
  screen.getByRole('cell', { name: new RegExp(`^${name}`) }).closest('tr')!;

beforeEach(() => {
  api.getScheduleFiring.mockReset().mockRejectedValue(new Error('offline'));
  for (const mock of Object.values(triggerApi)) mock.mockReset();
  api.previewCampaignRun.mockReset().mockResolvedValue({
    total: 2,
    matched: 2,
    unmatched: 0,
    researched_before: 0,
    without_draft: 2,
    slots: 1,
  });
  model.state = { ...model.state, provider: { id: 1 } };
});

describe('SchedulesSection', () => {
  it('says when there are no schedules', () => {
    section([]);
    expect(
      screen.getByRole('heading', { level: 3, name: 'Schedules' })
    ).toBeInTheDocument();
    expect(screen.getByText('No schedules yet.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows each schedule’s state and last outcome', () => {
    section([
      {
        trigger: schedule(1),
        last: execution(ExecutionStatus.Completed, {
          outcome: 'started',
          campaign_run_id: 'crun_1',
          queued: 4,
        }),
      },
      {
        trigger: schedule(2, { consecutive_failures: 2 }),
        last: execution(ExecutionStatus.Failed, {
          outcome: 'failed',
          reason: 'no_match',
        }),
      },
      {
        trigger: schedule(3, {
          status: TriggerStatus.Inactive,
          auto_disabled_at: '2026-12-15T09:00:00Z',
          consecutive_failures: 3,
        }),
        last: execution(ExecutionStatus.Failed, {
          outcome: 'failed',
          reason: 'campaign_empty',
        }),
      },
      { trigger: schedule(4, { status: TriggerStatus.Inactive }), last: null },
      {
        trigger: schedule(5, {
          is_single_execution: true,
          status: TriggerStatus.Inactive,
          last_executed_at: '2026-12-14T09:00:00Z',
        }),
        last: execution(ExecutionStatus.Missed),
      },
      {
        trigger: schedule(6),
        last: execution(ExecutionStatus.Cancelled, {
          outcome: 'skipped',
          reason: 'campaign_paused',
          params: { campaign: 'Q1 logistics' },
        }),
      },
    ]);

    const started = rowOf('Schedule 1');
    expect(
      within(started).getByText(
        'Account research and outreach draft · Only accounts without a draft from this campaign'
      )
    ).toBeInTheDocument();
    expect(within(started).getByText('Started')).toBeInTheDocument();
    expect(within(started).getByText('4 accounts queued.')).toBeInTheDocument();

    const failing = rowOf('Schedule 2');
    expect(within(failing).getByText('Failed')).toBeInTheDocument();
    expect(
      within(failing).getByText(
        'No account has a matching contact. Try other title words.'
      )
    ).toBeInTheDocument();
    expect(
      within(failing).getByText('2 of 3 failures in a row')
    ).toBeInTheDocument();

    const off = rowOf('Schedule 3');
    expect(
      within(off).getByText('Turned off after 3 failures')
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Schedule 3 turned off after 3 failures in a row. Last: The campaign has no accounts. Fix the cause, then resume it.'
      )
    ).toBeInTheDocument();

    const paused = rowOf('Schedule 4');
    expect(within(paused).getByText(/^Paused · /)).toBeInTheDocument();
    expect(within(paused).getByText('Not run yet')).toBeInTheDocument();

    const done = rowOf('Schedule 5');
    expect(within(done).getByText('Ended')).toBeInTheDocument();
    expect(within(done).getByText('Missed')).toBeInTheDocument();
    expect(
      within(done).getByText(
        /^NorthGTM or this computer wasn't running at .+, so it didn't run\.$/
      )
    ).toBeInTheDocument();

    const skipped = rowOf('Schedule 6');
    expect(within(skipped).getByText('Skipped')).toBeInTheDocument();
    expect(
      within(skipped).getByText('Q1 logistics was paused.')
    ).toBeInTheDocument();
  });

  it('shows a digest’s running step, and Review only for a digest it put there', async () => {
    const digest = { timezone: 'UTC', gtm: { kind: 'hubspot_digest' } };
    const props = section(
      [
        {
          trigger: schedule(1, { config: digest }),
          last: execution(ExecutionStatus.Running),
          running: {
            execution_id: 'ex-1',
            trigger_id: 1,
            schedule_name: 'Schedule 1',
            space_id: 'space_a',
            kind: 'hubspot_digest',
            state: 'running',
            reason: null,
            params: { step: 'digest' },
            campaign_run_id: null,
            queued: null,
            run_id: 'run_1',
            review_item_id: null,
            created_at: '2026-12-14T09:00:00Z',
            ended_at: null,
            reported_at: null,
          },
        },
        {
          trigger: schedule(2, { config: digest }),
          last: execution(ExecutionStatus.Completed, {
            outcome: 'started',
            run_id: 'run_2',
            review_item_id: 'item_2',
          }),
        },
        {
          trigger: schedule(3, { config: digest }),
          last: execution(ExecutionStatus.Completed, { outcome: 'started' }),
        },
      ],
      { campaign: undefined }
    );

    const running = rowOf('Schedule 1');
    expect(within(running).getByText('Running')).toBeInTheDocument();
    expect(within(running).getByText('Digest running…')).toBeInTheDocument();

    const ready = rowOf('Schedule 2');
    expect(within(ready).getByText('Digest in Review.')).toBeInTheDocument();
    await userEvent.click(
      within(ready).getByRole('button', { name: 'Open in Review' })
    );
    expect(props.onOpenReview).toHaveBeenCalled();

    // A person cancelled the load or the digest run: no review item.
    const cancelled = rowOf('Schedule 3');
    expect(within(cancelled).getByText('Started')).toBeInTheDocument();
    expect(within(cancelled).queryByRole('button')).toHaveAccessibleName(
      'More actions for Schedule 3'
    );
    expect(within(cancelled).queryByText('Digest in Review.')).toBeNull();
  });

  it('says when the run a firing linked was deleted (D-11)', async () => {
    api.getScheduleFiring.mockResolvedValue({
      execution_id: 'ex-1',
      run_id: null,
      review_item_id: null,
      run_deleted_at: '2026-12-20T10:00:00Z',
    });
    const digest = { timezone: 'UTC', gtm: { kind: 'hubspot_digest' } };
    section(
      [
        {
          trigger: schedule(1, { config: digest }),
          last: execution(ExecutionStatus.Completed, {
            outcome: 'started',
            run_id: 'run_1',
            review_item_id: 'item_1',
          }),
        },
      ],
      { campaign: undefined }
    );

    const row = rowOf('Schedule 1');
    expect(
      await within(row).findByText('Its run was deleted.')
    ).toBeInTheDocument();
    expect(within(row).queryByText('Digest in Review.')).toBeNull();
    expect(
      within(row).queryByRole('button', { name: 'Open in Review' })
    ).toBeNull();
    expect(api.getScheduleFiring).toHaveBeenCalledWith('ex-1');
  });

  it('offers History, Edit, Pause and Delete', async () => {
    section([{ trigger: schedule(1), last: null }]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent)
    ).toEqual(['History', 'Edit', 'Pause', 'Delete']);
  });

  it('shows only History, and no Resume, in a read-only Space', async () => {
    section(
      [
        {
          trigger: schedule(1, {
            status: TriggerStatus.Inactive,
            auto_disabled_at: '2026-12-15T09:00:00Z',
          }),
          last: null,
        },
      ],
      { readOnly: true, editId: '1' }
    );
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    expect(
      screen.getAllByRole('menuitem').map((item) => item.textContent)
    ).toEqual(['History']);
    // The automations list's Edit doesn't open the dialog here.
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('pauses a schedule and announces it', async () => {
    triggerApi.proxyDeactivateTrigger.mockResolvedValue({});
    const props = section([{ trigger: schedule(1), last: null }]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Pause' }));
    await waitFor(() =>
      expect(props.onAnnounce).toHaveBeenCalledWith('Schedule paused.')
    );
    expect(triggerApi.proxyDeactivateTrigger).toHaveBeenCalledWith(1);
    expect(props.schedules.refresh).toHaveBeenCalled();
  });

  it('refuses resuming past the 25 limit with the GTM wording', async () => {
    triggerApi.proxyActivateTrigger.mockRejectedValue(
      new Error('Maximum number of concurrent active triggers (25) reached')
    );
    section([
      { trigger: schedule(1, { status: TriggerStatus.Inactive }), last: null },
    ]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Resume' }));
    expect(
      await screen.findByText(
        '25 automations are on, the most NorthGTM allows. Pause one first.'
      )
    ).toBeInTheDocument();
  });

  it('confirms a delete, then deletes and announces it', async () => {
    triggerApi.proxyDeleteTrigger.mockResolvedValue(undefined);
    const props = section([{ trigger: schedule(1), last: null }]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Delete Schedule 1?')).toBeInTheDocument();
    expect(
      within(confirm).getByText(
        "It won't run again. Runs it started, and their drafts and digests, stay."
      )
    ).toBeInTheDocument();
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Delete schedule' })
    );
    await waitFor(() =>
      expect(props.onAnnounce).toHaveBeenCalledWith('Schedule deleted.')
    );
    expect(triggerApi.proxyDeleteTrigger).toHaveBeenCalledWith(1);
  });

  it('lists the last 20 firings in History, newest first', async () => {
    triggerApi.proxyFetchExecutions.mockResolvedValue([
      execution(ExecutionStatus.Failed, {
        outcome: 'failed',
        reason: 'no_model',
      }),
    ]);
    section([{ trigger: schedule(1), last: null }]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'History' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'History of Schedule 1',
    });
    expect(triggerApi.proxyFetchExecutions).toHaveBeenCalledWith({
      trigger_id: 1,
      size: 20,
    });
    expect(await within(dialog).findByText('Failed')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/^Add a model under Settings → Models first/)
    ).toBeInTheDocument();
  });

  it('orders History by scheduled time, not by when it was recorded', async () => {
    const at = (iso: string, status: ExecutionStatus) => ({
      ...execution(status),
      execution_id: iso,
      input_data: { scheduled_at: iso },
    });
    // A time found late, after a sleep, is recorded after a later time.
    triggerApi.proxyFetchExecutions.mockResolvedValue([
      at('2026-12-18T20:44:00Z', ExecutionStatus.Missed),
      at('2026-12-18T20:53:00Z', ExecutionStatus.Missed),
      at('2026-12-18T16:38:00Z', ExecutionStatus.Running),
    ]);
    section([{ trigger: schedule(1), last: null }]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More actions for Schedule 1' })
    );
    await userEvent.click(screen.getByRole('menuitem', { name: 'History' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'History of Schedule 1',
    });
    await within(dialog).findAllByText('Missed');
    const outcomes = within(dialog)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[1].textContent);
    expect(outcomes).toEqual(['Missed', 'Missed', 'Running']);
    const times = within(dialog)
      .getAllByRole('row')
      .slice(1)
      .map((row) => within(row).getAllByRole('cell')[0].textContent);
    expect(times[0]).not.toEqual(times[1]);
    expect(new Date(times[0] ?? '').getTime()).toBeGreaterThan(
      new Date(times[1] ?? '').getTime()
    );
  });
});

describe('ScheduleDialog', () => {
  function dialog(overrides = {}) {
    const props = {
      open: true,
      onOpenChange: vi.fn(),
      spaceId: 'space_a',
      campaign,
      defaults: { persona: 'VP Sales', angle: 'Faster freight quotes' },
      schedule: null as Trigger | null,
      onSaved: vi.fn(),
      onSavedClose: vi.fn(),
      ...overrides,
    };
    render(<ScheduleDialog {...props} />);
    return props;
  }

  it('fills the name, needs one, and hides the failure count', async () => {
    dialog();
    const box = await screen.findByRole('dialog', {
      name: 'Schedule a playbook on Q1 logistics',
    });
    const name = within(box).getByRole('textbox', { name: 'Name' });
    expect(name).toHaveValue(
      'Account research and outreach draft on Q1 logistics'
    );
    expect(name).toHaveAttribute('maxLength', '100');
    expect(box.querySelector('#max_failure_count')).toBeNull();
    expect(
      within(box).getByText('Three failures in a row turn this schedule off.')
    ).toBeInTheDocument();
    expect(
      within(box).getByText(
        "Runs with the model selected in NorthGTM when it runs; now that's OpenAI · gpt-test."
      )
    ).toBeInTheDocument();

    await userEvent.clear(name);
    expect(within(box).getByText('Enter a name.')).toBeInTheDocument();
    expect(within(box).getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('disables Save without a usable model', async () => {
    model.state = { ...model.state, provider: null };
    dialog();
    const box = await screen.findByRole('dialog');
    await userEvent.type(
      within(box).getByRole('textbox', { name: 'Title words' }),
      'Sales'
    );
    expect(
      within(box).getByText(/^Add a model under Settings → Models first/)
    ).toBeInTheDocument();
    expect(within(box).getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('saves a campaign run schedule with the GTM config', async () => {
    triggerApi.proxyCreateTrigger.mockImplementation(async (input) => ({
      ...schedule(9),
      ...input,
      status: TriggerStatus.Active,
    }));
    const props = dialog();
    const box = await screen.findByRole('dialog');
    await userEvent.type(
      within(box).getByRole('textbox', { name: 'Title words' }),
      'Sales, RevOps'
    );
    expect(
      await within(box).findByText(
        'Counted now. Each run counts again when it starts. With a cloud model, each run is paid like one you start yourself.'
      )
    ).toBeInTheDocument();
    await userEvent.click(within(box).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    const [input] = triggerApi.proxyCreateTrigger.mock.calls[0];
    expect(input).toMatchObject({
      name: 'Account research and outreach draft on Q1 logistics',
      space_id: 'space_a',
      trigger_type: TriggerType.Schedule,
      is_single_execution: false,
      config: {
        max_failure_count: 3,
        gtm: {
          kind: 'campaign_run',
          campaign_id: 'camp-1',
          run: {
            playbook_id: 'account-outreach',
            persona: 'VP Sales',
            angle: 'Faster freight quotes',
            title_words: 'Sales, RevOps',
            seniority: 'director',
            scope: 'without_draft',
          },
        },
      },
    });
    expect(input.config.timezone).toEqual(expect.any(String));
    expect(input.project_id).toBeUndefined();
  });

  it('deletes a schedule the server made inactive at the 25 limit', async () => {
    triggerApi.proxyCreateTrigger.mockResolvedValue(
      schedule(9, { status: TriggerStatus.Inactive })
    );
    triggerApi.proxyDeleteTrigger.mockResolvedValue(undefined);
    const props = dialog({ campaign: undefined, defaults: undefined });
    const box = await screen.findByRole('dialog', {
      name: 'Schedule pipeline digest',
    });
    expect(within(box).getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Pipeline digest from HubSpot'
    );
    await userEvent.click(within(box).getByRole('button', { name: 'Save' }));

    expect(
      await within(box).findByText(
        '25 automations are on, the most NorthGTM allows. Pause one first.'
      )
    ).toBeInTheDocument();
    expect(triggerApi.proxyDeleteTrigger).toHaveBeenCalledWith(9);
    expect(props.onSaved).not.toHaveBeenCalled();
    expect(triggerApi.proxyCreateTrigger.mock.calls[0][0].config.gtm).toEqual({
      kind: 'hubspot_digest',
    });
  });

  it('shows a failed save above the buttons', async () => {
    triggerApi.proxyUpdateTrigger.mockRejectedValue(new Error('Server down'));
    dialog({ schedule: schedule(1) });
    const box = await screen.findByRole('dialog', { name: 'Edit schedule' });
    expect(within(box).getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Schedule 1'
    );
    await userEvent.click(within(box).getByRole('button', { name: 'Save' }));
    expect(
      await within(box).findByText(/^The schedule wasn't saved: /)
    ).toBeInTheDocument();
  });
});
