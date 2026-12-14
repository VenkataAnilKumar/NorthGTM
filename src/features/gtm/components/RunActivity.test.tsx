// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { sampleRun } from '../mocks/fixtures';
import { RunStateAnnouncer } from './RunActivity';

describe('RunStateAnnouncer', () => {
  it('names a battlecard run by its competitor', () => {
    const base = sampleRun();
    const battlecard = {
      ...base,
      id: 'run-b1',
      playbook_id: 'competitive-battlecard',
      state: 'running' as const,
      request: {
        ...base.request,
        playbook_id: 'competitive-battlecard',
        inputs: { competitor_domain: 'Rival.example' },
        contact: null,
      },
    };
    const { rerender } = render(<RunStateAnnouncer runs={[]} ready />);
    rerender(<RunStateAnnouncer runs={[battlecard]} ready />);
    expect(screen.getByRole('status')).toHaveTextContent(
      'rival.example: researching'
    );
  });
});
