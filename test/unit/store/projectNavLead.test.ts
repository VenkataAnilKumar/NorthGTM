// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { runProjectionStore } from '@/lib/runEvents/projectionStore';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import { refreshProjectNavLead } from '@/store/projectStore';
import { describe, expect, it } from 'vitest';

describe('refreshProjectNavLead', () => {
  it('shows the result of a Session that is neither loaded nor in the active Space', () => {
    runProjectionStore.upsertRunSummaries('cold-session', [
      {
        project_id: 'cold-session',
        run_id: 'run-1',
        status: 'failed',
        version: 1,
        updated_at: 1_000,
      },
    ]);

    refreshProjectNavLead('cold-session');

    expect(
      useProjectRuntimeStore.getState().navLeadByProjectId['cold-session']?.kind
    ).toBe('error');
  });
});
