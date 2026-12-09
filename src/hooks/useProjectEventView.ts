// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChatProjectionState } from '@/lib/projector/chat';
import {
  createHumanControlProjectionState,
  type HumanControlProjectionState,
} from '@/lib/projector/control';
import {
  getProjectEventStore,
  type ProjectEventStoreSnapshot,
} from '@/store/projectEventStore';
import { useMemo, useSyncExternalStore } from 'react';

const EMPTY_HUMAN_CONTROL_PROJECTION = createHumanControlProjectionState('');
const subscribeToNothing = () => () => undefined;
const getEmptyHumanControlProjection = () => EMPTY_HUMAN_CONTROL_PROJECTION;

/** Subscribe to one Project projection without coupling components to ChatStore. */
export function useProjectEventView(
  projectId: string
): ProjectEventStoreSnapshot {
  const store = useMemo(() => getProjectEventStore(projectId), [projectId]);
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot
  );
}

/** Subscribe only to the semantic ChatBox slice of a Project projection. */
export function useProjectChatProjection(
  projectId: string
): ChatProjectionState {
  const store = useMemo(() => getProjectEventStore(projectId), [projectId]);
  return useSyncExternalStore(
    store.subscribe,
    store.getChatSnapshot,
    store.getChatSnapshot
  );
}

/** Subscribe to BottomBox controls; unresolved requests are never evicted. */
export function useProjectHumanControlProjection(
  projectId: string | null | undefined
): HumanControlProjectionState {
  const store = useMemo(
    () => (projectId ? getProjectEventStore(projectId) : null),
    [projectId]
  );
  return useSyncExternalStore(
    store?.subscribe ?? subscribeToNothing,
    store?.getControlSnapshot ?? getEmptyHumanControlProjection,
    store?.getControlSnapshot ?? getEmptyHumanControlProjection
  );
}
