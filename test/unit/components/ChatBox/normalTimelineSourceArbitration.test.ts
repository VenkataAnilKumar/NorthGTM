// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  hasCanonicalPermissionApproval,
  hasCompleteLegacyNormalRunCoverage,
} from '@/components/ChatBox/normalTimelineSourceArbitration';
import { describe, expect, it } from 'vitest';

describe('Normal timeline source arbitration', () => {
  it('keeps the exact legacy Normal renderer when every canonical Run is covered', () => {
    expect(
      hasCompleteLegacyNormalRunCoverage(
        ['run-1', 'run-2'],
        ['legacy-only', 'run-2', 'run-1']
      )
    ).toBe(true);
  });

  it('uses the event-native renderer for canonical-only history', () => {
    expect(hasCompleteLegacyNormalRunCoverage(['canonical-run'], [])).toBe(
      false
    );
  });

  it('uses the event-native renderer when mixed history leaves one Run uncovered', () => {
    expect(
      hasCompleteLegacyNormalRunCoverage(
        ['legacy-run', 'canonical-only-run'],
        ['legacy-run']
      )
    ).toBe(false);
  });

  it('requires canonical Normal when a permission approval has a durable request', () => {
    expect(
      hasCanonicalPermissionApproval([
        {
          kind: 'interaction',
          interactionType: 'approval',
          eventType: 'legacy.ask',
        },
        {
          kind: 'interaction',
          interactionType: 'approval',
          eventType: 'approval.requested',
        },
      ])
    ).toBe(true);
  });

  it('does not cut over for a legacy-only ASK mirror', () => {
    expect(
      hasCanonicalPermissionApproval([
        {
          kind: 'interaction',
          interactionType: 'approval',
          eventType: 'legacy.ask',
        },
      ])
    ).toBe(false);
  });
});
