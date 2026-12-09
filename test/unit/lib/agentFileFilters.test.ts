// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';

import { filterVisibleAgentFiles } from '@/lib/agentFileFilters';

describe('filterVisibleAgentFiles', () => {
  it.each([
    'terminal_logs/blocking_commands.log',
    'task_1/terminal_logs/blocking_commands.log',
    'C:\\workspace\\terminal_logs\\blocking_commands.log',
  ])('hides legacy runtime path %s', (path) => {
    expect(
      filterVisibleAgentFiles([{ name: 'blocking_commands.log', path }])
    ).toEqual([]);
  });

  it('keeps only user-visible output files', () => {
    const files = [
      {
        name: 'index.html',
        path: '/Users/test/northgtm/user/project_p/task_1/index.html',
        relativePath: 'task_1/index.html',
      },
      {
        name: 'task_1',
        path: '/Users/test/northgtm/user/project_p/task_1',
        relativePath: 'task_1',
        isFolder: true,
      },
      {
        name: 'task_1784197841790-917',
        path: '/Users/test/northgtm/user/project_p/task_1784197841790-917',
        relativePath: 'task_1784197841790-917',
      },
      {
        name: 'task_task_9cf6edb4be72400eb48338bb387',
        path: '/Users/test/northgtm/user/project_p/task_task_9cf6edb4be72400eb48338bb387',
        relativePath: 'task_task_9cf6edb4be72400eb48338bb387',
      },
      {
        name: 'events.jsonl',
        path: '/Users/test/.northgtm/user/project_p/task_1/camel_logs/events.jsonl',
        relativePath: 'task_1/camel_logs/events.jsonl',
      },
      {
        name: 'trace.jsonl',
        path: '/Users/test/.northgtm/user/project_p/task_1/trace.jsonl',
        source: 'camel_log',
      },
    ];

    expect(filterVisibleAgentFiles(files)).toEqual([files[0]]);
  });

  it('keeps user output in a nested directory named terminal_logs', () => {
    const file = {
      name: 'example.txt',
      path: '/workspace/docs/examples/terminal_logs/example.txt',
      relativePath: 'docs/examples/terminal_logs/example.txt',
    };
    expect(filterVisibleAgentFiles([file])).toEqual([file]);
  });
});
