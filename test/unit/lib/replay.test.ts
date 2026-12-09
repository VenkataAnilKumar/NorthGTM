// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { buildTaskQuestionsById } from '@/lib/historyPrompts';
import { describe, expect, it } from 'vitest';

describe('buildTaskQuestionsById', () => {
  it('preserves each task prompt by task id', () => {
    expect(
      buildTaskQuestionsById([
        { task_id: 'task-a', question: 'first prompt' },
        { task_id: 'task-b', question: 'follow-up prompt' },
        { task_id: 'task-c', question: 'third prompt' },
      ])
    ).toEqual({
      'task-a': 'first prompt',
      'task-b': 'follow-up prompt',
      'task-c': 'third prompt',
    });
  });

  it('ignores incomplete history rows', () => {
    expect(
      buildTaskQuestionsById([
        { task_id: 'task-a', question: 'first prompt' },
        { task_id: null, question: 'missing id' },
        { task_id: 'task-b', question: '' },
        { task_id: 'task-c' },
      ])
    ).toEqual({
      'task-a': 'first prompt',
    });
  });
});
