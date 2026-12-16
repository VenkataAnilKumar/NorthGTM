// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import { CampaignNoticeTracker } from './campaigns';
import { sampleRun } from './mocks/fixtures';
import { runNotice } from './runNotifications';
import type { CampaignRun } from './types';

const STARTED = Date.parse('2026-12-16T10:00:00Z');

function run(overrides: Partial<CampaignRun> = {}): CampaignRun {
  return {
    id: 'crun-1',
    campaign_id: 'camp-1',
    campaign_name: 'Q1 logistics',
    space_id: 'space_a',
    playbook_id: 'account-outreach',
    state: 'running',
    paused_by: null,
    model_platform: 'openai',
    model_type: 'gpt-test',
    created_at: '2026-12-16T09:00:00Z',
    updated_at: '2026-12-16T09:00:00Z',
    ended_at: null,
    counts: {
      waiting: 0,
      researching: 0,
      in_review: 0,
      approved: 0,
      rejected: 0,
      failed: 0,
      cancelled: 0,
      no_match: 0,
    },
    done: 0,
    total: 0,
    ...overrides,
  };
}

describe('CampaignNoticeTracker', () => {
  it('gives one notice for a run that finishes after the app started', () => {
    const tracker = new CampaignNoticeTracker(STARTED);
    expect(tracker.observe([run()])).toEqual([]);
    const finished = run({
      state: 'finished',
      ended_at: '2026-12-16T11:00:00Z',
    });
    expect(tracker.observe([finished])).toEqual([
      { kind: 'finished', run: finished },
    ]);
    expect(tracker.observe([finished])).toEqual([]);
  });

  it('gives none for a run that ended while NorthGTM was closed', () => {
    const tracker = new CampaignNoticeTracker(STARTED);
    expect(
      tracker.observe([
        run({ state: 'finished', ended_at: '2026-12-16T08:00:00Z' }),
      ])
    ).toEqual([]);
  });

  it('gives one paused notice per app start for a run paused by a restart', () => {
    const paused = run({ state: 'paused', paused_by: 'restart' });
    const tracker = new CampaignNoticeTracker(STARTED);
    expect(tracker.observe([paused])).toEqual([
      { kind: 'paused', run: paused },
    ]);
    expect(tracker.observe([paused])).toEqual([]);
    expect(
      tracker.observe([run({ state: 'paused', paused_by: 'person' })])
    ).toEqual([]);
    // A new app start notices it again.
    expect(new CampaignNoticeTracker(STARTED).observe([paused])).toHaveLength(
      1
    );
  });

  it('gives none for a cancelled run', () => {
    const tracker = new CampaignNoticeTracker(STARTED);
    expect(
      tracker.observe([
        run({ state: 'cancelled', ended_at: '2026-12-16T11:00:00Z' }),
      ])
    ).toEqual([]);
  });
});

describe('runNotice', () => {
  it('gives no notice of its own for a run a campaign started', () => {
    expect(runNotice(sampleRun())).not.toBeNull();
    expect(runNotice(sampleRun({ campaign_id: 'camp-1' }))).toBeNull();
  });
});
