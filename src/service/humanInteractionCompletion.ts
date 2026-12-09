// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChatStore } from '@/store/chatStore';
import { useProjectStore } from '@/store/projectStore';
import { AgentStep } from '@/types/constants';

/** Canonical completion advances only the exact active ask, at most once. */
export function completeHumanInteraction(
  state: ChatStore,
  runId: string,
  interactionId: string
) {
  if (state.activeTaskId !== runId) return false;
  const task = state.tasks[runId];
  if (!task) return false;
  if (task.resolvedInteractionIds?.includes(interactionId)) return true;
  const active = task.messages.findLast(
    (message) => message.step === AgentStep.ASK
  );
  const advances = active?.interaction?.interaction_id === interactionId;
  const remaining = task.askList.filter(
    (message) => message.interaction?.interaction_id !== interactionId
  );
  state.markHumanInteractionResolved(runId, interactionId);
  if (!advances) {
    // A queued request that ended elsewhere (for example cancelled because
    // its tool can no longer run) must not be offered later.
    if (remaining.length !== task.askList.length)
      state.setActiveAskList(runId, remaining);
    return true;
  }
  const [next, ...queue] = remaining;
  state.setActiveAskList(runId, queue);
  state.setActiveAsk(runId, next?.agent_name || '');
  state.setIsPending(runId, false);
  if (next) state.addMessages(runId, next);
  return true;
}

export function completeProjectHumanInteraction(
  projectId: string,
  runId: string,
  interactionId: string
) {
  const project = useProjectStore.getState();
  if (project.activeProjectId !== projectId) return false;
  const state = project.getActiveChatStore(projectId)?.getState();
  return state ? completeHumanInteraction(state, runId, interactionId) : false;
}
