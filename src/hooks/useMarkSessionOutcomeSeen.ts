// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { runProjectionStore } from '@/lib/runEvents/projectionStore';
import { markSessionOutcomeSeen } from '@/service/orchestration/sessionOutcome';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import { useEffect } from 'react';

/**
 * A result that lands while its Session is on screen is read already. In a
 * window that isn't focused, it counts once the person comes back.
 */
export function useMarkSessionOutcomeSeen(projectId: string | null) {
  const leadKind = useProjectRuntimeStore((state) =>
    projectId ? state.navLeadByProjectId[projectId]?.kind : undefined
  );
  useEffect(() => {
    if (!projectId) return;
    const mark = () => {
      if (document.hasFocus()) markSessionOutcomeSeen(projectId);
    };
    mark();
    window.addEventListener('focus', mark);
    const unsubscribe = runProjectionStore.subscribeProject(projectId, mark);
    return () => {
      window.removeEventListener('focus', mark);
      unsubscribe();
    };
  }, [projectId, leadKind]);
}
