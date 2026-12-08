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

import { describe, expect, it } from 'vitest';
import { buildAccountActivity } from './accountActivity';
import { sampleReviewView, sampleRun } from './mocks/fixtures';

describe('account activity', () => {
  const run = sampleRun({ created_at: '2026-12-01T09:30:00Z' });
  const session = {
    link: {
      space_id: 'space-1',
      project_id: 'session-1',
      kind: 'account' as const,
      ref: 'acme.example',
      created_at: '2026-12-01T10:00:00Z',
    },
    name: 'Call prep',
  };

  it('merges runs, Sessions and decisions, newest first', () => {
    const decided = sampleReviewView(undefined, {
      status: 'rejected',
      decided_by: 'Sam',
      decided_at: '2026-12-01T11:00:00Z',
      reason: 'Too long.',
    });
    expect(
      buildAccountActivity([run], [session], [decided]).map(
        (entry) => entry.kind
      )
    ).toEqual(['decision', 'session', 'run']);
  });

  it("leaves out pending items, other runs' items and repeats", () => {
    const pending = sampleReviewView();
    const approved = sampleReviewView(undefined, {
      id: 'item-2',
      status: 'approved',
      decided_at: '2026-12-02T09:00:00Z',
    });
    const elsewhere = { ...approved, run_id: 'run-other' };
    const entries = buildAccountActivity(
      [run],
      [],
      [pending, approved, approved, elsewhere]
    );
    expect(entries.map((entry) => entry.id)).toEqual([
      'decision:item-2',
      `run:${run.id}`,
    ]);
  });
});
