// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Check, FileSearch, MessageCircle, Trash2, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  buildAccountActivity,
  type AccountActivityEntry,
  type ReviewDecisionsState,
} from '../accountActivity';
import {
  useAccountSessions,
  useOpenLinkedSession,
  type AccountSession,
} from '../accountSessions';
import type { RunRecord } from '../types';
import { ReviewStatusTag, RunStatusTag, useFormatTime } from './Evidence';
import { StartedByAgentLine } from './RunActivity';

interface AccountActivityProps {
  /** Newest first, from `buildAccountActivity`. */
  entries: AccountActivityEntry[];
  /** Why review decisions could not be loaded, when they could not. */
  decisionsError?: string | null;
  onRetryDecisions?: () => void;
  /** Session names become buttons that open the Session (needs a router). */
  canOpenSessions?: boolean;
  /** Each row's element by entry id, so focus can move to a row. */
  rowRef?: (id: string, node: HTMLLIElement | null) => void;
  /** Shown after the list, such as Show more. */
  footer?: ReactNode;
  /** Offers Delete run on each run row (D-3). */
  onDeleteRun?: (run: RunRecord) => void;
  /** The Activity heading, so focus can return to it after a delete. */
  headingRef?: RefObject<HTMLHeadingElement>;
}

/**
 * Opens a linked Session the way the account's Session menu does. Its own
 * component, so the list renders without a router while it has no Session.
 */
function OpenSessionButton({
  session,
  name,
}: {
  session: AccountSession;
  name: string;
}) {
  const { t } = useTranslation();
  const openLinkedSession = useOpenLinkedSession();
  const open = async () => {
    const result = await openLinkedSession(session.link);
    if (result === 'missing') {
      toast.error(t('layout.gtm-session-missing'), { closeButton: true });
    }
  };
  return (
    <Button
      type="button"
      variant="text"
      size="sm"
      className="min-w-0"
      title={name}
      aria-label={t('layout.gtm-activity-open-session', { name })}
      onClick={() => void open()}
    >
      <span className="min-w-0 truncate">{name}</span>
    </Button>
  );
}

function Row({
  icon,
  time,
  rowRef,
  action,
  children,
}: {
  icon: typeof Check;
  time: string;
  rowRef?: (node: HTMLLIElement | null) => void;
  /** A control at the row's end. */
  action?: ReactNode;
  children: ReactNode;
}) {
  const formatTime = useFormatTime();
  return (
    <li
      ref={rowRef}
      tabIndex={rowRef ? -1 : undefined}
      className="flex items-start gap-ds-8 outline-none"
    >
      <DsIcon
        icon={icon}
        className="mt-0.5 shrink-0 text-ds-ink-muted-default"
        aria-hidden
      />
      <div className="flex min-w-0 flex-1 flex-col gap-ds-4">
        {children}
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          <time dateTime={time}>{formatTime(time)}</time>
        </DsText>
      </div>
      {action}
    </li>
  );
}

/**
 * The account's runs, linked Sessions and review decisions in one list,
 * newest first. Runs show their state; decisions show who decided and why.
 */
export default function AccountActivity({
  entries,
  decisionsError,
  onRetryDecisions,
  canOpenSessions = false,
  rowRef,
  footer,
  onDeleteRun,
  headingRef,
}: AccountActivityProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  if (entries.length === 0 && !decisionsError) return null;

  return (
    <section
      aria-label={t('layout.gtm-activity-title')}
      className="flex flex-col gap-ds-12"
    >
      {/* DsText does not forward refs, so the focusable heading wraps it. */}
      <h3 ref={headingRef} tabIndex={-1} className="m-0 outline-none">
        <DsText as="span" role="section" weight="semibold">
          {t('layout.gtm-activity-title')}
        </DsText>
      </h3>
      <Card className="flex flex-col gap-ds-12 p-ds-card-inset">
        {decisionsError ? (
          <div className="flex flex-wrap items-center gap-ds-8">
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-activity-decisions-error', {
                message: decisionsError,
              })}
            </DsText>
            {onRetryDecisions ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={onRetryDecisions}
              >
                {t('layout.gtm-retry')}
              </Button>
            ) : null}
          </div>
        ) : null}
        <ol
          aria-label={t('layout.gtm-activity-title')}
          className="m-0 flex list-none flex-col gap-ds-12 p-0"
        >
          {entries.map((entry) => {
            if (entry.kind === 'run') {
              const contact = entry.run.request.contact?.name?.trim();
              return (
                <Row
                  key={entry.id}
                  icon={FileSearch}
                  time={entry.time}
                  rowRef={rowRef ? (node) => rowRef(entry.id, node) : undefined}
                  action={
                    onDeleteRun ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        buttonContent="icon-only"
                        aria-label={t('layout.gtm-delete-run-for', {
                          time: formatTime(entry.run.created_at),
                        })}
                        onClick={() => onDeleteRun(entry.run)}
                      >
                        <DsIcon
                          icon={Trash2}
                          recipe="main-compact"
                          aria-hidden
                        />
                      </Button>
                    ) : null
                  }
                >
                  <div className="flex flex-wrap items-center gap-ds-8">
                    <DsText role="base" weight="medium" className="m-0">
                      {contact
                        ? t('layout.gtm-activity-run', { contact })
                        : t('layout.gtm-activity-run-untitled')}
                    </DsText>
                    <RunStatusTag state={entry.run.state} />
                  </div>
                  <StartedByAgentLine
                    startedByAgent={entry.run.started_by_agent}
                  />
                </Row>
              );
            }
            if (entry.kind === 'session') {
              const name =
                entry.session.name ?? t('layout.gtm-activity-session-untitled');
              return (
                <Row
                  key={entry.id}
                  icon={MessageCircle}
                  time={entry.time}
                  rowRef={rowRef ? (node) => rowRef(entry.id, node) : undefined}
                >
                  <div className="flex flex-wrap items-center gap-ds-8">
                    <DsText role="base" weight="medium" className="m-0">
                      {t('layout.gtm-activity-session')}
                    </DsText>
                    {canOpenSessions ? (
                      <OpenSessionButton session={entry.session} name={name} />
                    ) : (
                      <DsText role="base" className="m-0 min-w-0 truncate">
                        {name}
                      </DsText>
                    )}
                  </div>
                </Row>
              );
            }
            const { item } = entry;
            const approved = item.status === 'approved';
            const name = item.decided_by?.trim() ?? '';
            return (
              <Row
                key={entry.id}
                icon={approved ? Check : X}
                time={entry.time}
                rowRef={rowRef ? (node) => rowRef(entry.id, node) : undefined}
              >
                <div className="flex flex-wrap items-center gap-ds-8">
                  <DsText role="base" weight="medium" className="m-0">
                    {t(
                      approved
                        ? 'layout.gtm-activity-approved'
                        : 'layout.gtm-activity-rejected',
                      { name }
                    )}
                  </DsText>
                  <ReviewStatusTag status={item.status} />
                </div>
                {item.reason ? (
                  <DsText role="base" className="m-0 text-ds-ink-muted-default">
                    {t('layout.gtm-decided-reason', { reason: item.reason })}
                  </DsText>
                ) : null}
              </Row>
            );
          })}
        </ol>
      </Card>
      {footer}
    </section>
  );
}

/**
 * The account page's activity: its runs, the Sessions linked to it and the
 * review decisions on its drafts. Opening a Session works as it does from
 * the account's Session menu.
 */
export function AccountActivitySection({
  domain,
  runs,
  decisions,
  moreCount = 0,
  onShowMore,
  onDeleteRun,
  headingRef,
}: {
  domain: string;
  /** The runs shown, newest first; Show more adds older ones at the end. */
  runs: RunRecord[];
  decisions: Pick<ReviewDecisionsState, 'data' | 'error' | 'refresh'>;
  /** Runs the next Show more adds; 0 hides it. */
  moreCount?: number;
  onShowMore?: () => void;
  onDeleteRun?: (run: RunRecord) => void;
  headingRef?: RefObject<HTMLHeadingElement>;
}) {
  const { t } = useTranslation();
  const sessions = useAccountSessions(domain);
  const entries = useMemo(
    () => buildAccountActivity(runs, sessions, decisions.data),
    [runs, sessions, decisions.data]
  );
  const { refresh } = decisions;

  // After Show more, focus moves to the first run it added: the one after
  // the run that was last when it was pressed.
  const rows = useRef(new Map<string, HTMLLIElement>());
  const rowRef = useCallback((id: string, node: HTMLLIElement | null) => {
    if (node) rows.current.set(id, node);
    else rows.current.delete(id);
  }, []);
  const lastBefore = useRef<string | null>(null);
  useEffect(() => {
    const last = lastBefore.current;
    if (last === null) return;
    const at = runs.findIndex((run) => run.id === last);
    if (at < 0 || at === runs.length - 1) return;
    lastBefore.current = null;
    rows.current.get(`run:${runs[at + 1].id}`)?.focus();
  }, [runs]);
  const showMore = () => {
    lastBefore.current = runs[runs.length - 1]?.id ?? null;
    onShowMore?.();
  };

  return (
    <AccountActivity
      entries={entries}
      decisionsError={decisions.error}
      onRetryDecisions={() => void refresh()}
      canOpenSessions
      rowRef={rowRef}
      onDeleteRun={onDeleteRun}
      headingRef={headingRef}
      footer={
        moreCount > 0 && onShowMore ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={showMore}
          >
            {t('layout.gtm-runs-show-more', { count: moreCount })}
          </Button>
        ) : null
      }
    />
  );
}
