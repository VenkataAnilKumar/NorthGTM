// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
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
import { ListChecks, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createCampaign, type GtmApiError } from '../api';
import type { Campaign, CampaignRun } from '../types';
import CampaignNameDialog from './CampaignNameDialog';
import { useFormatTime } from './Evidence';

/** The Run column: the latest run's state in a few words. */
export function campaignRunText(
  run: CampaignRun | null,
  t: TFunction,
  formatTime: (value: string | null) => string
): string {
  if (!run) return t('layout.gtm-campaign-not-run');
  switch (run.state) {
    case 'running':
      return t('layout.gtm-campaign-running', {
        done: run.done,
        total: run.total,
      });
    case 'paused':
      return run.paused_by === 'restart'
        ? t('layout.gtm-campaign-paused-restart')
        : t('layout.gtm-campaign-paused');
    case 'finished':
      return t('layout.gtm-campaign-finished', {
        time: formatTime(run.ended_at),
      });
    case 'cancelled':
      return t('layout.gtm-campaign-cancelled', {
        time: formatTime(run.ended_at),
      });
  }
}

interface CampaignsViewProps {
  spaceId: string | null;
  /** No campaign can be created, renamed, filled or run (C-14). */
  readOnly: boolean;
  campaigns: Campaign[];
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  /** A campaign was created: open its page with focus on its heading. */
  onCreated: (campaign: Campaign) => void;
  onOpenCampaign: (id: string) => void;
  onOpenAccounts: () => void;
  /** Focus New campaign once shown, as after a campaign is deleted. */
  focusNew?: boolean;
  onNewFocused?: () => void;
}

/** The Space's campaigns, newest first. */
export default function CampaignsView({
  spaceId,
  readOnly,
  campaigns,
  loading,
  error,
  onRetry,
  onCreated,
  onOpenCampaign,
  onOpenAccounts,
  focusNew = false,
  onNewFocused,
}: CampaignsViewProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const [creating, setCreating] = useState(false);
  const newLabel = t('layout.gtm-campaign-new');
  const firstLoad = loading && campaigns.length === 0;
  const empty = !firstLoad && !error && campaigns.length === 0;
  const canCreate = !readOnly && spaceId !== null;

  // New campaign is in the header, or the empty state's first button.
  const headerNew = useRef<HTMLButtonElement>(null);
  const emptyState = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusNew || firstLoad) return;
    (
      headerNew.current ??
      emptyState.current?.querySelector<HTMLButtonElement>('button')
    )?.focus();
    onNewFocused?.();
  }, [focusNew, firstLoad, onNewFocused]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-ds-16 p-ds-16">
      <div className="flex items-start justify-between gap-ds-16">
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-campaigns-description')}
        </DsText>
        {canCreate && !empty ? (
          <Button
            ref={headerNew}
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setCreating(true)}
          >
            <DsIcon icon={Plus} aria-hidden />
            {newLabel}
          </Button>
        ) : null}
      </div>

      {spaceId === null ? (
        <Alert tone="information" role="note">
          <AlertDescription>
            {t('layout.gtm-campaigns-no-space')}
          </AlertDescription>
        </Alert>
      ) : readOnly ? (
        <Alert tone="information" role="note">
          <AlertDescription>
            {t('layout.gtm-campaigns-read-only')}
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-campaigns-error', { message: error.message })}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {spaceId === null ? null : firstLoad && !error ? (
        <div
          role="status"
          aria-label={t('layout.gtm-campaigns-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : empty ? (
        <div ref={emptyState}>
          <HomeHubEmptyState
            icon={ListChecks}
            headingLevel="h2"
            title={t('layout.gtm-campaigns-empty-title')}
            description={t('layout.gtm-campaigns-empty-body')}
            actionLabel={canCreate ? newLabel : undefined}
            actionVariant="primary"
            onAction={canCreate ? () => setCreating(true) : undefined}
            secondaryActionLabel={t('layout.gtm-campaign-open-accounts')}
            onSecondaryAction={onOpenAccounts}
            announce={false}
          />
        </div>
      ) : campaigns.length > 0 ? (
        <div className="scrollbar-always-visible min-h-0 flex-1 overflow-y-auto">
          <Table aria-label={t('layout.gtm-campaigns')}>
            <TableHeader>
              <TableRow>
                <TableHead>{t('layout.gtm-col-campaign')}</TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-col-campaign-accounts')}
                </TableHead>
                <TableHead>{t('layout.gtm-col-campaign-run')}</TableHead>
                <TableHead>{t('layout.gtm-col-created')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((campaign) => (
                <TableRow key={campaign.id}>
                  <TableCell>
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      onClick={() => onOpenCampaign(campaign.id)}
                    >
                      {campaign.name}
                    </Button>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {campaign.accounts}
                  </TableCell>
                  <TableCell>
                    {campaignRunText(campaign.latest_run, t, formatTime)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-ds-ink-muted-default">
                    {formatTime(campaign.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {spaceId ? (
        <CampaignNameDialog
          open={creating}
          onOpenChange={setCreating}
          onSubmit={async (name) => {
            const { campaign } = await createCampaign(spaceId, name);
            onCreated(campaign);
          }}
        />
      ) : null}
    </div>
  );
}
