// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import type { ScheduleConfig } from '@/components/Trigger/SchedulePicker';
import {
  getNextRun,
  isOneTimeCron,
} from '@/components/Trigger/automationSchedule';
import { parseServerTimestamp } from '@/lib/serverTimestamp';
import {
  proxyCreateTrigger,
  proxyDeleteTrigger,
  proxyFetchExecutions,
  proxyFetchSpaceTriggers,
  proxyUpdateTrigger,
} from '@/service/triggerApi';
import {
  ExecutionStatus,
  TriggerStatus,
  TriggerType,
  type GtmScheduleSpec,
  type Trigger,
  type TriggerExecution,
} from '@/types';
import { endOfDay, parse } from 'date-fns';
import type { TFunction } from 'i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getScheduleFiring, type GtmApiError } from './api';
import { usePoll } from './campaigns';
import { asApiError, IDLE_POLL_INTERVAL_MS } from './runsPoll';
import type { ScheduleFiring } from './types';

/** Failures in a row that turn a GTM schedule off (S-11). */
export const GTM_MAX_FAILURES = 3;

/** Schedules and the runner read firings this often while one runs. */
export const SCHEDULE_POLL_MS = 5000;

export function gtmSpec(trigger: Trigger): GtmScheduleSpec | null {
  const spec = trigger.config?.gtm;
  return spec && typeof spec === 'object' ? (spec as GtmScheduleSpec) : null;
}

/** Which schedules a page lists: a campaign's, or the Space's digests. */
export type ScheduleFilter =
  { kind: 'campaign_run'; campaignId: string } | { kind: 'hubspot_digest' };

function matches(spec: GtmScheduleSpec, filter: ScheduleFilter): boolean {
  if (spec.kind !== filter.kind) return false;
  return (
    spec.kind === 'hubspot_digest' ||
    (filter.kind === 'campaign_run' && spec.campaign_id === filter.campaignId)
  );
}

export type ScheduleOutcome =
  'running' | 'started' | 'failed' | 'missed' | 'skipped' | 'interrupted';

/** What a firing reported to the server (`output_data.gtm`). */
export interface ScheduleReport {
  outcome: Exclude<ScheduleOutcome, 'running' | 'missed'>;
  reason: string | null;
  params: Record<string, unknown>;
  campaign_run_id: string | null;
  queued: number | null;
  run_id: string | null;
  review_item_id: string | null;
}

const REPORTED_STATUS: Record<ScheduleReport['outcome'], ExecutionStatus> = {
  started: ExecutionStatus.Completed,
  failed: ExecutionStatus.Failed,
  skipped: ExecutionStatus.Cancelled,
  interrupted: ExecutionStatus.Cancelled,
};

/** The server update that reports an ended firing (ADR 0011). */
export function firingUpdate(
  firing: Pick<
    ScheduleFiring,
    | 'reason'
    | 'params'
    | 'campaign_run_id'
    | 'queued'
    | 'run_id'
    | 'review_item_id'
  > & { state: ScheduleReport['outcome'] }
) {
  const report: ScheduleReport = {
    outcome: firing.state,
    reason: firing.reason,
    params: firing.params,
    campaign_run_id: firing.campaign_run_id,
    queued: firing.queued,
    run_id: firing.run_id,
    review_item_id: firing.review_item_id,
  };
  return {
    status: REPORTED_STATUS[firing.state],
    ...(firing.state === 'failed' && firing.reason
      ? { error_message: firing.reason }
      : {}),
    output_data: { gtm: report },
  };
}

export function executionReport(
  execution: TriggerExecution
): ScheduleReport | null {
  const report = execution.output_data?.gtm;
  return report && typeof report === 'object'
    ? (report as ScheduleReport)
    : null;
}

export function executionOutcome(
  execution: TriggerExecution
): ScheduleOutcome | null {
  if (
    execution.status === ExecutionStatus.Pending ||
    execution.status === ExecutionStatus.Running
  )
    return 'running';
  if (execution.status === ExecutionStatus.Missed) return 'missed';
  return executionReport(execution)?.outcome ?? null;
}

/** When a firing was meant to run, in epoch milliseconds. */
export function scheduledTime(execution: TriggerExecution): number {
  const scheduled = execution.input_data?.scheduled_at;
  return parseServerTimestamp(
    typeof scheduled === 'string' ? scheduled : execution.created_at
  );
}

export function formatScheduledTime(
  execution: TriggerExecution,
  formatTime: (iso: string) => string
): string {
  const time = scheduledTime(execution);
  return Number.isNaN(time) ? '' : formatTime(new Date(time).toISOString());
}

const text = (value: unknown): string =>
  typeof value === 'string' ? value : '';

/** A failure's or skip's reason code in the person's words. */
export function reasonText(
  t: TFunction,
  reason: string | null,
  params: Record<string, unknown>
): string {
  switch (reason) {
    case 'no_model':
      return t('layout.gtm-research-no-model');
    case 'campaign_empty':
      return t('layout.gtm-schedule-reason-campaign-empty');
    case 'no_match':
      return t('layout.gtm-campaign-run-no-match');
    case 'hubspot_not_connected':
      return t('layout.gtm-hubspot-not-connected');
    case 'key_unavailable':
      return t('layout.gtm-hubspot-key-unreadable');
    case 'missing_scope':
      return t('layout.gtm-deals-hubspot-scope');
    case 'too_many_deals':
      return t('layout.gtm-deals-hubspot-too-many');
    case 'mixed_currency': {
      const currencies = Array.isArray(params.currencies)
        ? params.currencies.map(String)
        : [];
      return t('layout.gtm-deals-hubspot-mixed-currency', {
        count:
          typeof params.count === 'number' ? params.count : currencies.length,
        currencies: currencies.join(', '),
      });
    }
    case 'bad_key':
      return t('layout.gtm-hubspot-error-key');
    case 'rate_limited':
      return t('layout.gtm-hubspot-error-other', {
        message: text(params.message) || 'HTTP 429 Too Many Requests',
      });
    case 'load_failed':
      return t('layout.gtm-hubspot-error-other', {
        message: text(params.message),
      });
    case 'digest_failed':
      return t('layout.gtm-schedule-reason-digest-failed', {
        reason: text(params.message),
      });
    case 'campaign_running':
      return t('layout.gtm-schedule-skip-campaign-running', {
        campaign: text(params.campaign),
      });
    case 'campaign_paused':
      return t('layout.gtm-schedule-skip-campaign-paused', {
        campaign: text(params.campaign),
      });
    case 'no_new_accounts':
      return t('layout.gtm-schedule-skip-no-new-accounts');
    case 'load_running':
      return t('layout.gtm-schedule-skip-load-running');
    case 'not_started':
      return t('layout.gtm-schedule-reason-not-started', {
        message: text(params.message),
      });
    default:
      return reason ?? '';
  }
}

/** A firing's detail line; null when it has none. */
export function outcomeDetail(
  t: TFunction,
  execution: TriggerExecution,
  formatTime: (iso: string) => string,
  running: ScheduleFiring | null
): string | null {
  const outcome = executionOutcome(execution);
  const report = executionReport(execution);
  switch (outcome) {
    case 'running':
      if (running?.kind !== 'hubspot_digest') return null;
      return running.params.step === 'digest'
        ? t('layout.gtm-schedule-detail-digest-running')
        : t('layout.gtm-schedule-detail-loading');
    case 'started':
      if (report?.queued != null)
        return t('layout.gtm-schedule-detail-queued', {
          count: report.queued,
        });
      return report?.review_item_id
        ? t('layout.gtm-schedule-detail-digest-ready')
        : null;
    case 'missed':
      return t('layout.gtm-schedule-detail-missed', {
        time: formatScheduledTime(execution, formatTime),
      });
    case 'interrupted':
      return t('layout.gtm-schedule-detail-interrupted');
    case 'failed':
    case 'skipped':
      return report ? reasonText(t, report.reason, report.params ?? {}) : null;
    default:
      return null;
  }
}

/** What the Next column shows. */
export type ScheduleNext =
  | { kind: 'next'; time: Date }
  | { kind: 'paused' }
  | { kind: 'turned-off' }
  | { kind: 'ended' };

function endDate(trigger: Trigger): Date | null {
  const end = trigger.config?.expirationDate;
  return typeof end === 'string'
    ? endOfDay(parse(end.slice(0, 10), 'yyyy-MM-dd', new Date()))
    : null;
}

export function scheduleNext(
  trigger: Trigger,
  now: Date = new Date()
): ScheduleNext {
  if (trigger.status === TriggerStatus.Completed) return { kind: 'ended' };
  if (trigger.status !== TriggerStatus.Active) {
    if (trigger.auto_disabled_at) return { kind: 'turned-off' };
    return trigger.is_single_execution && trigger.last_executed_at
      ? { kind: 'ended' }
      : { kind: 'paused' };
  }
  const next = getNextRun(trigger, now);
  const end = endDate(trigger);
  return next && !(end && next > end)
    ? { kind: 'next', time: next }
    : { kind: 'ended' };
}

export function scheduleEndDate(trigger: Trigger): Date | null {
  return trigger.is_single_execution ? null : endDate(trigger);
}

export interface ScheduleRow {
  trigger: Trigger;
  spec: GtmScheduleSpec;
  /** The newest firing; null before the first. */
  last: TriggerExecution | null;
  /** The Brain's firing while the newest one runs. */
  running: ScheduleFiring | null;
}

async function loadRow(trigger: Trigger): Promise<ScheduleRow> {
  const spec = gtmSpec(trigger) as GtmScheduleSpec;
  const [last = null] = await proxyFetchExecutions({
    trigger_id: trigger.id,
    size: 1,
  });
  // A pending firing has no Brain record until the server confirms the ack.
  const running =
    last?.status === ExecutionStatus.Running
      ? await getScheduleFiring(last.execution_id).catch(() => null)
      : null;
  return { trigger, spec, last, running };
}

/** Rows in the order the schedules were made. */
export async function listSchedules(
  spaceId: string,
  filter: ScheduleFilter
): Promise<ScheduleRow[]> {
  const { items } = await proxyFetchSpaceTriggers(spaceId);
  const schedules = items
    .filter((trigger) => {
      const spec = gtmSpec(trigger);
      return spec !== null && matches(spec, filter);
    })
    .sort(
      (a, b) =>
        parseServerTimestamp(a.created_at) - parseServerTimestamp(b.created_at)
    );
  return Promise.all(schedules.map(loadRow));
}

interface SchedulesState {
  rows: ScheduleRow[];
  loading: boolean;
  error: GtmApiError | null;
}

/** A page's schedules with each one's newest firing, read again on a timer. */
export function useGtmSchedules(
  spaceId: string | null,
  filter: ScheduleFilter | null
) {
  const [state, setState] = useState<SchedulesState>({
    rows: [],
    loading: spaceId !== null && filter !== null,
    error: null,
  });
  const latest = useRef(0);
  const kind = filter?.kind ?? null;
  const campaignId = filter?.kind === 'campaign_run' ? filter.campaignId : null;
  const refresh = useCallback(async () => {
    const request = ++latest.current;
    if (!spaceId || !kind) {
      setState({ rows: [], loading: false, error: null });
      return;
    }
    try {
      const rows = await listSchedules(
        spaceId,
        kind === 'campaign_run'
          ? { kind, campaignId: campaignId as string }
          : { kind }
      );
      if (request === latest.current)
        setState({ rows, loading: false, error: null });
    } catch (error) {
      if (request === latest.current)
        setState((prev) => ({
          ...prev,
          loading: false,
          error: asApiError(error),
        }));
    }
  }, [spaceId, kind, campaignId]);
  useEffect(() => {
    setState({ rows: [], loading: spaceId !== null, error: null });
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [refresh, spaceId]);
  const running = state.rows.some(
    (row) => row.last && executionOutcome(row.last) === 'running'
  );
  usePoll(
    refresh,
    spaceId !== null && kind !== null,
    running ? SCHEDULE_POLL_MS : IDLE_POLL_INTERVAL_MS
  );
  return { ...state, refresh };
}

/** The local server already has 25 automations on (`MAX_ACTIVE_PER_USER`). */
export class ScheduleLimitError extends Error {
  constructor() {
    super('Active automation limit reached');
    this.name = 'ScheduleLimitError';
  }
}

const LIMIT_MESSAGES = [
  'Maximum number of active triggers',
  'Maximum number of concurrent active triggers',
];

export function isLimitError(error: unknown): boolean {
  if (error instanceof ScheduleLimitError) return true;
  const message = error instanceof Error ? error.message : '';
  return LIMIT_MESSAGES.some((limit) => message.includes(limit));
}

export interface ScheduleDraft {
  name: string;
  cron: string;
  config: ScheduleConfig;
  gtm: GtmScheduleSpec;
}

/**
 * Make or change a schedule. The server makes a new trigger paused when 25
 * are on; a schedule is then refused rather than kept paused.
 */
export async function saveSchedule(
  spaceId: string,
  draft: ScheduleDraft,
  existing: Trigger | null
): Promise<Trigger> {
  const body = {
    name: draft.name,
    custom_cron_expression: draft.cron,
    is_single_execution: isOneTimeCron(draft.cron),
    config: {
      ...draft.config,
      max_failure_count: GTM_MAX_FAILURES,
      gtm: draft.gtm,
    },
  };
  if (existing) return proxyUpdateTrigger(existing.id, body);
  const created = await proxyCreateTrigger({
    ...body,
    space_id: spaceId,
    trigger_type: TriggerType.Schedule,
  });
  if (created.status === TriggerStatus.Inactive) {
    await proxyDeleteTrigger(created.id);
    throw new ScheduleLimitError();
  }
  return created;
}

/** Delete a campaign's schedules, one by one; the first failure stops. */
export async function deleteCampaignSchedules(
  spaceId: string,
  campaignId: string
): Promise<void> {
  const { items } = await proxyFetchSpaceTriggers(spaceId);
  for (const trigger of items) {
    const spec = gtmSpec(trigger);
    if (spec?.kind === 'campaign_run' && spec.campaign_id === campaignId)
      await proxyDeleteTrigger(trigger.id);
  }
}
