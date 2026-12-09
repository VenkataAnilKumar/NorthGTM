// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { getAccountEnvironmentKey } from '@/lib/authEnvironment';
import { useAuthStore } from '@/store/authStore';
import {
  getSessionExecutionState,
  observeSessionExecution,
  subscribeSessionExecution,
} from '@/store/sessionExecutionStore';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

export function useSessionExecution(projectId: string | null | undefined) {
  const accountKey = useAuthStore(getAccountEnvironmentKey);
  const scope = useMemo(
    () => ({ projectId: projectId || '', accountKey }),
    [projectId, accountKey]
  );
  const subscribe = useCallback(
    (listener: () => void) => subscribeSessionExecution(scope, listener),
    [scope]
  );
  const snapshot = useCallback(() => getSessionExecutionState(scope), [scope]);
  const state = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(
    () => (projectId ? observeSessionExecution(scope) : undefined),
    [projectId, scope]
  );
  return { scope, state };
}
