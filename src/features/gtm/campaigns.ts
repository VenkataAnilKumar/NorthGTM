// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  approveReviewItem,
  discardReviewEdit,
  getCampaign,
  listCampaignAccounts,
  listCampaignReviewItems,
  listCampaignRuns,
  listCampaigns,
  rejectReviewItem,
  saveReviewEdit,
  type GtmApiError,
} from './api';
import {
  asApiError,
  IDLE_POLL_INTERVAL_MS,
  pageVisible,
  RUN_POLL_INTERVAL_MS,
} from './runsPoll';
import type {
  Campaign,
  CampaignAccount,
  CampaignRun,
  EditOutput,
  ReviewItemView,
  ReviewStatus,
} from './types';

/** A campaign holds at most this many accounts (C-1). */
export const MAX_CAMPAIGN_ACCOUNTS = 1000;

/** Review polls a campaign's drafts as often as the Review queue. */
const REVIEW_POLL_MS = 10000;

/** A run that still has accounts to start: running or paused. */
export function campaignRunGoing(run: CampaignRun | null | undefined): boolean {
  return run?.state === 'running' || run?.state === 'paused';
}

/**
 * Calls `load` every 3 seconds while `fast`, every 15 seconds otherwise, as
 * runs are polled; never while the window is hidden or a request is open,
 * and at once when the window is shown or focused again.
 */
export function usePoll(
  load: () => Promise<void>,
  enabled: boolean,
  intervalMs: number
) {
  const inFlight = useRef(false);
  useEffect(() => {
    if (!enabled) return;
    const poll = () => {
      if (inFlight.current || !pageVisible()) return;
      inFlight.current = true;
      void load().finally(() => {
        inFlight.current = false;
      });
    };
    const timer = setInterval(poll, intervalMs);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [load, enabled, intervalMs]);
}

const runsCadence = (fast: boolean) =>
  fast ? RUN_POLL_INTERVAL_MS : IDLE_POLL_INTERVAL_MS;

interface CampaignsState {
  data: Campaign[];
  loading: boolean;
  error: GtmApiError | null;
}

/** The Space's campaigns, newest first; empty without a Space. */
export function useCampaigns(spaceId: string | null) {
  const [state, setState] = useState<CampaignsState>({
    data: [],
    loading: spaceId !== null,
    error: null,
  });
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const request = ++latest.current;
    if (!spaceId) {
      setState({ data: [], loading: false, error: null });
      return;
    }
    try {
      const data = await listCampaigns(spaceId);
      if (request === latest.current) {
        setState({ data, loading: false, error: null });
      }
    } catch (error) {
      if (request === latest.current) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: asApiError(error),
        }));
      }
    }
  }, [spaceId]);
  useEffect(() => {
    // Another Space never shows the previous Space's campaigns.
    setState({ data: [], loading: spaceId !== null, error: null });
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [refresh, spaceId]);
  const fast = state.data.some((item) => item.latest_run?.state === 'running');
  usePoll(refresh, spaceId !== null, runsCadence(fast));
  return { ...state, refresh };
}

const PAGE = 100;

interface CampaignState {
  campaign: Campaign | null;
  accounts: CampaignAccount[];
  /** Accounts in the campaign. */
  total: number;
  /** Cursor for the next page of accounts; null when all are loaded. */
  nextAfter: number | null;
  loading: boolean;
  error: GtmApiError | null;
}

const EMPTY_CAMPAIGN: CampaignState = {
  campaign: null,
  accounts: [],
  total: 0,
  nextAfter: null,
  loading: true,
  error: null,
};

/**
 * One campaign and its accounts, 100 at a time. Each refresh reads the
 * campaign and every page shown so far again, so states and counts stay
 * current without losing the rows already shown.
 */
export function useCampaign(id: string | null) {
  const [state, setState] = useState<CampaignState>(EMPTY_CAMPAIGN);
  const latest = useRef(0);
  // How many rows are shown, read by refresh without re-creating it.
  const shown = useRef(0);
  useEffect(() => {
    shown.current = state.accounts.length;
  }, [state.accounts.length]);

  const refresh = useCallback(async () => {
    if (!id) return;
    const request = ++latest.current;
    try {
      const want = Math.max(shown.current, PAGE);
      const [campaign, first] = await Promise.all([
        getCampaign(id),
        listCampaignAccounts(id),
      ]);
      const accounts = [...first.accounts];
      let next = first.next_after;
      while (next !== null && accounts.length < want) {
        const page = await listCampaignAccounts(id, next);
        accounts.push(...page.accounts);
        next = page.next_after;
      }
      if (request !== latest.current) return;
      setState({
        campaign,
        accounts,
        total: first.total,
        nextAfter: next,
        loading: false,
        error: null,
      });
    } catch (error) {
      if (request !== latest.current) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        error: asApiError(error),
      }));
    }
  }, [id]);

  useEffect(() => {
    setState(EMPTY_CAMPAIGN);
    shown.current = 0;
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [refresh]);

  const showMore = useCallback(async () => {
    if (!id || state.nextAfter === null) return;
    const request = ++latest.current;
    try {
      const page = await listCampaignAccounts(id, state.nextAfter);
      if (request !== latest.current) return;
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, ...page.accounts],
        total: page.total,
        nextAfter: page.next_after,
        error: null,
      }));
    } catch (error) {
      if (request !== latest.current) return;
      setState((prev) => ({ ...prev, error: asApiError(error) }));
    }
  }, [id, state.nextAfter]);

  usePoll(
    refresh,
    id !== null,
    runsCadence(state.campaign?.latest_run?.state === 'running')
  );
  return { ...state, refresh, showMore };
}

interface CampaignReviewState {
  items: ReviewItemView[];
  /** Items of this status in the campaign. */
  total: number;
  next: string | null;
  loading: boolean;
  error: GtmApiError | null;
}

const EMPTY_REVIEW: CampaignReviewState = {
  items: [],
  total: 0,
  next: null,
  loading: true,
  error: null,
};

/**
 * A campaign's review items of one status, newest first, 100 at a time
 * (C-12). A refresh reads again from the newest up to as many items as are
 * shown, so a decision while paging neither skips nor repeats an item.
 */
export function useCampaignReview(
  campaignId: string | null,
  status: ReviewStatus
) {
  const [state, setState] = useState<CampaignReviewState>(EMPTY_REVIEW);
  const latest = useRef(0);
  const shown = useRef(0);
  useEffect(() => {
    shown.current = state.items.length;
  }, [state.items.length]);

  const refresh = useCallback(async () => {
    if (!campaignId) return;
    const request = ++latest.current;
    try {
      const want = Math.max(shown.current, PAGE);
      const first = await listCampaignReviewItems(campaignId, status);
      const items = [...first.items];
      let next = first.next_after;
      while (next !== null && items.length < want) {
        const page = await listCampaignReviewItems(campaignId, status, next);
        items.push(...page.items);
        next = page.next_after;
      }
      if (request !== latest.current) return;
      setState({
        items,
        total: first.total,
        next,
        loading: false,
        error: null,
      });
    } catch (error) {
      if (request !== latest.current) return;
      setState((prev) => ({
        ...prev,
        loading: false,
        error: asApiError(error),
      }));
    }
  }, [campaignId, status]);

  useEffect(() => {
    // A new filter never shows the previous filter's cards.
    setState(EMPTY_REVIEW);
    shown.current = 0;
    void refresh();
    return () => {
      latest.current += 1;
    };
  }, [refresh]);

  const showMore = useCallback(async () => {
    if (!campaignId || state.next === null) return;
    const request = ++latest.current;
    try {
      const page = await listCampaignReviewItems(
        campaignId,
        status,
        state.next
      );
      if (request !== latest.current) return;
      setState((prev) => ({
        ...prev,
        items: [...prev.items, ...page.items],
        total: page.total,
        next: page.next_after,
        error: null,
      }));
    } catch (error) {
      if (request !== latest.current) return;
      setState((prev) => ({ ...prev, error: asApiError(error) }));
    }
  }, [campaignId, status, state.next]);

  usePoll(refresh, campaignId !== null, REVIEW_POLL_MS);

  const approve = useCallback(
    async (id: string, reviewer: string, revision: number) => {
      const item = await approveReviewItem(id, reviewer, revision);
      await refresh();
      return item;
    },
    [refresh]
  );
  const reject = useCallback(
    async (id: string, reviewer: string, reason: string, revision: number) => {
      const item = await rejectReviewItem(id, reviewer, reason, revision);
      await refresh();
      return item;
    },
    [refresh]
  );
  const saveEdit = useCallback(
    async (
      id: string,
      editor: string,
      revision: number,
      output: EditOutput
    ) => {
      const view = await saveReviewEdit(id, editor, revision, output);
      await refresh();
      return view;
    },
    [refresh]
  );
  const discardEdit = useCallback(
    async (id: string, editor: string, revision: number) => {
      const view = await discardReviewEdit(id, editor, revision);
      await refresh();
      return view;
    },
    [refresh]
  );

  return {
    ...state,
    refresh,
    showMore,
    approve,
    reject,
    saveEdit,
    discardEdit,
  };
}

export interface CampaignNotice {
  kind: 'finished' | 'paused';
  run: CampaignRun;
}

/**
 * Which campaign runs give a notice: one that finishes after the app
 * started, and, once per app start, one paused because NorthGTM restarted.
 * A run that ended while NorthGTM was closed gives none.
 */
export class CampaignNoticeTracker {
  private readonly given = new Set<string>();

  constructor(private readonly startedAt: number) {}

  observe(runs: CampaignRun[]): CampaignNotice[] {
    const notices: CampaignNotice[] = [];
    for (const run of runs) {
      const finished =
        run.state === 'finished' &&
        run.ended_at !== null &&
        Date.parse(run.ended_at) >= this.startedAt;
      const paused = run.state === 'paused' && run.paused_by === 'restart';
      const kind = finished ? 'finished' : paused ? 'paused' : null;
      if (!kind || this.given.has(`${kind}:${run.id}`)) continue;
      this.given.add(`${kind}:${run.id}`);
      notices.push({ kind, run });
    }
    return notices;
  }
}

/**
 * The newest campaign runs of every Space, for the notices. Read again each
 * time `tick` changes, so they follow the runs poll instead of starting a
 * timer of their own.
 */
export function useCampaignRuns(tick: unknown) {
  const [runs, setRuns] = useState<CampaignRun[] | null>(null);
  useEffect(() => {
    let alive = true;
    listCampaignRuns()
      .then((next) => {
        if (alive) setRuns(next);
      })
      // A failed read changes nothing; the next tick tries again.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [tick]);
  return runs;
}
