// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * PR-X3 bridge: `projectStore` still owns both runtime state and compatibility
 * metadata today. New code should import the runtime-facing alias below while
 * the remaining metadata consumers move to `spaceStore.projectsBySpaceId`.
 */
export {
  ProjectType,
  useProjectStore as useProjectRuntimeStore,
} from './projectStore';
export type {
  CreateProjectOptions,
  Project,
  ProjectMetadata,
  ProjectMode,
  ProjectStore as ProjectRuntimeStore,
  ProjectWorkdirMode,
  TaskQueue,
} from './projectStore';
