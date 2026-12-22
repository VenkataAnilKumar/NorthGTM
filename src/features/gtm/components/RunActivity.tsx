// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { runTarget } from '../accounts';
import { gtmErrorMessage } from '../api';
import {
  PIPELINE_DIGEST_PLAYBOOK_ID,
  type RunRecord,
  type RunState,
} from '../types';

/**
 * The polite live region of a view that lists runs. It announces a change of
 * run state ("acme.example: research completed") and a newly started run,
 * never the runs already there when the view opened, and never a poll that
 * changed nothing.
 */
export function RunStateAnnouncer({
  runs,
  ready,
}: {
  runs: RunRecord[];
  /** False until the first runs response arrives; that one is the baseline. */
  ready: boolean;
}) {
  const { t } = useTranslation();
  const previous = useRef<Map<string, RunState> | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!ready) return;
    const before = previous.current;
    previous.current = new Map(runs.map((run) => [run.id, run.state]));
    if (!before) return;
    const changes = runs.filter((run) =>
      before.has(run.id)
        ? before.get(run.id) !== run.state
        : run.state === 'running'
    );
    if (changes.length === 0) return;
    setMessage(
      changes
        .map((run) =>
          t(`layout.gtm-announce-${run.state}`, { domain: runTarget(run) })
        )
        .join('. ')
    );
  }, [runs, ready, t]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
      data-gtm-run-announcer
    >
      {message}
    </div>
  );
}

/** "Started by an MCP agent." on a run, draft or campaign run (X-8). */
export function StartedByAgentLine({
  startedByAgent,
}: {
  /** Absent from a Brain older than Phase 12. */
  startedByAgent: boolean | undefined;
}) {
  const { t } = useTranslation();
  return startedByAgent ? (
    <DsText role="meta" className="m-0 text-ds-ink-muted-default">
      {t('layout.gtm-mcp-started-by')}
    </DsText>
  ) : null;
}

/**
 * Cancel for a running run: which runs are being cancelled, and the
 * translated error of the last cancel that failed. `onCancelled` runs after
 * a cancel succeeds, so the view can put focus back where it belongs once the
 * Cancel button is gone.
 */
export function useRunCancel(
  onCancel: (runId: string) => Promise<unknown>,
  onCancelled?: (runId: string) => void
) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const cancel = useCallback(
    async (runId: string) => {
      setPending((prev) => new Set(prev).add(runId));
      setError(null);
      try {
        await onCancel(runId);
        onCancelled?.(runId);
      } catch (caught) {
        setError(
          t('layout.gtm-cancel-failed', { message: gtmErrorMessage(caught) })
        );
      } finally {
        setPending((prev) => {
          const next = new Set(prev);
          next.delete(runId);
          return next;
        });
      }
    },
    [onCancel, onCancelled, t]
  );

  return {
    cancel,
    cancelling: (runId: string) => pending.has(runId),
    error,
    clearError: () => setError(null),
  };
}

/**
 * A run that is researching (with Cancel), was cancelled, or failed. A
 * completed run shows nothing here: its output follows.
 */
export function RunStateCard({
  run,
  cancellation,
  cancelledHeading,
}: {
  run: RunRecord;
  cancellation: ReturnType<typeof useRunCancel>;
  /** Takes focus once Cancel succeeds. */
  cancelledHeading: RefObject<HTMLHeadingElement>;
}) {
  const { t } = useTranslation();
  const result = run.result;
  const digest = run.playbook_id === PIPELINE_DIGEST_PLAYBOOK_ID;
  return run.state === 'running' ? (
    <Card className="flex flex-col gap-ds-8 p-ds-card-inset">
      <DsText as="h3" role="title" weight="semibold" className="m-0">
        {t(
          digest ? 'layout.gtm-digest-running-title' : 'layout.gtm-run-running'
        )}
      </DsText>
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {t(
          digest
            ? 'layout.gtm-digest-running-body'
            : 'layout.gtm-run-running-body'
        )}
      </DsText>
      {cancellation.error ? (
        <Alert tone="error">
          <AlertDescription>{cancellation.error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex flex-wrap items-center gap-ds-8">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={cancellation.cancelling(run.id)}
          onClick={() => void cancellation.cancel(run.id)}
        >
          {cancellation.cancelling(run.id)
            ? t('layout.gtm-cancelling')
            : t(digest ? 'layout.gtm-digest-cancel' : 'layout.gtm-cancel-run')}
        </Button>
      </div>
    </Card>
  ) : run.state === 'cancelled' ? (
    <Card className="flex flex-col gap-ds-8 p-ds-card-inset">
      {/* DsText does not forward refs, so the focusable heading wraps it. */}
      <h3 ref={cancelledHeading} tabIndex={-1} className="m-0 outline-none">
        <DsText as="span" role="title" weight="semibold">
          {t(
            digest
              ? 'layout.gtm-digest-cancelled-title'
              : 'layout.gtm-run-cancelled-title'
          )}
        </DsText>
      </h3>
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {t(
          digest
            ? 'layout.gtm-digest-cancelled-body'
            : 'layout.gtm-run-cancelled-body'
        )}
      </DsText>
    </Card>
  ) : run.state === 'failed' || result?.status === 'failed' ? (
    <Alert tone="error">
      <AlertDescription className="flex flex-col gap-ds-4">
        <DsText role="base" weight="semibold" className="m-0">
          {t(
            digest
              ? 'layout.gtm-digest-failed-title'
              : 'layout.gtm-run-failed-title'
          )}
        </DsText>
        {result?.failed_step ? (
          <span>
            {t('layout.gtm-run-failed-step', { step: result.failed_step })}
          </span>
        ) : null}
        <span>{result?.reason ?? run.error ?? ''}</span>
      </AlertDescription>
    </Alert>
  ) : null;
}
