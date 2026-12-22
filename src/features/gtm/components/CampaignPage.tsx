// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { ArrowLeft, ListChecks, MoreHorizontal, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  cancelCampaignRun,
  deleteCampaign,
  gtmErrorMessage,
  pauseCampaignRun,
  removeCampaignAccount,
  renameCampaign,
  resumeCampaignRun,
} from '../api';
import { campaignRunGoing, useCampaign } from '../campaigns';
import { NoModelConfiguredError, resolveModelSettings } from '../modelSettings';
import { useGtmModel } from '../onboarding';
import { deleteCampaignSchedules, useGtmSchedules } from '../schedules';
import { resolveSearchSettings } from '../searchSettings';
import type { CampaignAccount, CampaignCounts, CampaignRun } from '../types';
import CampaignNameDialog from './CampaignNameDialog';
import CampaignRunDialog from './CampaignRunDialog';
import { useFormatTime } from './Evidence';
import { StartedByAgentLine } from './RunActivity';
import SchedulesSection from './SchedulesSection';

/** The eight counts of a run, in the order the summary lists them (C-11). */
const COUNT_KEYS: (keyof CampaignCounts)[] = [
  'waiting',
  'researching',
  'in_review',
  'approved',
  'rejected',
  'failed',
  'cancelled',
  'no_match',
];

const ACCOUNT_STATE_KEY = (state: CampaignAccount['state']) =>
  `layout.gtm-campaign-state-${state.replace('_', '-')}`;

function runStateKey(run: CampaignRun): string {
  if (run.state === 'running') {
    return run.counts.researching === 0 && run.counts.waiting > 0
      ? 'layout.gtm-campaign-run-state-waiting'
      : 'layout.gtm-campaign-run-state-running';
  }
  return `layout.gtm-campaign-run-state-${run.state}`;
}

interface CampaignPageProps {
  campaignId: string;
  /** No change to the campaign or its runs (C-14). */
  readOnly: boolean;
  /** The Space's persona and offer, filled in when a run starts. */
  researchDefaults?: { persona: string; angle: string };
  /** A schedule to open for editing, from the address. */
  editScheduleId?: string | null;
  onEditScheduleHandled?: () => void;
  /** Focus the campaign's heading once it shows, as after Create. */
  focusHeading?: boolean;
  onHeadingFocused?: () => void;
  onBack: () => void;
  onOpenAccount: (domain: string) => void;
  onOpenAccounts: () => void;
  onOpenReview: (campaignId: string) => void;
  /** The campaign was deleted: open the list. */
  onDeleted: () => void;
  /** Its name, accounts or run changed, for the list. */
  onChanged: () => void;
}

/** One campaign: its latest run and its accounts, 100 at a time. */
export default function CampaignPage({
  campaignId,
  readOnly,
  researchDefaults,
  editScheduleId = null,
  onEditScheduleHandled = () => undefined,
  focusHeading = false,
  onHeadingFocused,
  onBack,
  onOpenAccount,
  onOpenAccounts,
  onOpenReview,
  onDeleted,
  onChanged,
}: CampaignPageProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const model = useGtmModel();
  const state = useCampaign(campaignId);
  const { campaign, accounts, total, nextAfter, loading, error, refresh } =
    state;
  const run = campaign?.latest_run ?? null;
  const going = campaignRunGoing(run);
  const [announcement, setAnnouncement] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const menuAction = useRef<'rename' | 'delete' | null>(null);
  const [runOpen, setRunOpen] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const scheduleButton = useRef<HTMLButtonElement>(null);
  const schedules = useGtmSchedules(campaign?.space_id ?? null, {
    kind: 'campaign_run',
    campaignId,
  });

  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusHeading || !campaign) return;
    heading.current?.focus();
    onHeadingFocused?.();
  }, [focusHeading, campaign, onHeadingFocused]);

  // After a start or a cancel, focus moves to the run summary once it shows.
  const summary = useRef<HTMLDivElement>(null);
  const [focusSummary, setFocusSummary] = useState(false);
  useEffect(() => {
    if (!focusSummary || !summary.current) return;
    summary.current.focus();
    setFocusSummary(false);
  }, [focusSummary, run]);

  // A run that ends while the page is open is announced once.
  const seenState = useRef<{ id: string; state: string } | null>(null);
  useEffect(() => {
    if (!run) return;
    const before = seenState.current;
    seenState.current = { id: run.id, state: run.state };
    if (before?.id === run.id && before.state !== run.state) {
      if (run.state === 'finished') {
        setAnnouncement(t('layout.gtm-campaign-announce-finished'));
      }
    }
  }, [run, t]);

  // Removing: focus moves to the next row's remove button, else the heading.
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  // Pause and Resume swap labels on one button; focus stays on it.
  const toggle = useRef<HTMLButtonElement>(null);
  const [focusToggle, setFocusToggle] = useState(false);
  useEffect(() => {
    if (!focusToggle || busy) return;
    (toggle.current ?? heading.current)?.focus();
    setFocusToggle(false);
  }, [focusToggle, busy]);
  const [focusAfterRemove, setFocusAfterRemove] = useState<{
    removed: string;
    next: string | null;
  } | null>(null);
  useEffect(() => {
    if (!focusAfterRemove) return;
    if (accounts.some((row) => row.domain === focusAfterRemove.removed)) return;
    const target = focusAfterRemove.next
      ? removeButtons.current.get(focusAfterRemove.next)
      : undefined;
    (target ?? heading.current)?.focus();
    setFocusAfterRemove(null);
  }, [accounts, focusAfterRemove]);

  const act = async (
    action: () => Promise<unknown>,
    done: string
  ): Promise<boolean> => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setAnnouncement(done);
      await refresh();
      onChanged();
      return true;
    } catch (caught) {
      setActionError(
        caught instanceof NoModelConfiguredError
          ? t('layout.gtm-research-no-model')
          : gtmErrorMessage(caught)
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pause = () => {
    if (!run) return;
    setFocusToggle(true);
    void act(
      () => pauseCampaignRun(run.id),
      t('layout.gtm-campaign-announce-paused')
    );
  };
  const resume = () => {
    if (!run) return;
    setFocusToggle(true);
    void act(async () => {
      const [modelSettings, search] = await Promise.all([
        resolveModelSettings(),
        resolveSearchSettings(),
      ]);
      return resumeCampaignRun(run.id, modelSettings, search);
    }, t('layout.gtm-campaign-announce-resumed'));
  };
  // The dialog stays open until the run is cancelled, then focus moves to
  // the run summary: the Cancel run button that opened it is gone.
  const cancelRun = async () => {
    if (!run) return;
    const cancelled = await act(
      () => cancelCampaignRun(run.id),
      t('layout.gtm-campaign-announce-cancelled')
    );
    setCancelling(false);
    if (cancelled) setFocusSummary(true);
  };

  const remove = async (domain: string) => {
    if (!campaign) return;
    const index = accounts.findIndex((row) => row.domain === domain);
    const next = accounts[index + 1]?.domain ?? null;
    setActionError(null);
    try {
      await removeCampaignAccount(campaign.id, domain);
      setAnnouncement(
        t('layout.gtm-campaign-removed', { domain, name: campaign.name })
      );
      setFocusAfterRemove({ removed: domain, next });
      await refresh();
      onChanged();
    } catch (caught) {
      setActionError(gtmErrorMessage(caught));
    }
  };

  const deleteNow = async () => {
    if (!campaign) return;
    setActionError(null);
    try {
      // Its schedules go first; a campaign whose schedules stay isn't deleted.
      await deleteCampaignSchedules(campaign.space_id, campaign.id);
      await deleteCampaign(campaign.id);
      onChanged();
      onDeleted();
    } catch (caught) {
      setActionError(gtmErrorMessage(caught));
    }
  };

  const meta = 'm-0 text-ds-ink-muted-default';
  const back = (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className="self-start"
      onClick={onBack}
    >
      <DsIcon icon={ArrowLeft} aria-hidden />
      {t('layout.gtm-campaign-all')}
    </Button>
  );

  if (!campaign) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-ds-16 p-ds-16">
        {back}
        {error ? (
          <Alert tone="error">
            <AlertDescription className="flex items-center justify-between gap-ds-12">
              <span>
                {error.status === 404
                  ? t('layout.gtm-campaign-not-found')
                  : t('layout.gtm-campaigns-error', {
                      message: error.message,
                    })}
              </span>
              {error.status === 404 ? null : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void refresh()}
                >
                  {t('layout.gtm-retry')}
                </Button>
              )}
            </AlertDescription>
          </Alert>
        ) : loading ? (
          <div
            role="status"
            aria-label={t('layout.gtm-campaigns-loading')}
            className="flex flex-col gap-ds-8"
          >
            <Skeleton className="h-ds-control-md w-full" />
            <Skeleton className="h-ds-control-md w-full" />
          </div>
        ) : null}
      </div>
    );
  }

  const remaining = total - accounts.length;
  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto p-ds-16">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      {back}
      <div className="flex flex-wrap items-center gap-ds-12">
        <h2 ref={heading} tabIndex={-1} className="m-0 outline-none">
          <DsText as="span" role="section" weight="semibold">
            {campaign.name}
          </DsText>
        </h2>
        <DsText role="meta" className={meta}>
          {t('layout.gtm-campaign-account-count', {
            count: campaign.accounts,
          })}
        </DsText>
        {readOnly ? null : (
          <div className="ms-auto flex flex-wrap items-center gap-ds-control-gap">
            {going && run ? (
              <>
                <Button
                  ref={toggle}
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={run.state === 'running' ? pause : resume}
                >
                  {run.state === 'running'
                    ? t('layout.gtm-campaign-pause')
                    : t('layout.gtm-campaign-resume')}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  tone="error"
                  size="sm"
                  disabled={busy}
                  onClick={() => setCancelling(true)}
                >
                  {t('layout.gtm-campaign-cancel-run')}
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={campaign.accounts === 0}
                onClick={() => setRunOpen(true)}
              >
                {t('layout.gtm-campaign-run-playbook')}
              </Button>
            )}
            <Button
              ref={scheduleButton}
              type="button"
              variant="secondary"
              size="sm"
              disabled={campaign.accounts === 0}
              onClick={() => setScheduling(true)}
            >
              {t('layout.gtm-schedule')}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  buttonContent="icon-only"
                  aria-label={t('layout.gtm-campaign-actions')}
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
                  // Open the dialog once focus is back on the menu button,
                  // so the dialog returns focus there when it closes.
                  const action = menuAction.current;
                  menuAction.current = null;
                  if (action === 'rename') setRenaming(true);
                  if (action === 'delete') setDeleting(true);
                }}
              >
                <DropdownMenuItem
                  onSelect={() => {
                    menuAction.current = 'rename';
                  }}
                >
                  {t('layout.gtm-campaign-rename')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    menuAction.current = 'delete';
                  }}
                >
                  {t('layout.gtm-campaign-delete')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-campaigns-error', { message: error.message })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
            >
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {actionError ? (
        <Alert tone="error">
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      {run?.state === 'paused' && run.paused_by === 'restart' && !readOnly ? (
        <Alert tone="information" role="note">
          <AlertDescription>
            {model.label
              ? t('layout.gtm-campaign-paused-restart-note', {
                  model: model.label,
                })
              : t('layout.gtm-research-no-model')}
          </AlertDescription>
        </Alert>
      ) : null}

      {run ? (
        <div
          ref={summary}
          tabIndex={-1}
          className="flex flex-col gap-ds-8 outline-none"
        >
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-campaign-run-summary', {
              playbook: t(`layout.gtm-playbook-option-${run.playbook_id}`),
              time: formatTime(run.created_at),
              model: run.model_type,
            })}
          </DsText>
          <DsText as="p" role="meta" className={meta}>
            {t(runStateKey(run))}
          </DsText>
          {run.schedule_name ? (
            <DsText as="p" role="meta" className={meta}>
              {t('layout.gtm-schedule-started-by', {
                schedule: run.schedule_name,
              })}
            </DsText>
          ) : null}
          <StartedByAgentLine startedByAgent={run.started_by_agent} />
          <dl className="m-0 flex flex-wrap gap-x-ds-24 gap-y-ds-8">
            {COUNT_KEYS.map((key) => (
              <div key={key} className="flex min-w-0 flex-col">
                <DsText
                  as="dt"
                  role="meta"
                  className="text-ds-ink-muted-default"
                >
                  {t(ACCOUNT_STATE_KEY(key))}
                </DsText>
                <DsText
                  as="dd"
                  role="body-large"
                  weight="semibold"
                  className="m-0 tabular-nums"
                >
                  {key === 'in_review' && run.counts.in_review > 0 ? (
                    <Button
                      type="button"
                      variant="text"
                      size="sm"
                      aria-label={t('layout.gtm-campaign-open-review', {
                        count: run.counts.in_review,
                      })}
                      onClick={() => onOpenReview(campaign.id)}
                    >
                      {run.counts.in_review}
                    </Button>
                  ) : (
                    run.counts[key]
                  )}
                </DsText>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      <SchedulesSection
        spaceId={campaign.space_id}
        schedules={schedules}
        readOnly={readOnly}
        campaign={campaign}
        defaults={researchDefaults}
        creating={scheduling}
        onCreatingChange={setScheduling}
        editId={editScheduleId}
        onEditHandled={onEditScheduleHandled}
        scheduleButton={() =>
          scheduleButton.current && !scheduleButton.current.disabled
            ? scheduleButton.current
            : heading.current
        }
        onAnnounce={setAnnouncement}
        onOpenReview={() => onOpenReview(campaign.id)}
      />

      {accounts.length === 0 && !loading ? (
        <HomeHubEmptyState
          icon={ListChecks}
          headingLevel="h3"
          title={t('layout.gtm-campaign-empty-title')}
          description={t('layout.gtm-campaigns-empty-body')}
          actionLabel={t('layout.gtm-campaign-open-accounts')}
          actionVariant="secondary"
          onAction={onOpenAccounts}
          announce={false}
        />
      ) : accounts.length > 0 ? (
        <Table aria-label={campaign.name} containerClassName="shrink-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t('layout.gtm-col-account')}</TableHead>
              <TableHead>{t('layout.gtm-col-campaign-state')}</TableHead>
              <TableHead>{t('layout.gtm-col-campaign-contact')}</TableHead>
              {readOnly ? null : (
                <TableHead>
                  <span className="sr-only">
                    {t('layout.gtm-col-campaign-remove')}
                  </span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {accounts.map((row) => (
              <TableRow key={row.domain}>
                <TableCell>
                  <Button
                    type="button"
                    variant="text"
                    size="sm"
                    onClick={() => onOpenAccount(row.domain)}
                    aria-label={t('layout.gtm-open-account', {
                      domain: row.domain,
                    })}
                  >
                    {row.domain}
                  </Button>
                </TableCell>
                <TableCell>
                  {row.state === 'failed' && row.reason ? (
                    <DsText
                      as="p"
                      role="meta"
                      className="m-0 break-words whitespace-normal text-ds-ink-muted-default"
                    >
                      {t('layout.gtm-campaign-failed-reason', {
                        reason: row.reason,
                      })}
                    </DsText>
                  ) : (
                    t(ACCOUNT_STATE_KEY(row.state))
                  )}
                </TableCell>
                <TableCell>
                  {row.contact
                    ? row.contact.title
                      ? t('layout.gtm-field-contact-option', {
                          name: row.contact.name,
                          title: row.contact.title,
                        })
                      : row.contact.name
                    : null}
                </TableCell>
                {readOnly ? null : (
                  <TableCell className="text-right">
                    <Button
                      ref={(node) => {
                        if (node) removeButtons.current.set(row.domain, node);
                        else removeButtons.current.delete(row.domain);
                      }}
                      type="button"
                      variant="ghost"
                      size="xs"
                      buttonContent="icon-only"
                      aria-label={t('layout.gtm-campaign-remove-account', {
                        domain: row.domain,
                        name: campaign.name,
                      })}
                      onClick={() => void remove(row.domain)}
                    >
                      <DsIcon icon={X} recipe="main-compact" aria-hidden />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      {nextAfter !== null && remaining > 0 ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => void state.showMore()}
        >
          {t('layout.gtm-accounts-show-more', {
            count: Math.min(100, remaining),
          })}
        </Button>
      ) : null}

      <CampaignNameDialog
        open={renaming}
        onOpenChange={setRenaming}
        rename
        initialName={campaign.name}
        onSubmit={async (name) => {
          await renameCampaign(campaign.id, name);
          await refresh();
          onChanged();
        }}
      />
      <CampaignRunDialog
        open={runOpen}
        onOpenChange={setRunOpen}
        campaign={campaign}
        defaults={researchDefaults}
        onStarted={() => {
          setAnnouncement(t('layout.gtm-campaign-announce-started'));
          void refresh();
          onChanged();
        }}
        onStartedClose={() => setFocusSummary(true)}
      />
      <ConfirmModal
        isOpen={cancelling}
        onClose={() => setCancelling(false)}
        onConfirm={() => void cancelRun()}
        closeOnConfirm={false}
        confirmDisabled={busy}
        title={t('layout.gtm-campaign-cancel-title')}
        message={[
          t('layout.gtm-campaign-cancel-waiting', {
            count: run?.counts.waiting ?? 0,
          }),
          t('layout.gtm-campaign-cancel-running', {
            count: run?.counts.researching ?? 0,
          }),
          t('layout.gtm-campaign-cancel-stay'),
        ].join(' ')}
        confirmText={t('layout.gtm-campaign-cancel-run')}
        cancelText={t('layout.gtm-campaign-keep-running')}
        confirmVariant="primary"
        confirmTone="error"
      />
      <ConfirmModal
        isOpen={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() => void deleteNow()}
        title={t('layout.gtm-campaign-delete-title', { name: campaign.name })}
        message={[
          t('layout.gtm-campaign-delete-body', { count: campaign.accounts }),
          ...(going ? [t('layout.gtm-campaign-delete-cancels')] : []),
          ...(schedules.rows.length > 0
            ? [
                t('layout.gtm-campaign-delete-schedules', {
                  count: schedules.rows.length,
                }),
              ]
            : []),
        ].join(' ')}
        confirmText={t('layout.gtm-campaign-delete')}
        cancelText={t('layout.cancel')}
        confirmVariant="primary"
        confirmTone="error"
      />
    </div>
  );
}
