// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { AgentStep } from '@/types/constants';
import { describe, expect, it } from 'vitest';
import { isTaskListRowHardFailure } from './taskLifecycleUi';

describe('task lifecycle failure projection', () => {
  it('ignores structured legacy message content instead of throwing', () => {
    expect(
      isTaskListRowHardFailure({
        messages: [
          {
            id: 'legacy-approval',
            role: 'agent',
            content: {
              interaction_id: 'approval-1',
              interaction_type: 'approval',
            } as unknown as string,
          },
        ],
      })
    ).toBe(false);
  });

  it('continues to identify explicit agent error messages', () => {
    expect(
      isTaskListRowHardFailure({
        messages: [
          {
            id: 'failure',
            role: 'agent',
            content: '  ❌ **Error**: provider failed',
          },
        ],
      })
    ).toBe(true);
  });

  it('identifies a localized error receipt by its step', () => {
    expect(
      isTaskListRowHardFailure({
        messages: [
          {
            id: 'receipt',
            role: 'agent',
            content: '❌ **Fehler**: Die Aufgabe konnte nicht starten.',
            step: AgentStep.ERROR,
          },
        ],
      })
    ).toBe(true);
  });
});
