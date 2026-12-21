// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { DsText } from '@/components/ui/ds-text';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from 'react-i18next';
import type { LinkedSession } from '../deletion';

/** Session names the list shows before "and {{count}} more". */
const SESSION_NAMES_SHOWN = 5;

/** The counting line, while the Brain counts what will go. */
export function CountingLine() {
  const { t } = useTranslation();
  return (
    <Skeleton
      role="status"
      aria-label={t('layout.gtm-delete-counting')}
      className="h-ds-control-xs w-full"
    />
  );
}

/** "This deletes:" and a line per kind of record, leaving out zeros. */
export function DeletionCountList({
  runs,
  drafts,
  contacts = 0,
  sessions = [],
}: {
  runs: number;
  drafts: number;
  contacts?: number;
  sessions?: LinkedSession[];
}) {
  const { t } = useTranslation();
  const shown = sessions.slice(0, SESSION_NAMES_SHOWN);
  const names = shown.map((session) => session.name).join(', ');
  const rest = sessions.length - shown.length;
  const lines = [
    runs > 0 ? t('layout.gtm-delete-runs', { count: runs }) : null,
    drafts > 0 ? t('layout.gtm-delete-drafts', { count: drafts }) : null,
    contacts > 0 ? t('layout.gtm-delete-contacts', { count: contacts }) : null,
    sessions.length > 0
      ? t('layout.gtm-delete-sessions', {
          count: sessions.length,
          names:
            rest > 0
              ? t('layout.gtm-delete-sessions-more', { names, count: rest })
              : names,
        })
      : null,
  ].filter((line): line is string => line !== null);
  if (lines.length === 0) return null;
  return (
    <div className="flex flex-col gap-ds-4">
      <DsText as="p" role="base" className="m-0">
        {t('layout.gtm-delete-what')}
      </DsText>
      <ul className="m-0 flex list-disc flex-col gap-ds-2 ps-ds-20">
        {lines.map((line) => (
          <DsText as="li" key={line} role="base">
            {line}
          </DsText>
        ))}
      </ul>
    </div>
  );
}
