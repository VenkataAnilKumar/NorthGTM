// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Legacy Normal is safe only when it can render every Run currently present in
 * the event-native ChatProjection. A single uncovered Run must select the
 * event-native renderer so mixed migration history cannot hide new work.
 */
export function hasCompleteLegacyNormalRunCoverage(
  canonicalRunIds: Iterable<string>,
  legacyRunIds: Iterable<string>
): boolean {
  const coveredRunIds = new Set(legacyRunIds);
  for (const runId of new Set(canonicalRunIds)) {
    if (!coveredRunIds.has(runId)) return false;
  }
  return true;
}

type CanonicalApprovalNode = {
  eventType?: string;
  kind?: string;
  interactionType?: string;
};

/**
 * Permission approvals require the canonical Normal renderer. Only canonical
 * approval.requested is sufficient: a legacy ASK mirror has no guarded
 * toolCallId row and must not force an incomplete event-native presentation.
 */
export function hasCanonicalPermissionApproval(
  nodes: Iterable<CanonicalApprovalNode>
): boolean {
  for (const node of nodes) {
    if (
      node.kind === 'interaction' &&
      node.interactionType === 'approval' &&
      node.eventType === 'approval.requested'
    ) {
      return true;
    }
  }
  return false;
}
