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

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { Tag } from '@/components/ui/tag';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { GtmApiError } from '../api';
import type { RunRecord } from '../types';
import {
  BriefView,
  CheckList,
  DraftView,
  RunStatusTag,
  useFormatTime,
} from './Evidence';

interface AccountDetailProps {
  domain: string;
  /** Runs for this account, newest first. */
  runs: RunRecord[];
  /** True until the first runs response arrives. */
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  onBack: () => void;
  onOpenReview: () => void;
}

/** The latest research brief and draft for one account, with their evidence. */
export default function AccountDetail({
  domain,
  runs,
  loading,
  error,
  onRetry,
  onBack,
  onOpenReview,
}: AccountDetailProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const latest = runs[0];
  const result = latest?.result ?? null;

  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto p-ds-16">
      <div className="flex flex-wrap items-center gap-ds-12">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <DsIcon icon={ArrowLeft} aria-hidden />
          {t('layout.gtm-all-accounts')}
        </Button>
        <DsText as="h2" role="section" weight="semibold" className="m-0">
          {domain}
        </DsText>
        {latest ? <RunStatusTag state={latest.state} /> : null}
        {latest ? (
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {formatTime(latest.created_at)}
          </DsText>
        ) : null}
      </div>

      <Alert tone="information" role="note">
        <AlertDescription>{t('layout.gtm-nothing-sent')}</AlertDescription>
      </Alert>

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

      {!latest ? (
        loading ? (
          <div
            role="status"
            aria-label={t('layout.gtm-accounts-loading')}
            className="flex flex-col gap-ds-8"
          >
            <Skeleton className="h-ds-control-md w-full" />
            <Skeleton className="h-ds-control-md w-full" />
          </div>
        ) : error ? null : (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-account-not-found')}
          </DsText>
        )
      ) : latest.state === 'running' ? (
        <Card role="status" className="flex flex-col gap-ds-8 p-ds-card-inset">
          <DsText as="h3" role="title" weight="semibold" className="m-0">
            {t('layout.gtm-run-running')}
          </DsText>
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-run-running-body')}
          </DsText>
        </Card>
      ) : latest.state === 'failed' || result?.status === 'failed' ? (
        <Alert tone="error">
          <AlertDescription className="flex flex-col gap-ds-4">
            <DsText role="base" weight="semibold" className="m-0">
              {t('layout.gtm-run-failed-title')}
            </DsText>
            {result?.failed_step ? (
              <span>
                {t('layout.gtm-run-failed-step', { step: result.failed_step })}
              </span>
            ) : null}
            <span>{result?.reason ?? latest.error ?? ''}</span>
          </AlertDescription>
        </Alert>
      ) : null}

      {result?.brief ? (
        <section
          aria-label={t('layout.gtm-brief-title')}
          className="flex flex-col gap-ds-12"
        >
          <DsText as="h3" role="section" weight="semibold" className="m-0">
            {t('layout.gtm-brief-title')}
          </DsText>
          <BriefView brief={result.brief} />
        </section>
      ) : null}

      {result?.draft ? (
        <section
          aria-label={t('layout.gtm-draft-title')}
          className="flex flex-col gap-ds-12"
        >
          <div className="flex flex-wrap items-center gap-ds-12">
            <DsText as="h3" role="section" weight="semibold" className="m-0">
              {t('layout.gtm-draft-title')}
            </DsText>
            {result.review_item ? (
              <Tag
                size="xs"
                variant="primary"
                emphasis="default"
                tone={
                  result.review_item.status === 'approved'
                    ? 'success'
                    : result.review_item.status === 'rejected'
                      ? 'error'
                      : 'warning'
                }
                text={t(`layout.gtm-filter-${result.review_item.status}`)}
              />
            ) : null}
            {result.review_item ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onOpenReview}
              >
                {t('layout.gtm-open-in-review')}
              </Button>
            ) : null}
          </div>
          <Card className="flex flex-col gap-ds-16 p-ds-card-inset">
            <DraftView draft={result.draft} />
            <div className="flex flex-col gap-ds-8">
              <DsText as="h4" role="base" weight="semibold" className="m-0">
                {t('layout.gtm-checks-title')}
              </DsText>
              <CheckList checks={result.checks} />
            </div>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
