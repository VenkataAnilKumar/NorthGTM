// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { TERMINAL_RUN_STATUSES } from '@/lib/projector/runSummary';
import { runEventIngressRegistry } from '@/lib/runEvents';
import type { ChatStore } from '@/store/chatStore';
import { getProjectEventStore } from '@/store/projectEventStore';
import { ChatTaskStatus } from '@/types/constants';

type LegacyRunState = Pick<
  ChatStore,
  | 'tasks'
  | 'setStatus'
  | 'setDurableRunStatus'
  | 'setIsPending'
  | 'setActiveAsk'
  | 'setActiveAskList'
  | 'setTaskTime'
  | 'setElapsed'
>;

/** Close only the captured compatibility Run after canonical confirmation. */
export async function reconcileLegacyRunState({
  projectId,
  runId,
  getState,
  isCurrent,
}: {
  projectId: string;
  runId: string;
  getState: () => LegacyRunState;
  isCurrent: () => boolean;
}): Promise<void> {
  const store = getProjectEventStore(projectId);
  const incarnation = store.getIncarnation();
  await runEventIngressRegistry.reconcileRun(projectId, runId);
  if (!isCurrent() || !store.isCurrentIncarnation(incarnation)) return;
  const run = store.getSnapshot().view.runs[runId];
  const state = getState();
  if (!state.tasks[runId] || !run || !TERMINAL_RUN_STATUSES.has(run.status))
    return;
  // FINISHED closes the transport UI; durableRunStatus retains the outcome.
  state.setDurableRunStatus(
    runId,
    run.status as 'completed' | 'failed' | 'cancelled' | 'timed_out'
  );
  state.setStatus(runId, ChatTaskStatus.FINISHED);
  state.setIsPending(runId, false);
  state.setActiveAsk(runId, '');
  state.setActiveAskList(runId, []);
  state.setTaskTime(runId, 0);
  if (run.totalAttemptElapsedMs != null)
    state.setElapsed(runId, run.totalAttemptElapsedMs);
}
