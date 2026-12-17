// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ImportedAccount, RunRecord, RunState } from './types';

export interface AccountRow {
  /** Normalised company domain: one row per account. */
  domain: string;
  /** The newest run for this account. */
  latest: RunRecord;
  runCount: number;
  status: RunState;
  /** Signals in the newest brief. */
  signals: number;
  /** Sources the newest brief rests on. */
  sources: number;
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

/**
 * What a run is for: the company website, competitor website or launch
 * page's host, as the Brain names its target, or a digest's export.
 */
export function runTarget(run: RunRecord): string {
  const { inputs } = run.request;
  // A digest is for an export; the Brain keeps its name with the run.
  if (inputs.export)
    return run.export_name ?? run.result?.digest?.export.name ?? run.id;
  const value =
    inputs.company_domain ?? inputs.competitor_domain ?? inputs.launch_url;
  return value ? normalizeDomain(value) : run.id;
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
      signals: brief?.signals?.length ?? 0,
      sources: brief?.sources.length ?? 0,
      claims: brief?.claims.length ?? 0,
      unknowns: brief?.unknowns.length ?? 0,
      lastRunAt: latest.created_at,
    });
  }
  return rows.sort((a, b) => b.lastRunAt.localeCompare(a.lastRunAt));
}

/** A row on Accounts: researched, or imported and not researched yet. */
export type AccountListRow =
  | { domain: string; at: string; research: AccountRow; imported: null }
  | { domain: string; at: string; research: null; imported: ImportedAccount };

/**
 * Every account, one row per domain, by its latest event: the last run, or
 * the import for an account with no runs. A domain with runs shows its
 * research; one imported into two Spaces shows the newer import.
 */
export function listAccountRows(
  runs: RunRecord[],
  imported: ImportedAccount[]
): AccountListRow[] {
  const rows = new Map<string, AccountListRow>();
  for (const research of deriveAccounts(runs)) {
    rows.set(research.domain, {
      domain: research.domain,
      at: research.lastRunAt,
      research,
      imported: null,
    });
  }
  for (const account of imported) {
    const domain = normalizeDomain(account.domain);
    const current = rows.get(domain);
    if (current && (current.research || current.at >= account.created_at)) {
      continue;
    }
    rows.set(domain, {
      domain,
      at: account.created_at,
      research: null,
      imported: account,
    });
  }
  return [...rows.values()].sort(
    (a, b) => b.at.localeCompare(a.at) || a.domain.localeCompare(b.domain)
  );
}

export function runsForAccount(runs: RunRecord[], domain: string): RunRecord[] {
  return runs
    .filter((run) => accountDomain(run) === domain)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
