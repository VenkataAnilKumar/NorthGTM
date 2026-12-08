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

import type { GlobalSearchItem } from '@/components/GlobalSearch/searchModel';
import { parseServerTimestamp } from '@/lib/serverTimestamp';
import { accountDomain, deriveAccounts, normalizeDomain } from './accounts';
import type { ReviewItemView, RunRecord } from './types';

/** The account page for a domain. */
export function gtmAccountPath(domain: string): string {
  return `/gtm?${new URLSearchParams({ view: 'accounts', account: domain })}`;
}

export const GTM_REVIEW_PATH = '/gtm?view=review';

const timeOf = (value: string | null | undefined) => {
  const time = parseServerTimestamp(value);
  return Number.isFinite(time) ? time : 0;
};

/** A draft's search title: its subject, else its first line. */
function draftTitle(subject: string | null, body: string): string {
  const fromSubject = subject?.trim();
  if (fromSubject) return fromSubject;
  return body.trim().split('\n')[0]?.trim() ?? '';
}

/**
 * Search rows for one Space's GTM work: each account by its domain, the
 * claims of each account's newest brief, and every draft in Review. An
 * account or a claim opens the account page; a pending draft opens Review,
 * and a decided one its account page, where its decision is listed.
 */
export function gtmSearchItems(
  runs: readonly RunRecord[],
  reviewItems: readonly ReviewItemView[],
  spaceName?: string
): GlobalSearchItem[] {
  const items: GlobalSearchItem[] = [];

  for (const account of deriveAccounts([...runs])) {
    items.push({
      id: `gtm-account:${account.domain}`,
      type: 'accounts',
      title: account.domain,
      detail: spaceName,
      time: timeOf(account.lastRunAt),
      path: gtmAccountPath(account.domain),
    });
  }

  // Runs are newest first, so the first brief seen is the account's newest.
  const briefed = new Set<string>();
  const newestFirst = [...runs].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  for (const run of newestFirst) {
    const domain = accountDomain(run);
    const brief = run.result?.brief;
    if (!domain || !brief || briefed.has(domain)) continue;
    briefed.add(domain);
    for (const claim of brief.claims) {
      const text = claim.text.trim();
      if (!text) continue;
      items.push({
        id: `gtm-claim:${run.id}:${claim.id}`,
        type: 'claims',
        title: text,
        detail: domain,
        time: timeOf(run.created_at),
        path: gtmAccountPath(domain),
      });
    }
  }

  const domainByRun = new Map(runs.map((run) => [run.id, accountDomain(run)]));
  for (const view of reviewItems) {
    const { draft } = view;
    if (!draft) continue;
    const domain =
      domainByRun.get(view.run_id) ||
      normalizeDomain(view.brief?.account_id ?? draft.account_id);
    const title = draftTitle(draft.subject, draft.body);
    if (!title) continue;
    items.push({
      id: `gtm-draft:${view.item.id}`,
      type: 'drafts',
      title,
      detail: domain || undefined,
      keywords: draft.body,
      time: timeOf(view.created_at),
      path:
        view.item.status === 'pending' || !domain
          ? GTM_REVIEW_PATH
          : gtmAccountPath(domain),
    });
  }

  return items;
}
