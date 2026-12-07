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

import { useCallback, useEffect, useRef, useState } from 'react';
import { normalizeDomain } from './accounts';
import {
  approveReviewItem,
  cancelRun,
  GtmApiError,
  gtmErrorMessage,
  listReviewItems,
  listRuns,
  rejectReviewItem,
  startRun,
} from './api';
import { resolveModelSettings } from './modelSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  type ReviewItem,
  type ReviewItemView,
  type ReviewStatus,
  type RunRecord,
} from './types';

/** Accounts refresh this often while a run is researching. */
export const RUN_POLL_INTERVAL_MS = 3000;
/** And this often otherwise, so runs started elsewhere show up. */
export const IDLE_POLL_INTERVAL_MS = 15000;
export const REVIEW_POLL_INTERVAL_MS = 10000;

interface Loadable<T> {
  data: T;
  loading: boolean;
  error: GtmApiError | null;
}

function asApiError(error: unknown): GtmApiError {
  return error instanceof GtmApiError
    ? error
    : new GtmApiError('request', gtmErrorMessage(error));
}

const pageVisible = () =>
  typeof document === 'undefined' || document.visibilityState !== 'hidden';

/**
 * Runs from the Brain, polled while mounted: every few seconds while a run is
 * working, more slowly otherwise. Polling pauses while the window is hidden
 * and catches up when the window is shown or focused again. A poll never
 * starts while the previous request is still open.
 */
export function useGtmRuns() {
  const [state, setState] = useState<Loadable<RunRecord[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const alive = useRef(true);
  // Only the newest request may update the state: a slow, older response
  // arriving late must not overwrite a newer one.
  const latest = useRef(0);
  // Requests still open; polls wait for them instead of piling up.
  const inFlight = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++latest.current;
    const current = () => alive.current && request === latest.current;
    inFlight.current += 1;
    try {
      const data = await listRuns();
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
  }, []);

  const poll = useCallback(() => {
    if (!alive.current || inFlight.current > 0 || !pageVisible()) return;
    void refresh();
  }, [refresh]);

  useEffect(() => {
    alive.current = true;
    void refresh();
    return () => {
      alive.current = false;
    };
  }, [refresh]);

  const anyRunning = state.data.some((run) => run.state === 'running');
  const interval = anyRunning ? RUN_POLL_INTERVAL_MS : IDLE_POLL_INTERVAL_MS;
  useEffect(() => {
    const timer = setInterval(poll, interval);
    const onVisibilityChange = () => {
      if (pageVisible()) poll();
    };
    window.addEventListener('focus', poll);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', poll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [interval, poll]);

  const research = useCallback(
    async (form: ResearchAccountForm) => {
      const model = await resolveModelSettings();
      // The Brain stores these ids, and the UI groups accounts by the same
      // normalised domain, so both must agree.
      const domain = normalizeDomain(form.companyDomain);
      const record = await startRun({
        playbook_id: ACCOUNT_OUTREACH_PLAYBOOK_ID,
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
        send_policy: {},
        model,
      });
      await refresh();
      return record;
    },
    [refresh]
  );

  /**
   * Stop a run that is still researching. The returned record replaces the
   * run at once, so the row stops showing Researching (and fast polling
   * stops) without waiting for the next poll.
   */
  const cancel = useCallback(
    async (runId: string): Promise<RunRecord> => {
      const record = await cancelRun(runId);
      if (alive.current) {
        // Any poll already in flight read the run before it was cancelled.
        latest.current += 1;
        setState((prev) => ({
          ...prev,
          data: prev.data.map((run) => (run.id === record.id ? record : run)),
        }));
      }
      void refresh();
      return record;
    },
    [refresh]
  );

  return { ...state, refresh, research, cancel };
}

export interface ResearchAccountForm {
  companyDomain: string;
  persona: string;
  angle: string;
  contactName: string;
  contactTitle: string;
  contactEmail: string;
  seniority: 'individual' | 'manager' | 'director' | 'vp' | 'c_level';
}

/**
 * Review items for one status, with final approve / reject decisions.
 *
 * Nothing is fetched while `enabled` is false. While enabled the queue is
 * refreshed on activation and then polled while the window is visible, so
 * drafts from runs that finished on another view show up.
 */
export function useReviewItems(status: ReviewStatus, enabled = true) {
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
      const data = await listReviewItems(status);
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
  }, [status]);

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
    async (id: string, reviewer: string): Promise<ReviewItem> => {
      const item = await approveReviewItem(id, reviewer);
      await refresh();
      return item;
    },
    [refresh]
  );

  const reject = useCallback(
    async (id: string, reviewer: string, reason: string) => {
      const item = await rejectReviewItem(id, reviewer, reason);
      await refresh();
      return item;
    },
    [refresh]
  );

  return { ...state, refresh, approve, reject };
}

export type GtmRunsState = ReturnType<typeof useGtmRuns>;
export type ReviewItemsState = ReturnType<typeof useReviewItems>;
