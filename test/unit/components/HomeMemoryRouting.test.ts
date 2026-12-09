// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  memoryEditorSearch,
  resolveSpaceDetailMemoryTarget,
} from '@/components/Home/memoryRoute';
import { describe, expect, it } from 'vitest';

const projects = [
  {
    project_id: 'project-1',
    space_id: 'space-1',
    project_name: 'Launch Plan',
    total_tokens: 0,
    task_count: 0,
    total_triggers: 0,
    latest_task_date: '',
    last_prompt: '',
    tasks: [],
    total_completed_tasks: 0,
    total_ongoing_tasks: 0,
    average_tokens_per_task: 0,
  },
];

describe('Home Memory routing', () => {
  it('builds Space and Project Memory editor destinations', () => {
    expect(memoryEditorSearch('space-1')).toBe(
      '?section=spaces&spaceId=space-1&spaceTab=memory'
    );
    expect(memoryEditorSearch('space-1', 'project-1')).toBe(
      '?section=spaces&spaceId=space-1&spaceTab=memory&memoryScope=project&projectId=project-1'
    );
  });

  it('opens a valid Project scope and safely falls back to Space Memory', () => {
    expect(
      resolveSpaceDetailMemoryTarget(
        'space-1',
        new URLSearchParams('memoryScope=project&projectId=project-1'),
        projects
      )
    ).toEqual({
      scope: { type: 'project', id: 'project-1' },
      label: 'Launch Plan',
    });

    expect(
      resolveSpaceDetailMemoryTarget(
        'space-1',
        new URLSearchParams('memoryScope=project&projectId=missing'),
        projects
      )
    ).toEqual({ scope: { type: 'space', id: 'space-1' } });
  });

  it('leaves the label to the Session fallback for a system default name', () => {
    const target = resolveSpaceDetailMemoryTarget(
      'space-1',
      new URLSearchParams('memoryScope=project&projectId=project-1'),
      [{ ...projects[0], project_name: 'new project' }]
    );

    expect(target.scope).toEqual({ type: 'project', id: 'project-1' });
    expect(target.label).toBeUndefined();
  });

  it('keeps a chosen name that reads like a default', () => {
    const target = resolveSpaceDetailMemoryTarget(
      'space-1',
      new URLSearchParams('memoryScope=project&projectId=project-1'),
      [{ ...projects[0], project_name: 'New Project', nameSource: 'manual' }]
    );

    expect(target.label).toBe('New Project');
  });
});
