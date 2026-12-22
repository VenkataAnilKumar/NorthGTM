// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { accountDomain, normalizeDomain, runTarget } from './accounts';
import type { RunRecord, RunState } from './types';

/** What a finished run tells the person. */
export type RunNoticeKind = 'draft-ready' | 'failed' | 'cancelled';

export interface RunNotice {
  runId: string;
  kind: RunNoticeKind;
  /**
   * The account's company domain, for a battlecard or launch kit run the
   * competitor's domain or the launch page's host, for a digest its export.
   */
  domain: string;
  playbookId: string;
  /** Runs without an account open their run page. */
  opensRunPage: boolean;
  /** Null for a run in No Space. */
  spaceId: string | null;
  /** Why a failed run stopped, when the Brain says. */
  reason: string | null;
  /** The schedule that started the run, if one did. */
  scheduleName: string | null;
  /** An MCP agent started the run (X-8). */
  startedByAgent: boolean;
}

/**
 * The notice a finished run gives, or null when it gives none: a run still
 * researching, a run without an account, a run a campaign started (its
 * campaign gives one notice when it ends), or a completed run whose draft is
 * not waiting for review (none was written, or it is already decided).
 */
export function runNotice(run: RunRecord): RunNotice | null {
  if (run.campaign_id) return null;
  const account = accountDomain(run);
  const { competitor_domain: competitor, launch_url: launch } =
    run.request.inputs;
  const target = competitor ?? launch;
  const domain =
    account ||
    (target ? normalizeDomain(target) : null) ||
    (run.request.inputs.export ? runTarget(run) : null);
  if (!domain || run.state === 'running') return null;
  const base = {
    runId: run.id,
    domain,
    playbookId: run.playbook_id,
    opensRunPage: !account,
    spaceId: run.space_id,
    reason: null,
    scheduleName: run.schedule_name ?? null,
    startedByAgent: run.started_by_agent === true,
  };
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
 * Where a notice leads in GTM. An item for review in a Space opens Review;
 * Review lists only the current Space's items, so a No Space item, a
 * failure and a cancellation open the account, or a battlecard or launch
 * kit run's own page, instead.
 */
export function runNoticeOpensReview(notice: RunNotice): boolean {
  return notice.kind === 'draft-ready' && notice.spaceId !== null;
}

/** The GTM route a notice opens. */
export function runNoticeTarget(notice: RunNotice): string {
  if (runNoticeOpensReview(notice)) return '/gtm?view=review';
  if (notice.opensRunPage) {
    const search = new URLSearchParams({
      view: 'playbooks',
      playbook: notice.playbookId,
      run: notice.runId,
    });
    return `/gtm?${search.toString()}`;
  }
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
