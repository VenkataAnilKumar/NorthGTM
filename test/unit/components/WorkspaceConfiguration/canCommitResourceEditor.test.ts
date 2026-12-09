// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { canCommitResourceEditor } from '@/components/WorkspaceConfiguration/WorkspaceResourceEditorPanel';
import type { WorkspaceConfigurationDocument } from '@/service/workspaceConfigurationApi';
import { describe, expect, it } from 'vitest';

const document = {
  spec: {
    skills: [
      { ref: 'bundle://skills/research/SKILL.md', assignTo: [] },
      { ref: 'bundle://skills/writing/SKILL.md', assignTo: ['analyst'] },
    ],
  },
} as WorkspaceConfigurationDocument;

describe('canCommitResourceEditor skill references', () => {
  it('rejects a new skill that reuses an existing reference', () => {
    expect(
      canCommitResourceEditor(
        {
          kind: 'skill',
          mode: 'create',
          step: 'editor',
          item: {
            ref: 'bundle://skills/research/SKILL.md',
            assignTo: [],
          },
        },
        document
      )
    ).toBe(false);
  });

  it('lets the current skill keep its own reference while editing', () => {
    expect(
      canCommitResourceEditor(
        {
          kind: 'skill',
          mode: 'edit',
          step: 'editor',
          index: 0,
          item: {
            ref: 'bundle://skills/research/SKILL.md',
            assignTo: ['analyst'],
          },
        },
        document
      )
    ).toBe(true);
  });
});
