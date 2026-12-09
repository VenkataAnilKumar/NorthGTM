// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { postSessionWindowMessage } from '@/lib/sessionWindows';
import { useTriggerStore, type WebSocketEvent } from '@/store/triggerStore';
import type { Trigger } from '@/types';

/** The event the execution websocket would have sent for this execution. */
export function triggerExecutionEvent(
  trigger: Trigger,
  executionId: string,
  inputData: Record<string, any> = {}
): WebSocketEvent {
  return {
    triggerId: trigger.id,
    triggerName: trigger.name,
    taskPrompt: trigger.task_prompt || '',
    executionId,
    timestamp: Date.now(),
    triggerType: trigger.trigger_type,
    projectId: trigger.project_id ?? null,
    spaceId: trigger.space_id ?? null,
    inputData,
    needsClaim: true,
  };
}

/**
 * Start an execution the user just created, without waiting for the
 * websocket. Only the window that owns background work starts runs; any other
 * window asks it to look for pending executions instead.
 */
export function startRequestedExecution(
  trigger: Trigger,
  executionId: string
): void {
  const store = useTriggerStore.getState();
  if (store.executionAdmissionAvailable) {
    store.emitWebSocketEvent(triggerExecutionEvent(trigger, executionId));
    return;
  }
  postSessionWindowMessage({ type: 'trigger-executions-requested' });
}
