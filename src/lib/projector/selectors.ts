// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type {
  ProjectedArtifact,
  ProjectedLegacyStep,
  ProjectViewState,
} from './types';

const CLOSED_ASK_STEPS = new Set(['end', 'human_reply']);

export function selectRunArtifacts(
  view: ProjectViewState,
  runId: string
): ProjectedArtifact[] {
  return view.artifactsByRun[runId] || [];
}

export function selectPendingLegacyAsk(
  view: ProjectViewState,
  answeredStepIds: ReadonlySet<number | string>
): ProjectedLegacyStep | null {
  const closedRuns = new Set<string>();
  for (let index = view.legacySteps.length - 1; index >= 0; index -= 1) {
    const step = view.legacySteps[index];
    const run = view.runs[step.taskId];
    if (run && run.status !== 'running') {
      closedRuns.add(step.taskId);
      continue;
    }
    if (CLOSED_ASK_STEPS.has(step.step)) {
      closedRuns.add(step.taskId);
      continue;
    }
    if (step.step !== 'ask') {
      continue;
    }
    if (answeredStepIds.has(step.stepId)) {
      closedRuns.add(step.taskId);
      continue;
    }
    if (!closedRuns.has(step.taskId)) {
      return step;
    }
  }
  return null;
}
