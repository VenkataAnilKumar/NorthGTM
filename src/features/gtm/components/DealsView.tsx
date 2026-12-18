// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { DS_FOCUS_RING } from '@/components/ui/semanticProps';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ChartColumn, Trash2, Upload } from 'lucide-react';
import { useCallback, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { deleteDealExport, gtmErrorMessage } from '../api';
import { useDealExports, useFollowDealLoad } from '../deals';
import { usePlaybooks, type GtmRunsState } from '../hooks';
import { useHubSpot } from '../hubspot';
import { useGtmSchedules } from '../schedules';
import {
  PIPELINE_DIGEST_PLAYBOOK_ID,
  type DealExport,
  type DealLoad,
  type RunState,
} from '../types';
import DealStagesDialog from './DealStagesDialog';
import { useFormatTime } from './Evidence';
import LoadDealsCsvDialog from './LoadDealsCsvDialog';
import LoadDealsHubSpotDialog from './LoadDealsHubSpotDialog';
import SchedulesSection from './SchedulesSection';
import StartPlaybookDialog from './StartPlaybookDialog';

interface DealsViewProps {
  spaceId: string | null;
  /** Exports can be viewed but not loaded, run or deleted (A-16). */
  readOnly: boolean;
  /** Shared runs, for a digest's live state and for starting one. */
  runs: GtmRunsState;
  onOpenRun: (playbookId: string, runId: string) => void;
  onOpenReview: () => void;
  /** A digest schedule to open for editing, from the address. */
  editScheduleId?: string | null;
  onEditScheduleHandled?: () => void;
}

/** The newest digest run of an export, from the runs poll when it has it. */
function latestDigest(
  item: DealExport,
  runs: GtmRunsState['data']
): { run_id: string; state: RunState } | null {
  const polled = runs
    .filter(
      (run) =>
        run.playbook_id === PIPELINE_DIGEST_PLAYBOOK_ID &&
        run.request.inputs.export === item.id
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
  return polled
    ? { run_id: polled.id, state: polled.state }
    : item.latest_digest;
}

/** The Space's deal exports: load, mark stages, run a digest, delete. */
export default function DealsView({
  spaceId,
  readOnly,
  runs,
  onOpenRun,
  onOpenReview,
  editScheduleId = null,
  onEditScheduleHandled = () => undefined,
}: DealsViewProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const list = useDealExports(spaceId);
  const hubspot = useHubSpot(spaceId);
  const playbooks = usePlaybooks();
  const digestPlaybook =
    playbooks.data.find((item) => item.id === PIPELINE_DIGEST_PLAYBOOK_ID) ??
    null;
  const hintId = useId();
  const [announcement, setAnnouncement] = useState('');
  const [csvOpen, setCsvOpen] = useState(false);
  const [hubspotOpen, setHubspotOpen] = useState(false);
  const [stagesOpen, setStagesOpen] = useState<'opened' | 'mark' | null>(null);
  const [starting, setStarting] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<DealExport | null>(null);
  // The body keeps its count while the confirmation animates out.
  const [confirmCount, setConfirmCount] = useState(0);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const scheduleButton = useRef<HTMLButtonElement>(null);
  const schedules = useGtmSchedules(spaceId, { kind: 'hubspot_digest' });

  // The new export's row takes focus when its load dialog closes.
  const loadedId = useRef<string | null>(null);
  const rowNames = useRef(new Map<string, HTMLElement>());
  const deleteButtons = useRef(new Map<string, HTMLButtonElement>());
  const headerLoad = useRef<HTMLButtonElement>(null);
  const loadButton = useCallback(() => headerLoad.current, []);
  const newRow = useCallback(() => {
    const id = loadedId.current;
    loadedId.current = null;
    return id ? (rowNames.current.get(id) ?? null) : null;
  }, []);

  const { refresh } = list;
  const onLoadEnded = useCallback(
    (load: DealLoad | null) => {
      if (load?.export) {
        loadedId.current = load.export.id;
        void refresh();
      }
    },
    [refresh]
  );
  const follow = useFollowDealLoad(spaceId, onLoadEnded);

  const canChange = spaceId !== null && !readOnly;
  const hubspotConnected = Boolean(hubspot.view?.connection);
  const hubspotMissing = hubspot.view !== null && !hubspot.view.connection;
  const hasCsv = list.exports.some((item) => item.source === 'csv');
  const firstLoad = list.loading && list.exports.length === 0;
  const empty =
    spaceId !== null && !firstLoad && !list.error && list.exports.length === 0;
  const loadCsvLabel = t('layout.gtm-deals-load-csv');

  const remove = async (item: DealExport) => {
    const index = list.exports.findIndex((entry) => entry.id === item.id);
    const next = list.exports[index + 1] ?? null;
    setDeleteError(null);
    try {
      await deleteDealExport(item.id);
    } catch (caught) {
      setDeleteError(
        t('layout.gtm-deals-delete-failed', {
          message: gtmErrorMessage(caught),
        })
      );
      return;
    }
    list.drop(item.id);
    setAnnouncement(t('layout.gtm-deals-deleted'));
    // After the confirmation has given focus back, move it on.
    requestAnimationFrame(() => {
      ((next && deleteButtons.current.get(next.id)) || loadButton())?.focus();
    });
  };

  const actions = canChange ? (
    <div className="flex flex-col items-end gap-ds-4">
      <div className="flex flex-wrap items-center justify-end gap-ds-control-gap">
        <Button
          ref={headerLoad}
          type="button"
          variant="primary"
          size="sm"
          onClick={() => setCsvOpen(true)}
        >
          <DsIcon icon={Upload} aria-hidden />
          {loadCsvLabel}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!hubspotConnected && !follow.load}
          aria-describedby={hubspotMissing ? hintId : undefined}
          onClick={() => setHubspotOpen(true)}
        >
          {t('layout.gtm-deals-load-hubspot')}
        </Button>
        <Button
          ref={scheduleButton}
          type="button"
          variant="secondary"
          size="sm"
          disabled={!hubspotConnected}
          aria-describedby={hubspotMissing ? hintId : undefined}
          onClick={() => setScheduling(true)}
        >
          {t('layout.gtm-schedule-digest')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={!hasCsv}
          onClick={() => setStagesOpen('opened')}
        >
          {t('layout.gtm-deals-stages')}
        </Button>
      </div>
      {hubspotMissing ? (
        <DsText
          id={hintId}
          role="meta"
          className="m-0 text-ds-ink-muted-default"
        >
          {t('layout.gtm-hubspot-not-connected')}
        </DsText>
      ) : null}
    </div>
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-ds-16 p-ds-16">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <div className="flex items-start justify-between gap-ds-16">
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-deals-description')}
        </DsText>
        {/* Kept beside the empty state: it offers Load CSV, not HubSpot. */}
        {actions}
      </div>

      {spaceId === null ? (
        <Alert tone="information" role="note">
          <AlertDescription>{t('layout.gtm-deals-no-space')}</AlertDescription>
        </Alert>
      ) : readOnly ? (
        <Alert tone="information" role="note">
          <AlertDescription>{t('layout.gtm-deals-read-only')}</AlertDescription>
        </Alert>
      ) : null}

      {spaceId !== null ? (
        <SchedulesSection
          spaceId={spaceId}
          schedules={schedules}
          readOnly={readOnly}
          creating={scheduling}
          onCreatingChange={setScheduling}
          editId={editScheduleId}
          onEditHandled={onEditScheduleHandled}
          scheduleButton={() =>
            scheduleButton.current && !scheduleButton.current.disabled
              ? scheduleButton.current
              : loadButton()
          }
          onAnnounce={setAnnouncement}
          onOpenReview={onOpenReview}
        />
      ) : null}

      {list.error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-deals-error', { message: list.error.message })}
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

      {deleteError ? (
        <Alert tone="error">
          <AlertDescription>{deleteError}</AlertDescription>
        </Alert>
      ) : null}

      {spaceId === null ? null : firstLoad && !list.error ? (
        <div
          role="status"
          aria-label={t('layout.gtm-deals-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : empty ? (
        <HomeHubEmptyState
          icon={ChartColumn}
          headingLevel="h2"
          title={t('layout.gtm-deals-empty-title')}
          description={t('layout.gtm-deals-empty-body')}
          actionLabel={canChange ? loadCsvLabel : undefined}
          actionVariant="primary"
          onAction={canChange ? () => setCsvOpen(true) : undefined}
          announce={false}
        />
      ) : list.exports.length > 0 ? (
        <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-12 overflow-y-auto">
          <Table aria-label={t('layout.gtm-deals')}>
            <TableHeader>
              <TableRow>
                <TableHead>{t('layout.gtm-deals-col-export')}</TableHead>
                <TableHead>{t('layout.gtm-deals-col-loaded')}</TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-deals-col-deals')}
                </TableHead>
                <TableHead className="text-right">
                  {t('layout.gtm-deals-col-pipelines')}
                </TableHead>
                <TableHead>{t('layout.gtm-deals-col-digest')}</TableHead>
                {canChange ? (
                  <TableHead>
                    <span className="sr-only">
                      {t('layout.gtm-deals-delete-confirm')}
                    </span>
                  </TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.exports.map((item) => {
                const name =
                  item.source === 'hubspot'
                    ? t('layout.gtm-deals-hubspot-source')
                    : item.name;
                const digest = latestDigest(item, runs.data);
                return (
                  <TableRow key={item.id}>
                    <TableCell className="break-words">
                      <span
                        ref={(node) => {
                          if (node) rowNames.current.set(item.id, node);
                          else rowNames.current.delete(item.id);
                        }}
                        tabIndex={-1}
                        className={DS_FOCUS_RING}
                      >
                        {name}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-ds-ink-muted-default">
                      {formatTime(item.loaded_at)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.deal_count}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.pipeline_count}
                    </TableCell>
                    <TableCell>
                      {digest ? (
                        <Button
                          type="button"
                          variant="text"
                          size="sm"
                          onClick={() =>
                            onOpenRun(
                              PIPELINE_DIGEST_PLAYBOOK_ID,
                              digest.run_id
                            )
                          }
                        >
                          {digest.state === 'running'
                            ? t('layout.gtm-digest-running-title')
                            : t(`layout.gtm-run-${digest.state}`)}
                        </Button>
                      ) : canChange && digestPlaybook ? (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setStarting(item.id)}
                        >
                          {t('layout.gtm-deals-run-digest')}
                        </Button>
                      ) : null}
                    </TableCell>
                    {canChange ? (
                      <TableCell className="text-right">
                        <Button
                          ref={(node) => {
                            if (node) deleteButtons.current.set(item.id, node);
                            else deleteButtons.current.delete(item.id);
                          }}
                          type="button"
                          variant="ghost"
                          size="xs"
                          buttonContent="icon-only"
                          // HubSpot exports share a name; the time tells them apart.
                          aria-label={t('layout.gtm-deals-delete-for', {
                            name,
                            loaded: formatTime(item.loaded_at),
                          })}
                          onClick={() => {
                            setConfirmCount(item.deal_count);
                            setConfirming(item);
                          }}
                        >
                          <DsIcon
                            icon={Trash2}
                            recipe="main-compact"
                            aria-hidden
                          />
                        </Button>
                      </TableCell>
                    ) : null}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {list.nextCursor ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="self-start"
              onClick={() => void list.showMore()}
            >
              {t('layout.gtm-deals-show-more')}
            </Button>
          ) : null}
        </div>
      ) : null}

      {canChange && spaceId ? (
        <>
          <LoadDealsCsvDialog
            open={csvOpen}
            onOpenChange={setCsvOpen}
            spaceId={spaceId}
            onLoaded={(result) => {
              loadedId.current = result.export.id;
              void list.refresh();
            }}
            onMarkStages={() => {
              setCsvOpen(false);
              setStagesOpen('mark');
            }}
            closeFocus={newRow}
          />
          <LoadDealsHubSpotDialog
            open={hubspotOpen}
            onOpenChange={setHubspotOpen}
            spaceId={spaceId}
            load={follow.load}
            onFollow={follow.follow}
            followError={follow.error}
            lost={follow.lost}
            closeFocus={newRow}
          />
          <DealStagesDialog
            open={stagesOpen !== null}
            onOpenChange={(open) => {
              if (!open) setStagesOpen(null);
            }}
            spaceId={spaceId}
            focusUnmarked={stagesOpen === 'mark'}
            onSaved={() => setAnnouncement(t('layout.gtm-deal-stages-saved'))}
            fallbackFocus={() => newRow() ?? loadButton()}
          />
          <ConfirmModal
            isOpen={confirming !== null}
            onClose={() => setConfirming(null)}
            onConfirm={() => {
              if (confirming) void remove(confirming);
            }}
            title={t('layout.gtm-deals-delete-title')}
            message={t('layout.gtm-deals-delete-body', {
              count: confirmCount,
            })}
            confirmText={t('layout.gtm-deals-delete-confirm')}
            cancelText={t('layout.cancel')}
            confirmVariant="primary"
            confirmTone="error"
          />
          <StartPlaybookDialog
            playbook={starting ? digestPlaybook : null}
            onOpenChange={(open) => {
              if (!open) setStarting(null);
            }}
            spaceId={spaceId}
            initialValues={starting ? { export: starting } : undefined}
            onSubmit={runs.startPlaybook}
            onStarted={(run) => onOpenRun(run.playbook_id, run.id)}
          />
        </>
      ) : null}
    </div>
  );
}
