// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';

import { parseStreamingTasks } from '@/components/ChatBox/TaskBox/PlanTaskBox/utils';

describe('parseStreamingTasks', () => {
  it('parses completed and streaming task tags', () => {
    expect(parseStreamingTasks('<task>First task</task><task>Second')).toEqual({
      tasks: ['First task', 'Second'],
      isStreaming: true,
    });
  });

  it('falls back to raw streaming text before task tags arrive', () => {
    expect(parseStreamingTasks('Thinking through the subtasks')).toEqual({
      tasks: ['Thinking through the subtasks'],
      isStreaming: true,
    });
  });

  it('does not display internal streaming chunk objects as raw text', () => {
    expect(
      parseStreamingTasks(
        "msgs=[BaseMessage(role_name='System', meta_dict={}, reasoning_content='We')] stream_accumulate_mode='accumulate'"
      )
    ).toEqual({
      tasks: [],
      isStreaming: false,
    });
  });
});
