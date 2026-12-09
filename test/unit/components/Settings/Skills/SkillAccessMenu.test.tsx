// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import SkillAccessMenu from '@/components/Settings/Skills/components/SkillAccessMenu';
import type { Skill } from '@/store/skillsStore';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/Settings/Skills/SkillsProvider', () => ({
  useSkillsLibrary: () => ({
    updateGlobal: vi.fn(),
    pendingIds: new Set<string>(),
    loading: false,
  }),
}));

vi.mock('@/store/authStore', () => ({
  useWorkerList: () => [],
  getAuthStore: () => ({ language: 'en' }),
}));

const skill: Skill = {
  id: 'disk-research',
  name: 'research',
  description: 'Find sources',
  skillDirName: 'research',
  filePath: 'research/SKILL.md',
  fileContent: '',
  addedAt: 0,
  enabled: true,
  isExample: false,
  scope: { isGlobal: true, selectedAgents: [] },
};

describe('SkillAccessMenu accessible name', () => {
  it('includes the current access state so assistive tech can hear it', () => {
    render(<SkillAccessMenu skill={skill} />);
    expect(
      screen.getByRole('button', {
        name: 'Agent access for research: All agents',
      })
    ).toBeVisible();
  });

  it('names a restricted skill by how many agents can use it', () => {
    render(
      <SkillAccessMenu
        skill={{
          ...skill,
          scope: {
            isGlobal: false,
            selectedAgents: ['research_agent', 'writing_agent'],
          },
        }}
      />
    );
    expect(
      screen.getByRole('button', {
        name: 'Agent access for research: Agents: 2',
      })
    ).toBeVisible();
  });
});
