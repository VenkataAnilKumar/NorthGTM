// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSessionProjectId } from '@/hooks/useSessionProjectId';
import { ChatStore } from '@/store/chatStore';
import {
  type ProjectRuntimeStore,
  useProjectRuntimeStore,
} from '@/store/projectRuntimeStore';
import { useCallback, useMemo, useSyncExternalStore } from 'react';

const useChatStoreAdapter = (): {
  projectStore: ProjectRuntimeStore;
  projectId: string | null;
  // TODO(PR-X3): This can be null while a Space is selected but no Project
  // runtime is active. Existing legacy consumers still assume a ChatStore;
  // finish nullable typing when projectRuntimeStore is fully split.
  chatStore: ChatStore;
} => {
  const projectStore = useProjectRuntimeStore();
  const projectId = useSessionProjectId();

  // Get the active chat store from project store
  // This creates a hook-like interface for the vanilla store
  const activeChatStore = projectId
    ? projectStore.getActiveChatStore(projectId)
    : null;

  // Read the newly selected store synchronously. The previous effect-based
  // bridge rendered one frame with the new Project id but the old Project's
  // large chat state, then rendered the new state again after the effect ran.
  // Besides being observably inconsistent, that doubled the expensive
  // markdown/work-log render on every Project switch.
  const subscribe = useCallback(
    (onStoreChange: () => void) =>
      activeChatStore?.subscribe(onStoreChange) ?? (() => undefined),
    [activeChatStore]
  );
  const getSnapshot = useCallback(
    () => activeChatStore?.getState() ?? null,
    [activeChatStore]
  );
  const chatState = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Create a chatStore-like object that mimics the original interface
  const chatStore = useMemo(() => {
    if (!activeChatStore || !chatState) return null;

    // Get the store methods (actions) from the vanilla store
    const storeMethods = activeChatStore.getState();

    return {
      ...chatState,
      // Bind store methods to maintain proper context
      ...Object.keys(storeMethods).reduce((acc, key) => {
        const value = (storeMethods as any)[key];
        if (typeof value === 'function') {
          (acc as any)[key] = value.bind(storeMethods);
        }
        return acc;
      }, {} as any),
    };
  }, [activeChatStore, chatState]);

  return {
    projectStore,
    projectId,
    chatStore,
  };
};

export default useChatStoreAdapter;
