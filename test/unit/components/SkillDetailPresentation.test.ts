// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { normalizeSkillDescription } from '@/components/Settings/Skills/skillLibrary';
import { describe, expect, it } from 'vitest';

describe('Skill detail presentation', () => {
  it('removes serialized quote escapes without altering other path content', () => {
    expect(
      normalizeSkillDescription(
        'Use for \\"Word docs\\" and keep C:\\\\workspace intact.'
      )
    ).toBe('Use for "Word docs" and keep C:\\\\workspace intact.');
  });
});
