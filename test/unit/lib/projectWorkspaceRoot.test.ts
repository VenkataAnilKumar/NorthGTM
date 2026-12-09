// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  selectProjectSpaceId,
  selectProjectWorkspaceRoot,
} from '@/lib/projectWorkspaceRoot';
import { describe, expect, it } from 'vitest';

const state = {
  activeSpaceId: 'space-active',
  projectIdIndex: { 'project-1': 'space-project' },
  spaces: {
    'space-active': { rootPath: '/workspace/active' },
    'space-project': { rootPath: '/workspace/project' },
    'space-runtime': { rootPath: '/workspace/runtime' },
  },
};

describe('Project workspace root selection', () => {
  it('uses the persisted Project owner when both bindings agree', () => {
    expect(
      selectProjectWorkspaceRoot(state, 'project-1', 'space-project')
    ).toBe('/workspace/project');
  });

  it('uses the runtime Project owner while persisted metadata is hydrating', () => {
    expect(
      selectProjectWorkspaceRoot(
        { ...state, projectIdIndex: {} },
        'project-new',
        'space-runtime'
      )
    ).toBe('/workspace/runtime');
  });

  it('fails closed when Project ownership bindings conflict', () => {
    expect(
      selectProjectWorkspaceRoot(state, 'project-1', 'space-runtime')
    ).toBeNull();
  });

  it('does not guess from the active Space for an unbound Project', () => {
    expect(
      selectProjectWorkspaceRoot(
        { ...state, projectIdIndex: {} },
        'project-new'
      )
    ).toBeNull();
  });

  it('does not borrow the active Space root when the Project Space is unbound', () => {
    expect(
      selectProjectWorkspaceRoot(
        {
          ...state,
          spaces: {
            ...state.spaces,
            'space-project': { rootPath: null },
          },
        },
        'project-1',
        'space-project'
      )
    ).toBeNull();
  });

  it('uses the active Space only when no Project is selected', () => {
    expect(selectProjectWorkspaceRoot(state, null)).toBe('/workspace/active');
  });

  it('resolves the owning Space with the same fail-closed rules', () => {
    expect(selectProjectSpaceId(state, 'project-1', 'space-project')).toBe(
      'space-project'
    );
    expect(
      selectProjectSpaceId(
        { ...state, projectIdIndex: {} },
        'project-new',
        'space-runtime'
      )
    ).toBe('space-runtime');
    expect(
      selectProjectSpaceId(state, 'project-1', 'space-runtime')
    ).toBeNull();
    expect(
      selectProjectSpaceId({ ...state, projectIdIndex: {} }, 'project-new')
    ).toBeNull();
    expect(selectProjectSpaceId(state, null)).toBe('space-active');
  });
});
