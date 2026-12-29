// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { normalizeDomain } from './accounts';
import {
  approveReviewItem,
  cancelRun,
  discardReviewEdit,
  GtmApiError,
  importAccounts as importAccountsApi,
  listAccountRows,
  listPlaybooks,
  listReviewItems,
  moveRunsToSpace,
  pageReviewItems,
  rejectReviewItem,
  removeAccount as removeAccountApi,
  saveReviewEdit,
  startRun,
  undoImport as undoImportApi,
  type MoveRunsChoice,
} from './api';
import { resolveModelSettings } from './modelSettings';
import { REFRESH_LIMIT, refreshLists, usePagedList } from './pagedList';
import {
  asApiError,
  IDLE_POLL_INTERVAL_MS,
  refreshAllRuns,
  replaceRun,
  RUN_POLL_INTERVAL_MS,
  runsSnapshot,
  subscribeRuns,
} from './runsPoll';
import { resolveSearchSettings } from './searchSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  ACCOUNT_PLAYBOOK_IDS,
  type AccountPlaybookId,
  type AccountRowRecord,
  type EditOutput,
  type ImportResult,
  type Playbook,
  type ReviewItem,
  type ReviewItemView,
  type ReviewStatus,
  type RunRecord,
  type UndoImportResult,
} from './types';

export { IDLE_POLL_INTERVAL_MS, RUN_POLL_INTERVAL_MS };
export const REVIEW_POLL_INTERVAL_MS = 10000;

interface Loadable<T> {
  data: T;
  loading: boolean;
  error: GtmApiError | null;
}

/**
 * Runs from the Brain, polled while mounted: every few seconds while a run is
 * working, more slowly otherwise. Polling pauses while the window is hidden
 * and catches up when the window is shown or focused again. A poll never
 * starts while the previous request is still open.
 *
 * Every mounted reader shares one poll (`runsPoll.ts`): the GTM page and the
 * run notifier never run two request loops, and readers of the same scope
 * share one request.
 *
 * With a `spaceId`, the list holds that Space's newest 200 runs and the
 * newest 200 in No Space (`space_id` null); new research starts in the
 * Space. Without one, the newest 200 runs of any Space are listed and new
 * research starts in No Space. `accounts` holds the imported accounts of the
 * Space, or of every Space without one, with no limit.
 */
export function useGtmRuns(spaceId: string | null = null) {
  const subscribe = useCallback(
    (listener: () => void) => subscribeRuns(spaceId, listener),
    [spaceId]
  );
  // Another Space must never show the previous Space's accounts: each scope
  // has its own list, loading until its first answer.
  const state = useSyncExternalStore(subscribe, () => runsSnapshot(spaceId));

  /** Fetch again now, for every reader of runs and every long list. */
  const refresh = useCallback(
    () => Promise.all([refreshAllRuns(), refreshLists()]).then(() => undefined),
    []
  );

  const research = useCallback(
    async (form: ResearchAccountForm) => {
      const [model, search] = await Promise.all([
        resolveModelSettings(),
        resolveSearchSettings(),
      ]);
      // The Brain stores these ids, and the UI groups accounts by the same
      // normalised domain, so both must agree.
      const domain = normalizeDomain(form.companyDomain);
      const record = await startRun({
        playbook_id: form.playbookId,
        inputs: {
          company_domain: domain,
          persona: form.persona.trim(),
          ...(form.angle.trim() ? { angle: form.angle.trim() } : {}),
        },
        contact: {
          id: crypto.randomUUID(),
          account_id: domain,
          name: form.contactName.trim(),
          title: form.contactTitle.trim() || null,
          seniority: form.seniority,
          email: form.contactEmail.trim() || null,
        },
        // The Brain applies the Space's send policy, brand voice and ideal
        // customer profile; a run in No Space uses the default policy.
        ...(spaceId ? { space_id: spaceId } : {}),
        model,
        ...(search ? { search } : {}),
      });
      await refresh();
      return record;
    },
    [refresh, spaceId]
  );

  /**
   * Start a playbook that takes no contact (battlecard, launch kit) with
   * the inputs as typed; empty optional inputs are left out.
   */
  const startPlaybook = useCallback(
    async (playbookId: string, inputs: Record<string, string>) => {
      const [model, search] = await Promise.all([
        resolveModelSettings(),
        resolveSearchSettings(),
      ]);
      const record = await startRun({
        playbook_id: playbookId,
        inputs,
        ...(spaceId ? { space_id: spaceId } : {}),
        model,
        ...(search ? { search } : {}),
      });
      await refresh();
      return record;
    },
    [refresh, spaceId]
  );

  /**
   * Move runs in No Space, with their review items, into this Space: by id,
   * every run of some accounts, or every run.
   */
  const moveToSpace = useCallback(
    async (runs: MoveRunsChoice) => {
      if (!spaceId) throw new Error('No Space to move into');
      const result = await moveRunsToSpace(spaceId, runs);
      await refresh();
      return result;
    },
    [refresh, spaceId]
  );

  /**
   * Stop a run that is still researching. The returned record replaces the
   * run at once, so the row stops showing Researching (and fast polling
   * stops) without waiting for the next poll.
   */
  const cancel = useCallback(
    async (runId: string): Promise<RunRecord> => {
      const record = await cancelRun(runId);
      replaceRun(record);
      void refresh();
      return record;
    },
    [refresh]
  );

  /** Import a CSV file's text into this Space; starts no research. */
  const importAccounts = useCallback(
    async (csv: string): Promise<ImportResult> => {
      if (!spaceId) throw new Error('No Space to import into');
      const result = await importAccountsApi(spaceId, csv);
      await refresh();
      return result;
    },
    [refresh, spaceId]
  );

  /** Remove what one import added, except accounts researched since. */
  const undoImport = useCallback(
    async (importId: string): Promise<UndoImportResult> => {
      const result = await undoImportApi(importId);
      await refresh();
      return result;
    },
    [refresh]
  );

  /** Remove an imported account that has no runs. */
  const removeAccount = useCallback(
    async (id: string): Promise<void> => {
      await removeAccountApi(id);
      await refresh();
    },
    [refresh]
  );

  return {
    ...state,
    refresh,
    research,
    startPlaybook,
    cancel,
    moveToSpace,
    importAccounts,
    undoImport,
    removeAccount,
  };
}

export interface ResearchAccountForm {
  playbookId: AccountPlaybookId;
  companyDomain: string;
  persona: string;
  angle: string;
  contactName: string;
  contactTitle: string;
  contactEmail: string;
  seniority: 'individual' | 'manager' | 'director' | 'vp' | 'c_level';
}

/** The form a run was started with, for researching the same contact again. */
export function researchFormFromRun(run: RunRecord): ResearchAccountForm {
  const { inputs, contact } = run.request;
  return {
    playbookId: isAccountPlaybook(run.playbook_id)
      ? run.playbook_id
      : ACCOUNT_OUTREACH_PLAYBOOK_ID,
    companyDomain: inputs.company_domain ?? contact?.account_id ?? '',
    persona: inputs.persona ?? '',
    angle: inputs.angle ?? '',
    contactName: contact?.name ?? '',
    contactTitle: contact?.title ?? '',
    contactEmail: contact?.email ?? '',
    seniority: contact?.seniority ?? 'director',
  };
}

/**
 * A scope's review items of one status, newest first, 100 at a time, and
 * how many there are in all (L-6, L-10). Nothing is read while `enabled` is
 * false. The 10-second refresh reads again up to as many items as are
 * shown, so items loaded with Show more stay and new ones appear at the
 * top. With a `spaceId`, only that Space's items are listed; without one,
 * every Space's.
 */
export function useReviewPage(
  status: ReviewStatus,
  spaceId: string | null,
  enabled = true
) {
  const fetchPage = useCallback(
    (after: string | null, limit: number) =>
      pageReviewItems(spaceId, status, { after, limit }),
    [spaceId, status]
  );
  const page = usePagedList<ReviewItemView>({
    key: enabled ? `${status}\u0000${spaceId ?? ''}` : null,
    fetchPage,
    maxLimit: REFRESH_LIMIT,
    keyOf: reviewItemKey,
    pollMs: reviewPollMs,
  });
  const { refresh } = page;

  const approve = useCallback(
    async (
      id: string,
      reviewer: string,
      revision: number
    ): Promise<ReviewItem> => {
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

  return { ...page, approve, reject, saveEdit, discardEdit };
}

const reviewItemKey = (view: ReviewItemView) => view.item.id;
const reviewPollMs = () => REVIEW_POLL_INTERVAL_MS;

/** How long the Accounts search waits after the last key (L-2). */
export const SEARCH_DEBOUNCE_MS = 250;

/** `value`, once it has stopped changing for `ms`. */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/**
 * The accounts of a Space, of No Space (`noSpace`), or with neither of
 * every Space, newest event first, 100 at a time (L-1, L-2): with `query`,
 * those whose website or HubSpot company name contains it, asked 250 ms
 * after the last change. Rows shown are read again every 3 seconds while
 * one researches, 15 otherwise. `searching` is true while the typed text
 * hasn't been answered yet. Nothing is read while `enabled` is false.
 */
export function useAccountRows(
  spaceId: string | null,
  {
    query = '',
    enabled = true,
    noSpace = false,
  }: { query?: string; enabled?: boolean; noSpace?: boolean } = {}
) {
  const typed = query.trim();
  const q = useDebounced(typed, SEARCH_DEBOUNCE_MS);
  const fetchPage = useCallback(
    (after: string | null, limit: number) =>
      listAccountRows(spaceId, {
        noSpace,
        q: q || undefined,
        after,
        limit,
      }).then((page) => ({ ...page, items: page.rows })),
    [spaceId, noSpace, q]
  );
  const scope = spaceId ?? (noSpace ? '\u0000no space' : '');
  const key = enabled ? `${scope}\u0000${q}` : null;
  const page = usePagedList<AccountRowRecord>({
    key,
    // A new search keeps the rows shown until the Brain answers it.
    hold: scope,
    fetchPage,
    maxLimit: REFRESH_LIMIT,
    keyOf: accountRowKey,
    pollMs: accountRowsPollMs,
  });
  return {
    ...page,
    /** The search the rows answer. */
    query: q,
    searching: enabled && (typed !== q || page.loading),
  };
}

const accountRowKey = (row: AccountRowRecord) => row.domain;
const accountRowsPollMs = (rows: AccountRowRecord[]) =>
  rows.some((row) => row.latest?.state === 'running')
    ? RUN_POLL_INTERVAL_MS
    : IDLE_POLL_INTERVAL_MS;

export type GtmRunsState = ReturnType<typeof useGtmRuns>;
/**
 * The item one run wrote, whatever its status, for opening Review on it from
 * Home or an account. It may be older than the items Review lists. `onRead`
 * runs once per run asked for, with null when the item is gone or unreadable.
 */
export function useOpenedReviewItem(
  runId: string | null,
  spaceId: string | null,
  onRead: (item: ReviewItemView | null) => void
) {
  const [opened, setOpened] = useState<{
    spaceId: string | null;
    view: ReviewItemView;
  } | null>(null);
  const report = useRef(onRead);
  useEffect(() => {
    report.current = onRead;
  });
  useEffect(() => {
    if (!runId) return;
    let alive = true;
    readRunItem(runId)
      .catch(() => null)
      .then((view) => {
        if (!alive) return;
        setOpened(view && { spaceId, view });
        report.current(view);
      });
    return () => {
      alive = false;
    };
  }, [runId, spaceId]);
  const item = opened?.spaceId === spaceId ? opened.view : null;
  const itemRun = item?.run_id ?? null;
  const refresh = useCallback(async () => {
    if (!itemRun) return;
    try {
      const view = await readRunItem(itemRun);
      setOpened(view && { spaceId, view });
    } catch {
      // Keeps the item shown; the list says the Brain can't be read.
      return;
    }
  }, [itemRun, spaceId]);
  const close = useCallback(() => setOpened(null), []);
  return { item, refresh, close };
}

async function readRunItem(runId: string): Promise<ReviewItemView | null> {
  const [view] = await listReviewItems(undefined, undefined, [runId]);
  return view ?? null;
}

export type ReviewPageState = ReturnType<typeof useReviewPage>;
export type AccountRowsState = ReturnType<typeof useAccountRows>;

export function isAccountPlaybook(id: string): id is AccountPlaybookId {
  return (ACCOUNT_PLAYBOOK_IDS as readonly string[]).includes(id);
}

/** The playbooks in `content/playbooks`, loaded once per mount. */
export type PlaybooksState = ReturnType<typeof usePlaybooks>;

export function usePlaybooks(enabled = true) {
  const [state, setState] = useState<Loadable<Playbook[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const refresh = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await listPlaybooks();
      setState({ data, loading: false, error: null });
    } catch (caught) {
      setState({ data: [], loading: false, error: asApiError(caught) });
    }
  }, []);
  useEffect(() => {
    if (enabled) void refresh();
  }, [enabled, refresh]);
  return { ...state, refresh };
}
