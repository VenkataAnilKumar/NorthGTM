// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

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
import { Building2, Plus } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deriveAccounts } from '../accounts';
import type { GtmApiError } from '../api';
import type { ResearchAccountForm } from '../hooks';
import type { RunRecord } from '../types';
import { RunStatusTag, useFormatTime } from './Evidence';
import ResearchAccountDialog from './ResearchAccountDialog';
import { RunStateAnnouncer, useRunCancel } from './RunActivity';

interface AccountsViewProps {
  runs: RunRecord[];
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  onResearch: (form: ResearchAccountForm) => Promise<unknown>;
  /** Stop a running run; rejects with the reason when it cannot. */
  onCancel: (runId: string) => Promise<unknown>;
  onOpenAccount: (domain: string) => void;
  /** The Space's persona and offer, filled in when research starts. */
  researchDefaults?: { persona: string; angle: string };
}

/** One row per company, derived from the runs the Brain has stored. */
export default function AccountsView({
  runs,
  loading,
  error,
  onRetry,
  onResearch,
  onCancel,
  onOpenAccount,
  researchDefaults,
}: AccountsViewProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const [dialogOpen, setDialogOpen] = useState(false);
  const accounts = useMemo(() => deriveAccounts(runs), [runs]);
  const researchLabel = t('layout.gtm-research-account');
  const empty =
    !(loading && runs.length === 0) && !error && accounts.length === 0;
  // Each row's account button, so focus has somewhere to go when the
  // row's Cancel button disappears.
  const accountButtons = useRef(new Map<string, HTMLButtonElement>());
  const focusAccountOfRun = useCallback(
    (runId: string) => {
      const row = accounts.find((account) => account.latest.id === runId);
      if (row) accountButtons.current.get(row.domain)?.focus();
    },
    [accounts]
  );
  const cancellation = useRunCancel(onCancel, focusAccountOfRun);

  const action = (
    <Button
      type="button"
      variant="primary"
      size="sm"
      onClick={() => setDialogOpen(true)}
    >
      <DsIcon icon={Plus} aria-hidden />
      {researchLabel}
    </Button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-ds-16 p-ds-16">
      <RunStateAnnouncer runs={runs} ready={!loading} />
      <div className="flex items-start justify-between gap-ds-16">
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-accounts-description')}
        </DsText>
        {/* The empty state carries Research account instead. */}
        {empty ? null : action}
      </div>

      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-accounts-error', { message: error.message })}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {cancellation.error ? (
        <Alert tone="error">
          <AlertDescription>{cancellation.error}</AlertDescription>
        </Alert>
      ) : null}

      {loading && runs.length === 0 && !error ? (
        <div
          role="status"
          aria-label={t('layout.gtm-accounts-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : accounts.length === 0 && !error ? (
        <HomeHubEmptyState
          icon={Building2}
          headingLevel="h2"
          title={t('layout.gtm-accounts-empty-title')}
          description={t('layout.gtm-accounts-empty-body')}
          actionLabel={researchLabel}
          actionVariant="primary"
          onAction={() => setDialogOpen(true)}
          announce={false}
        />
      ) : accounts.length > 0 ? (
        <div className="scrollbar-always-visible min-h-0 flex-1 overflow-y-auto">
          <Table aria-label={t('layout.gtm-accounts')}>
            <TableHeader>
              <TableRow>
                <TableHead>{t('layout.gtm-col-account')}</TableHead>
                <TableHead>{t('layout.gtm-col-status')}</TableHead>
                <TableHead className="text-right">
                  {/* The key predates the rename; it now reads "Sources". */}
                  {t('layout.gtm-col-signals')}
                </TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-col-claims')}
                </TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-col-unknowns')}
                </TableHead>
                <TableHead>{t('layout.gtm-col-last-run')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((account) => (
                <TableRow key={account.domain}>
                  <TableCell>
                    <Button
                      ref={(node) => {
                        if (node) {
                          accountButtons.current.set(account.domain, node);
                        } else {
                          accountButtons.current.delete(account.domain);
                        }
                      }}
                      type="button"
                      variant="text"
                      size="sm"
                      onClick={() => onOpenAccount(account.domain)}
                      aria-label={t('layout.gtm-open-account', {
                        domain: account.domain,
                      })}
                    >
                      {account.domain}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-ds-8">
                      <RunStatusTag state={account.status} />
                      {account.status === 'running' ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          disabled={cancellation.cancelling(account.latest.id)}
                          aria-label={t('layout.gtm-cancel-run-for', {
                            domain: account.domain,
                          })}
                          onClick={() =>
                            void cancellation.cancel(account.latest.id)
                          }
                        >
                          {cancellation.cancelling(account.latest.id)
                            ? t('layout.gtm-cancelling')
                            : t('layout.cancel')}
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {account.sources}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {account.claims}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {account.unknowns}
                  </TableCell>
                  {/* One line: a wrapped date made every row five lines tall
                      at 200% zoom; the table scrolls sideways instead. */}
                  <TableCell className="whitespace-nowrap text-ds-ink-muted-default">
                    {formatTime(account.lastRunAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      <ResearchAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={onResearch}
        defaults={researchDefaults}
      />
    </div>
  );
}
