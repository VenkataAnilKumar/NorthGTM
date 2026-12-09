// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useHost } from '@/host';
import { getAccountEnvironmentKey } from '@/lib/authEnvironment';
import { DURABLE_RUN_STATUS_CHANGED_EVENT } from '@/lib/events/durableRunEvents';
import { refreshSessionNavStatuses } from '@/service/sessionNavStatus';
import { useAuthStore } from '@/store/authStore';
import { useSpaceStore } from '@/store/spaceStore';
import { useEffect } from 'react';

/** Scope list reconciliation to the mounted Space and its visible Sessions. */
export function useSessionNavStatuses(
  projectIds: readonly string[],
  spaceId: string | null
) {
  const accountKey = useAuthStore(getAccountEnvironmentKey);
  const ipcRenderer = useHost()?.ipcRenderer;
  const idsKey = JSON.stringify([...new Set(projectIds)].sort());
  useEffect(() => {
    const lifetime = new AbortController();
    const ids = JSON.parse(idsKey) as string[];
    const refreshIds = (targets: string[], skipFresh: boolean) =>
      void refreshSessionNavStatuses(
        targets,
        accountKey,
        (projectId) =>
          useSpaceStore.getState().getProjectMeta(projectId)?.spaceId ===
          spaceId,
        lifetime.signal,
        { skipFresh }
      );
    // Mounting and refocusing happen often, so a recent read answers them.
    const refresh = () => refreshIds(ids, true);
    const refreshAll = () => refreshIds(ids, false);
    const onStatusChanged = (event: Event) => {
      const projectId = (event as CustomEvent<{ projectId?: string }>).detail
        ?.projectId;
      if (projectId && ids.includes(projectId)) refreshIds([projectId], false);
    };
    refresh();
    window.addEventListener('focus', refresh);
    window.addEventListener(DURABLE_RUN_STATUS_CHANGED_EVENT, onStatusChanged);
    ipcRenderer?.on('backend-ready', refreshAll);
    return () => {
      lifetime.abort();
      window.removeEventListener('focus', refresh);
      window.removeEventListener(
        DURABLE_RUN_STATUS_CHANGED_EVENT,
        onStatusChanged
      );
      ipcRenderer?.off('backend-ready', refreshAll);
    };
  }, [accountKey, spaceId, idsKey, ipcRenderer]);
}
