// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { APP_SHELL_CONTENT_SURFACE_CLASS } from '@/components/Layout/AppShellLayout';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { Tag } from '@/components/ui/tag';
import { cn } from '@/lib/utils';
import { useScene } from '@/store/sceneStore';
import { ArrowRight, ChevronRight, Telescope } from 'lucide-react';
import { useInView } from 'motion/react';
import { useId, useMemo, useRef, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { accountDomain, deriveAccounts } from '../accounts';
import type { GtmApiError } from '../api';
import type { PlaybooksState } from '../hooks';
import type { ReviewItemView, RunRecord } from '../types';
import { outputKindOf, reviewTitle } from './ContentViews';
import { ReadinessTag, RunStatusTag, useFormatTime } from './Evidence';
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
  /** The headline, for focus when Home opens. */
  headingRef?: Ref<HTMLHeadingElement>;
  runs: RunRecord[];
  runsLoading: boolean;
  runsError: GtmApiError | null;
  onRetryRuns: () => void;
  /** The newest pending drafts. */
  pendingReview: ReviewItemView[];
  /** Every pending draft in the Space, as the Brain counts them. */
  pendingReviewTotal?: number;
  pendingReviewLoading: boolean;
  pendingReviewError: GtmApiError | null;
  onRetryPendingReview: () => void;
  /** Open the Research account dialog. */
  onStartResearch: () => void;
  /** Every playbook NorthGTM ships. */
  playbooks: PlaybooksState;
  onOpenReview: () => void;
  /** Open Review on the item one run wrote. */
  onOpenReviewRun: (runId: string) => void;
  onOpenAccounts: () => void;
  onOpenAccount: (domain: string) => void;
  onOpenPlaybook: (playbookId: string) => void;
  /** Open GTM setup for this Space, from the empty state. */
  onSetUp?: () => void;
  /** Runs Home doesn't list (No Space) exist, so Home is not a first run. */
  hasOtherWork?: boolean;
}

/**
 * Home: a headline on the scene, then a sheet with what needs a decision, what
 * is still researching, the accounts researched last, and the playbooks. Each
 * section loads and fails on its own.
 */
export default function GtmHome({
  headingRef,
  runs,
  runsLoading,
  runsError,
  onRetryRuns,
  pendingReview,
  pendingReviewTotal = pendingReview.length,
  pendingReviewLoading,
  pendingReviewError,
  onRetryPendingReview,
  onStartResearch,
  playbooks,
  onOpenReview,
  onOpenReviewRun,
  onOpenAccounts,
  onOpenAccount,
  onOpenPlaybook,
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

  const draftCount = reviewKnown ? pendingReviewTotal : null;
  // Two runs on one account are one account being researched.
  const accountCount = runsKnown
    ? new Set(running.map(accountDomain)).size
    : null;
  const bandRef = useRef<HTMLDivElement>(null);
  const bandInView = useInView(bandRef, { initial: true });
  useScene({ lit: Boolean(accountCount), covered: !bandInView });

  return (
    <div className="scene-page scrollbar-always-visible @container flex min-h-0 flex-1 flex-col overflow-y-auto">
      <RunStateAnnouncer runs={runs} ready={!runsLoading} />
      <div ref={bandRef} data-frame className="scene-band shrink-0">
        <div className="scene-band-text flex max-w-full flex-col justify-end gap-ds-16 px-ds-32 pt-ds-16 pb-ds-24">
          <h1 ref={headingRef} tabIndex={-1} className="m-0 outline-none">
            <Headline
              drafts={reviewPending ? undefined : draftCount}
              accounts={runsPending ? undefined : accountCount}
            />
          </h1>
          {empty ? null : (
            <div className="flex flex-wrap items-center gap-ds-control-gap">
              {draftCount ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={onOpenReview}
                >
                  {t('layout.gtm-home-open-review')}
                </Button>
              ) : null}
              <Button
                type="button"
                variant={draftCount ? 'outline' : 'primary'}
                size="md"
                onClick={onStartResearch}
              >
                {t('layout.gtm-research-account')}
              </Button>
            </div>
          )}
        </div>
      </div>
      <div
        className={cn(
          APP_SHELL_CONTENT_SURFACE_CLASS,
          'h-auto shrink-0 grow rounded-tl-ds-sheet px-ds-32 py-ds-24'
        )}
      >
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
          <div className="flex flex-col gap-x-ds-48 gap-y-ds-stack-section @min-[960px]:flex-row">
            <div className="flex min-w-0 flex-col gap-ds-stack-section @min-[960px]:flex-[3_1_0]">
              <HomeSection
                title={t('layout.gtm-home-needs-review')}
                count={reviewKnown ? pendingReviewTotal : null}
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
                      <ReviewRow
                        key={view.item.id}
                        view={view}
                        onOpen={() => onOpenReviewRun(view.run_id)}
                      />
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
                        <SectionRow
                          key={run.id}
                          end={
                            <>
                              <RunStatusTag state={run.state} />
                              <RowNote>
                                {t('layout.gtm-home-started', {
                                  time: formatTime(run.created_at),
                                })}
                              </RowNote>
                            </>
                          }
                        >
                          <RowName
                            name={domain}
                            label={t('layout.gtm-open-account', { domain })}
                            onOpen={() => onOpenAccount(domain)}
                          />
                        </SectionRow>
                      );
                    })}
                  </SectionList>
                </SectionBody>
              </HomeSection>
            </div>
            <div className="flex min-w-0 flex-col gap-ds-stack-section @min-[960px]:flex-[2_1_0]">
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
                      <SectionRow
                        key={account.domain}
                        end={
                          <>
                            <RunStatusTag state={account.status} />
                            <RowNote>
                              {account.status === 'completed'
                                ? t('layout.gtm-home-account-counts', {
                                    claims: account.claims,
                                    unknowns: account.unknowns,
                                  })
                                : formatTime(account.lastRunAt)}
                            </RowNote>
                          </>
                        }
                      >
                        <RowName
                          name={account.domain}
                          label={t('layout.gtm-open-account', {
                            domain: account.domain,
                          })}
                          onOpen={() => onOpenAccount(account.domain)}
                        />
                      </SectionRow>
                    ))}
                  </SectionList>
                </SectionBody>
              </HomeSection>
              <HomeSection title={t('layout.gtm-home-start-playbook')}>
                <SectionBody
                  loading={playbooks.loading && playbooks.data.length === 0}
                  loadingLabel={t('layout.gtm-playbooks-loading')}
                  error={
                    playbooks.error
                      ? t('layout.gtm-playbooks-error', {
                          message: playbooks.error.message,
                        })
                      : null
                  }
                  onRetry={() => void playbooks.refresh()}
                >
                  <SectionList>
                    {playbooks.data.map((playbook) => (
                      <li key={playbook.id} className={ROW_LINE_CLASS}>
                        <Button
                          type="button"
                          variant="text"
                          size="md"
                          className="w-full justify-between !px-0 no-underline hover:underline"
                          onClick={() => onOpenPlaybook(playbook.id)}
                        >
                          <span className="truncate">{playbook.name}</span>
                          <DsIcon icon={ChevronRight} aria-hidden />
                        </Button>
                      </li>
                    ))}
                  </SectionList>
                </SectionBody>
              </HomeSection>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The headline's two lines. A count is undefined while it loads; a line whose
 * count failed (null) is left out, and its section says why.
 */
function Headline({
  drafts,
  accounts,
}: {
  drafts: number | null | undefined;
  accounts: number | null | undefined;
}) {
  const { t } = useTranslation();
  const draftLine =
    drafts === 0
      ? t('layout.gtm-home-no-drafts')
      : t('layout.gtm-home-drafts-wait', { count: drafts ?? 0 });
  const accountLine =
    accounts === 0
      ? t('layout.gtm-home-no-research')
      : t('layout.gtm-home-researching-accounts', { count: accounts ?? 0 });
  const unknown = drafts == null && accounts == null;
  const failed = drafts === null && accounts === null;
  return (
    <DsText
      as="span"
      serif
      role="page"
      className="flex flex-col text-ds-ink-default-default @min-[960px]:!text-ds-text-display"
    >
      {unknown ? (
        <span className={failed ? undefined : 'sr-only'}>
          {t('layout.gtm-home')}
        </span>
      ) : null}
      {drafts === undefined ? (
        <HeadlineSkeleton />
      ) : drafts === null ? null : (
        <span>{draftLine}</span>
      )}{' '}
      {accounts === undefined ? (
        <HeadlineSkeleton />
      ) : accounts === null ? null : (
        <span className="text-ds-ink-muted-default">{accountLine}</span>
      )}
    </DsText>
  );
}

function HeadlineSkeleton() {
  return <Skeleton className="my-ds-4 h-[1lh] w-1/3" aria-hidden />;
}

/** One Home section: a heading, an optional link, and its rows. */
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
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-ds-stack-related"
    >
      <div className="flex min-h-ds-control-sm flex-wrap items-center justify-between gap-x-ds-12">
        <DsText
          as="h2"
          id={headingId}
          role="body-large"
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
    </section>
  );
}

/** Loading, error and empty states shared by the list sections. */
function SectionBody({
  loading,
  loadingLabel,
  error,
  onRetry,
  empty = false,
  emptyText,
  children,
}: {
  loading: boolean;
  loadingLabel: string;
  error: string | null;
  onRetry: () => void;
  empty?: boolean;
  emptyText?: string;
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

const ROW_LINE_CLASS =
  'border-0 border-x-0 border-y-0 border-t border-solid border-ds-hairline-subtle-default';

/** A list row; its state and time move under the name when it is narrow. */
function SectionRow({
  children,
  end,
}: {
  children: ReactNode;
  end: ReactNode;
}) {
  return (
    <li
      className={cn(
        ROW_LINE_CLASS,
        'flex min-h-ds-control-xl min-w-0 flex-wrap items-center gap-x-ds-12 gap-y-ds-4 py-ds-4'
      )}
    >
      <div className="flex min-w-0 flex-auto items-center gap-ds-12">
        {children}
      </div>
      <div className="flex max-w-full min-w-0 items-center gap-ds-12">
        {end}
      </div>
    </li>
  );
}

/** A row's time or counts, after its state. */
function RowNote({ children }: { children: ReactNode }) {
  return (
    <DsText role="meta" className="shrink-0 text-ds-ink-muted-default">
      {children}
    </DsText>
  );
}

/** What a row is about, as a link to it. */
function RowName({
  name,
  label,
  onOpen,
}: {
  name: string;
  label?: string;
  onOpen: () => void;
}) {
  return (
    <Button
      type="button"
      variant="text"
      size="sm"
      className="max-w-full min-w-0 !px-0 no-underline hover:underline"
      title={name}
      aria-label={label}
      onClick={onOpen}
    >
      <DsText as="span" serif role="title" className="truncate">
        {name}
      </DsText>
    </Button>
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
    <Button
      type="button"
      variant="text"
      size="sm"
      className="!px-0 no-underline hover:underline"
      onClick={onClick}
    >
      {children}
      <DsIcon icon={ArrowRight} aria-hidden />
    </Button>
  );
}

function ReviewRow({
  view,
  onOpen,
}: {
  view: ReviewItemView;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const subject = view.draft?.subject;
  return (
    <SectionRow
      end={
        <>
          <ReadinessTag checks={view.item.checks} />
          <RowNote>{formatTime(view.created_at)}</RowNote>
        </>
      }
    >
      <RowName name={reviewTitle(view)} onOpen={onOpen} />
      <Tag
        size="xxs"
        variant="outline"
        className="shrink-0"
        text={t(`layout.gtm-kind-${outputKindOf(view)}`)}
      />
      {subject ? (
        <DsText
          role="base"
          className="w-ds-64 min-w-0 grow truncate text-ds-ink-muted-default"
          title={subject}
        >
          {subject}
        </DsText>
      ) : null}
    </SectionRow>
  );
}
