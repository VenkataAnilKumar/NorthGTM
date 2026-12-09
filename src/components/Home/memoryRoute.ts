// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { MemoryScopeType } from '@/service/memoryApi';
import { isPlaceholderProjectName } from '@/service/orchestration/spaceLabel';
import type { ProjectGroup } from '@/types/history';

export interface SpaceDetailMemoryTarget {
  scope: {
    type: Extract<MemoryScopeType, 'space' | 'project'>;
    id: string;
  };
  label?: string;
}

export function memoryEditorSearch(
  spaceId: string,
  projectId?: string
): string {
  const params = new URLSearchParams({
    section: 'spaces',
    spaceId,
    spaceTab: 'memory',
  });
  if (projectId) {
    params.set('memoryScope', 'project');
    params.set('projectId', projectId);
  }
  return `?${params.toString()}`;
}

export function resolveSpaceDetailMemoryTarget(
  spaceId: string,
  searchParams: URLSearchParams,
  projects: ProjectGroup[]
): SpaceDetailMemoryTarget {
  if (searchParams.get('memoryScope') === 'project') {
    const projectId = searchParams.get('projectId');
    const project = projectId
      ? projects.find(
          (candidate) =>
            candidate.project_id === projectId &&
            (!candidate.space_id || candidate.space_id === spaceId)
        )
      : null;
    if (project) {
      return {
        scope: { type: 'project', id: project.project_id },
        // System default names fall back to the localized Session label; a
        // chosen name (`nameSource`) is kept even when it reads like one.
        label:
          !project.nameSource &&
          isPlaceholderProjectName(project.project_name, project.project_id)
            ? undefined
            : project.project_name?.trim(),
      };
    }
  }

  return { scope: { type: 'space', id: spaceId } };
}
