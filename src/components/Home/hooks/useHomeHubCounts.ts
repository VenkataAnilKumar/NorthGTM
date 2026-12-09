// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useUserTriggerCountQuery } from '@/hooks/queries/useTriggerQueries';
import {
  isUnconfiguredPlaceholderSpace,
  useSpaceStore,
} from '@/store/spaceStore';
import { ProjectGroup as ProjectGroupType } from '@/types/history';
import { useMemo } from 'react';

export function useHomeHubCounts(projects: ProjectGroupType[]) {
  const spacesById = useSpaceStore((state) => state.spaces);
  const projectsBySpaceId = useSpaceStore((state) => state.projectsBySpaceId);
  const { data: triggersCount = 0 } = useUserTriggerCountQuery();

  const spacesCount = useMemo(
    () =>
      Object.values(spacesById).filter(
        (space) =>
          space.status !== 'archived' &&
          !isUnconfiguredPlaceholderSpace(space, projectsBySpaceId)
      ).length,
    [projectsBySpaceId, spacesById]
  );

  const projectsCount = projects.length;

  const tasksCount = useMemo(
    () =>
      projects.reduce(
        (total, project) =>
          total + (project.tasks?.length ?? project.task_count ?? 0),
        0
      ),
    [projects]
  );

  return {
    spaces: spacesCount,
    projects: projectsCount,
    tasks: tasksCount,
    triggers: triggersCount,
  };
}
