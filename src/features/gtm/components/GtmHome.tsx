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
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { Tag } from '@/components/ui/tag';
import { ArrowRight, Telescope } from 'lucide-react';
import { useId, useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { accountDomain, deriveAccounts } from '../accounts';
import type { GtmApiError } from '../api';
import type { ReviewItemView, RunRecord } from '../types';
import { RunStatusTag, useFormatTime } from './Evidence';
import { RunStateAnnouncer } from './RunActivity';

/** Each Home list shows at most this many rows and links to the full view. */
export const HOME_LIST_LIMIT = 5;

/**
 * Home has nothing to show yet: both lists loaded without error and are
 * empty. Home then shows one empty state instead of its sections.
 */
export function isHomeEmpty({
  runs,
  runsLoading,
  runsError,
  pendingReview,
  pendingReviewLoading,
  pendingReviewError,
}: Pick<
  GtmHomeProps,
  | 'runs'
  | 'runsLoading'
  | 'runsError'
  | 'pendingReview'
  | 'pendingReviewLoading'
  | 'pendingReviewError'
>): boolean {
  return (
    !runsLoading &&
    !runsError &&
    runs.length === 0 &&
    !pendingReviewLoading &&
    !pendingReviewError &&
    pendingReview.length === 0
  );
}

interface GtmHomeProps {
  runs: RunRecord[];
  runsLoading: boolean;
  runsError: GtmApiError | null;
  onRetryRuns: () => void;
  pendingReview: ReviewItemView[];
  pendingReviewLoading: boolean;
  pendingReviewError: GtmApiError | null;
  onRetryPendingReview: () => void;
  /** Open the Research account dialog. */
  onStartResearch: () => void;
  onOpenReview: () => void;
  onOpenAccounts: () => void;
  onOpenAccount: (domain: string) => void;
  /** Open GTM setup for this Space, from the empty state. */
  onSetUp?: () => void;
  /** Runs Home doesn't list (No Space) exist, so Home is not a first run. */
  hasOtherWork?: boolean;
}

/**
 * Home: what needs a decision, what is still researching, and the accounts
 * researched last. Each section loads and fails on its own.
 */
export default function GtmHome({
  runs,
  runsLoading,
  runsError,
  onRetryRuns,
  pendingReview,
  pendingReviewLoading,
  pendingReviewError,
  onRetryPendingReview,
  onStartResearch,
  onOpenReview,
  onOpenAccounts,
  onOpenAccount,
  onSetUp,
  hasOtherWork = false,
}: GtmHomeProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const empty =
    !hasOtherWork &&
    isHomeEmpty({
      runs,
      runsLoading,
      runsError,
      pendingReview,
      pendingReviewLoading,
      pendingReviewError,
    });
  const running = useMemo(
    () =>
      runs
        // Like Accounts, a run without a company domain is not listed.
        .filter((run) => run.state === 'running' && accountDomain(run))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [runs]
  );
  const accounts = useMemo(() => deriveAccounts(runs), [runs]);
  // Before the first response there is nothing to list yet, only a skeleton.
  const runsPending = runsLoading && runs.length === 0 && !runsError;
  const reviewPending =
    pendingReviewLoading && pendingReview.length === 0 && !pendingReviewError;
  const runsKnown = !runsPending && !(runsError && runs.length === 0);
  const reviewKnown =
    !reviewPending && !(pendingReviewError && pendingReview.length === 0);

  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-stack-section overflow-y-auto px-ds-page-gutter py-ds-24">
      <RunStateAnnouncer runs={runs} ready={!runsLoading} />
      {empty ? (
        <HomeHubEmptyState
          icon={Telescope}
          headingLevel="h2"
          title={t('layout.gtm-home-empty-title')}
          description={t('layout.gtm-home-empty-body')}
          actionLabel={t('layout.gtm-research-account')}
          actionVariant="primary"
          onAction={onStartResearch}
          secondaryActionLabel={
            onSetUp ? t('layout.gtm-home-empty-set-up') : undefined
          }
          onSecondaryAction={onSetUp}
          announce={false}
        />
      ) : (
        <>
          <HomeSection
            title={t('layout.gtm-home-needs-review')}
            count={reviewKnown ? pendingReview.length : null}
            action={
              <SectionLink onClick={onOpenReview}>
                {t('layout.gtm-home-open-review')}
              </SectionLink>
            }
          >
            <SectionBody
              loading={reviewPending}
              loadingLabel={t('layout.gtm-review-loading')}
              error={
                pendingReviewError
                  ? t('layout.gtm-review-error', {
                      message: pendingReviewError.message,
                    })
                  : null
              }
              onRetry={onRetryPendingReview}
              empty={pendingReview.length === 0}
              emptyText={t('layout.gtm-review-empty-pending')}
            >
              <SectionList>
                {pendingReview.slice(0, HOME_LIST_LIMIT).map((view) => (
                  <ReviewRow key={view.item.id} view={view} />
                ))}
              </SectionList>
            </SectionBody>
          </HomeSection>

          <HomeSection
            title={t('layout.gtm-home-researching')}
            count={runsKnown ? running.length : null}
          >
            <SectionBody
              loading={runsPending}
              loadingLabel={t('layout.gtm-home-research-loading')}
              error={
                runsError
                  ? t('layout.gtm-home-research-error', {
                      message: runsError.message,
                    })
                  : null
              }
              onRetry={onRetryRuns}
              empty={running.length === 0}
              emptyText={t('layout.gtm-home-nothing-researching')}
            >
              <SectionList>
                {running.slice(0, HOME_LIST_LIMIT).map((run) => {
                  const domain = accountDomain(run);
                  return (
                    <SectionRow key={run.id}>
                      <DomainLink domain={domain} onOpen={onOpenAccount} />
                      <RunStatusTag state={run.state} />
                      <DsText role="meta" className="text-ds-ink-muted-default">
                        {t('layout.gtm-home-started', {
                          time: formatTime(run.created_at),
                        })}
                      </DsText>
                    </SectionRow>
                  );
                })}
              </SectionList>
            </SectionBody>
          </HomeSection>

          <HomeSection
            title={t('layout.gtm-home-recent-accounts')}
            action={
              <SectionLink onClick={onOpenAccounts}>
                {t('layout.gtm-all-accounts')}
              </SectionLink>
            }
          >
            <SectionBody
              loading={runsPending}
              loadingLabel={t('layout.gtm-accounts-loading')}
              error={
                runsError
                  ? t('layout.gtm-accounts-error', {
                      message: runsError.message,
                    })
                  : null
              }
              onRetry={onRetryRuns}
              empty={accounts.length === 0}
              emptyText={t('layout.gtm-accounts-empty-title')}
            >
              <SectionList>
                {accounts.slice(0, HOME_LIST_LIMIT).map((account) => (
                  <SectionRow key={account.domain}>
                    <DomainLink
                      domain={account.domain}
                      onOpen={onOpenAccount}
                    />
                    <RunStatusTag state={account.status} />
                    <DsText role="meta" className="text-ds-ink-muted-default">
                      {account.status === 'completed'
                        ? t('layout.gtm-home-account-counts', {
                            claims: account.claims,
                            unknowns: account.unknowns,
                          })
                        : formatTime(account.lastRunAt)}
                    </DsText>
                  </SectionRow>
                ))}
              </SectionList>
            </SectionBody>
          </HomeSection>

          <HomeSection title={t('layout.gtm-home-start-playbook')}>
            <div className="flex flex-wrap items-center gap-ds-control-gap">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onStartResearch}
              >
                {t('layout.gtm-playbook-account-outreach')}
              </Button>
            </div>
          </HomeSection>
        </>
      )}
    </div>
  );
}

/** One Home section: a card with a heading, an optional link, and its body. */
function HomeSection({
  title,
  count = null,
  action,
  children,
}: {
  title: string;
  /** Shown in the heading once known. */
  count?: number | null;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <Card className="flex flex-col gap-ds-stack-related p-ds-card-inset">
        <div className="flex flex-wrap items-center justify-between gap-ds-stack-related">
          <DsText
            as="h2"
            id={headingId}
            role="section"
            weight="semibold"
            className="min-w-0"
          >
            {count === null
              ? title
              : t('layout.gtm-home-section-count', { title, number: count })}
          </DsText>
          {action}
        </div>
        {children}
      </Card>
    </section>
  );
}

/** Loading, error and empty states shared by the list sections. */
function SectionBody({
  loading,
  loadingLabel,
  error,
  onRetry,
  empty,
  emptyText,
  children,
}: {
  loading: boolean;
  loadingLabel: string;
  error: string | null;
  onRetry: () => void;
  empty: boolean;
  emptyText: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <div role="status" aria-label={loadingLabel}>
        <Skeleton className="h-ds-control-md w-full" />
      </div>
    );
  }
  return (
    <>
      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
            <span>{error}</span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {empty ? (
        error ? null : (
          <DsText role="base" className="text-ds-ink-muted-default">
            {emptyText}
          </DsText>
        )
      ) : (
        children
      )}
    </>
  );
}

function SectionList({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-none flex-col p-0">{children}</ul>;
}

/** A list row: at least the 36px product-row height, wrapping when narrow. */
function SectionRow({ children }: { children: ReactNode }) {
  return (
    <li className="flex min-h-ds-control-lg min-w-0 flex-wrap items-center gap-x-ds-12 gap-y-ds-4">
      {children}
    </li>
  );
}

/** Navigation to a full GTM view, styled as a quiet text link. */
function SectionLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button type="button" variant="text" size="sm" onClick={onClick}>
      {children}
      <DsIcon icon={ArrowRight} aria-hidden />
    </Button>
  );
}

function DomainLink({
  domain,
  onOpen,
}: {
  domain: string;
  onOpen: (domain: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <Button
      type="button"
      variant="text"
      size="sm"
      className="max-w-full min-w-0"
      title={domain}
      aria-label={t('layout.gtm-open-account', { domain })}
      onClick={() => onOpen(domain)}
    >
      <span className="truncate">{domain}</span>
    </Button>
  );
}

function ReviewRow({ view }: { view: ReviewItemView }) {
  const { t } = useTranslation();
  const { item, draft, brief } = view;
  // The same title the Review card shows.
  const title = brief?.account_id ?? draft?.account_id ?? item.subject_id;
  const failed = item.checks.filter((check) => !check.passed).length;
  return (
    <SectionRow>
      <DsText
        role="base"
        weight="medium"
        className="max-w-full min-w-0 truncate"
        title={title}
      >
        {title}
      </DsText>
      {draft?.subject ? (
        <DsText
          role="base"
          className="max-w-full min-w-0 truncate text-ds-ink-muted-default"
          title={draft.subject}
        >
          {draft.subject}
        </DsText>
      ) : null}
      <Tag
        size="xs"
        variant="primary"
        emphasis="default"
        tone={failed > 0 ? 'error' : 'success'}
        text={t(
          failed > 0 ? 'layout.gtm-check-failed' : 'layout.gtm-check-passed'
        )}
      />
      <DsText role="meta" className="text-ds-ink-muted-default">
        {failed > 0
          ? t('layout.gtm-home-checks-failed', { count: failed })
          : t('layout.gtm-home-ready-to-approve')}
      </DsText>
    </SectionRow>
  );
}
