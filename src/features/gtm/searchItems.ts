// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { GlobalSearchItem } from '@/components/GlobalSearch/searchModel';
import { parseServerTimestamp } from '@/lib/serverTimestamp';
import type { GtmSearchResults } from './types';

/** The account page for a domain. */
export function gtmAccountPath(domain: string): string {
  return `/gtm?${new URLSearchParams({ view: 'accounts', account: domain })}`;
}

export const GTM_REVIEW_PATH = '/gtm?view=review';

const timeOf = (value: string) => {
  const time = parseServerTimestamp(value);
  return Number.isFinite(time) ? time : 0;
};

/**
 * Search rows for the Brain's matches, in its order. An account shows its
 * company name after its website when one is stored. An account or a claim
 * opens the account page; a pending draft opens Review, and a decided one
 * its account page, where its decision is listed.
 */
export function gtmSearchItems(
  results: GtmSearchResults,
  spaceName?: string
): GlobalSearchItem[] {
  const accounts = results.accounts.map((account): GlobalSearchItem => ({
    id: `gtm-account:${account.domain}`,
    type: 'accounts',
    title: account.name
      ? `${account.domain} · ${account.name}`
      : account.domain,
    detail: spaceName,
    time: timeOf(account.at),
    path: gtmAccountPath(account.domain),
  }));
  const claims = results.claims.map((claim): GlobalSearchItem => ({
    id: `gtm-claim:${claim.run_id}:${claim.claim_id}`,
    type: 'claims',
    title: claim.text,
    detail: claim.domain,
    time: timeOf(claim.at),
    path: gtmAccountPath(claim.domain),
  }));
  const drafts = results.drafts.map((draft): GlobalSearchItem => ({
    id: `gtm-draft:${draft.item_id}`,
    type: 'drafts',
    title: draft.title,
    detail: draft.domain ?? undefined,
    time: timeOf(draft.at),
    path:
      draft.status === 'pending' || !draft.domain
        ? GTM_REVIEW_PATH
        : gtmAccountPath(draft.domain),
  }));
  return [...accounts, ...claims, ...drafts];
}
