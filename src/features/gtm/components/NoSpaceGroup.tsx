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

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { accountDomain, deriveAccounts } from '../accounts';
import { gtmErrorMessage } from '../api';
import type { RunRecord } from '../types';

interface NoSpaceGroupProps {
  /** Runs that belong to no Space. */
  runs: RunRecord[];
  spaceName: string;
  /** Moves the runs (and their review items) into the current Space. */
  onMove: (runIds: string[]) => Promise<unknown>;
}

/**
 * Accounts researched before Spaces scoped GTM work. They are listed here,
 * apart from the Space's own accounts, until someone moves them in.
 */
export default function NoSpaceGroup({
  runs,
  spaceName,
  onMove,
}: NoSpaceGroupProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const accounts = useMemo(() => deriveAccounts(runs), [runs]);
  const [moving, setMoving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const live = useRef<HTMLDivElement>(null);
  const movedAll = useRef(false);

  // Moving the last account removes the group; focus goes to the
  // announcement so it isn't lost.
  useEffect(() => {
    if (movedAll.current && accounts.length === 0) live.current?.focus();
    movedAll.current = false;
  }, [accounts.length]);

  const liveRegion = (
    <div ref={live} tabIndex={-1} aria-live="polite" className="sr-only">
      {announcement}
    </div>
  );

  if (accounts.length === 0) return liveRegion;

  const move = async (key: string, domains: string[], label: string) => {
    setMoving(key);
    setError(null);
    const wanted = new Set(domains);
    try {
      await onMove(
        runs.filter((run) => wanted.has(accountDomain(run))).map((r) => r.id)
      );
      setAnnouncement(
        t('layout.gtm-no-space-moved', { domain: label, space: spaceName })
      );
      movedAll.current = domains.length >= accounts.length;
      // The row is gone; the group's heading keeps focus in place.
      heading.current?.focus();
    } catch (caught) {
      setError(
        t('layout.gtm-no-space-move-failed', {
          message: gtmErrorMessage(caught),
        })
      );
    } finally {
      setMoving(null);
    }
  };

  return (
    <Card
      role="region"
      aria-labelledby={headingId}
      className="flex flex-col gap-ds-stack-related p-ds-card-inset"
    >
      <div className="flex flex-wrap items-start justify-between gap-ds-12">
        <div className="flex min-w-0 flex-col gap-ds-4">
          {/* A plain h2 so focus can return to it after a move. */}
          <h2
            id={headingId}
            ref={heading}
            tabIndex={-1}
            className="m-0 outline-none"
          >
            <DsText as="span" role="title" weight="semibold">
              {t('layout.gtm-no-space-title')}
            </DsText>
          </h2>
          <DsText role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-no-space-description', { space: spaceName })}
          </DsText>
        </div>
        {accounts.length > 1 ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={moving !== null}
            onClick={() =>
              void move(
                '*',
                accounts.map((account) => account.domain),
                accounts.map((account) => account.domain).join(', ')
              )
            }
          >
            {moving === '*'
              ? t('layout.gtm-no-space-moving')
              : t('layout.gtm-no-space-move-all', { space: spaceName })}
          </Button>
        ) : null}
      </div>
      {error ? (
        <Alert tone="error" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <ul className="m-0 flex list-none flex-col p-0">
        {accounts.map((account) => (
          <li
            key={account.domain}
            className="flex min-h-ds-control-lg flex-wrap items-center justify-between gap-ds-12"
          >
            <DsText
              role="base"
              className="m-0 min-w-0 truncate"
              title={account.domain}
            >
              {account.domain}
            </DsText>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={moving !== null}
              aria-label={t('layout.gtm-no-space-move-for', {
                domain: account.domain,
                space: spaceName,
              })}
              onClick={() =>
                void move(account.domain, [account.domain], account.domain)
              }
            >
              {moving === account.domain
                ? t('layout.gtm-no-space-moving')
                : t('layout.gtm-no-space-move', { space: spaceName })}
            </Button>
          </li>
        ))}
      </ul>
      {liveRegion}
    </Card>
  );
}
