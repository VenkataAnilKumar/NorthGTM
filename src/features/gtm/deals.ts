// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import type { TFunction } from 'i18next';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getDealLoad,
  gtmErrorMessage,
  listDealExports,
  type GtmApiError,
} from './api';
import { POLL_MS } from './hubspot';
import { asApiError } from './runsPoll';
import type {
  DealExport,
  DealLoad,
  DigestFigure,
  RunRecord,
  SkippedDeal,
} from './types';

/** The Brain refuses a larger deals file whole; checked before sending (A-1). */
export const MAX_DEAL_CSV_BYTES = 2_000_000;
const MAX_VALUE_SHOWN = 100;

interface ExportsState {
  exports: DealExport[];
  nextCursor: string | null;
  loading: boolean;
  error: GtmApiError | null;
}

const EMPTY: ExportsState = {
  exports: [],
  nextCursor: null,
  loading: false,
  error: null,
};

/** A Space's deal exports, newest first, 100 at a time; none without a Space. */
export function useDealExports(spaceId: string | null) {
  const [state, setState] = useState<ExportsState>({
    ...EMPTY,
    loading: spaceId !== null,
  });
  const latest = useRef(0);

  /** Read the first page again, replacing what is shown. */
  const refresh = useCallback(async () => {
    const request = ++latest.current;
    if (!spaceId) {
      setState(EMPTY);
      return;
    }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const page = await listDealExports(spaceId);
      if (request !== latest.current) return;
      setState({
        exports: page.exports,
        nextCursor: page.next_cursor,
        loading: false,
        error: null,
      });
    } catch (caught) {
      if (request !== latest.current) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        error: asApiError(caught),
      }));
    }
  }, [spaceId]);

  const showMore = useCallback(async () => {
    const cursor = state.nextCursor;
    if (!spaceId || !cursor) return;
    const request = ++latest.current;
    try {
      const page = await listDealExports(spaceId, cursor);
      if (request !== latest.current) return;
      setState((prev) => ({
        exports: [...prev.exports, ...page.exports],
        nextCursor: page.next_cursor,
        loading: false,
        error: null,
      }));
    } catch (caught) {
      if (request !== latest.current) return;
      setState((prev) => ({ ...prev, error: asApiError(caught) }));
    }
  }, [spaceId, state.nextCursor]);

  /** Take a deleted export off the list without waiting for a read. */
  const drop = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      exports: prev.exports.filter((item) => item.id !== id),
    }));
  }, []);

  useEffect(() => {
    // Another Space never shows the previous Space's exports.
    setState({ ...EMPTY, loading: spaceId !== null });
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [refresh, spaceId]);

  return { ...state, refresh, showMore, drop };
}

/** Every export of a Space, newest first, for the start dialog. */
export async function listAllDealExports(
  spaceId: string
): Promise<DealExport[]> {
  const all: DealExport[] = [];
  let cursor: string | null = null;
  do {
    const page = await listDealExports(spaceId, cursor);
    all.push(...page.exports);
    cursor = page.next_cursor;
  } while (cursor);
  return all;
}

/**
 * The export a digest compares `chosen` with: the newest one from the same
 * source loaded before it (A-7).
 */
export function previousExport(
  exports: readonly DealExport[],
  chosen: DealExport
): DealExport | null {
  return (
    exports
      .filter(
        (item) =>
          item.source === chosen.source && item.loaded_at < chosen.loaded_at
      )
      .sort((a, b) => b.loaded_at.localeCompare(a.loaded_at))[0] ?? null
  );
}

/**
 * Follows the Space's HubSpot load: reads it every 2 seconds while it runs
 * and calls `onEnded` once when it stops. Keeps following while the dialog
 * is closed. A load the Brain no longer knows (it restarted) ends as null.
 */
export function useFollowDealLoad(
  spaceId: string | null,
  onEnded: (load: DealLoad | null) => void
) {
  const [load, setLoad] = useState<DealLoad | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState(false);
  const ended = useRef(onEnded);
  useEffect(() => {
    ended.current = onEnded;
  }, [onEnded]);
  const running = load?.state === 'running';

  useEffect(() => {
    setLoad(null);
    setLost(false);
  }, [spaceId]);

  useEffect(() => {
    if (!spaceId || !running) return;
    let live = true;
    const timer = window.setTimeout(() => {
      getDealLoad(spaceId).then(
        (next) => {
          if (!live) return;
          setError(null);
          if (!next) {
            setLoad(null);
            setLost(true);
            ended.current(null);
            return;
          }
          setLoad(next);
          if (next.state !== 'running') ended.current(next);
        },
        (caught) => {
          if (!live) return;
          setError(gtmErrorMessage(caught));
          // Try again on the next tick.
          setLoad((prev) => (prev ? { ...prev } : prev));
        }
      );
    }, POLL_MS);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [spaceId, running, load]);

  const follow = useCallback((next: DealLoad | null) => {
    setLost(false);
    setError(null);
    setLoad(next);
  }, []);

  return { load, follow, error, lost };
}

function shortValue(value: string | null): string {
  const text = value ?? '';
  return text.length > MAX_VALUE_SHOWN
    ? `${text.slice(0, MAX_VALUE_SHOWN)}…`
    : text;
}

/** Why a load skipped a row, in the words the load result uses. */
export function skippedDealReason(row: SkippedDeal, t: TFunction): string {
  switch (row.reason) {
    case 'no_deal_id':
      return t('layout.gtm-deals-skip-no-deal-id');
    case 'repeat':
      return t('layout.gtm-deals-skip-repeat', { row: row.repeats_row });
    case 'bad_amount':
      return t('layout.gtm-deals-skip-bad-amount', {
        value: shortValue(row.value),
      });
    case 'bad_close_date':
      return t('layout.gtm-deals-skip-bad-close-date', {
        value: shortValue(row.value),
      });
  }
}

/** "Open deals", "Open in Proposal": a figure's name. */
export function figureLabel(figure: DigestFigure, t: TFunction): string {
  return t(`layout.gtm-digest-figure-${figure.name}`, {
    stage: figure.stage ?? '',
  });
}

/** Figures whose deals show the value they had before (A-9). */
export const CHANGE_FIGURES: ReadonlySet<DigestFigure['name']> = new Set([
  'stage_changed',
  'close_date_later',
  'amount_changed',
]);

/**
 * An amount in the app language's number format, after the export's
 * currency code when it has one: "USD 1,240,000". It keeps the decimals
 * the export wrote ("30000.50" is "30,000.50"), so it matches the summary.
 */
export function useFormatAmount() {
  const { i18n } = useTranslation();
  return useCallback(
    (amount: string, currency: string | null): string => {
      const value = Number(amount);
      const decimals = Math.min(amount.split('.')[1]?.length ?? 0, 20);
      const text = Number.isFinite(value)
        ? new Intl.NumberFormat(i18n.language, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          }).format(value)
        : amount;
      return currency ? `${currency} ${text}` : text;
    },
    [i18n.language]
  );
}

const UNTRACED = /^not a figure or a deal value: (.*?)(?:, and (\d+) more)?$/;

/**
 * The numbers a failed **Figures traced** check names, from the Brain's
 * detail ("not a figure or a deal value: 23, 1.2, and 4 more"); null for
 * any other detail.
 */
export function untracedNumbers(
  detail: string
): { numbers: string[]; more: number } | null {
  const match = UNTRACED.exec(detail.trim());
  if (!match) return null;
  return {
    numbers: match[1].split(', ').filter(Boolean),
    more: match[2] ? Number(match[2]) : 0,
  };
}

/** The export a digest run is for, when the run or the list names it. */
export function digestExportName(
  run: RunRecord,
  exports: readonly DealExport[] = []
): string | null {
  const named = run.export_name ?? run.result?.digest?.export.name;
  if (named) return named;
  const id = run.request.inputs.export;
  return exports.find((item) => item.id === id)?.name ?? null;
}
