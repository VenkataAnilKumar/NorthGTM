// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import {
  formatScheduleLabel,
  parseTriggerSchedule,
} from '@/components/Trigger/automationSchedule';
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
import {
  proxyActivateTrigger,
  proxyDeactivateTrigger,
  proxyDeleteTrigger,
} from '@/service/triggerApi';
import { TriggerStatus, type Trigger } from '@/types';
import { MoreHorizontal } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import {
  executionReport,
  GTM_MAX_FAILURES,
  isLimitError,
  reasonText,
  scheduleEndDate,
  scheduleNext,
  type ScheduleRow,
  type useGtmSchedules,
} from '../schedules';
import type { Campaign } from '../types';
import { useFormatTime } from './Evidence';
import ScheduleDialog from './ScheduleDialog';
import ScheduleHistoryDialog from './ScheduleHistoryDialog';
import { OutcomeDetail, OutcomeTag } from './ScheduleOutcome';

type MenuAction = 'history' | 'edit' | 'delete';

interface SchedulesSectionProps {
  spaceId: string | null;
  schedules: ReturnType<typeof useGtmSchedules>;
  /** History only: no schedule is made, changed or deleted (S-15). */
  readOnly: boolean;
  /** A campaign page's campaign; absent on Deals. */
  campaign?: Campaign;
  defaults?: { persona: string; angle: string };
  /** The Schedule (Schedule digest) dialog is open for a new schedule. */
  creating: boolean;
  onCreatingChange: (open: boolean) => void;
  /** A schedule to edit, from the address; cleared once handled. */
  editId: string | null;
  onEditHandled: () => void;
  /** Focus after the last row is deleted. */
  scheduleButton: () => HTMLElement | null;
  /** Says a change in the page's polite live region. */
  onAnnounce: (text: string) => void;
  onOpenReview: () => void;
}

/** A page's GTM schedules: the table, the auto-off notes and the dialogs. */
export default function SchedulesSection({
  spaceId,
  schedules,
  readOnly,
  campaign,
  defaults,
  creating,
  onCreatingChange,
  editId,
  onEditHandled,
  scheduleButton,
  onAnnounce,
  onOpenReview,
}: SchedulesSectionProps) {
  const { t, i18n } = useTranslation();
  const formatTime = useFormatTime();
  const { rows, loading, error, refresh } = schedules;
  const [editing, setEditing] = useState<Trigger | null>(null);
  const [historyOf, setHistoryOf] = useState<Trigger | null>(null);
  const [deleting, setDeleting] = useState<Trigger | null>(null);
  // The title keeps its name while the confirmation animates out.
  const [deleteName, setDeleteName] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const menuAction = useRef<{ action: MenuAction; trigger: Trigger } | null>(
    null
  );
  const menuButtons = useRef(new Map<number, HTMLButtonElement>());
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const dialogOpen = creating || editing !== null;
  const canChange = spaceId !== null && !readOnly;

  // Opened from the automations list: edit the schedule it names.
  useEffect(() => {
    if (editId === null || loading) return;
    const row = rows.find((item) => String(item.trigger.id) === editId);
    if (row && canChange) setEditing(row.trigger);
    onEditHandled();
  }, [editId, loading, rows, canChange, onEditHandled]);

  // After a save, focus moves to the schedule's menu button once it shows.
  useEffect(() => {
    if (focusRow === null || dialogOpen) return;
    const button = menuButtons.current.get(focusRow);
    if (!button) return;
    button.focus();
    setFocusRow(null);
  }, [focusRow, rows, dialogOpen]);

  const act = async (
    action: () => Promise<unknown>,
    done: string
  ): Promise<boolean> => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      onAnnounce(done);
      await refresh();
      return true;
    } catch (caught) {
      setActionError(
        isLimitError(caught)
          ? t('layout.gtm-schedule-limit')
          : gtmErrorMessage(caught)
      );
      return false;
    } finally {
      setBusy(false);
    }
  };

  const pause = (trigger: Trigger) =>
    void act(
      () => proxyDeactivateTrigger(trigger.id),
      t('layout.gtm-schedule-announce-paused')
    );
  const resume = (trigger: Trigger) =>
    void act(
      () => proxyActivateTrigger(trigger.id),
      t('layout.gtm-schedule-announce-resumed')
    );
  const remove = async (trigger: Trigger) => {
    const index = rows.findIndex((row) => row.trigger.id === trigger.id);
    const next = rows[index + 1]?.trigger.id ?? null;
    const deleted = await act(
      () => proxyDeleteTrigger(trigger.id),
      t('layout.gtm-schedule-announce-deleted')
    );
    if (!deleted) return;
    // After the confirmation has given focus back, move it on.
    requestAnimationFrame(() => {
      (
        (next !== null && menuButtons.current.get(next)) ||
        scheduleButton()
      )?.focus();
    });
  };

  const whenLabel = (trigger: Trigger) => {
    const schedule = parseTriggerSchedule(trigger);
    return schedule
      ? formatScheduleLabel(schedule, t, i18n.language)
      : t('triggers.schedule-trigger');
  };
  const formatDate = (date: Date) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
      date
    );

  const nextCell = (trigger: Trigger) => {
    const next = scheduleNext(trigger);
    switch (next.kind) {
      case 'next':
        return formatTime(next.time.toISOString());
      case 'paused':
        return t('triggers.paused-schedule', { schedule: whenLabel(trigger) });
      case 'turned-off':
        return (
          <DsText
            role="base"
            weight="semibold"
            className="text-ds-text-warning-strong-default"
          >
            {t('layout.gtm-schedule-turned-off')}
          </DsText>
        );
      case 'ended':
        return t('layout.gtm-schedule-ended');
    }
  };

  const lastFailure = (row: ScheduleRow) => {
    const report = row.last ? executionReport(row.last) : null;
    return report?.outcome === 'failed'
      ? reasonText(t, report.reason, report.params ?? {})
      : '';
  };

  const meta = 'm-0 text-ds-ink-muted-default';
  const turnedOff = rows.filter(
    (row) => scheduleNext(row.trigger).kind === 'turned-off'
  );

  return (
    <section className="flex flex-col gap-ds-8">
      <h3 className="m-0">
        <DsText as="span" role="body-large" weight="semibold">
          {t('layout.gtm-schedules')}
        </DsText>
      </h3>
      {error ? (
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-schedules-error', { message: error.message })}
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
      {loading && rows.length === 0 ? (
        <Skeleton className="h-ds-control-md w-full" />
      ) : rows.length === 0 ? (
        error ? null : (
          <DsText as="p" role="meta" className={meta}>
            {t('layout.gtm-schedules-empty')}
          </DsText>
        )
      ) : (
        <Table
          aria-label={t('layout.gtm-schedules')}
          containerClassName="shrink-0"
        >
          <TableHeader>
            <TableRow>
              <TableHead>{t('layout.gtm-schedules-col-schedule')}</TableHead>
              <TableHead>{t('layout.gtm-schedules-col-when')}</TableHead>
              <TableHead>{t('layout.gtm-schedules-col-next')}</TableHead>
              <TableHead>{t('layout.gtm-schedules-col-last')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const { trigger, spec, last } = row;
              const active = trigger.status === TriggerStatus.Active;
              const next = scheduleNext(trigger);
              const failures = trigger.consecutive_failures ?? 0;
              const end = scheduleEndDate(trigger);
              return (
                <TableRow key={trigger.id}>
                  <TableCell>
                    <div className="flex min-w-0 flex-col">
                      <DsText
                        as="span"
                        role="base"
                        weight="semibold"
                        className="break-words whitespace-normal"
                      >
                        {trigger.name}
                      </DsText>
                      {spec.kind === 'campaign_run' ? (
                        <DsText as="span" role="meta" className={meta}>
                          {t('layout.gtm-schedule-campaign-line', {
                            playbook: t(
                              `layout.gtm-playbook-option-${spec.run.playbook_id}`
                            ),
                            accounts:
                              spec.run.scope === 'all'
                                ? t('layout.gtm-schedule-scope-all')
                                : t('layout.gtm-schedule-scope-without-draft'),
                          })}
                        </DsText>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{whenLabel(trigger)}</span>
                      {end ? (
                        <DsText as="span" role="meta" className={meta}>
                          {t('layout.gtm-schedule-ends', {
                            date: formatDate(end),
                          })}
                        </DsText>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>{nextCell(trigger)}</TableCell>
                  <TableCell>
                    {last ? (
                      <div className="flex flex-col items-start gap-ds-4">
                        <OutcomeTag execution={last} />
                        <OutcomeDetail
                          execution={last}
                          running={row.running}
                          onOpenReview={onOpenReview}
                        />
                        {active &&
                        failures > 0 &&
                        failures < GTM_MAX_FAILURES ? (
                          <DsText as="p" role="meta" className={meta}>
                            {t('layout.gtm-schedule-failures', {
                              count: failures,
                            })}
                          </DsText>
                        ) : null}
                      </div>
                    ) : (
                      t('layout.gtm-schedule-not-run')
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          ref={(node) => {
                            if (node) menuButtons.current.set(trigger.id, node);
                            else menuButtons.current.delete(trigger.id);
                          }}
                          type="button"
                          variant="ghost"
                          size="xs"
                          buttonContent="icon-only"
                          aria-label={t('triggers.more-actions-named', {
                            name: trigger.name,
                          })}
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
                          // Open the dialog once focus is back on the menu
                          // button, so the dialog returns focus there.
                          const chosen = menuAction.current;
                          menuAction.current = null;
                          if (chosen?.action === 'history')
                            setHistoryOf(chosen.trigger);
                          if (chosen?.action === 'edit')
                            setEditing(chosen.trigger);
                          if (chosen?.action === 'delete') {
                            setDeleteName(chosen.trigger.name);
                            setDeleting(chosen.trigger);
                          }
                        }}
                      >
                        <DropdownMenuItem
                          onSelect={() => {
                            menuAction.current = { action: 'history', trigger };
                          }}
                        >
                          {t('layout.gtm-schedule-history')}
                        </DropdownMenuItem>
                        {canChange ? (
                          <>
                            <DropdownMenuItem
                              disabled={busy}
                              onSelect={() => {
                                menuAction.current = {
                                  action: 'edit',
                                  trigger,
                                };
                              }}
                            >
                              {t('triggers.edit')}
                            </DropdownMenuItem>
                            {active ? (
                              <DropdownMenuItem
                                disabled={busy}
                                onSelect={() => pause(trigger)}
                              >
                                {t('triggers.action-pause')}
                              </DropdownMenuItem>
                            ) : next.kind === 'ended' ? null : (
                              <DropdownMenuItem
                                disabled={busy}
                                onSelect={() => resume(trigger)}
                              >
                                {t('triggers.action-resume')}
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              className="text-ds-text-error-default-default focus:text-ds-text-error-strong-default"
                              disabled={busy}
                              onSelect={() => {
                                menuAction.current = {
                                  action: 'delete',
                                  trigger,
                                };
                              }}
                            >
                              {t('triggers.delete')}
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {turnedOff.map((row) => (
        <Alert key={row.trigger.id} tone="warning">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-schedule-auto-off', {
                name: row.trigger.name,
                reason: lastFailure(row),
              })}
            </span>
            {canChange ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => resume(row.trigger)}
              >
                {t('triggers.action-resume')}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      ))}

      <ScheduleHistoryDialog
        schedule={historyOf}
        onOpenChange={(open) => {
          if (!open) setHistoryOf(null);
        }}
        onOpenReview={onOpenReview}
      />
      {canChange && spaceId ? (
        <>
          <ScheduleDialog
            open={dialogOpen}
            onOpenChange={(open) => {
              if (open) return;
              onCreatingChange(false);
              setEditing(null);
            }}
            spaceId={spaceId}
            campaign={campaign}
            defaults={defaults}
            schedule={editing}
            onSaved={(saved) => {
              onAnnounce(t('layout.gtm-schedule-announce-saved'));
              setFocusRow(saved.id);
              void refresh();
            }}
            onSavedClose={() => undefined}
          />
          <ConfirmModal
            isOpen={deleting !== null}
            onClose={() => setDeleting(null)}
            onConfirm={() => {
              if (deleting) void remove(deleting);
            }}
            title={t('layout.gtm-schedule-delete-title', {
              name: deleteName,
            })}
            message={t('layout.gtm-schedule-delete-body')}
            confirmText={t('layout.gtm-schedule-delete-confirm')}
            cancelText={t('layout.cancel')}
            confirmVariant="primary"
            confirmTone="error"
          />
        </>
      ) : null}
    </section>
  );
}
