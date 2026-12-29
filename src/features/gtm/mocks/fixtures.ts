// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { deriveAccounts } from '../accounts';
import type { AccountRowsState } from '../hooks';
import type {
  AccountRowRecord,
  CheckResult,
  DealExport,
  ImportedAccount,
  PipelineDigest,
  Playbook,
  ResearchBrief,
  ReviewApproval,
  ReviewItemView,
  RunRecord,
} from '../types';

/** Sample data for tests and stories; mirrors what the Brain returns. */
export const PASSING_CHECKS: CheckResult[] = [
  { name: 'claims_cited', passed: true, detail: 'Every claim cites a source.' },
  { name: 'length', passed: true, detail: '62 words (limit 90).' },
];

export const FAILING_CHECKS: CheckResult[] = [
  {
    name: 'claims_cited',
    passed: false,
    detail: 'Claim c2 cites no source.',
  },
  { name: 'length', passed: true, detail: '62 words (limit 90).' },
];

export function sampleBrief(domain = 'acme.example'): ResearchBrief {
  return {
    account_id: domain,
    claims: [
      { id: 'c1', text: 'Acme sells logistics software.', source_ids: ['s1'] },
      { id: 'c2', text: 'Acme employs about 400 people.', source_ids: [] },
    ],
    unknowns: [
      { topic: 'Budget owner', note: 'No page names who owns the budget.' },
    ],
    sources: [
      {
        id: 's1',
        title: 'Acme home page',
        origin: 'web',
        url: `https://${domain}/`,
        retrieved_at: '2026-12-01T09:30:00Z',
      },
    ],
    produced_by: {
      agent: 'account-researcher',
      agent_version: '1',
      context_versions: {},
      created_at: '2026-12-01T09:31:00Z',
    },
  };
}

export function sampleRun(
  overrides: Partial<RunRecord> & { domain?: string } = {}
): RunRecord {
  const { domain = 'acme.example', ...rest } = overrides;
  return {
    id: `run-${domain}`,
    playbook_id: 'account-outreach',
    space_id: null,
    campaign_id: null,
    export_name: null,
    state: 'completed',
    request: {
      playbook_id: 'account-outreach',
      inputs: { company_domain: domain, persona: 'Head of Operations' },
      contact: {
        id: 'contact-1',
        account_id: domain,
        name: 'Dana Lee',
        title: 'Head of Operations',
        seniority: 'director',
        email: null,
      },
      send_policy: {
        max_words: 90,
        banned_phrases: [],
        human_owned_from: 'vp',
      },
      model: {
        model_platform: 'openai',
        model_type: 'gpt-test',
        api_key: '',
        api_url: '',
      },
    },
    result: {
      run_id: `run-${domain}`,
      playbook_id: 'account-outreach',
      playbook_version: '1',
      status: 'completed',
      failed_step: null,
      reason: null,
      brief: sampleBrief(domain),
      draft: {
        id: 'draft-1',
        account_id: domain,
        contact_id: 'contact-1',
        channel: 'email',
        subject: 'Faster dispatch at Acme',
        body: 'Hi Dana, Acme sells logistics software. Worth a short chat?',
        claim_ids: ['c1'],
      },
      checks: PASSING_CHECKS,
      review_item: {
        id: 'item-1',
        action: 'send_email',
        subject_id: 'draft-1',
        checks: PASSING_CHECKS,
        status: 'pending',
        decided_by: null,
        decided_at: null,
        reason: null,
        revision: 0,
      },
    },
    error: null,
    created_at: '2026-12-01T09:30:00Z',
    updated_at: '2026-12-01T09:32:00Z',
    ...rest,
  };
}

export function sampleReviewView(
  checks: CheckResult[] = PASSING_CHECKS,
  overrides: Partial<ReviewItemView['item']> = {}
): ReviewItemView {
  const run = sampleRun();
  const result = run.result!;
  return {
    run_id: run.id,
    space_id: run.space_id,
    item: { ...result.review_item!, checks, ...overrides },
    draft: result.draft,
    brief: result.brief,
    sequence: null,
    battlecard: null,
    launch_kit: null,
    created_at: run.created_at,
    original: null,
    edited_by: null,
    edited_at: null,
    saves: [],
    contact_email: null,
    recipient_suppressed: false,
    campaign_id: null,
  };
}

export function sampleImportedAccount(
  overrides: Partial<ImportedAccount> = {}
): ImportedAccount {
  const domain = overrides.domain ?? 'gamma.example';
  return {
    id: `account-${domain}`,
    space_id: 'space_a',
    domain,
    import_id: 'import-1',
    created_at: '2026-12-05T10:00:00Z',
    source: 'csv',
    campaigns: 0,
    ...overrides,
  };
}

export function sampleDealExport(
  overrides: Partial<DealExport> = {}
): DealExport {
  return {
    id: 'export-2',
    space_id: 'space_a',
    source: 'csv',
    name: 'week-2.csv',
    loaded_at: '2026-12-14T09:00:00Z',
    loaded_by: 'Ana',
    currency: 'USD',
    deal_count: 3,
    pipeline_count: 1,
    missing_amount: 0,
    missing_close_date: 0,
    latest_digest: null,
    ...overrides,
  };
}

export const DIGEST_CHECKS: CheckResult[] = [
  { name: 'figures_traced', passed: true, detail: '' },
  { name: 'no_banned_phrases', passed: true, detail: '' },
  { name: 'length', passed: true, detail: '41 words (limit 250).' },
];

export function sampleDigest(
  overrides: Partial<PipelineDigest> = {}
): PipelineDigest {
  const northwind = {
    row: 2,
    deal_id: 'D-1',
    name: 'Northwind renewal',
    pipeline: 'Sales',
    stage: 'Proposal',
    amount: '1240000',
    close_date: '2026-12-31',
    stage_mark: 'open' as const,
    before: null,
  };
  return {
    id: 'digest-1',
    export: {
      id: 'export-2',
      name: 'week-2.csv',
      source: 'csv',
      loaded_at: '2026-12-14T09:00:00Z',
      currency: 'USD',
    },
    previous: {
      id: 'export-1',
      name: 'week-1.csv',
      source: 'csv',
      loaded_at: '2026-12-07T09:00:00Z',
      currency: 'USD',
    },
    figures: [
      {
        name: 'open',
        pipeline: null,
        stage: null,
        count: 1,
        amount: '1240000',
        top_deals: [northwind],
      },
      {
        name: 'won',
        pipeline: null,
        stage: null,
        count: 0,
        amount: '0',
        top_deals: [],
      },
      {
        name: 'stage_changed',
        pipeline: null,
        stage: null,
        count: 1,
        amount: '1240000',
        top_deals: [
          {
            ...northwind,
            before: {
              pipeline: 'Sales',
              stage: 'Qualified',
              amount: '1240000',
              close_date: '2026-12-31',
            },
          },
        ],
      },
      {
        name: 'open_in_stage',
        pipeline: 'Sales',
        stage: 'Proposal',
        count: 1,
        amount: '1240000',
        top_deals: [northwind],
      },
    ],
    missing_amount: 0,
    missing_close_date: 1,
    summary: 'One deal is open, worth USD 1,240,000. It moved to Proposal.',
    produced_by: null,
    ...overrides,
  };
}

/** A completed digest run of `sampleDigest`, waiting in Review. */
export function sampleDigestRun(overrides: Partial<RunRecord> = {}): RunRecord {
  const base = sampleRun();
  return {
    ...base,
    id: 'run-digest',
    playbook_id: 'pipeline-digest',
    space_id: 'space_a',
    export_name: 'week-2.csv',
    request: {
      playbook_id: 'pipeline-digest',
      inputs: { export: 'export-2' },
      space_id: 'space_a',
      model: base.request.model,
    },
    result: {
      run_id: 'run-digest',
      playbook_id: 'pipeline-digest',
      playbook_version: '1',
      status: 'completed',
      failed_step: null,
      reason: null,
      brief: null,
      draft: null,
      digest: sampleDigest(),
      checks: DIGEST_CHECKS,
      review_item: {
        id: 'item-digest',
        action: 'use_content',
        subject_id: 'digest-1',
        checks: DIGEST_CHECKS,
        status: 'pending',
        decided_by: null,
        decided_at: null,
        reason: null,
        revision: 0,
      },
    },
    ...overrides,
  };
}

export function sampleDigestReviewView(
  checks: CheckResult[] = DIGEST_CHECKS,
  overrides: Partial<ReviewItemView['item']> = {}
): ReviewItemView {
  const run = sampleDigestRun();
  const result = run.result!;
  return {
    ...sampleReviewView(),
    run_id: run.id,
    space_id: run.space_id,
    item: { ...result.review_item!, checks, ...overrides },
    draft: null,
    brief: null,
    digest: result.digest,
  };
}

/**
 * Account rows as the Brain lists them, from runs and imported accounts:
 * one per domain, by its latest run or import, newest first.
 */
export function sampleAccountRows(
  runs: RunRecord[],
  imported: ImportedAccount[] = [],
  names: Record<string, string> = {}
): AccountRowRecord[] {
  const rows = new Map<string, AccountRowRecord>();
  for (const research of deriveAccounts(runs)) {
    const brief = research.latest.result?.brief ?? null;
    rows.set(research.domain, {
      domain: research.domain,
      name: names[research.domain] ?? null,
      at: research.lastRunAt,
      run_count: research.runCount,
      latest: {
        id: research.latest.id,
        state: research.latest.state,
        playbook_id: research.latest.playbook_id,
        campaign_id: research.latest.campaign_id,
        created_at: research.latest.created_at,
        error: research.latest.error,
        signals: brief?.signals?.length ?? 0,
        sources: brief?.sources.length ?? 0,
        claims: brief?.claims.length ?? 0,
        unknowns: brief?.unknowns.length ?? 0,
      },
      imported: null,
    });
  }
  for (const account of imported) {
    const current = rows.get(account.domain);
    if (current) {
      current.imported = account;
      continue;
    }
    rows.set(account.domain, {
      domain: account.domain,
      name: names[account.domain] ?? null,
      at: account.created_at,
      run_count: 0,
      latest: null,
      imported: account,
    });
  }
  return [...rows.values()].sort(
    (a, b) => b.at.localeCompare(a.at) || b.domain.localeCompare(a.domain)
  );
}

/** What `useAccountRows` returns, for the rows given, all loaded. */
export function sampleAccountRowsState(
  rows: AccountRowRecord[],
  overrides: Partial<AccountRowsState> = {}
): AccountRowsState {
  return {
    items: rows,
    total: rows.length,
    loading: false,
    held: false,
    error: null,
    moreCount: 0,
    refresh: async () => undefined,
    showMore: async () => undefined,
    query: '',
    searching: false,
    ...overrides,
  };
}

/** The five playbooks NorthGTM ships, by the names their files give. */
export const SAMPLE_PLAYBOOKS: Playbook[] = [
  ['account-outreach', 'Account research and outreach draft'],
  ['competitive-battlecard', 'Competitive battlecard'],
  ['launch-kit', 'Launch kit'],
  ['outbound-sequence', 'Outbound sequence'],
  ['pipeline-digest', 'Pipeline digest'],
].map(([id, name]) => ({
  id,
  name,
  description: '',
  version: 1,
  inputs: [],
  outputs: [],
  requires: [],
  uses: [],
}));

/** What approving `view` answers, with `pendingLeft` drafts still waiting. */
export function sampleApproval(
  view: ReviewItemView,
  name: string,
  pendingLeft: number | null = 1
): ReviewApproval {
  return {
    item: {
      ...view.item,
      status: 'approved',
      decided_by: name,
      decided_at: '2026-12-17T17:52:00Z',
    },
    pendingLeft,
  };
}
