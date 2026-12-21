// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import type { TFunction } from 'i18next';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { DeletionLogState } from '../deletionLog';
import { usePlaybooks } from '../hooks';
import type { DeletionEntry } from '../types';
import { useFormatTime } from './Evidence';

function deletedCounts(entry: DeletionEntry, t: TFunction): string {
  return [
    entry.runs > 0 ? t('layout.gtm-deletions-runs', { count: entry.runs }) : '',
    entry.drafts > 0
      ? t('layout.gtm-deletions-drafts', { count: entry.drafts })
      : '',
    entry.contacts > 0
      ? t('layout.gtm-deletions-contacts', { count: entry.contacts })
      : '',
    entry.sessions > 0
      ? t('layout.gtm-deletions-sessions', { count: entry.sessions })
      : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/**
 * The deletion log (D-7): what was deleted, the counts, who and when. In
 * Space settings with its description; under Usage for No Space.
 */
export default function GtmDeletionLog({
  log,
  headingLevel,
  inSpace,
}: {
  log: DeletionLogState;
  headingLevel: 'h2' | 'h3' | 'h4';
  /** The description speaks of "this Space"; No Space shows none. */
  inSpace: boolean;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const playbooks = usePlaybooks();
  const headingId = `${useId()}-heading`;

  const what = (entry: DeletionEntry): string => {
    if (entry.kind === 'account') return entry.domain ?? '';
    if (entry.kind === 'age') {
      return t('layout.gtm-deletions-by-age', { count: entry.days ?? 0 });
    }
    const playbook =
      playbooks.data.find((item) => item.id === entry.playbook_id)?.name ??
      entry.playbook_id ??
      '';
    const time = entry.run_started_at ? formatTime(entry.run_started_at) : '';
    return entry.domain
      ? t('layout.gtm-deletions-run', {
          playbook,
          domain: entry.domain,
          time,
        })
      : t('layout.gtm-deletions-run-no-account', { playbook, time });
  };

  const { entries, moreCount, loading, error } = log;
  let body;
  if (error && entries.length === 0) {
    body = (
      <Alert tone="error">
        <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-deletions-load-error', { message: error })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void log.retry()}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (loading && entries.length === 0) {
    body = <Skeleton className="h-ds-control-xs w-full" />;
  } else if (entries.length === 0) {
    body = (
      <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-deletions-empty')}
      </DsText>
    );
  } else {
    body = (
      <>
        <Table aria-labelledby={headingId}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('layout.gtm-deletions-col-when')}</TableHead>
              <TableHead>{t('layout.gtm-deletions-col-what')}</TableHead>
              <TableHead>{t('layout.gtm-deletions-col-deleted')}</TableHead>
              <TableHead>{t('layout.gtm-deletions-col-by')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((entry) => (
              <TableRow key={entry.id}>
                <TableCell>{formatTime(entry.at)}</TableCell>
                <TableCell className="wrap-anywhere">{what(entry)}</TableCell>
                <TableCell>{deletedCounts(entry, t)}</TableCell>
                <TableCell className="wrap-anywhere">
                  {entry.deleted_by ?? t('layout.gtm-retention')}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {error ? (
          <Alert tone="error">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
              <span>
                {t('layout.gtm-deletions-load-error', { message: error })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void log.retry()}
              >
                {t('layout.gtm-retry')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : moreCount > 0 ? (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => void log.showMore()}
            >
              {t('layout.gtm-deletions-show-more', { count: moreCount })}
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-ds-stack-related"
    >
      <DsText
        as={headingLevel}
        id={headingId}
        role="title"
        weight="semibold"
        className="m-0"
      >
        {t('layout.gtm-deletions')}
      </DsText>
      {inSpace ? (
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-deletions-description')}
        </DsText>
      ) : null}
      {body}
    </section>
  );
}
