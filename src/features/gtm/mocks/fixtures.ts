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

import type {
  CheckResult,
  ResearchBrief,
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
    created_at: run.created_at,
  };
}
