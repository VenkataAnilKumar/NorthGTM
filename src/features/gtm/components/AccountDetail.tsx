// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, FileSearch } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useAccountReviewDecisions } from '../accountActivity';
import { gtmErrorMessage, type GtmApiError } from '../api';
import type { ResearchAccountForm } from '../hooks';
import type { ImportedAccount, ReviewItemView, RunRecord } from '../types';
import { AccountActivitySection } from './AccountActivity';
import {
  BriefView,
  CheckList,
  DraftView,
  NotResearchedTag,
  ReviewStatusTag,
  RunStatusTag,
  useFormatTime,
} from './Evidence';
import RemoveAccountConfirm from './RemoveAccountConfirm';
import ResearchAccountDialog from './ResearchAccountDialog';
import { RunStateAnnouncer, useRunCancel } from './RunActivity';

interface AccountDetailProps {
  domain: string;
  /** Runs for this account, newest first. */
  runs: RunRecord[];
  /** True until the first runs response arrives. */
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  /** Stop a running run; rejects with the reason when it cannot. */
  onCancel: (runId: string) => Promise<unknown>;
  onBack: () => void;
  onOpenReview: () => void;
  /** Header action for this account's Sessions, at the end of the row. */
  sessionAction?: ReactNode;
  /** Start research; offered when the account has none yet. */
  onResearch?: (form: ResearchAccountForm) => Promise<unknown>;
  /** The Space's persona and offer, filled in when research starts. */
  researchDefaults?: { persona: string; angle: string };
  /** This account as imported, when it was; shown as not researched until it has runs. */
  imported?: ImportedAccount | null;
  /** Remove the imported account; rejects with the reason when it can't. */
  onRemoveAccount?: (id: string) => Promise<unknown>;
  /** Called once the imported account is removed, to leave its page. */
  onAccountRemoved?: () => void;
  /**
   * Decided review items to show instead of loading them from the Brain,
   * for stories and tests.
   */
  reviewDecisions?: ReviewItemView[];
}

/** The latest research brief and draft for one account, with their evidence. */
export default function AccountDetail({
  domain,
  runs,
  loading,
  error,
  onRetry,
  onCancel,
  onBack,
  onOpenReview,
  sessionAction,
  onResearch,
  researchDefaults,
  imported = null,
  onRemoveAccount,
  onAccountRemoved,
  reviewDecisions,
}: AccountDetailProps) {
  const { t } = useTranslation();
  const [researchOpen, setResearchOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const removeImported = async (account: ImportedAccount) => {
    if (!onRemoveAccount) return;
    setRemoveError(null);
    try {
      await onRemoveAccount(account.id);
      onAccountRemoved?.();
    } catch (caught) {
      setRemoveError(
        t('layout.gtm-remove-failed', {
          domain: account.domain,
          message: gtmErrorMessage(caught),
        })
      );
    }
  };
  const formatTime = useFormatTime();
  const latest = runs[0];
  const result = latest?.result ?? null;
  // Once Cancel succeeds its button is gone; focus moves to the heading of
  // the cancelled state that replaces it.
  const cancelledHeading = useRef<HTMLHeadingElement>(null);
  const [focusCancelled, setFocusCancelled] = useState(false);
  const cancellation = useRunCancel(
    onCancel,
    useCallback(() => setFocusCancelled(true), [])
  );
  const loadedDecisions = useAccountReviewDecisions(
    runs,
    reviewDecisions === undefined
  );
  const decisions = reviewDecisions
    ? { ...loadedDecisions, data: reviewDecisions, error: null }
    : loadedDecisions;
  // The run keeps its review item as it was queued; a decision made since is
  // in the review items.
  const reviewItem = result?.review_item ?? null;
  const reviewStatus = useMemo(() => {
    if (!reviewItem) return null;
    const decided = decisions.data.find(
      (view) => view.item.id === reviewItem.id
    );
    return decided?.item.status ?? reviewItem.status;
  }, [decisions.data, reviewItem]);
  const latestState = latest?.state;
  useEffect(() => {
    if (focusCancelled && latestState === 'cancelled') {
      cancelledHeading.current?.focus();
      setFocusCancelled(false);
    }
  }, [focusCancelled, latestState]);

  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto p-ds-16">
      <RunStateAnnouncer runs={runs} ready={!loading} />
      <div className="flex flex-wrap items-center gap-ds-12">
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <DsIcon icon={ArrowLeft} aria-hidden />
          {t('layout.gtm-all-accounts')}
        </Button>
        <DsText as="h2" role="section" weight="semibold" className="m-0">
          {domain}
        </DsText>
        {latest ? (
          <RunStatusTag state={latest.state} />
        ) : imported ? (
          <NotResearchedTag />
        ) : null}
        {latest ? (
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {formatTime(latest.created_at)}
          </DsText>
        ) : null}
        {sessionAction ? <div className="ms-auto">{sessionAction}</div> : null}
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
        ) : error ? null : imported ? (
          <>
            {removeError ? (
              <Alert tone="error">
                <AlertDescription>{removeError}</AlertDescription>
              </Alert>
            ) : null}
            <HomeHubEmptyState
              icon={FileSearch}
              headingLevel="h3"
              title={t('layout.gtm-account-not-researched-title')}
              description={t('layout.gtm-account-imported-body', {
                time: formatTime(imported.created_at),
              })}
              actionLabel={
                onResearch ? t('layout.gtm-research-account') : undefined
              }
              actionVariant="primary"
              onAction={onResearch ? () => setResearchOpen(true) : undefined}
              secondaryActionLabel={
                onRemoveAccount ? t('layout.gtm-remove-account') : undefined
              }
              onSecondaryAction={
                onRemoveAccount ? () => setConfirmRemove(true) : undefined
              }
              announce={false}
            />
            <RemoveAccountConfirm
              domain={confirmRemove ? imported.domain : null}
              onClose={() => setConfirmRemove(false)}
              onConfirm={() => void removeImported(imported)}
            />
          </>
        ) : (
          <HomeHubEmptyState
            icon={FileSearch}
            headingLevel="h3"
            title={t('layout.gtm-account-not-found')}
            description={t('layout.gtm-account-empty-body')}
            actionLabel={
              onResearch ? t('layout.gtm-research-account') : undefined
            }
            actionVariant="primary"
            onAction={onResearch ? () => setResearchOpen(true) : undefined}
            announce={false}
          />
        )
      ) : latest.state === 'running' ? (
        <Card className="flex flex-col gap-ds-8 p-ds-card-inset">
          <DsText as="h3" role="title" weight="semibold" className="m-0">
            {t('layout.gtm-run-running')}
          </DsText>
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-run-running-body')}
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
              disabled={cancellation.cancelling(latest.id)}
              onClick={() => void cancellation.cancel(latest.id)}
            >
              {cancellation.cancelling(latest.id)
                ? t('layout.gtm-cancelling')
                : t('layout.gtm-cancel-run')}
            </Button>
          </div>
        </Card>
      ) : latest.state === 'cancelled' ? (
        <Card className="flex flex-col gap-ds-8 p-ds-card-inset">
          {/* DsText does not forward refs, so the focusable heading wraps it. */}
          <h3 ref={cancelledHeading} tabIndex={-1} className="m-0 outline-none">
            <DsText as="span" role="title" weight="semibold">
              {t('layout.gtm-run-cancelled-title')}
            </DsText>
          </h3>
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-run-cancelled-body')}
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
            {reviewStatus ? <ReviewStatusTag status={reviewStatus} /> : null}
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

      {runs.length > 0 ? (
        <AccountActivitySection
          domain={domain}
          runs={runs}
          decisions={decisions}
        />
      ) : null}

      {onResearch ? (
        <ResearchAccountDialog
          // Another account starts the form afresh with its own company.
          key={domain}
          open={researchOpen}
          onOpenChange={setResearchOpen}
          onSubmit={onResearch}
          defaults={{
            persona: researchDefaults?.persona ?? '',
            angle: researchDefaults?.angle ?? '',
            companyDomain: domain,
          }}
        />
      ) : null}
    </div>
  );
}
