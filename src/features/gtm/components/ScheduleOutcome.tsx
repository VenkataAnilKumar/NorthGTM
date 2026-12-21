// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { Tag } from '@/components/ui/tag';
import type { TriggerExecution } from '@/types';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getScheduleFiring } from '../api';
import { executionOutcome, executionReport, outcomeDetail } from '../schedules';
import type { ScheduleFiring } from '../types';
import { useFormatTime } from './Evidence';

/** A firing's status word (S-7); the word is always shown, not color alone. */
export function OutcomeTag({ execution }: { execution: TriggerExecution }) {
  const { t } = useTranslation();
  const outcome = executionOutcome(execution);
  if (!outcome) return null;
  return (
    <Tag
      size="xs"
      variant="outline"
      emphasis="default"
      tone={
        outcome === 'started'
          ? 'success'
          : outcome === 'failed'
            ? 'error'
            : 'neutral'
      }
      text={t(`layout.gtm-schedule-outcome-${outcome}`)}
    />
  );
}

/** Whether the run a firing started was deleted since (D-11). */
function useRunDeleted(executionId: string | null): boolean {
  const [deleted, setDeleted] = useState(false);
  useEffect(() => {
    setDeleted(false);
    if (executionId === null) return;
    let alive = true;
    getScheduleFiring(executionId)
      .then((firing) => {
        if (alive) setDeleted(firing.run_deleted_at !== null);
      })
      // The report's link stays when the Brain can't say.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [executionId]);
  return deleted;
}

/** A firing's detail, and Open in Review for a digest it put there. */
export function OutcomeDetail({
  execution,
  running = null,
  onOpenReview,
}: {
  execution: TriggerExecution;
  /** The Brain's firing while it runs, for a digest's step. */
  running?: ScheduleFiring | null;
  onOpenReview: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const linked =
    executionOutcome(execution) === 'started' &&
    Boolean(executionReport(execution)?.review_item_id);
  const runDeleted = useRunDeleted(linked ? execution.execution_id : null);
  const inReview = linked && !runDeleted;
  const detail = runDeleted
    ? t('layout.gtm-schedule-run-deleted')
    : outcomeDetail(t, execution, formatTime, running);
  if (!detail && !inReview) return null;
  return (
    <div className="flex min-w-0 flex-col items-start gap-ds-4">
      {detail ? (
        <DsText
          as="p"
          role="meta"
          className="m-0 break-words whitespace-normal text-ds-ink-muted-default"
        >
          {detail}
        </DsText>
      ) : null}
      {inReview ? (
        <Button type="button" variant="text" size="sm" onClick={onOpenReview}>
          {t('layout.gtm-open-in-review')}
        </Button>
      ) : null}
    </div>
  );
}
