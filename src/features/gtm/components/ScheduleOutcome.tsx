// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { Tag } from '@/components/ui/tag';
import type { TriggerExecution } from '@/types';
import { useTranslation } from 'react-i18next';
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
  const detail = outcomeDetail(t, execution, formatTime, running);
  const inReview =
    executionOutcome(execution) === 'started' &&
    Boolean(executionReport(execution)?.review_item_id);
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
