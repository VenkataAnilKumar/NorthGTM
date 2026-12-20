// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { useCallback, useEffect, useState } from 'react';
import { listAccounts, pageRuns } from './api';
import { PAGE_SIZE, usePagedList } from './pagedList';
import { IDLE_POLL_INTERVAL_MS, RUN_POLL_INTERVAL_MS } from './runsPoll';
import type { ImportedAccount, RunRecord } from './types';

const runKey = (run: RunRecord) => run.id;
const runsCadence = (runs: RunRecord[]) =>
  runs.some((run) => run.state === 'running')
    ? RUN_POLL_INTERVAL_MS
    : IDLE_POLL_INTERVAL_MS;

function useRunPages(
  key: string | null,
  spaceId: string | null,
  filter: { playbookId?: string; accountDomain?: string }
) {
  const { playbookId, accountDomain } = filter;
  const fetchPage = useCallback(
    async (after: string | null, limit: number) => {
      const page = await pageRuns(spaceId, {
        playbookId,
        accountDomain,
        after,
        limit,
      });
      return {
        items: page.runs,
        total: page.total,
        next_after: page.next_after,
      };
    },
    [spaceId, playbookId, accountDomain]
  );
  const list = usePagedList<RunRecord>({
    key,
    fetchPage,
    maxLimit: PAGE_SIZE,
    keyOf: runKey,
    pollMs: runsCadence,
  });
  return {
    runs: list.items,
    total: list.total,
    loading: list.loading,
    error: list.error,
    moreCount: list.moreCount,
    refresh: list.refresh,
    showMore: list.showMore,
  };
}

export type RunPagesState = ReturnType<typeof useRunPages>;

/**
 * One account's runs, newest first, 100 at a time (L-7). With no Space it
 * reads the account's runs in every Space. Research started anywhere in
 * the app reads them again at once (`refreshLists`).
 */
export function useAccountRuns(
  spaceId: string | null,
  domain: string
): RunPagesState {
  return useRunPages(
    domain ? `account\u0000${spaceId ?? ''}\u0000${domain}` : null,
    spaceId,
    { accountDomain: domain }
  );
}

/**
 * One playbook's runs in the Space, or in every Space with none, newest
 * first, 100 at a time (L-7).
 */
export function usePlaybookRunPages(
  playbookId: string | null,
  spaceId: string | null
): RunPagesState {
  return useRunPages(
    playbookId ? `playbook\u0000${spaceId ?? ''}\u0000${playbookId}` : null,
    spaceId,
    { playbookId: playbookId ?? undefined }
  );
}

/**
 * The account as imported into the Space, the newest import of the domain,
 * or null when it wasn't imported.
 */
export function useImportedAccount(
  spaceId: string | null,
  domain: string
): ImportedAccount | null {
  const key = domain ? `${spaceId ?? ''}\u0000${domain}` : null;
  const [state, setState] = useState<{
    key: string | null;
    account: ImportedAccount | null;
  }>({ key: null, account: null });
  useEffect(() => {
    if (key === null) return;
    let alive = true;
    listAccounts(spaceId, domain)
      .then((accounts) => {
        if (!alive) return;
        const newest = accounts.reduce<ImportedAccount | null>(
          (best, account) =>
            !best || account.created_at > best.created_at ? account : best,
          null
        );
        setState({ key, account: newest });
      })
      .catch(() => {
        // The page shows the account's runs; a failed read only leaves the
        // imported state out until the next read.
      });
    return () => {
      alive = false;
    };
  }, [key, spaceId, domain]);
  return state.key === key ? state.account : null;
}
