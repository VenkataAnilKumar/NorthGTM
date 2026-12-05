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

import type { RunRecord, RunState } from './types';

export interface AccountRow {
  /** Normalised company domain: one row per account. */
  domain: string;
  /** The newest run for this account. */
  latest: RunRecord;
  runCount: number;
  status: RunState;
  signals: number;
  claims: number;
  unknowns: number;
  lastRunAt: string;
}

/** Lower-case a domain or URL down to its host, as the playbook inputs hold it. */
export function normalizeDomain(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return '';
  try {
    const url = new URL(
      trimmed.includes('://') ? trimmed : `https://${trimmed}`
    );
    return url.hostname.replace(/^www\./, '');
  } catch {
    return trimmed.replace(/^www\./, '');
  }
}

export function accountDomain(run: RunRecord): string {
  return normalizeDomain(run.request.inputs?.company_domain ?? '');
}

/** One row per company domain, newest run first. */
export function deriveAccounts(runs: RunRecord[]): AccountRow[] {
  const byDomain = new Map<string, RunRecord[]>();
  for (const run of runs) {
    const domain = accountDomain(run);
    if (!domain) continue;
    byDomain.set(domain, [...(byDomain.get(domain) ?? []), run]);
  }
  const rows: AccountRow[] = [];
  for (const [domain, group] of byDomain) {
    const sorted = [...group].sort((a, b) =>
      b.created_at.localeCompare(a.created_at)
    );
    const latest = sorted[0];
    const brief = latest.result?.brief ?? null;
    rows.push({
      domain,
      latest,
      runCount: sorted.length,
      status: latest.state,
      // The pipeline stores no separate signal list yet: each sourced fact
      // the brief rests on counts as one signal.
      signals: brief?.sources.length ?? 0,
      claims: brief?.claims.length ?? 0,
      unknowns: brief?.unknowns.length ?? 0,
      lastRunAt: latest.created_at,
    });
  }
  return rows.sort((a, b) => b.lastRunAt.localeCompare(a.lastRunAt));
}

export function runsForAccount(runs: RunRecord[], domain: string): RunRecord[] {
  return runs
    .filter((run) => accountDomain(run) === domain)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
