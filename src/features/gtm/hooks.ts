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
  listPlaybooks,
  listReviewItems,
  listRuns,
  moveRunsToSpace,
  rejectReviewItem,
  removeAccount as removeAccountApi,
  saveReviewEdit,
  startRun,
  undoImport as undoImportApi,
} from './api';
import { resolveModelSettings } from './modelSettings';
import {
  asApiError,
  dropAccount,
  pageVisible,
  refreshAllRuns,
  replaceRun,
  runsSnapshot,
  subscribeRuns,
} from './runsPoll';
import { resolveSearchSettings } from './searchSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  ACCOUNT_PLAYBOOK_IDS,
  type AccountPlaybookId,
  type EditOutput,
  type ImportResult,
  type Playbook,
  type ReviewItem,
  type ReviewItemView,
  type ReviewStatus,
  type RunRecord,
  type UndoImportResult,
} from './types';

export { IDLE_POLL_INTERVAL_MS, RUN_POLL_INTERVAL_MS } from './runsPoll';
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

  /** Fetch again now, for every reader of runs. */
  const refresh = useCallback(() => refreshAllRuns(), []);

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

  /** Move runs in No Space, with their review items, into this Space. */
  const moveToSpace = useCallback(
    async (runIds: string[]) => {
      if (!spaceId) throw new Error('No Space to move into');
      const result = await moveRunsToSpace(spaceId, runIds);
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

  /** Remove an imported account that has no runs; its row goes at once. */
  const removeAccount = useCallback(
    async (id: string): Promise<void> => {
      await removeAccountApi(id);
      dropAccount(id);
      void refresh();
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
 * Review items for one status, with final approve / reject decisions.
 *
 * Nothing is fetched while `enabled` is false. While enabled the queue is
 * refreshed on activation and then polled while the window is visible, so
 * drafts from runs that finished on another view show up. With a `spaceId`,
 * only that Space's items are listed; items in No Space are moved in from
 * the No Space group first.
 */
export function useReviewItems(
  status: ReviewStatus,
  enabled = true,
  spaceId: string | null = null
) {
  const [state, setState] = useState<Loadable<ReviewItemView[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const alive = useRef(true);
  const latest = useRef(0);
  // Requests still open; polls wait for them instead of piling up.
  const inFlight = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    const current = () => alive.current && request === latest.current;
    inFlight.current += 1;
    try {
      const data = await listReviewItems(status, {
        spaceId,
        includeNoSpace: false,
      });
      if (current()) setState({ data, loading: false, error: null });
    } catch (error) {
      if (current()) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: asApiError(error),
        }));
      }
    } finally {
      inFlight.current -= 1;
    }
  }, [status, spaceId]);

  useEffect(() => {
    alive.current = true;
    if (!enabled) {
      return () => {
        alive.current = false;
      };
    }
    // A new filter must never show the previous filter's cards.
    setState({ data: [], loading: true, error: null });
    void refresh();
    // Like runs, the queue is not polled while the window is hidden or a
    // request is still open, and catches up when the window is shown or
    // focused again.
    const poll = () => {
      if (inFlight.current > 0 || !pageVisible()) return;
      void refresh();
    };
    const timer = setInterval(poll, REVIEW_POLL_INTERVAL_MS);
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', poll);
    return () => {
      alive.current = false;
      clearInterval(timer);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', poll);
    };
  }, [refresh, enabled]);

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

  return { ...state, refresh, approve, reject, saveEdit, discardEdit };
}

export type GtmRunsState = ReturnType<typeof useGtmRuns>;
export type ReviewItemsState = ReturnType<typeof useReviewItems>;

export function isAccountPlaybook(id: string): id is AccountPlaybookId {
  return (ACCOUNT_PLAYBOOK_IDS as readonly string[]).includes(id);
}

/** The playbooks in `content/playbooks`, loaded once per mount. */
export function usePlaybooks() {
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
    void refresh();
  }, [refresh]);
  return { ...state, refresh };
}

/**
 * One playbook's runs in the Space (or every Space without one), newest
 * first. Fetched again whenever `version` changes, which the caller ties to
 * the shared runs poll so states stay current without a second poll.
 */
export function usePlaybookRuns(
  playbookId: string | null,
  spaceId: string | null,
  version: unknown
) {
  // Results are kept with the playbook and Space they were loaded for, so a
  // switch never shows the previous scope's runs while the new ones load.
  const scope = `${playbookId ?? ''}\u0000${spaceId ?? ''}`;
  const [state, setState] = useState<Loadable<RunRecord[]> & { scope: string }>(
    { data: [], loading: true, error: null, scope }
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!playbookId) return;
    let alive = true;
    listRuns(
      200,
      spaceId ? { spaceId, includeNoSpace: false } : undefined,
      playbookId
    )
      .then((data) => {
        if (alive) setState({ data, loading: false, error: null, scope });
      })
      .catch((caught: unknown) => {
        if (alive)
          setState((prev) => ({
            data: prev.scope === scope ? prev.data : [],
            loading: false,
            error: asApiError(caught),
            scope,
          }));
      });
    return () => {
      alive = false;
    };
  }, [playbookId, spaceId, scope, version, attempt]);
  const retry = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));
    setAttempt((n) => n + 1);
  }, []);
  const { data, loading, error } =
    state.scope === scope
      ? state
      : { data: [] as RunRecord[], loading: true, error: null };
  return { data, loading, error, retry };
}
