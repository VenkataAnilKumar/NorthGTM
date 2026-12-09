// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

interface CloseGuardTask {
  type?: string;
  status: string;
  isPending: boolean;
  activeAsk: string;
}

/**
 * Whether this window holds a live task that has not finished: starting
 * (pending send), running, paused, or waiting for an answer. Replays and
 * shared views only display history. A fresh, empty task is also `pending`
 * but has nothing in flight, so status alone is not enough.
 */
export function hasUnfinishedLegacyTask(
  states: Iterable<{ tasks?: Record<string, CloseGuardTask> } | undefined>
): boolean {
  for (const state of states) {
    for (const task of Object.values(state?.tasks ?? {})) {
      if (task.type === 'replay' || task.type === 'share') continue;
      if (
        ['running', 'pause'].includes(task.status) ||
        task.isPending ||
        Boolean(task.activeAsk)
      ) {
        return true;
      }
    }
  }
  return false;
}
