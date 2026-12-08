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

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { Check, FileSearch, MessageCircle, X } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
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

interface AccountActivityProps {
  /** Newest first, from `buildAccountActivity`. */
  entries: AccountActivityEntry[];
  /** Why review decisions could not be loaded, when they could not. */
  decisionsError?: string | null;
  onRetryDecisions?: () => void;
  /** Session names become buttons that open the Session (needs a router). */
  canOpenSessions?: boolean;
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
  children,
}: {
  icon: typeof Check;
  time: string;
  children: ReactNode;
}) {
  const formatTime = useFormatTime();
  return (
    <li className="flex items-start gap-ds-8">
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
}: AccountActivityProps) {
  const { t } = useTranslation();
  if (entries.length === 0 && !decisionsError) return null;

  return (
    <section
      aria-label={t('layout.gtm-activity-title')}
      className="flex flex-col gap-ds-12"
    >
      <DsText as="h3" role="section" weight="semibold" className="m-0">
        {t('layout.gtm-activity-title')}
      </DsText>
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
                <Row key={entry.id} icon={FileSearch} time={entry.time}>
                  <div className="flex flex-wrap items-center gap-ds-8">
                    <DsText role="base" weight="medium" className="m-0">
                      {contact
                        ? t('layout.gtm-activity-run', { contact })
                        : t('layout.gtm-activity-run-untitled')}
                    </DsText>
                    <RunStatusTag state={entry.run.state} />
                  </div>
                </Row>
              );
            }
            if (entry.kind === 'session') {
              const name =
                entry.session.name ?? t('layout.gtm-activity-session-untitled');
              return (
                <Row key={entry.id} icon={MessageCircle} time={entry.time}>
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
              <Row key={entry.id} icon={approved ? Check : X} time={entry.time}>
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
}: {
  domain: string;
  runs: RunRecord[];
  decisions: Pick<ReviewDecisionsState, 'data' | 'error' | 'refresh'>;
}) {
  const sessions = useAccountSessions(domain);
  const entries = useMemo(
    () => buildAccountActivity(runs, sessions, decisions.data),
    [runs, sessions, decisions.data]
  );
  const { refresh } = decisions;

  return (
    <AccountActivity
      entries={entries}
      decisionsError={decisions.error}
      onRetryDecisions={() => void refresh()}
      canOpenSessions
    />
  );
}
