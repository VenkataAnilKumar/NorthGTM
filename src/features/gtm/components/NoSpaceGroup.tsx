// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage, type MoveRunsChoice } from '../api';
import { useAccountRows } from '../hooks';

interface NoSpaceGroupProps {
  spaceName: string;
  /**
   * Moves the runs (and their review items) into the current Space: every
   * No Space run of some accounts, or every No Space run.
   */
  onMove: (runs: MoveRunsChoice) => Promise<unknown>;
}

/**
 * Accounts researched before Spaces scoped GTM work. They are listed here,
 * apart from the Space's own accounts, 100 at a time, until someone moves
 * them in.
 */
export default function NoSpaceGroup({ spaceName, onMove }: NoSpaceGroupProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useAccountRows(null, { noSpace: true });
  const accounts = rows.items;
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

  // Show more moves focus to the first row it added, as its button may go.
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const moveButtons = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    if (focusIndex === null) return;
    moveButtons.current[focusIndex]?.focus();
    setFocusIndex(null);
  }, [focusIndex, accounts.length]);

  const liveRegion = (
    <div ref={live} tabIndex={-1} aria-live="polite" className="sr-only">
      {announcement}
    </div>
  );

  if (accounts.length === 0) return liveRegion;

  const move = async (key: string, domains: string[], label: string) => {
    setMoving(key);
    setError(null);
    const all = key === '*';
    try {
      await onMove(all ? { all: true } : { domains });
      setAnnouncement(
        all
          ? t('layout.gtm-no-space-moved-all', { space: spaceName })
          : t('layout.gtm-no-space-moved', { domain: label, space: spaceName })
      );
      movedAll.current = all || domains.length >= rows.total;
      // The row is gone; the group's heading keeps focus in place. If the
      // group already emptied, the announcement takes it.
      (heading.current ?? live.current)?.focus();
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
    <div className="px-ds-16 pt-ds-16">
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
          {rows.total > 1 ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={moving !== null}
              onClick={() => void move('*', [], '')}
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
        {rows.error ? (
          <Alert tone="error">
            <AlertDescription className="flex items-center justify-between gap-ds-12">
              <span>
                {t('layout.gtm-accounts-error', {
                  message: rows.error.message,
                })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void rows.refresh()}
              >
                {t('layout.gtm-retry')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
        <ul className="m-0 flex list-none flex-col p-0">
          {accounts.map((account, index) => (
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
                ref={(button) => {
                  moveButtons.current[index] = button;
                }}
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
        {rows.moreCount > 0 ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={() => {
              const before = accounts.length;
              void rows.showMore().then(() => setFocusIndex(before));
            }}
          >
            {t('layout.gtm-accounts-show-more', { count: rows.moreCount })}
          </Button>
        ) : null}
        {liveRegion}
      </Card>
    </div>
  );
}
