// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { parseServerTimestamp } from '@/lib/serverTimestamp';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AccountSession } from './accountSessions';
import { gtmErrorMessage, listReviewItems } from './api';
import type { ReviewItem, ReviewItemView, RunRecord } from './types';

export type AccountActivityEntry =
  | { kind: 'run'; id: string; time: string; run: RunRecord }
  | { kind: 'session'; id: string; time: string; session: AccountSession }
  | {
      kind: 'decision';
      id: string;
      time: string;
      runId: string;
      item: ReviewItem;
    };

const timeOf = (value: string) => {
  const time = parseServerTimestamp(value);
  return Number.isFinite(time) ? time : 0;
};

/**
 * One account's runs, linked Sessions and review decisions in one list,
 * newest first. Only decisions on this account's runs are kept, and only
 * approved or rejected ones: a pending draft is not a decision yet.
 */
export function buildAccountActivity(
  runs: readonly RunRecord[],
  sessions: readonly AccountSession[],
  reviewItems: readonly ReviewItemView[]
): AccountActivityEntry[] {
  const runIds = new Set(runs.map((run) => run.id));
  const entries: AccountActivityEntry[] = [
    ...runs.map((run): AccountActivityEntry => ({
      kind: 'run',
      id: `run:${run.id}`,
      time: run.created_at,
      run,
    })),
    ...sessions.map((session): AccountActivityEntry => ({
      kind: 'session',
      id: `session:${session.link.project_id}`,
      time: session.link.created_at,
      session,
    })),
  ];
  const seen = new Set<string>();
  for (const view of reviewItems) {
    const { item } = view;
    if (item.status === 'pending' || !runIds.has(view.run_id)) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    entries.push({
      kind: 'decision',
      id: `decision:${item.id}`,
      time: item.decided_at ?? view.created_at,
      runId: view.run_id,
      item,
    });
  }
  return entries.sort(
    (a, b) => timeOf(b.time) - timeOf(a.time) || a.id.localeCompare(b.id)
  );
}

/** The most run ids one review items request may name. */
export const DECISION_BATCH = 100;

/** Every decided review item of these runs, 100 runs per request. */
async function loadDecisions(
  runIds: readonly string[]
): Promise<ReviewItemView[]> {
  const batches: string[][] = [];
  for (let at = 0; at < runIds.length; at += DECISION_BATCH) {
    batches.push(runIds.slice(at, at + DECISION_BATCH));
  }
  const lists = await Promise.all(
    batches.map((batch) => listReviewItems(undefined, undefined, batch))
  );
  return lists.flat().filter((view) => view.item.status !== 'pending');
}

export interface ReviewDecisionsState {
  data: ReviewItemView[];
  loading: boolean;
  /** A readable message when the last load failed. */
  error: string | null;
  refresh: () => Promise<void>;
}

/**
 * The approved and rejected review items of these runs, from the Brain,
 * asked for by run id so every shown run's decisions load. Loads when the
 * runs change and when the window is focused again, so a
 * decision made in Review shows up. Nothing loads while `enabled` is false
 * or outside the desktop app.
 */
export function useAccountReviewDecisions(
  runs: readonly RunRecord[],
  enabled = true
): ReviewDecisionsState {
  const [state, setState] = useState<Omit<ReviewDecisionsState, 'refresh'>>({
    data: [],
    loading: false,
    error: null,
  });
  const active = enabled && isDesktop() && runs.length > 0;
  const runsKey = runs.map((run) => `${run.id}:${run.state}`).join('|');
  const runsRef = useRef(runs);
  runsRef.current = runs;
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    if (!active) return;
    const request = ++latest.current;
    const runIds = runsRef.current.map((run) => run.id);
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const data = await loadDecisions(runIds);
      if (request === latest.current) {
        setState({ data, loading: false, error: null });
      }
    } catch (error) {
      if (request === latest.current) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: gtmErrorMessage(error),
        }));
      }
    }
    // `runsKey` stands in for the runs, read through the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, runsKey]);

  useEffect(() => {
    if (!active) return;
    void refresh();
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      // A late answer for the previous runs must not land.
      latest.current += 1;
    };
  }, [active, refresh]);

  return { ...state, refresh };
}
