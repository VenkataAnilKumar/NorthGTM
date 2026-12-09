// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { buildWorkspaceFileTree } from '@/lib/workspaceFileTree';
import { describe, expect, it } from 'vitest';

describe('buildWorkspaceFileTree', () => {
  it('builds a sorted hierarchy rooted at the current workspace', () => {
    const files: FileInfo[] = [
      {
        name: 'summary.md',
        path: '/workspace/research/reports/summary.md',
        relativePath: 'research/reports/summary.md',
        type: 'md',
      },
      {
        name: 'README.md',
        path: '/workspace/README.md',
        relativePath: 'README.md',
        type: 'md',
      },
      {
        name: 'data.csv',
        path: '/workspace/research/data.csv',
        relativePath: 'research/data.csv',
        type: 'csv',
      },
    ];

    const tree = buildWorkspaceFileTree(files);

    expect(tree.map((node) => node.name)).toEqual(['research', 'README.md']);
    expect(tree[0].children.map((node) => node.name)).toEqual([
      'reports',
      'data.csv',
    ]);
    expect(tree[0].children[0].children[0]).toMatchObject({
      name: 'summary.md',
      relativePath: 'research/reports/summary.md',
      isFolder: false,
      file: files[0],
    });
  });
});
