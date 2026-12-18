// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { proxyFetchExecutions } from '@/service/triggerApi';
import type { Trigger, TriggerExecution } from '@/types';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { formatScheduledTime, scheduledTime } from '../schedules';
import { useReturnFocus } from '../useReturnFocus';
import { useFormatTime } from './Evidence';
import { OutcomeDetail, OutcomeTag } from './ScheduleOutcome';

/** The outcomes S-7 keeps with a schedule. */
const HISTORY_SIZE = 20;

/** A schedule's last 20 firings, newest first. */
export default function ScheduleHistoryDialog({
  schedule,
  onOpenChange,
  onOpenReview,
}: {
  /** The schedule shown; null while closed. */
  schedule: Trigger | null;
  onOpenChange: (open: boolean) => void;
  onOpenReview: () => void;
}) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const formatTime = useFormatTime();
  const [executions, setExecutions] = useState<TriggerExecution[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const triggerId = schedule?.id ?? null;

  useEffect(() => {
    if (triggerId === null) return;
    let alive = true;
    setExecutions(null);
    setError(null);
    proxyFetchExecutions({ trigger_id: triggerId, size: HISTORY_SIZE })
      .then((items) => {
        // The server orders by when it recorded a firing; a time found late
        // (missed while the computer slept) is recorded after later ones.
        if (alive)
          setExecutions(
            [...items].sort((a, b) => scheduledTime(b) - scheduledTime(a))
          );
      })
      .catch((caught: unknown) => {
        if (alive) setError(gtmErrorMessage(caught));
      });
    return () => {
      alive = false;
    };
  }, [triggerId]);

  return (
    <Dialog open={schedule !== null} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={returnFocus.onCloseAutoFocus}
      >
        <DialogHeader
          title={t('layout.gtm-schedule-history-title', {
            name: schedule?.name ?? '',
          })}
        />
        <DialogContentSection>
          {error ? (
            <Alert tone="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : executions === null ? (
            <div className="flex flex-col gap-ds-8">
              <Skeleton className="h-ds-control-md w-full" />
              <Skeleton className="h-ds-control-md w-full" />
            </div>
          ) : executions.length === 0 ? (
            <DsText as="p" role="base" className="m-0">
              {t('layout.gtm-schedule-history-empty')}
            </DsText>
          ) : (
            <Table
              aria-label={t('layout.gtm-schedule-history-title', {
                name: schedule?.name ?? '',
              })}
            >
              <TableHeader>
                <TableRow>
                  <TableHead>{t('layout.gtm-schedule-col-time')}</TableHead>
                  <TableHead>{t('layout.gtm-schedule-col-outcome')}</TableHead>
                  <TableHead>{t('layout.gtm-schedule-col-detail')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {executions.map((execution) => (
                  <TableRow key={execution.execution_id}>
                    <TableCell className="whitespace-nowrap">
                      {formatScheduledTime(execution, formatTime)}
                    </TableCell>
                    <TableCell>
                      <OutcomeTag execution={execution} />
                    </TableCell>
                    <TableCell>
                      <OutcomeDetail
                        execution={execution}
                        onOpenReview={onOpenReview}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContentSection>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t('layout.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
