// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useTriggerStore } from '@/store/triggerStore';
import {
  ExecutionStatus,
  ExecutionType,
  TriggerStatus,
  TriggerType,
  type GtmScheduleSpec,
  type Trigger,
  type TriggerExecution,
} from '@/types';
import { act, render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ScheduleFiring } from '../types';

vi.mock('@/client/platform', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/client/platform')>()),
  isDesktop: () => true,
}));

const http = vi.hoisted(() => ({ put: vi.fn() }));
vi.mock('@/api/http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/http')>()),
  proxyFetchPut: http.put,
}));

const server = vi.hoisted(() => ({
  executions: vi.fn(),
  trigger: vi.fn(),
}));
vi.mock('@/service/triggerApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/service/triggerApi')>()),
  proxyFetchExecutions: server.executions,
  proxyFetchTrigger: server.trigger,
}));

const brain = vi.hoisted(() => ({
  start: vi.fn(),
  unreported: vi.fn(),
  get: vi.fn(),
  reported: vi.fn(),
}));
vi.mock('../api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api')>()),
  startScheduleFiring: brain.start,
  listUnreportedScheduleFirings: brain.unreported,
  getScheduleFiring: brain.get,
  markScheduleFiringReported: brain.reported,
}));

const MODEL = {
  model_platform: 'openai',
  model_type: 'gpt-test',
  api_key: 'k',
  api_url: '',
};
const settings = vi.hoisted(() => ({ model: vi.fn(), search: vi.fn() }));
vi.mock('../modelSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../modelSettings')>()),
  resolveModelSettings: settings.model,
}));
vi.mock('../searchSettings', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../searchSettings')>()),
  resolveSearchSettings: settings.search,
}));

const toasts = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));

import { GtmApiError } from '../api';
import { NoModelConfiguredError } from '../modelSettings';
import { holdFirings } from '../spaceFirings';
import GtmScheduleRunner from './GtmScheduleRunner';

const GTM: GtmScheduleSpec = {
  kind: 'campaign_run',
  campaign_id: 'cmp_1',
  run: {
    playbook_id: 'account-outreach',
    persona: 'VP Sales',
    angle: '',
    title_words: 'sales',
    seniority: 'director',
    scope: 'without_draft',
  },
};

const trigger = (overrides: Partial<Trigger> = {}): Trigger =>
  ({
    id: 7,
    name: 'Weekly outreach',
    trigger_type: TriggerType.Schedule,
    status: TriggerStatus.Active,
    project_id: null,
    space_id: 'space-1',
    config: { gtm: GTM },
    ...overrides,
  }) as Trigger;

const firing = (overrides: Partial<ScheduleFiring> = {}): ScheduleFiring => ({
  execution_id: 'ex-1',
  trigger_id: 7,
  schedule_name: 'Weekly outreach',
  space_id: 'space-1',
  kind: 'campaign_run',
  state: 'running',
  reason: null,
  params: {},
  campaign_run_id: null,
  queued: null,
  run_id: null,
  review_item_id: null,
  run_deleted_at: null,
  created_at: '2026-12-18T09:00:00Z',
  ended_at: null,
  reported_at: null,
  ...overrides,
});

const notFound = () => new GtmApiError('request', 'Not found', { status: 404 });

function mount() {
  return render(
    <MemoryRouter>
      <GtmScheduleRunner />
    </MemoryRouter>
  );
}

describe('GtmScheduleRunner', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    useTriggerStore.setState({ gtmEvents: [] });
    http.put.mockReset().mockResolvedValue({});
    server.executions.mockReset().mockResolvedValue([]);
    server.trigger.mockReset().mockResolvedValue(trigger());
    brain.start.mockReset();
    brain.unreported.mockReset().mockResolvedValue([]);
    brain.get.mockReset().mockRejectedValue(notFound());
    brain.reported.mockReset().mockResolvedValue({});
    settings.model.mockReset().mockResolvedValue(MODEL);
    settings.search.mockReset().mockResolvedValue(null);
    toasts.error.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('posts a firing confirmed before it mounted, with the model selected now', async () => {
    brain.start.mockResolvedValue(firing());
    useTriggerStore.setState({
      gtmEvents: [
        {
          executionId: 'ex-1',
          triggerId: 7,
          triggerName: 'Weekly outreach',
          gtm: GTM,
          confirmed: true,
          receivedAt: Date.now(),
        },
        {
          executionId: 'ex-2',
          triggerId: 7,
          triggerName: 'Weekly outreach',
          gtm: GTM,
          confirmed: false,
          receivedAt: Date.now(),
        },
      ],
    });

    mount();

    await waitFor(() => expect(brain.start).toHaveBeenCalledTimes(1));
    expect(server.trigger).toHaveBeenCalledWith(7);
    expect(brain.start).toHaveBeenCalledWith('space-1', {
      execution_id: 'ex-1',
      trigger_id: 7,
      schedule_name: 'Weekly outreach',
      gtm: GTM,
      model: MODEL,
      search: null,
    });
    // The unconfirmed one waits for its ack_confirmed.
    expect(
      useTriggerStore.getState().gtmEvents.map((event) => event.executionId)
    ).toEqual(['ex-2']);
  });

  it('posts no firing for a Space being deleted (D-5)', async () => {
    const release = await holdFirings('space-1');
    mount();

    act(() => {
      useTriggerStore.getState().emitGtmEvent({
        executionId: 'ex-1',
        triggerId: 7,
        triggerName: 'Weekly outreach',
        gtm: GTM,
      });
      useTriggerStore.getState().confirmExecution('ex-1');
    });

    await waitFor(() => expect(settings.search).toHaveBeenCalled());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(brain.start).not.toHaveBeenCalled();
    release();
  });

  it('posts no model when none is usable, so the Brain records no_model', async () => {
    settings.model.mockRejectedValue(new NoModelConfiguredError());
    brain.start.mockResolvedValue(
      firing({ state: 'failed', reason: 'no_model' })
    );
    mount();

    act(() => {
      useTriggerStore.getState().emitGtmEvent({
        executionId: 'ex-1',
        triggerId: 7,
        triggerName: 'Weekly outreach',
        gtm: GTM,
      });
      useTriggerStore.getState().confirmExecution('ex-1');
    });

    await waitFor(() => expect(brain.start).toHaveBeenCalled());
    expect(brain.start.mock.calls[0][1]).toMatchObject({ model: null });
  });

  it('reports each ended firing to the server and marks it reported', async () => {
    brain.unreported.mockResolvedValue([
      firing({
        execution_id: 'started',
        state: 'started',
        campaign_run_id: 'crun_1',
        queued: 4,
      }),
      firing({
        execution_id: 'skipped',
        state: 'skipped',
        reason: 'no_new_accounts',
      }),
      firing({
        execution_id: 'interrupted',
        kind: 'hubspot_digest',
        state: 'interrupted',
      }),
      firing({
        execution_id: 'failed',
        state: 'failed',
        reason: 'no_match',
      }),
    ]);

    mount();

    await waitFor(() => expect(brain.reported).toHaveBeenCalledTimes(4));
    const report = (outcome: string, extra: object = {}) => ({
      outcome,
      reason: null,
      params: {},
      campaign_run_id: null,
      queued: null,
      run_id: null,
      review_item_id: null,
      ...extra,
    });
    expect(http.put.mock.calls).toEqual([
      [
        '/api/v1/execution/started',
        {
          status: ExecutionStatus.Completed,
          output_data: {
            gtm: report('started', { campaign_run_id: 'crun_1', queued: 4 }),
          },
        },
      ],
      [
        '/api/v1/execution/skipped',
        {
          status: ExecutionStatus.Cancelled,
          output_data: {
            gtm: report('skipped', { reason: 'no_new_accounts' }),
          },
        },
      ],
      [
        '/api/v1/execution/interrupted',
        {
          status: ExecutionStatus.Cancelled,
          output_data: { gtm: report('interrupted') },
        },
      ],
      [
        '/api/v1/execution/failed',
        {
          status: ExecutionStatus.Failed,
          error_message: 'no_match',
          output_data: { gtm: report('failed', { reason: 'no_match' }) },
        },
      ],
    ]);
    // Only the failure gives a notice.
    await waitFor(() => expect(toasts.error).toHaveBeenCalledTimes(1));
    const [title, options] = toasts.error.mock.calls[0];
    expect(title).toBe(
      "Weekly outreach didn't run: No account has a matching contact. Try other title words."
    );
    expect(options).toMatchObject({
      id: 'gtm-schedule-failed',
      action: { label: 'Open schedule' },
    });
  });

  it('says when the failure turned the schedule off', async () => {
    server.trigger.mockResolvedValue(
      trigger({
        status: TriggerStatus.Inactive,
        auto_disabled_at: '2026-12-18T09:00:01Z',
      })
    );
    brain.unreported.mockResolvedValue([
      firing({ state: 'failed', reason: 'campaign_empty' }),
    ]);

    mount();

    await waitFor(() => expect(toasts.error).toHaveBeenCalled());
    expect(toasts.error.mock.calls[0][0]).toBe(
      "Weekly outreach didn't run and is turned off after 3 failures: The campaign has no accounts."
    );
  });

  it('marks a firing reported when its schedule is gone (404), without a notice', async () => {
    http.put.mockRejectedValue(
      Object.assign(new Error('Not found'), { status: 404 })
    );
    brain.unreported.mockResolvedValue([
      firing({ state: 'failed', reason: 'no_model' }),
    ]);

    mount();

    await waitFor(() => expect(brain.reported).toHaveBeenCalledWith('ex-1'));
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it('keeps a firing unreported when the server refuses the report', async () => {
    http.put.mockRejectedValue(
      Object.assign(new Error('Server error'), { status: 500 })
    );
    brain.unreported.mockResolvedValue([firing({ state: 'started' })]);

    mount();

    await waitFor(() => expect(http.put).toHaveBeenCalled());
    await act(async () => {});
    expect(brain.reported).not.toHaveBeenCalled();
  });

  it('reports interrupted a GTM execution running on the server with no Brain firing', async () => {
    const running: TriggerExecution = {
      id: 1,
      trigger_id: 7,
      execution_id: 'lost',
      execution_type: ExecutionType.Scheduled,
      status: ExecutionStatus.Running,
      attempts: 0,
      max_retries: 0,
      created_at: '2026-01-05T09:00:00',
    };
    const session: TriggerExecution = {
      ...running,
      trigger_id: 8,
      execution_id: 'session-run',
    };
    server.executions.mockResolvedValue([running, session]);
    server.trigger.mockImplementation(async (id: number) =>
      id === 7 ? trigger() : trigger({ id: 8, config: {} })
    );

    mount();

    await waitFor(() => expect(http.put).toHaveBeenCalled());
    expect(server.executions).toHaveBeenCalledWith({
      status: ExecutionStatus.Running,
      size: 100,
    });
    expect(brain.get).toHaveBeenCalledTimes(1);
    expect(brain.get).toHaveBeenCalledWith('lost');
    expect(http.put).toHaveBeenCalledWith('/api/v1/execution/lost', {
      status: ExecutionStatus.Cancelled,
      output_data: {
        gtm: {
          outcome: 'interrupted',
          reason: null,
          params: {},
          campaign_run_id: null,
          queued: null,
          run_id: null,
          review_item_id: null,
        },
      },
    });
  });

  it('reports failed a firing the Brain refused, with a notice', async () => {
    vi.useFakeTimers();
    brain.start.mockRejectedValue(
      new GtmApiError('request', 'Unprocessable Entity', { status: 422 })
    );
    mount();
    await act(async () => {
      useTriggerStore.getState().emitGtmEvent({
        executionId: 'ex-1',
        triggerId: 7,
        triggerName: 'Weekly outreach',
        gtm: GTM,
      });
      useTriggerStore.getState().confirmExecution('ex-1');
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(brain.start).toHaveBeenCalledTimes(1);
    expect(http.put).not.toHaveBeenCalled();

    // The next read finds no firing in the Brain.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(brain.get).toHaveBeenCalledWith('ex-1');
    expect(http.put).toHaveBeenCalledWith('/api/v1/execution/ex-1', {
      status: ExecutionStatus.Failed,
      error_message: 'not_started',
      output_data: {
        gtm: {
          outcome: 'failed',
          reason: 'not_started',
          params: { message: expect.any(String) },
          campaign_run_id: null,
          queued: null,
          run_id: null,
          review_item_id: null,
        },
      },
    });
    expect(toasts.error).toHaveBeenCalledTimes(1);
    expect(toasts.error.mock.calls[0][0]).toContain('Weekly outreach');

    // Reported once; the poll then stops.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(http.put).toHaveBeenCalledTimes(1);
  });

  it('keeps checking executions at start-up after one Brain read fails', async () => {
    vi.useFakeTimers();
    const execution = (id: string): TriggerExecution => ({
      id: 1,
      trigger_id: 7,
      execution_id: id,
      execution_type: ExecutionType.Scheduled,
      status: ExecutionStatus.Running,
      attempts: 0,
      max_retries: 0,
      created_at: '2026-01-05T09:00:00',
    });
    server.executions.mockResolvedValue([execution('busy'), execution('lost')]);
    brain.get.mockImplementation(async (id: string) => {
      if (id === 'busy')
        throw new GtmApiError('request', 'Busy', { status: 503 });
      throw notFound();
    });

    mount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    // The second execution is still checked and reported.
    expect(http.put).toHaveBeenCalledTimes(1);
    expect(http.put.mock.calls[0][0]).toBe('/api/v1/execution/lost');

    // The first is read again, and found running.
    brain.get.mockResolvedValue(firing({ execution_id: 'busy' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(brain.get).toHaveBeenLastCalledWith('busy');
    expect(http.put).toHaveBeenCalledTimes(1);
  });

  it('reads firings every 5 seconds while one is running', async () => {
    vi.useFakeTimers();
    brain.start.mockResolvedValue(firing());
    brain.get.mockResolvedValue(firing());
    mount();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(brain.unreported).toHaveBeenCalledTimes(1);

    await act(async () => {
      useTriggerStore.getState().emitGtmEvent({
        executionId: 'ex-1',
        triggerId: 7,
        triggerName: 'Weekly outreach',
        gtm: GTM,
      });
      useTriggerStore.getState().confirmExecution('ex-1');
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(brain.start).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(brain.get).toHaveBeenCalledWith('ex-1');
    expect(brain.unreported).toHaveBeenCalledTimes(2);

    // Once it has ended, the poll stops.
    brain.get.mockResolvedValue(firing({ state: 'started' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(brain.unreported).toHaveBeenCalledTimes(3);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(brain.unreported).toHaveBeenCalledTimes(3);
  });
});
