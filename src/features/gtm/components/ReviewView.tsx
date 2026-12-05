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
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GtmApiError } from '../api';
import { useReviewerStore } from '../reviewerStore';
import type { ReviewItemView, ReviewStatus } from '../types';
import {
  BriefView,
  CheckList,
  DraftView,
  humanizeCheckName,
  useFormatTime,
} from './Evidence';

export const REVIEW_STATUSES: ReviewStatus[] = [
  'pending',
  'approved',
  'rejected',
];

interface ReviewViewProps {
  status: ReviewStatus;
  onStatusChange: (status: ReviewStatus) => void;
  items: ReviewItemView[];
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  onApprove: (id: string, reviewer: string) => Promise<unknown>;
  onReject: (id: string, reviewer: string, reason: string) => Promise<unknown>;
}

/** The human review queue. Decisions are final and nothing is ever sent. */
export default function ReviewView({
  status,
  onStatusChange,
  items,
  loading,
  error,
  onRetry,
  onApprove,
  onReject,
}: ReviewViewProps) {
  const { t } = useTranslation();
  const reviewer = useReviewerStore((state) => state.reviewer);
  const setReviewer = useReviewerStore((state) => state.setReviewer);
  const reviewerName = reviewer.trim();
  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto p-ds-16">
      <Alert tone="information" role="note">
        <AlertDescription>
          {t('layout.gtm-review-description')}
        </AlertDescription>
      </Alert>
      <div className="flex max-w-[24rem] flex-col gap-ds-4">
        <Input
          title={t('layout.gtm-reviewing-as')}
          aria-label={t('layout.gtm-reviewing-as')}
          required
          value={reviewer}
          onChange={(event) => setReviewer(event.target.value)}
          placeholder={t('layout.gtm-reviewer-name-placeholder')}
          autoComplete="name"
        />
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-reviewing-as-hint')}
        </DsText>
      </div>
      <ToggleGroup
        type="single"
        value={status}
        onValueChange={(value) => {
          if (value) onStatusChange(value as ReviewStatus);
        }}
        aria-label={t('layout.gtm-review-filter-label')}
        className="justify-start"
      >
        {REVIEW_STATUSES.map((value) => (
          <ToggleGroupItem
            key={value}
            value={value}
            aria-label={t(`layout.gtm-filter-${value}`)}
          >
            {t(`layout.gtm-filter-${value}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-review-error', { message: error.message })}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {loading && items.length === 0 && !error ? (
        <div
          role="status"
          aria-label={t('layout.gtm-review-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : items.length === 0 && !error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-ds-12 text-center">
          <DsIcon icon={Inbox} recipe="illustration" aria-hidden />
          <DsText as="h2" role="title" weight="semibold" className="m-0">
            {t(`layout.gtm-review-empty-${status}`)}
          </DsText>
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-review-empty-body')}
          </DsText>
        </div>
      ) : (
        <ul
          aria-label={t('layout.gtm-review')}
          className="m-0 flex list-none flex-col gap-ds-16 p-0"
        >
          {items.map((view) => (
            <li key={view.item.id}>
              <ReviewCard
                view={view}
                reviewer={reviewerName}
                onApprove={onApprove}
                onReject={onReject}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ReviewCard({
  view,
  reviewer: name,
  onApprove,
  onReject,
}: {
  view: ReviewItemView;
  /** Trimmed name from "Reviewing as"; empty until it is set. */
  reviewer: string;
  onApprove: ReviewViewProps['onApprove'];
  onReject: ReviewViewProps['onReject'];
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { item, draft, brief } = view;
  const pending = item.status === 'pending';
  const failed = item.checks.filter((check) => !check.passed);
  const approveBlockedReason =
    failed.length > 0
      ? t('layout.gtm-approve-blocked', {
          checks: failed
            .map((check) => humanizeCheckName(check.name))
            .join(', '),
        })
      : !name
        ? t('layout.gtm-approve-needs-reviewer')
        : null;
  const blockedId = `gtm-approve-blocked-${item.id}`;

  const decide = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(
        t('layout.gtm-decision-failed', {
          message: caught instanceof Error ? caught.message : '',
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const title = brief?.account_id ?? draft?.account_id ?? item.subject_id;

  return (
    <Card
      data-status={item.status}
      className="flex flex-col gap-ds-16 p-ds-card-inset"
    >
      <div className="flex flex-wrap items-center gap-ds-12">
        <DsText as="h3" role="title" weight="semibold" className="m-0">
          {title}
        </DsText>
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {formatTime(view.created_at)}
        </DsText>
      </div>

      {draft ? (
        <DraftView draft={draft} />
      ) : (
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-review-no-draft')}
        </DsText>
      )}

      <div className="flex flex-col gap-ds-8">
        <DsText as="h4" role="base" weight="semibold" className="m-0">
          {t('layout.gtm-checks-title')}
        </DsText>
        <CheckList checks={item.checks} />
      </div>

      {brief ? (
        <details className="flex flex-col gap-ds-12">
          <summary className="cursor-pointer text-ds-text-base font-semibold text-ds-ink-default-default">
            {t('layout.gtm-review-evidence')}
          </summary>
          <div className="pt-ds-12">
            <BriefView brief={brief} />
          </div>
        </details>
      ) : null}

      {pending ? (
        <div className="flex flex-col gap-ds-12">
          {name ? (
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-decision-recorded-as', { name })}
            </DsText>
          ) : null}
          {rejecting ? (
            <Textarea
              title={t('layout.gtm-reject-reason')}
              aria-label={t('layout.gtm-reject-reason')}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          ) : null}
          {approveBlockedReason ? (
            <DsText
              id={blockedId}
              role="meta"
              className="m-0 text-ds-ink-muted-default"
            >
              {approveBlockedReason}
            </DsText>
          ) : null}
          {error ? (
            <Alert tone="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex flex-wrap items-center gap-ds-8">
            {rejecting ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  tone="error"
                  size="sm"
                  disabled={busy || !name || !reason.trim()}
                  onClick={() =>
                    void decide(() => onReject(item.id, name, reason.trim()))
                  }
                >
                  {t('layout.gtm-reject-confirm')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setRejecting(false);
                    setReason('');
                  }}
                >
                  {t('layout.cancel')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={busy || approveBlockedReason !== null}
                  aria-describedby={
                    approveBlockedReason ? blockedId : undefined
                  }
                  onClick={() => void decide(() => onApprove(item.id, name))}
                >
                  {t('layout.gtm-approve')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => setRejecting(true)}
                >
                  {t('layout.gtm-reject')}
                </Button>
              </>
            )}
          </div>
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-decision-final')}
          </DsText>
        </div>
      ) : (
        <div className="flex flex-col gap-ds-4">
          <DsText role="base" weight="semibold" className="m-0">
            {t(
              item.status === 'approved'
                ? 'layout.gtm-decided-approved'
                : 'layout.gtm-decided-rejected',
              {
                name: item.decided_by ?? '',
                time: formatTime(item.decided_at),
              }
            )}
          </DsText>
          {item.reason ? (
            <DsText role="base" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-decided-reason', { reason: item.reason })}
            </DsText>
          ) : null}
        </div>
      )}
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-nothing-sent')}
      </DsText>
    </Card>
  );
}
