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

import { accountDomain } from './accounts';
import type { RunRecord, RunState } from './types';

/** What a finished run tells the person. */
export type RunNoticeKind = 'draft-ready' | 'failed' | 'cancelled';

export interface RunNotice {
  runId: string;
  kind: RunNoticeKind;
  /** The account's company domain. */
  domain: string;
  /** Null for a run in No Space. */
  spaceId: string | null;
  /** Why a failed run stopped, when the Brain says. */
  reason: string | null;
}

/**
 * The notice a finished run gives, or null when it gives none: a run still
 * researching, a run without an account, or a completed run whose draft is
 * not waiting for review (none was written, or it is already decided).
 */
export function runNotice(run: RunRecord): RunNotice | null {
  const domain = accountDomain(run);
  if (!domain || run.state === 'running') return null;
  const base = { runId: run.id, domain, spaceId: run.space_id, reason: null };
  if (run.state === 'cancelled') return { ...base, kind: 'cancelled' };
  if (run.state === 'failed' || run.result?.status === 'failed') {
    return {
      ...base,
      kind: 'failed',
      reason: run.result?.reason || run.error || null,
    };
  }
  if (run.result?.review_item?.status === 'pending') {
    return { ...base, kind: 'draft-ready' };
  }
  return null;
}

/**
 * Where a notice leads in GTM. A draft in a Space opens Review; Review lists
 * only the current Space's drafts, so a No Space draft, a failure and a
 * cancellation open the account instead.
 */
export function runNoticeOpensReview(notice: RunNotice): boolean {
  return notice.kind === 'draft-ready' && notice.spaceId !== null;
}

/** The GTM route a notice opens. */
export function runNoticeTarget(notice: RunNotice): string {
  if (runNoticeOpensReview(notice)) return '/gtm?view=review';
  const search = new URLSearchParams({
    view: 'accounts',
    account: notice.domain,
  });
  return `/gtm?${search.toString()}`;
}

/**
 * Turns polled run lists into notices. The first list is the baseline and
 * gives none, so runs already finished when the app loaded stay quiet.
 * After that, a run gives its notice once, when it is seen to leave
 * `running`, or when it first appears already finished but was started
 * after `startedAt` (it ran between two polls).
 */
export class RunNoticeTracker {
  private readonly states = new Map<string, RunState>();
  private seeded = false;

  /** `startedAt`: when the app loaded, in milliseconds since the epoch. */
  constructor(private readonly startedAt: number) {}

  observe(runs: readonly RunRecord[]): RunNotice[] {
    const baseline = !this.seeded;
    this.seeded = true;
    const notices: RunNotice[] = [];
    for (const run of runs) {
      const before = this.states.get(run.id);
      this.states.set(run.id, run.state);
      if (baseline || run.state === 'running' || before === run.state) {
        continue;
      }
      // An unparsable time is never newer than the app.
      const startedSinceLoad =
        before === undefined && Date.parse(run.created_at) >= this.startedAt;
      if (before !== 'running' && !startedSinceLoad) continue;
      const notice = runNotice(run);
      if (notice) notices.push(notice);
    }
    return notices;
  }
}
