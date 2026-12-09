// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

interface ProjectWorkspaceRootState {
  activeSpaceId: string | null;
  projectIdIndex: Record<string, string>;
  spaces: Record<string, { rootPath?: string | null }>;
}

/**
 * Resolve the Space that owns a Project.
 *
 * Server hydration or snapshot replacement can temporarily omit the persisted
 * Project index. The runtime Project still owns the same Space binding during
 * that window, so it can resolve the owner without falling back to an
 * unrelated active Space.
 */
export function selectProjectSpaceId(
  state: Pick<ProjectWorkspaceRootState, 'activeSpaceId' | 'projectIdIndex'>,
  projectId?: string | null,
  runtimeSpaceId?: string | null
): string | null {
  const indexedSpaceId = projectId ? state.projectIdIndex[projectId] : null;
  // Both bindings name the same Project. Refuse to guess if hydration exposes
  // conflicting ownership rather than resolving a relative path in a different
  // Space that happens to contain a file with the same name.
  if (indexedSpaceId && runtimeSpaceId && indexedSpaceId !== runtimeSpaceId) {
    return null;
  }
  return projectId
    ? indexedSpaceId || runtimeSpaceId || null
    : runtimeSpaceId || state.activeSpaceId;
}

/** Resolve the trusted local root for the Project currently shown in a Space. */
export function selectProjectWorkspaceRoot(
  state: ProjectWorkspaceRootState,
  projectId?: string | null,
  runtimeSpaceId?: string | null
): string | null {
  const spaceId = selectProjectSpaceId(state, projectId, runtimeSpaceId);
  return spaceId ? state.spaces[spaceId]?.rootPath || null : null;
}
