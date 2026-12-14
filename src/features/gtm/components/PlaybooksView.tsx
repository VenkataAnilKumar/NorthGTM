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
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccountReviewDecisions } from '../accountActivity';
import { normalizeDomain } from '../accounts';
import {
  isAccountPlaybook,
  usePlaybookRuns,
  usePlaybooks,
  type GtmRunsState,
  type ResearchAccountForm,
} from '../hooks';
import { useSearchConfigured } from '../searchSettings';
import type {
  AccountPlaybookId,
  Playbook,
  ReviewStatus,
  RunRecord,
} from '../types';
import { OutputView } from './ContentViews';
import {
  BriefView,
  CheckList,
  ReviewStatusTag,
  RunStatusTag,
  useFormatTime,
} from './Evidence';
import ResearchAccountDialog from './ResearchAccountDialog';
import { RunStateCard, useRunCancel } from './RunActivity';
import StartPlaybookDialog from './StartPlaybookDialog';

const OUTPUT_KEYS: Record<string, string> = {
  research_brief: 'layout.gtm-output-research-brief',
  draft: 'layout.gtm-output-draft',
  sequence: 'layout.gtm-kind-sequence',
  battlecard: 'layout.gtm-kind-battlecard',
  launch_kit: 'layout.gtm-kind-launch_kit',
};

/**
 * What a run is for: the company website, competitor website or launch
 * page's host, as the Brain names its target.
 */
export function runTarget(run: RunRecord): string {
  const { inputs } = run.request;
  const value =
    inputs.company_domain ?? inputs.competitor_domain ?? inputs.launch_url;
  return value ? normalizeDomain(value) : run.id;
}

/** Why a playbook can't start here, or null when it can. */
function useUnavailableReason() {
  const { t } = useTranslation();
  const searchConfigured = useSearchConfigured(true);
  return (playbook: Playbook): string | null => {
    if (playbook.requires.includes('search') && searchConfigured === false)
      return t('layout.gtm-playbook-needs-search');
    if (playbook.requires.includes('browser') && !isDesktop())
      return t('layout.gtm-playbook-needs-browser');
    return null;
  };
}

interface PlaybooksViewProps {
  spaceId: string | null;
  runs: GtmRunsState;
  playbookId: string | null;
  runId: string | null;
  /** The Space's persona and Offer, for the start forms. */
  researchDefaults?: { persona: string; angle: string };
  onOpenPlaybook: (playbookId: string | null) => void;
  onOpenRun: (playbookId: string, runId: string) => void;
  onOpenAccount: (domain: string) => void;
  onOpenReview: () => void;
}

/**
 * Playbooks: every playbook with Start, one playbook's runs, and the page
 * of a battlecard or launch kit run. Draft and sequence runs open their
 * account page instead.
 */
export default function PlaybooksView({
  spaceId,
  runs,
  playbookId,
  runId,
  researchDefaults,
  onOpenPlaybook,
  onOpenRun,
  onOpenAccount,
  onOpenReview,
}: PlaybooksViewProps) {
  const { t } = useTranslation();
  const playbooks = usePlaybooks();
  const unavailable = useUnavailableReason();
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
        onBack={() => onOpenPlaybook(playbook.id)}
        onOpenReview={onOpenReview}
      />
    );
  } else if (playbook) {
    body = (
      <PlaybookPage
        playbook={playbook}
        spaceId={spaceId}
        runs={runs}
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
      {body}
      <ResearchAccountDialog
        // A new Space starts the form afresh with its defaults.
        key={spaceId ?? ''}
        open={researchPlaybook !== null}
        onOpenChange={(open) => {
          if (!open) setResearchPlaybook(null);
        }}
        // As with Start playbook, the new run's page opens.
        onSubmit={async (form: ResearchAccountForm) => {
          const run = await runs.research(form);
          onOpenRun(run.playbook_id, run.id);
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
  runs,
  unavailableReason,
  onStart,
  onBack,
  onOpenRun,
}: {
  playbook: Playbook;
  spaceId: string | null;
  runs: GtmRunsState;
  unavailableReason: string | null;
  onStart: () => void;
  onBack: () => void;
  onOpenRun: (run: RunRecord) => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const list = usePlaybookRuns(playbook.id, spaceId, runs.data);
  const reviewStatus = useCurrentReviewStatus(list.data);

  return (
    <div className="flex flex-col gap-ds-16">
      <div>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <DsIcon icon={ArrowLeft} aria-hidden />
          {t('layout.gtm-all-playbooks')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-ds-12">
        <DsText as="h2" role="title" weight="semibold" className="m-0">
          {playbook.name}
        </DsText>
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
              onClick={list.retry}
            >
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : list.loading && list.data.length === 0 ? (
        <div
          role="status"
          aria-label={t('layout.gtm-playbooks-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : list.data.length === 0 ? (
        <HomeHubEmptyState
          icon={BookOpen}
          headingLevel="h3"
          title={t('layout.gtm-playbook-no-runs')}
          actionLabel={unavailableReason ? undefined : t('layout.gtm-start')}
          actionVariant="primary"
          onAction={unavailableReason ? undefined : onStart}
          announce={false}
        />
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
            {list.data.map((run) => {
              const status = reviewStatus(run);
              return (
                <TableRow key={run.id}>
                  <TableCell>{formatTime(run.created_at)}</TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      onClick={() => onOpenRun(run)}
                    >
                      {runTarget(run)}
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
    </div>
  );
}

function RunPage({
  playbook,
  runId,
  spaceId,
  runs,
  onBack,
  onOpenReview,
}: {
  playbook: Playbook;
  runId: string;
  spaceId: string | null;
  runs: GtmRunsState;
  onBack: () => void;
  onOpenReview: () => void;
}) {
  const { t } = useTranslation();
  const list = usePlaybookRuns(playbook.id, spaceId, runs.data);
  const run =
    runs.data.find((item) => item.id === runId) ??
    list.data.find((item) => item.id === runId) ??
    null;
  const shown = useMemo(() => (run ? [run] : []), [run]);
  const reviewStatus = useCurrentReviewStatus(shown);
  const cancelledHeading = useRef<HTMLHeadingElement>(null);
  const cancellation = useRunCancel(runs.cancel, () =>
    cancelledHeading.current?.focus()
  );
  const result = run?.result ?? null;
  const output = result?.battlecard ?? result?.launch_kit ?? null;
  const status = run ? reviewStatus(run) : null;

  return (
    <div className="flex flex-col gap-ds-16">
      <div>
        <Button type="button" variant="ghost" size="sm" onClick={onBack}>
          <DsIcon icon={ArrowLeft} aria-hidden />
          {t('layout.gtm-back-to-playbook', { name: playbook.name })}
        </Button>
      </div>
      {!run ? (
        list.loading ? (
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
          <DsText as="h2" role="title" weight="semibold" className="m-0">
            {runTarget(run)}
          </DsText>
          <RunStateCard
            run={run}
            cancellation={cancellation}
            cancelledHeading={cancelledHeading}
          />
          {result && output ? (
            <section
              aria-label={t(
                result.battlecard
                  ? 'layout.gtm-kind-battlecard'
                  : 'layout.gtm-kind-launch_kit'
              )}
              className="flex flex-col gap-ds-12"
            >
              <div className="flex flex-wrap items-center gap-ds-12">
                <DsText
                  as="h3"
                  role="section"
                  weight="semibold"
                  className="m-0"
                >
                  {t(
                    result.battlecard
                      ? 'layout.gtm-kind-battlecard'
                      : 'layout.gtm-kind-launch_kit'
                  )}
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
              <Card className="flex flex-col gap-ds-16 p-ds-card-inset">
                <OutputView
                  output={result}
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
              <DsText as="h3" role="section" weight="semibold" className="m-0">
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
