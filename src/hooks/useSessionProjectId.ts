// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSessionPane } from '@/hooks/useSessionPane';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';

/** Pane-owned identity, with the active Session as the standalone fallback. */
export function useSessionProjectId() {
  const pane = useSessionPane();
  const activeProjectId = useProjectRuntimeStore((s) => s.activeProjectId);
  return pane ? pane.projectId : activeProjectId;
}

/** Whether this pane owns focus; standalone callers are always focused. */
export function useIsFocusedSessionPane() {
  const pane = useSessionPane();
  const focused = useProjectRuntimeStore(
    (s) => s.activeProjectId === pane?.projectId
  );
  return !pane || Boolean(focused);
}
