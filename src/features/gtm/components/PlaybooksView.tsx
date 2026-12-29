// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
import { ArrowLeft, BookOpen } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccountReviewDecisions } from '../accountActivity';
import { runTarget } from '../accounts';
import { digestExportName, useDealExports } from '../deals';
import {
  isAccountPlaybook,
  usePlaybooks,
  type GtmRunsState,
  type ResearchAccountForm,
} from '../hooks';
import {
  usePlaybookRunPages,
  useRunById,
  type RunPagesState,
} from '../runPages';
import { useSearchConfigured } from '../searchSettings';
import {
  PIPELINE_DIGEST_PLAYBOOK_ID,
  type AccountPlaybookId,
  type DealExport,
  type Playbook,
  type ReviewStatus,
  type RunRecord,
} from '../types';
import { focusAfterDialogs } from '../useReturnFocus';
import { currentOutput, EditedByLine, OutputView } from './ContentViews';
import DeleteRecordsDialog from './DeleteRecordsDialog';
import DigestView from './DigestView';
import {
  BriefView,
  CheckList,
  ReviewStatusTag,
  RunStatusTag,
  useFormatTime,
} from './Evidence';
import ResearchAccountDialog from './ResearchAccountDialog';
import { RunStateCard, StartedByAgentLine, useRunCancel } from './RunActivity';
import StartPlaybookDialog from './StartPlaybookDialog';

const OUTPUT_KEYS: Record<string, string> = {
  research_brief: 'layout.gtm-output-research-brief',
  draft: 'layout.gtm-output-draft',
  sequence: 'layout.gtm-kind-sequence',
  battlecard: 'layout.gtm-kind-battlecard',
  launch_kit: 'layout.gtm-kind-launch_kit',
  pipeline_digest: 'layout.gtm-kind-pipeline_digest',
};

/** Why a playbook can't start here, or null when it can. */
function useUnavailableReason(spaceId: string | null, readOnly: boolean) {
  const { t } = useTranslation();
  const searchConfigured = useSearchConfigured(true);
  return (playbook: Playbook): string | null => {
    // A digest runs on a Space's export, in a Space that can change (A-16).
    if (playbook.id === PIPELINE_DIGEST_PLAYBOOK_ID) {
      if (!spaceId) return t('layout.gtm-digest-no-space');
      if (readOnly) return t('layout.gtm-digest-read-only');
    }
    if (playbook.requires.includes('search') && searchConfigured === false)
      return t('layout.gtm-playbook-needs-search');
    if (playbook.requires.includes('browser') && !isDesktop())
      return t('layout.gtm-playbook-needs-browser');
    return null;
  };
}

interface PlaybooksViewProps {
  spaceId: string | null;
  /** The Space can't be changed; a digest can't be run in it. */
  readOnly?: boolean;
  /** A run's page offers Delete run: false in a read-only Space (D-13). */
  canDelete?: boolean;
  runs: GtmRunsState;
  playbookId: string | null;
  runId: string | null;
  /** The Space's persona and Offer, for the start forms. */
  researchDefaults?: { persona: string; angle: string };
  onOpenPlaybook: (playbookId: string | null) => void;
  onOpenRun: (playbookId: string, runId: string) => void;
  onOpenAccount: (domain: string) => void;
  onOpenReview: () => void;
  onOpenDeals?: () => void;
}

/** What a run is for: the account or page, or a digest's export. */
function runFor(run: RunRecord, exports: readonly DealExport[]): string {
  return run.playbook_id === PIPELINE_DIGEST_PLAYBOOK_ID
    ? (digestExportName(run, exports) ?? run.id)
    : runTarget(run);
}

/**
 * Playbooks: every playbook with Start, one playbook's runs, and the page
 * of a battlecard or launch kit run. Draft and sequence runs open their
 * account page instead.
 */
export default function PlaybooksView({
  spaceId,
  readOnly = false,
  canDelete = false,
  runs,
  playbookId,
  runId,
  researchDefaults,
  onOpenPlaybook,
  onOpenRun,
  onOpenAccount,
  onOpenReview,
  onOpenDeals,
}: PlaybooksViewProps) {
  const { t } = useTranslation();
  const playbooks = usePlaybooks();
  const unavailable = useUnavailableReason(spaceId, readOnly);
  const [researchPlaybook, setResearchPlaybook] =
    useState<AccountPlaybookId | null>(null);
  const [starting, setStarting] = useState<Playbook | null>(null);
  const start = (playbook: Playbook) => {
    if (isAccountPlaybook(playbook.id)) setResearchPlaybook(playbook.id);
    else setStarting(playbook);
  };
  const playbook = playbookId
    ? (playbooks.data.find((item) => item.id === playbookId) ?? null)
    : null;
  // Kept here, so runs added with Show more stay when a run's page opens.
  const list = usePlaybookRunPages(playbookId, spaceId);
  // Outlives the run's page, so "Run deleted" is read on the playbook's.
  const [announcement, setAnnouncement] = useState('');
  const playbookHeading = useRef<HTMLHeadingElement>(null);

  let body;
  if (playbooks.loading && playbooks.data.length === 0) {
    body = (
      <div
        role="status"
        aria-label={t('layout.gtm-playbooks-loading')}
        className="flex flex-col gap-ds-8"
      >
        <Skeleton className="h-ds-control-md w-full" />
        <Skeleton className="h-ds-control-md w-full" />
        <Skeleton className="h-ds-control-md w-full" />
      </div>
    );
  } else if (playbooks.error) {
    body = (
      <Alert tone="error">
        <AlertDescription className="flex items-center justify-between gap-ds-12">
          <span>
            {t('layout.gtm-playbooks-error', {
              message: playbooks.error.message,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void playbooks.refresh()}
          >
            {t('layout.gtm-retry')}
          </Button>
        </AlertDescription>
      </Alert>
    );
  } else if (playbook && runId) {
    body = (
      <RunPage
        playbook={playbook}
        runId={runId}
        spaceId={spaceId}
        runs={runs}
        list={list}
        onBack={() => onOpenPlaybook(playbook.id)}
        onOpenReview={onOpenReview}
        canDelete={canDelete}
        onDeleted={() => {
          setAnnouncement(t('layout.gtm-deleted-run'));
          onOpenPlaybook(playbook.id);
          focusAfterDialogs(() => playbookHeading.current);
        }}
      />
    );
  } else if (playbook) {
    body = (
      <PlaybookPage
        playbook={playbook}
        spaceId={spaceId}
        list={list}
        headingRef={playbookHeading}
        unavailableReason={unavailable(playbook)}
        onStart={() => start(playbook)}
        onBack={() => onOpenPlaybook(null)}
        onOpenRun={(run) => {
          if (isAccountPlaybook(run.playbook_id)) onOpenAccount(runTarget(run));
          else onOpenRun(playbook.id, run.id);
        }}
      />
    );
  } else if (playbooks.data.length === 0) {
    body = (
      <HomeHubEmptyState
        icon={BookOpen}
        headingLevel="h2"
        title={t('layout.gtm-playbooks-empty')}
        announce={false}
      />
    );
  } else {
    body = (
      <>
        <Alert tone="information" role="note">
          <AlertDescription>
            {t('layout.gtm-playbooks-description')}
          </AlertDescription>
        </Alert>
        <ul className="m-0 flex list-none flex-col gap-ds-16 p-0">
          {playbooks.data.map((item) => (
            <li key={item.id}>
              <PlaybookCard
                playbook={item}
                unavailableReason={unavailable(item)}
                onStart={() => start(item)}
                onOpenRuns={() => onOpenPlaybook(item.id)}
              />
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto p-ds-16">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {body}
      <ResearchAccountDialog
        // A new Space starts the form afresh with its defaults.
        key={spaceId ?? ''}
        open={researchPlaybook !== null}
        onOpenChange={(open) => {
          if (!open) setResearchPlaybook(null);
        }}
        // The account page shows the run and its draft or sequence, as the
        // run table does for account playbooks.
        onSubmit={async (form: ResearchAccountForm) => {
          const run = await runs.research(form);
          onOpenAccount(runTarget(run));
        }}
        defaults={researchDefaults}
        playbookId={researchPlaybook ?? undefined}
      />
      <StartPlaybookDialog
        playbook={starting}
        onOpenChange={(open) => {
          if (!open) setStarting(null);
        }}
        defaults={researchDefaults}
        onSubmit={runs.startPlaybook}
        onStarted={(run) => onOpenRun(run.playbook_id, run.id)}
        spaceId={spaceId}
        onOpenDeals={onOpenDeals}
      />
    </div>
  );
}

function PlaybookFacts({ playbook }: { playbook: Playbook }) {
  const { t } = useTranslation();
  const inputs = playbook.inputs
    .map((input) =>
      input.required
        ? input.label
        : `${input.label} ${t('layout.optional-parenthetical')}`
    )
    .join(', ');
  const outputs = playbook.outputs
    .map((output) =>
      Object.hasOwn(OUTPUT_KEYS, output.kind)
        ? t(OUTPUT_KEYS[output.kind])
        : output.name
    )
    .join(', ');
  return (
    <>
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-playbook-inputs', { inputs })}
      </DsText>
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-playbook-outputs', { outputs })}
      </DsText>
    </>
  );
}

function StartOrReason({
  reason,
  onStart,
}: {
  reason: string | null;
  onStart: () => void;
}) {
  const { t } = useTranslation();
  return reason ? (
    <DsText role="meta" className="m-0 text-ds-ink-muted-default">
      {reason}
    </DsText>
  ) : (
    <Button type="button" variant="secondary" size="sm" onClick={onStart}>
      {t('layout.gtm-start')}
    </Button>
  );
}

function PlaybookCard({
  playbook,
  unavailableReason,
  onStart,
  onOpenRuns,
}: {
  playbook: Playbook;
  unavailableReason: string | null;
  onStart: () => void;
  onOpenRuns: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card className="flex flex-col gap-ds-8 p-ds-card-inset">
      <DsText as="h2" role="title" weight="semibold" className="m-0">
        {playbook.name}
      </DsText>
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {playbook.description}
      </DsText>
      <PlaybookFacts playbook={playbook} />
      <div className="flex flex-wrap items-center gap-ds-8 pt-ds-4">
        <StartOrReason reason={unavailableReason} onStart={onStart} />
        <Button type="button" variant="ghost" size="sm" onClick={onOpenRuns}>
          {t('layout.gtm-playbook-runs')}
        </Button>
      </div>
    </Card>
  );
}

/** The review status a run's item has now, after any decision since. */
function useCurrentReviewStatus(runs: RunRecord[]) {
  const decisions = useAccountReviewDecisions(runs);
  return (run: RunRecord): ReviewStatus | null => {
    const item = run.result?.review_item;
    if (!item) return null;
    const decided = decisions.data.find((view) => view.item.id === item.id);
    return decided?.item.status ?? item.status;
  };
}

function PlaybookPage({
  playbook,
  spaceId,
  list,
  headingRef,
  unavailableReason,
  onStart,
  onBack,
  onOpenRun,
}: {
  playbook: Playbook;
  spaceId: string | null;
  list: RunPagesState;
  /** Takes focus after a run of this playbook is deleted. */
  headingRef: RefObject<HTMLHeadingElement>;
  unavailableReason: string | null;
  onStart: () => void;
  onBack: () => void;
  onOpenRun: (run: RunRecord) => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const reviewStatus = useCurrentReviewStatus(list.runs);
  // After Show more, focus moves to the first run it added.
  const runButtons = useRef(new Map<string, HTMLButtonElement>());
  const lastBefore = useRef<string | null>(null);
  useEffect(() => {
    const last = lastBefore.current;
    if (last === null) return;
    const at = list.runs.findIndex((run) => run.id === last);
    if (at < 0 || at === list.runs.length - 1) return;
    lastBefore.current = null;
    runButtons.current.get(list.runs[at + 1].id)?.focus();
  }, [list.runs]);
  const showMore = () => {
    lastBefore.current = list.runs[list.runs.length - 1]?.id ?? null;
    void list.showMore();
  };
  // A digest run names its export; a deleted one is named by its digest.
  const exports = useDealExports(
    playbook.id === PIPELINE_DIGEST_PLAYBOOK_ID ? spaceId : null
  );

  return (
    <div className="flex flex-col gap-ds-16">
      <div>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <DsIcon icon={ArrowLeft} aria-hidden />
          {t('layout.gtm-all-playbooks')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-ds-12">
        {/* DsText does not forward refs, so the focusable heading wraps it. */}
        <h2 ref={headingRef} tabIndex={-1} className="m-0 outline-none">
          <DsText as="span" role="page" serif>
            {playbook.name}
          </DsText>
        </h2>
        <StartOrReason reason={unavailableReason} onStart={onStart} />
      </div>
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {playbook.description}
      </DsText>
      {list.error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-playbook-runs-error', {
                message: list.error.message,
              })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void list.refresh()}
            >
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {list.loading && list.runs.length === 0 ? (
        <div
          role="status"
          aria-label={t('layout.gtm-playbooks-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : list.runs.length === 0 ? (
        list.error ? null : (
          <HomeHubEmptyState
            icon={BookOpen}
            headingLevel="h3"
            title={t('layout.gtm-playbook-no-runs')}
            actionLabel={unavailableReason ? undefined : t('layout.gtm-start')}
            actionVariant="primary"
            onAction={unavailableReason ? undefined : onStart}
            announce={false}
          />
        )
      ) : (
        <Table aria-label={playbook.name}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('layout.gtm-col-started')}</TableHead>
              <TableHead>{t('layout.gtm-col-for')}</TableHead>
              <TableHead>{t('layout.gtm-col-state')}</TableHead>
              <TableHead>{t('layout.gtm-col-review')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.runs.map((run) => {
              const status = reviewStatus(run);
              return (
                <TableRow key={run.id}>
                  <TableCell>{formatTime(run.created_at)}</TableCell>
                  <TableCell>
                    <Button
                      ref={(node) => {
                        if (node) runButtons.current.set(run.id, node);
                        else runButtons.current.delete(run.id);
                      }}
                      type="button"
                      variant="text"
                      size="sm"
                      onClick={() => onOpenRun(run)}
                    >
                      {runFor(run, exports.exports)}
                    </Button>
                  </TableCell>
                  <TableCell>
                    <RunStatusTag state={run.state} />
                  </TableCell>
                  <TableCell>
                    {status ? (
                      <ReviewStatusTag status={status} />
                    ) : (
                      <>
                        <span aria-hidden>–</span>
                        <span className="sr-only">
                          {t('layout.gtm-no-review-item')}
                        </span>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {list.moreCount > 0 ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={showMore}
        >
          {t('layout.gtm-runs-show-more', { count: list.moreCount })}
        </Button>
      ) : null}
    </div>
  );
}

function RunPage({
  playbook,
  runId,
  spaceId,
  runs,
  list,
  onBack,
  onOpenReview,
  canDelete,
  onDeleted,
}: {
  playbook: Playbook;
  runId: string;
  spaceId: string | null;
  runs: GtmRunsState;
  list: RunPagesState;
  onBack: () => void;
  onOpenReview: () => void;
  canDelete: boolean;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const listed =
    runs.data.find((item) => item.id === runId) ??
    list.runs.find((item) => item.id === runId) ??
    null;
  // An older run, in neither list, is read by id.
  const byId = useRunById(listed || list.loading ? null : runId);
  const run =
    listed ??
    (byId.run && (spaceId === null || byId.run.space_id === spaceId)
      ? byId.run
      : null);
  const shown = useMemo(() => (run ? [run] : []), [run]);
  const reviewStatus = useCurrentReviewStatus(shown);
  const cancelledHeading = useRef<HTMLHeadingElement>(null);
  const cancellation = useRunCancel(runs.cancel, () =>
    cancelledHeading.current?.focus()
  );
  const result = run?.result ?? null;
  const current = result ? currentOutput(result) : null;
  const output = current?.battlecard ?? current?.launch_kit ?? null;
  const digest = current?.digest ?? null;
  const status = run ? reviewStatus(run) : null;
  const exports = useDealExports(
    playbook.id === PIPELINE_DIGEST_PLAYBOOK_ID ? spaceId : null
  );
  const kindKey = result?.battlecard
    ? 'layout.gtm-kind-battlecard'
    : 'layout.gtm-kind-launch_kit';

  return (
    <div className="flex flex-col gap-ds-16">
      <div>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <DsIcon icon={ArrowLeft} aria-hidden />
          {t('layout.gtm-back-to-playbook', { name: playbook.name })}
        </Button>
      </div>
      {!run ? (
        list.loading || byId.loading ? (
          <div
            role="status"
            aria-label={t('layout.gtm-playbooks-loading')}
            className="flex flex-col gap-ds-8"
          >
            <Skeleton className="h-ds-control-md w-full" />
          </div>
        ) : (
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-run-not-found')}
          </DsText>
        )
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-ds-12">
            <DsText as="h2" role="page" serif className="m-0">
              {runFor(run, exports.exports)}
            </DsText>
            {canDelete ? (
              <Button
                type="button"
                variant="outline"
                tone="error"
                size="sm"
                onClick={() => setDeleting(true)}
              >
                {t('layout.gtm-delete-run')}
              </Button>
            ) : null}
          </div>
          <DeleteRecordsDialog
            target={deleting ? { run_id: run.id } : null}
            title={t('layout.gtm-delete-run-title')}
            onClose={() => setDeleting(false)}
            onDeleted={() => {
              setDeleting(false);
              onDeleted();
            }}
          />
          <RunStateCard
            run={run}
            cancellation={cancellation}
            cancelledHeading={cancelledHeading}
          />
          <StartedByAgentLine startedByAgent={run.started_by_agent} />
          {result && digest ? (
            <section
              aria-label={t('layout.gtm-kind-pipeline_digest')}
              className="flex flex-col gap-ds-12"
            >
              <div className="flex flex-wrap items-center gap-ds-12">
                <DsText
                  as="h3"
                  role="body-large"
                  weight="semibold"
                  className="m-0"
                >
                  {t('layout.gtm-kind-pipeline_digest')}
                </DsText>
                {status ? <ReviewStatusTag status={status} /> : null}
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
              <DigestView
                runId={run.id}
                digest={digest}
                placement="run"
                edit={result.edit ?? null}
              />
              <div className="flex flex-col gap-ds-8">
                <DsText as="h4" role="base" weight="semibold" className="m-0">
                  {t('layout.gtm-checks-title')}
                </DsText>
                <CheckList checks={result.checks} />
              </div>
            </section>
          ) : null}
          {result && output ? (
            <section
              aria-label={t(kindKey)}
              className="flex flex-col gap-ds-12"
            >
              <div className="flex flex-wrap items-center gap-ds-12">
                <DsText
                  as="h3"
                  role="body-large"
                  weight="semibold"
                  className="m-0"
                >
                  {t(kindKey)}
                </DsText>
                {status ? <ReviewStatusTag status={status} /> : null}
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
              <EditedByLine result={result} />
              <Card className="flex flex-col gap-ds-16 p-ds-card-inset">
                <OutputView
                  output={current ?? result}
                  brief={result.brief}
                  checks={result.checks}
                />
                <div className="flex flex-col gap-ds-8">
                  <DsText as="h4" role="base" weight="semibold" className="m-0">
                    {t('layout.gtm-checks-title')}
                  </DsText>
                  <CheckList checks={result.checks} />
                </div>
              </Card>
            </section>
          ) : null}
          {result?.brief ? (
            <section
              aria-label={t('layout.gtm-brief-title')}
              className="flex flex-col gap-ds-12"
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
        </>
      )}
    </div>
  );
}
