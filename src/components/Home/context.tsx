// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ChatStore } from '@/store/chatStore';
import type { Trigger } from '@/types';
import { ProjectGroup as ProjectGroupType } from '@/types/history';
import { createContext, useContext } from 'react';
import type { HomeSortBy, HomeSortDirection, HomeViewMode } from './utils';

export type { HomeSortBy, HomeSortDirection, HomeViewMode } from './utils';

export type HomeSectionCounts = {
  spaces: number;
  projects: number;
  tasks: number;
  triggers: number;
};

export type HomeHubContextValue = {
  /** Item counts per rail tab (spaces / projects / tasks / triggers). */
  sectionCounts: HomeSectionCounts;
  viewMode: HomeViewMode;
  setViewMode: (mode: HomeViewMode) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  sortBy: HomeSortBy;
  setSortBy: (sortBy: HomeSortBy) => void;
  sortDirection: HomeSortDirection;
  setSortDirection: (direction: HomeSortDirection) => void;
  openNewSpaceDialog: () => void;
  projects: ProjectGroupType[];
  projectsLoading: boolean;
  triggers: Trigger[];
  triggersLoading: boolean;
  reloadTriggers: () => Promise<void>;
  chatTasks?: ChatStore['tasks'];
  onTaskDelete: (historyId: string, callback?: () => void) => void;
  onTaskShare: (taskId: string) => void;
  onProjectDelete: (projectId: string) => void;
  onProjectRename: (projectId: string, newName: string) => void;
  activeTaskId?: string;
  onOngoingTaskPause?: (
    taskId: string,
    projectId: string
  ) => void | Promise<void>;
  onOngoingTaskResume?: (
    taskId: string,
    projectId: string
  ) => void | Promise<void>;
};

const HomeHubContext = createContext<HomeHubContextValue | null>(null);

export function HomeHubProvider({
  value,
  children,
}: {
  value: HomeHubContextValue;
  children: React.ReactNode;
}) {
  return (
    <HomeHubContext.Provider value={value}>{children}</HomeHubContext.Provider>
  );
}

export function useHomeHub() {
  const context = useContext(HomeHubContext);
  if (!context) {
    throw new Error('useHomeHub must be used within HomeHubProvider');
  }
  return context;
}
