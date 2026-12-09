// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type {
  ChatArtifactNode,
  ChatProjectionNode,
  ChatProjectionState,
  ChatRunStatusNode,
  SelectChatNodesOptions,
} from './types';

/** Conversation anchors must not compete with verbose tool/terminal receipts. */
export function isConversationAnchor(node: ChatProjectionNode): boolean {
  return (
    node.kind === 'message' &&
    (node.role === 'user' || node.purpose === 'final')
  );
}

export function selectChatNodes(
  state: ChatProjectionState,
  options: SelectChatNodesOptions = {}
): ChatProjectionNode[] {
  const includeUnknown = options.includeUnknown ?? true;
  return state.nodes.filter(
    (node) =>
      (!options.runId || node.runId === options.runId) &&
      (!options.kinds || options.kinds.has(node.kind)) &&
      (includeUnknown || node.kind !== 'unknown')
  );
}

export function selectRenderableChatNodes(
  state: ChatProjectionState,
  runId?: string
): ChatProjectionNode[] {
  return selectChatNodes(state, { runId, includeUnknown: true });
}

export function selectLatestRunStatus(
  state: ChatProjectionState,
  runId: string
): ChatRunStatusNode | null {
  for (let index = state.nodes.length - 1; index >= 0; index -= 1) {
    const node = state.nodes[index];
    if (node.kind === 'run_status' && node.runId === runId) return node;
  }
  return null;
}

export function selectArtifacts(
  state: ChatProjectionState,
  runId?: string
): ChatArtifactNode[] {
  return state.nodes.filter(
    (node): node is ChatArtifactNode =>
      node.kind === 'artifact' && (!runId || node.runId === runId)
  );
}
