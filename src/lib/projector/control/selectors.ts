// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type {
  HumanControlInteraction,
  HumanControlProjectionState,
  SelectHumanControlsOptions,
} from './types';

export function selectHumanControlById(
  state: HumanControlProjectionState,
  interactionId: string
): HumanControlInteraction | null {
  return state.interactionById[interactionId] || null;
}

export function selectHumanControls(
  state: HumanControlProjectionState,
  options: SelectHumanControlsOptions = {}
): HumanControlInteraction[] {
  return state.orderedInteractionIds.flatMap((id) => {
    const interaction = state.interactionById[id];
    if (
      (interaction.status === 'requested' &&
        state.inactiveRunIds?.[interaction.runId]) ||
      (options.runId && interaction.runId !== options.runId) ||
      (options.statuses && !options.statuses.has(interaction.status)) ||
      (options.interactionTypes &&
        !options.interactionTypes.has(interaction.interactionType))
    ) {
      return [];
    }
    return [interaction];
  });
}

export function selectPendingHumanControls(
  state: HumanControlProjectionState,
  runId?: string
): HumanControlInteraction[] {
  return selectHumanControls(state, {
    runId,
    statuses: new Set(['requested']),
  });
}

/** Oldest unresolved request in durable order, suitable for BottomBox. */
export function selectActiveHumanControl(
  state: HumanControlProjectionState,
  runId?: string
): HumanControlInteraction | null {
  return selectPendingHumanControls(state, runId)[0] || null;
}

export function selectPendingHumanControlCount(
  state: HumanControlProjectionState,
  runId?: string
): number {
  return selectPendingHumanControls(state, runId).length;
}
