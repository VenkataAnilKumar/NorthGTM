// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { ArrowLeft, FileSearch, MoreHorizontal } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useAccountReviewDecisions } from '../accountActivity';
import { gtmErrorMessage, type GtmApiError } from '../api';
import type { ResearchAccountForm } from '../hooks';
import { useContacts } from '../hubspot';
import type {
  DeletionTarget,
  ImportedAccount,
  ReviewItemView,
  RunRecord,
} from '../types';
import { focusAfterDialogs } from '../useReturnFocus';
import { AccountActivitySection } from './AccountActivity';
import ContactsCard from './ContactsCard';
import { currentOutput, EditedByLine, SequenceView } from './ContentViews';
import DeleteRecordsDialog from './DeleteRecordsDialog';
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
import {
  RunStateAnnouncer,
  RunStateCard,
  StartedByAgentLine,
  useRunCancel,
} from './RunActivity';
import { DraftSavesLine } from './SaveToDrafts';

interface AccountDetailProps {
  domain: string;
  /** Runs for this account shown so far, newest first. */
  runs: RunRecord[];
  /** True until the first runs response arrives. */
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  /** Runs the next Show more adds to Activity; 0 when all are shown. */
  moreCount?: number;
  onShowMore?: () => void;
  /** Stop a running run; rejects with the reason when it cannot. */
  onCancel: (runId: string) => Promise<unknown>;
  onBack: () => void;
  /** Open Review on the item one run wrote. */
  onOpenReview: (runId: string) => void;
  /** Header action for this account's Sessions, at the end of the row. */
  sessionAction?: ReactNode;
  /** Start research; offered when the account has none yet. */
  onResearch?: (form: ResearchAccountForm) => Promise<unknown>;
  /** The Space's persona and offer, filled in when research starts. */
  researchDefaults?: { persona: string; angle: string };
  /** This account as imported, when it was; shown as not researched until it has runs. */
  imported?: ImportedAccount | null;
  /** The active Space, whose HubSpot contacts for this domain are shown. */
  spaceId?: string | null;
  /** Remove the imported account; rejects with the reason when it can't. */
  onRemoveAccount?: (id: string) => Promise<unknown>;
  /** Called once the imported account is removed, to leave its page. */
  onAccountRemoved?: () => void;
  /**
   * Decided review items to show instead of loading them from the Brain,
   * for stories and tests.
   */
  reviewDecisions?: ReviewItemView[];
  /** Offer Delete account and Delete run: false in a read-only Space (D-13). */
  canDelete?: boolean;
  /**
   * Records were deleted, with what to announce; `leave` when the account
   * is gone, so the page returns to Accounts.
   */
  onDeleted?: (announcement: string, leave: boolean) => void;
}

/** The latest research brief and draft for one account, with their evidence. */
export default function AccountDetail({
  domain,
  runs,
  loading,
  error,
  onRetry,
  moreCount = 0,
  onShowMore,
  onCancel,
  onBack,
  onOpenReview,
  sessionAction,
  onResearch,
  researchDefaults,
  imported = null,
  spaceId = null,
  onRemoveAccount,
  onAccountRemoved,
  reviewDecisions,
  canDelete = false,
  onDeleted,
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
  const contacts = useContacts(spaceId, domain);
  const pageHeadingId = useId();
  const latest = runs[0];
  const result = latest?.result ?? null;
  const current = result ? currentOutput(result) : null;
  // Without a brief or contacts, the side column has the whole width.
  const hasMain = Boolean(result?.brief) || contacts.contacts.length > 0;
  const outputTitle = t(
    result?.sequence ? 'layout.gtm-sequence-title' : 'layout.gtm-draft-title'
  );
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
  const decidedView = useMemo(
    () =>
      reviewItem
        ? (decisions.data.find((view) => view.item.id === reviewItem.id) ??
          null)
        : null,
    [decisions.data, reviewItem]
  );
  const reviewStatus = reviewItem
    ? (decidedView?.item.status ?? reviewItem.status)
    : null;
  // Delete account opens from the menu once focus is back on its button,
  // so the dialog gives focus back there when cancelled.
  const deleteFromMenu = useRef(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deletingRun, setDeletingRun] = useState<RunRecord | null>(null);
  const activityHeading = useRef<HTMLHeadingElement>(null);
  const accountTarget: DeletionTarget = spaceId
    ? { space_id: spaceId, domains: [domain] }
    : { no_space: true, domains: [domain] };
  const runDeleted = () => {
    // The account is gone once its last run goes and it wasn't imported.
    const leave = runs.length === 1 && moreCount === 0 && !imported;
    setDeletingRun(null);
    onDeleted?.(t('layout.gtm-deleted-run'), leave);
    if (!leave) {
      focusAfterDialogs(
        () => activityHeading.current ?? document.getElementById(pageHeadingId)
      );
    }
  };
  const latestState = latest?.state;
  useEffect(() => {
    if (focusCancelled && latestState === 'cancelled') {
      cancelledHeading.current?.focus();
      setFocusCancelled(false);
    }
  }, [focusCancelled, latestState]);

  return (
    <div className="scrollbar-always-visible @container flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto px-ds-32 pt-ds-8 pb-ds-32">
      <RunStateAnnouncer runs={runs} ready={!loading} />
      <Button
        type="button"
        variant="text"
        size="sm"
        className="self-start !px-0 no-underline hover:underline"
        onClick={onBack}
      >
        <DsIcon icon={ArrowLeft} aria-hidden />
        {t('layout.gtm-all-accounts')}
      </Button>
      <div className="flex flex-wrap items-center gap-ds-12">
        <DsText
          as="h2"
          id={pageHeadingId}
          tabIndex={-1}
          role="page"
          serif
          className="m-0 min-w-0 break-words outline-none"
        >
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
        <StartedByAgentLine startedByAgent={latest?.started_by_agent} />
        {sessionAction || canDelete ? (
          <div className="ms-auto flex items-center gap-ds-control-gap">
            {sessionAction}
            {canDelete ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    buttonContent="icon-only"
                    aria-label={t('layout.gtm-account-actions')}
                  >
                    <DsIcon
                      icon={MoreHorizontal}
                      recipe="main-compact"
                      aria-hidden
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  onCloseAutoFocus={() => {
                    if (!deleteFromMenu.current) return;
                    deleteFromMenu.current = false;
                    setDeletingAccount(true);
                  }}
                >
                  <DropdownMenuItem
                    onSelect={() => {
                      deleteFromMenu.current = true;
                    }}
                  >
                    {t('layout.gtm-delete-account')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        ) : null}
      </div>

      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-nothing-sent')}
      </DsText>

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
              description={t(
                imported.source === 'hubspot'
                  ? 'layout.gtm-account-imported-hubspot-body'
                  : 'layout.gtm-account-imported-body',
                { time: formatTime(imported.created_at) }
              )}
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
              contactCount={contacts.contacts.length}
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
      ) : (
        <RunStateCard
          run={latest}
          cancellation={cancellation}
          cancelledHeading={cancelledHeading}
        />
      )}

      <div className="flex flex-col gap-x-ds-40 gap-y-ds-24 @min-[960px]:flex-row">
        <div
          className={
            hasMain ? 'flex min-w-0 flex-1 flex-col gap-ds-24' : 'contents'
          }
        >
          {result?.brief ? (
            <section
              aria-label={t('layout.gtm-brief-title')}
              className="flex flex-col gap-ds-8"
            >
              <DsText
                as="h3"
                role="body-large"
                weight="semibold"
                className="m-0"
              >
                {t('layout.gtm-brief-title')}
              </DsText>
              <BriefView brief={result.brief} />
            </section>
          ) : null}
          {spaceId ? (
            <ContactsCard
              spaceId={spaceId}
              domain={domain}
              contacts={contacts.contacts}
              onDeleted={() => {
                contacts.setContacts([]);
                document.getElementById(pageHeadingId)?.focus();
              }}
            />
          ) : null}
        </div>
        <div
          className={cn(
            'flex min-w-0 flex-col gap-ds-24',
            hasMain ? '@min-[960px]:w-[344px] @min-[960px]:shrink-0' : 'flex-1'
          )}
        >
          {result && (current?.draft || current?.sequence) ? (
            <section aria-label={outputTitle}>
              <Card className="flex flex-col gap-ds-12 p-ds-card-inset">
                <div className="flex flex-wrap items-center gap-ds-8">
                  <DsText
                    as="h3"
                    role="body-large"
                    weight="semibold"
                    className="m-0"
                  >
                    {outputTitle}
                  </DsText>
                  {reviewStatus ? (
                    <ReviewStatusTag status={reviewStatus} />
                  ) : null}
                  {result.review_item ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="ms-auto"
                      onClick={() => onOpenReview(latest.id)}
                    >
                      {t('layout.gtm-open-in-review')}
                    </Button>
                  ) : null}
                </div>
                <EditedByLine result={result} />
                {decidedView ? <DraftSavesLine view={decidedView} /> : null}
                {current.sequence ? (
                  // Each email shows its own checks.
                  <SequenceView
                    sequence={current.sequence}
                    checks={result.checks}
                  />
                ) : current.draft ? (
                  <>
                    <DraftView draft={current.draft} />
                    <div className="flex flex-col gap-ds-8">
                      <DsText
                        as="h4"
                        role="base"
                        weight="semibold"
                        className="m-0"
                      >
                        {t('layout.gtm-checks-title')}
                      </DsText>
                      <CheckList checks={result.checks} />
                    </div>
                  </>
                ) : null}
              </Card>
            </section>
          ) : null}
          {runs.length > 0 ? (
            <AccountActivitySection
              domain={domain}
              runs={runs}
              decisions={decisions}
              moreCount={moreCount}
              onShowMore={onShowMore}
              onDeleteRun={canDelete ? setDeletingRun : undefined}
              headingRef={activityHeading}
            />
          ) : null}
        </div>
      </div>

      {canDelete ? (
        <>
          <DeleteRecordsDialog
            target={deletingAccount ? accountTarget : null}
            title={t('layout.gtm-delete-account-title', { domain })}
            accounts="one"
            onClose={() => setDeletingAccount(false)}
            onDeleted={() => {
              setDeletingAccount(false);
              onDeleted?.(t('layout.gtm-deleted-account', { domain }), true);
            }}
          />
          <DeleteRecordsDialog
            target={deletingRun ? { run_id: deletingRun.id } : null}
            title={t('layout.gtm-delete-run-title')}
            onClose={() => setDeletingRun(null)}
            onDeleted={runDeleted}
          />
        </>
      ) : null}

      {onResearch ? (
        <ResearchAccountDialog
          // Another account starts the form afresh with its own company.
          key={domain}
          open={researchOpen}
          onOpenChange={setResearchOpen}
          onSubmit={onResearch}
          contacts={contacts.contacts}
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
