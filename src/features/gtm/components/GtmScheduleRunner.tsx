// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { proxyFetchPut } from '@/api/http';
import { isDesktop } from '@/client/platform';
import { parseServerTimestamp } from '@/lib/serverTimestamp';
import { proxyFetchExecutions, proxyFetchTrigger } from '@/service/triggerApi';
import { useTriggerStore, type GtmScheduleEvent } from '@/store/triggerStore';
import { ExecutionStatus, TriggerStatus, type Trigger } from '@/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  getScheduleFiring,
  GtmApiError,
  gtmErrorMessage,
  listUnreportedScheduleFirings,
  markScheduleFiringReported,
  startScheduleFiring,
} from '../api';
import { resolveModelSettings } from '../modelSettings';
import { useOpenInSpace } from '../openInSpace';
import {
  firingUpdate,
  gtmSpec,
  reasonText,
  SCHEDULE_POLL_MS,
} from '../schedules';
import { resolveSearchSettings } from '../searchSettings';
import { postFiring } from '../spaceFirings';
import type { ScheduleFiring } from '../types';
import { RUN_NOTICE_DURATION_MS } from './GtmRunNotifications';

/** Running executions read at start-up; more than this are left running. */
const STARTUP_EXECUTIONS = 100;

const isNotFound = (error: unknown): boolean =>
  error instanceof GtmApiError
    ? error.status === 404
    : (error as { status?: unknown } | null)?.status === 404;

/** A firing the Brain has no record of: never started, or lost. */
type LostFiring = Pick<
  ScheduleFiring,
  'execution_id' | 'trigger_id' | 'schedule_name' | 'kind'
> & { space_id: string | null };

const NO_IDS = {
  campaign_run_id: null,
  queued: null,
  run_id: null,
  review_item_id: null,
};

const ended = (
  firing: ScheduleFiring
): firing is ScheduleFiring & {
  state: Exclude<ScheduleFiring['state'], 'running'>;
} => firing.state !== 'running';

/**
 * Runs GTM schedule firings (ADR 0011): takes each firing the server
 * confirmed, posts it to the Brain with the model and search selected now,
 * and reports each ended firing back to the server, with a notice for a
 * failure. Desktop app only: the web build has no local Brain for `/gtm`.
 */
export default function GtmScheduleRunner() {
  return isDesktop() ? <Runner /> : null;
}

function Runner() {
  const { t } = useTranslation();
  const openInSpace = useOpenInSpace();
  const confirmed = useTriggerStore(
    (state) => state.gtmEvents.filter((event) => event.confirmed).length
  );
  // Executions this window posted, or found running, so none runs twice.
  const admitted = useRef(new Set<string>());
  const [running, setRunning] = useState<ReadonlySet<string>>(new Set());
  const reporting = useRef(false);
  // Firings this window couldn't post, with why; reported failed unless the
  // Brain turns out to have them.
  const notStarted = useRef(
    new Map<string, LostFiring & { message: string }>()
  );

  const track = useCallback((executionId: string, on: boolean) => {
    setRunning((current) => {
      if (current.has(executionId) === on) return current;
      const next = new Set(current);
      if (on) next.add(executionId);
      else next.delete(executionId);
      return next;
    });
  }, []);

  const notifyFailure = useCallback(
    async (firing: LostFiring & Pick<ScheduleFiring, 'reason' | 'params'>) => {
      const trigger: Trigger | null = await proxyFetchTrigger(
        firing.trigger_id
      ).catch(() => null);
      const spec = trigger ? gtmSpec(trigger) : null;
      const turnedOff =
        trigger?.status === TriggerStatus.Inactive &&
        Boolean(trigger.auto_disabled_at);
      const target =
        spec?.kind === 'campaign_run'
          ? `/gtm?${new URLSearchParams({
              view: 'campaigns',
              campaign: spec.campaign_id,
            }).toString()}`
          : firing.kind === 'campaign_run'
            ? '/gtm?view=campaigns'
            : '/gtm?view=deals';
      toast.error(
        t(
          turnedOff
            ? 'layout.gtm-schedule-notify-turned-off'
            : 'layout.gtm-schedule-notify-failed',
          {
            schedule: firing.schedule_name,
            reason: reasonText(t, firing.reason, firing.params),
          }
        ),
        {
          id: `gtm-schedule-${firing.execution_id}`,
          duration: RUN_NOTICE_DURATION_MS,
          closeButton: true,
          action: {
            label: t('layout.gtm-schedule-open'),
            onClick: () =>
              openInSpace(trigger?.space_id ?? firing.space_id, target),
          },
        }
      );
    },
    [openInSpace, t]
  );

  const report = useCallback(
    async (
      firing: ScheduleFiring & {
        state: 'started' | 'failed' | 'skipped' | 'interrupted';
      }
    ) => {
      let accepted = true;
      try {
        await proxyFetchPut(
          `/api/v1/execution/${firing.execution_id}`,
          firingUpdate(firing)
        );
      } catch (error) {
        // A 404: the schedule was deleted, so there is nothing to report to.
        if (!isNotFound(error)) throw error;
        accepted = false;
      }
      await markScheduleFiringReported(firing.execution_id);
      if (accepted && firing.state === 'failed') await notifyFailure(firing);
    },
    [notifyFailure]
  );

  /**
   * Report an execution the Brain has no firing for: failed when this window
   * couldn't post it, interrupted otherwise. False when the server refused.
   */
  const reportLost = useCallback(
    async (executionId: string): Promise<boolean> => {
      const lost = notStarted.current.get(executionId);
      const update = lost
        ? firingUpdate({
            state: 'failed',
            reason: 'not_started',
            params: { message: lost.message },
            ...NO_IDS,
          })
        : firingUpdate({
            state: 'interrupted',
            reason: null,
            params: {},
            ...NO_IDS,
          });
      let accepted = true;
      try {
        await proxyFetchPut(`/api/v1/execution/${executionId}`, update);
      } catch (error) {
        // A 404: the schedule was deleted, so there is nothing to report to.
        if (!isNotFound(error)) return false;
        accepted = false;
      }
      notStarted.current.delete(executionId);
      if (accepted && lost) {
        await notifyFailure({
          ...lost,
          reason: 'not_started',
          params: { message: lost.message },
        });
      }
      return true;
    },
    [notifyFailure]
  );

  const reportEnded = useCallback(async () => {
    if (reporting.current) return;
    reporting.current = true;
    try {
      for (const id of running) {
        try {
          const firing = await getScheduleFiring(id);
          notStarted.current.delete(id);
          if (ended(firing)) track(id, false);
        } catch (error) {
          if (isNotFound(error) && (await reportLost(id))) track(id, false);
        }
      }
      const firings = await listUnreportedScheduleFirings();
      for (const firing of firings) {
        if (!ended(firing)) continue;
        // One refused report stays unreported and is sent on the next read.
        await report(firing).catch((error: unknown) =>
          console.warn('[GtmScheduleRunner] Report deferred:', error)
        );
      }
    } catch (error) {
      console.warn('[GtmScheduleRunner] Firings not read:', error);
    } finally {
      reporting.current = false;
    }
  }, [report, reportLost, running, track]);

  const reportEndedRef = useRef(reportEnded);
  const reportLostRef = useRef(reportLost);
  useEffect(() => {
    reportEndedRef.current = reportEnded;
    reportLostRef.current = reportLost;
  }, [reportEnded, reportLost]);

  const start = useCallback(
    async (event: GtmScheduleEvent) => {
      let spaceId: string | null = null;
      try {
        const trigger = await proxyFetchTrigger(event.triggerId);
        spaceId = trigger.space_id ?? null;
        if (!trigger.space_id) throw new Error('A GTM schedule has no Space');
        const [model, search] = await Promise.all([
          resolveModelSettings().catch(() => null),
          resolveSearchSettings().catch(() => null),
        ]);
        const firingSpace = trigger.space_id;
        const posted = postFiring(firingSpace, () =>
          startScheduleFiring(firingSpace, {
            execution_id: event.executionId,
            trigger_id: event.triggerId,
            schedule_name: event.triggerName,
            gtm: event.gtm,
            model,
            search,
          })
        );
        // The Space is being deleted, with its schedules (D-5).
        if (!posted) return;
        const firing = await posted;
        if (ended(firing)) void reportEndedRef.current();
        else track(event.executionId, true);
      } catch (error) {
        console.error('[GtmScheduleRunner] Firing not started:', error);
        // Read again shortly: if the Brain has no firing, it's reported failed.
        notStarted.current.set(event.executionId, {
          execution_id: event.executionId,
          trigger_id: event.triggerId,
          schedule_name: event.triggerName,
          space_id: spaceId,
          kind: event.gtm.kind,
          message: gtmErrorMessage(error),
        });
        track(event.executionId, true);
      }
    },
    [track]
  );

  useEffect(() => {
    if (confirmed === 0) return;
    for (const event of useTriggerStore.getState().takeConfirmedGtmEvents()) {
      if (admitted.current.has(event.executionId)) continue;
      admitted.current.add(event.executionId);
      void start(event);
    }
  }, [confirmed, start]);

  useEffect(() => {
    if (running.size === 0) return;
    const timer = setInterval(
      () => void reportEndedRef.current(),
      SCHEDULE_POLL_MS
    );
    return () => clearInterval(timer);
  }, [running.size]);

  useEffect(() => {
    const mountedAt = Date.now();
    const recover = async () => {
      const executions = await proxyFetchExecutions({
        status: ExecutionStatus.Running,
        size: STARTUP_EXECUTIONS,
      });
      const queued = new Set(
        useTriggerStore.getState().gtmEvents.map((event) => event.executionId)
      );
      const triggers = new Map<number, Promise<Trigger | null>>();
      for (const execution of executions) {
        const id = execution.execution_id;
        if (
          admitted.current.has(id) ||
          queued.has(id) ||
          !(parseServerTimestamp(execution.created_at) < mountedAt)
        ) {
          continue;
        }
        if (!triggers.has(execution.trigger_id)) {
          triggers.set(
            execution.trigger_id,
            proxyFetchTrigger(execution.trigger_id).catch(() => null)
          );
        }
        const trigger = await triggers.get(execution.trigger_id);
        if (!trigger || !gtmSpec(trigger)) continue;
        admitted.current.add(id);
        try {
          const firing = await getScheduleFiring(id);
          if (!ended(firing)) track(id, true);
        } catch (error) {
          // Not read, or not reported: the 5-second read tries again.
          if (!isNotFound(error) || !(await reportLostRef.current(id)))
            track(id, true);
        }
      }
    };
    recover()
      .catch((error: unknown) =>
        console.warn('[GtmScheduleRunner] Start-up check failed:', error)
      )
      .finally(() => void reportEndedRef.current());
  }, [track]);

  return null;
}
