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
import { sampleRun } from './mocks/fixtures';
import {
  RunNoticeTracker,
  runNotice,
  runNoticeTarget,
  type RunNotice,
} from './runNotifications';
import type { RunRecord } from './types';

const LOADED_AT = Date.parse('2026-12-07T12:00:00Z');
const BEFORE_LOAD = '2026-12-07T11:00:00Z';
const AFTER_LOAD = '2026-12-07T12:05:00Z';

function running(id: string, domain = 'acme.example'): RunRecord {
  return sampleRun({
    id,
    domain,
    state: 'running',
    result: null,
    created_at: BEFORE_LOAD,
  });
}

function withDraft(run: RunRecord): RunRecord {
  return { ...sampleRun({ id: run.id }), created_at: run.created_at };
}

describe('runNotice', () => {
  it('gives a draft ready for review for a pending draft', () => {
    expect(runNotice(sampleRun({ id: 'r1', space_id: 's1' }))).toEqual({
      runId: 'r1',
      kind: 'draft-ready',
      domain: 'acme.example',
      spaceId: 's1',
      reason: null,
    });
  });

  it('gives a failure with its reason, from the run or its result', () => {
    expect(
      runNotice(
        sampleRun({ id: 'r1', state: 'failed', result: null, error: 'Boom' })
      )
    ).toMatchObject({ kind: 'failed', reason: 'Boom' });
    const base = sampleRun({ id: 'r2' });
    expect(
      runNotice({
        ...base,
        result: { ...base.result!, status: 'failed', reason: 'No pages' },
      })
    ).toMatchObject({ kind: 'failed', reason: 'No pages' });
  });

  it('gives a cancellation', () => {
    expect(
      runNotice(sampleRun({ id: 'r1', state: 'cancelled', result: null }))
    ).toMatchObject({ kind: 'cancelled' });
  });

  it('gives nothing while running, without a pending draft, or without an account', () => {
    expect(runNotice(running('r1'))).toBeNull();
    const decided = sampleRun({ id: 'r2' });
    expect(
      runNotice({
        ...decided,
        result: {
          ...decided.result!,
          review_item: { ...decided.result!.review_item!, status: 'approved' },
        },
      })
    ).toBeNull();
    expect(
      runNotice(
        sampleRun({
          id: 'r3',
          result: { ...decided.result!, review_item: null },
        })
      )
    ).toBeNull();
    expect(runNotice(sampleRun({ id: 'r4', domain: '' }))).toBeNull();
  });
});

describe('runNoticeTarget', () => {
  const notice = (overrides: Partial<RunNotice>): RunNotice => ({
    runId: 'r1',
    kind: 'draft-ready',
    domain: 'acme.example',
    spaceId: 's1',
    reason: null,
    ...overrides,
  });

  it('opens Review for a draft in a Space', () => {
    expect(runNoticeTarget(notice({}))).toBe('/gtm?view=review');
  });

  it('opens the account otherwise', () => {
    const account = '/gtm?view=accounts&account=acme.example';
    expect(runNoticeTarget(notice({ spaceId: null }))).toBe(account);
    expect(runNoticeTarget(notice({ kind: 'failed' }))).toBe(account);
    expect(runNoticeTarget(notice({ kind: 'cancelled' }))).toBe(account);
  });
});

describe('RunNoticeTracker', () => {
  it('stays quiet for runs already finished when the app loaded', () => {
    const tracker = new RunNoticeTracker(LOADED_AT);
    const finished = [
      { ...sampleRun({ id: 'done' }), created_at: BEFORE_LOAD },
      sampleRun({
        id: 'broke',
        state: 'failed',
        result: null,
        created_at: AFTER_LOAD,
      }),
    ];
    expect(tracker.observe(finished)).toEqual([]);
    expect(tracker.observe(finished)).toEqual([]);
  });

  it('gives one notice when a run it saw running finishes', () => {
    const tracker = new RunNoticeTracker(LOADED_AT);
    tracker.observe([running('r1'), running('r2', 'beta.example')]);
    expect(
      tracker.observe([running('r1'), running('r2', 'beta.example')])
    ).toEqual([]);

    const finished = [
      withDraft(running('r1')),
      {
        ...running('r2', 'beta.example'),
        state: 'cancelled' as const,
      },
    ];
    expect(
      tracker.observe(finished).map(({ runId, kind }) => ({ runId, kind }))
    ).toEqual([
      { runId: 'r1', kind: 'draft-ready' },
      { runId: 'r2', kind: 'cancelled' },
    ]);
    // Once per transition.
    expect(tracker.observe(finished)).toEqual([]);
  });

  it('gives a notice for a run started and finished between two polls', () => {
    const tracker = new RunNoticeTracker(LOADED_AT);
    tracker.observe([]);
    const quick = sampleRun({
      id: 'quick',
      state: 'failed',
      result: null,
      created_at: AFTER_LOAD,
    });
    const old = { ...sampleRun({ id: 'old' }), created_at: BEFORE_LOAD };
    expect(tracker.observe([quick, old]).map((n) => n.runId)).toEqual([
      'quick',
    ]);
  });

  it('gives nothing for a new run still researching, nor for a run with no notice', () => {
    const tracker = new RunNoticeTracker(LOADED_AT);
    tracker.observe([running('r1')]);
    const started = { ...running('r2'), created_at: AFTER_LOAD };
    expect(tracker.observe([running('r1'), started])).toEqual([]);
    const base = sampleRun({ id: 'r1' });
    const noDraft = {
      ...base,
      result: { ...base.result!, review_item: null },
    };
    expect(tracker.observe([noDraft, started])).toEqual([]);
  });
});
