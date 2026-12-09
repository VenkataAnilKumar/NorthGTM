// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchGet } from '@/api/http';
import { isDesktop } from '@/client/platform';
import { useEffect, useState } from 'react';

/** A Space's GTM work on the All Spaces list. */
export interface SpaceGtmSummary {
  accounts: number;
  pendingDrafts: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The counts from the Brain's read-only `GET /gtm/spaces/{id}/usage`, or
 * null when the reply is an error envelope or has another shape.
 */
export function summaryFromUsage(data: unknown): SpaceGtmSummary | null {
  if (!isRecord(data) || typeof data.accounts !== 'number') return null;
  const drafts = data.drafts;
  if (!isRecord(drafts) || typeof drafts.pending !== 'number') return null;
  return { accounts: data.accounts, pendingDrafts: drafts.pending };
}

async function loadSummary(spaceId: string): Promise<SpaceGtmSummary | null> {
  try {
    return summaryFromUsage(
      await fetchGet(`/gtm/spaces/${encodeURIComponent(spaceId)}/usage`)
    );
  } catch {
    return null;
  }
}

/**
 * Accounts and pending drafts per Space, from the local Brain. Desktop app
 * only (the web build has no local Brain). A Space whose counts can't be
 * read is left out, so the list shows nothing rather than a wrong zero.
 */
export function useSpaceGtmSummaries(
  spaceIds: string[]
): Record<string, SpaceGtmSummary> {
  const key = spaceIds.join('|');
  const [summaries, setSummaries] = useState<Record<string, SpaceGtmSummary>>(
    {}
  );

  useEffect(() => {
    const ids = key.split('|').filter(Boolean);
    if (!isDesktop() || ids.length === 0) {
      setSummaries({});
      return;
    }
    let cancelled = false;
    void Promise.all(ids.map(loadSummary)).then((results) => {
      if (cancelled) return;
      const next: Record<string, SpaceGtmSummary> = {};
      results.forEach((summary, index) => {
        if (summary) next[ids[index]] = summary;
      });
      setSummaries(next);
    });
    return () => {
      cancelled = true;
    };
  }, [key]);

  return summaries;
}
