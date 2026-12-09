// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { SplitButton } from '@/components/ui/split-button';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  useAccountSessions,
  useOpenLinkedSession,
  type AccountSession,
} from '../accountSessions';
import { latestBrief } from '../sessionContext';
import type { RunRecord } from '../types';
import AccountSessionDialog from './AccountSessionDialog';
import { useFormatTime } from './Evidence';

/** Menu labels stay readable; the full name is in the item's tooltip. */
const MAX_NAME_LENGTH = 60;

function shortName(name: string): string {
  return name.length > MAX_NAME_LENGTH
    ? `${name.slice(0, MAX_NAME_LENGTH - 1).trimEnd()}…`
    : name;
}

interface AccountSessionMenuProps {
  domain: string;
  /** The account's runs, newest first; the newest brief becomes context. */
  runs: RunRecord[];
}

/**
 * **New session** for this account, with its earlier Sessions in the menu.
 * A Session started here is linked to the account, so it can be reopened
 * from this page after it is closed.
 */
export default function AccountSessionMenu({
  domain,
  runs,
}: AccountSessionMenuProps) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const sessions = useAccountSessions(domain);
  const openLinkedSession = useOpenLinkedSession();
  const [dialogOpen, setDialogOpen] = useState(false);
  const groupRef = useRef<HTMLSpanElement>(null);

  const continueSession = async (session: AccountSession) => {
    const result = await openLinkedSession(session.link);
    if (result === 'missing') {
      toast.error(t('layout.gtm-session-missing'), { closeButton: true });
    }
  };

  const itemLabel = (session: AccountSession) =>
    session.name
      ? t('layout.gtm-session-continue', { name: shortName(session.name) })
      : t('layout.gtm-session-continue-untitled', {
          time: formatTime(session.link.created_at),
        });

  return (
    <>
      {/* The wrapper lets focus return to New session when the dialog closes. */}
      <span ref={groupRef} className="contents">
        <SplitButton
          size="sm"
          label={t('layout.gtm-session-new')}
          menuLabel={t('layout.gtm-session-open', { domain })}
          onClick={() => setDialogOpen(true)}
        >
          <DropdownMenuItem onSelect={() => setDialogOpen(true)}>
            {t('layout.gtm-session-new-for-account', { domain })}
          </DropdownMenuItem>
          {sessions.length ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>
                {t('layout.gtm-session-earlier')}
              </DropdownMenuLabel>
              {sessions.map((session) => (
                <DropdownMenuItem
                  key={session.link.project_id}
                  title={session.name ?? undefined}
                  onSelect={() => void continueSession(session)}
                >
                  {itemLabel(session)}
                </DropdownMenuItem>
              ))}
            </>
          ) : (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="font-normal text-ds-ink-muted-default">
                {t('layout.gtm-session-none')}
              </DropdownMenuLabel>
            </>
          )}
        </SplitButton>
      </span>
      <AccountSessionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        domain={domain}
        brief={latestBrief(runs)}
        onCloseAutoFocus={(event) => {
          const action = groupRef.current?.querySelector('button');
          if (!action) return;
          event.preventDefault();
          action.focus();
        }}
      />
    </>
  );
}
