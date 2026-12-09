// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  buildWorkspaceTimelineEvents,
  classifyWorkspaceCommit,
  resolveWorkspaceCommitInitiator,
} from '@/components/Workspace/WorkspaceCommitTimeline';
import { describe, expect, it } from 'vitest';

describe('workspace commit timeline', () => {
  it('fails closed to Agent when legacy history lacks provenance', () => {
    expect(resolveWorkspaceCommitInitiator(undefined)).toBe('agent');
    expect(resolveWorkspaceCommitInitiator('agent')).toBe('agent');
    expect(resolveWorkspaceCommitInitiator('user')).toBe('user');
  });

  it('classifies merge commits by their graph parents', () => {
    expect(
      classifyWorkspaceCommit({
        parent_oids: ['parent-a', 'parent-b'],
        subject: 'Custom integration message',
      })
    ).toBe('merge');
  });

  it('recognizes user save points and internal checkpoints', () => {
    expect(
      classifyWorkspaceCommit({
        parent_oids: ['parent-a'],
        subject: 'Save progress',
      })
    ).toBe('save_point');
    expect(
      classifyWorkspaceCommit({
        parent_oids: ['parent-a'],
        subject: 'Checkpoint bounded workspace process delta',
      })
    ).toBe('checkpoint');
  });

  it('places user pushes alongside commits in chronological order', () => {
    const events = buildWorkspaceTimelineEvents(
      [
        {
          oid: 'a'.repeat(40),
          parent_oids: [],
          author: 'NorthGTM',
          committed_at: 10,
          subject: 'Initialize workspace',
          kind: 'commit',
          initiated_by: 'agent',
        },
      ],
      [
        {
          operation_id: 'push-1',
          kind: 'push',
          initiated_by: 'user',
          occurred_at: 20,
          head_oid: 'a'.repeat(40),
          remote_name: 'origin',
        },
      ]
    );

    expect(events.map((event) => event.type)).toEqual(['operation', 'commit']);
  });
});
