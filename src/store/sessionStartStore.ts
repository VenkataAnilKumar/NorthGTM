// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

/**
 * Sessions that Send opened before the server accepted them and admitted
 * their first task. Their own composer waits until that start settles, so a
 * message sent there cannot start the same task a second time.
 */
type SessionStartState = {
  startingProjectIds: Record<string, true>;
  markSessionStarting: (projectId: string) => void;
  clearSessionStarting: (projectId: string) => void;
};

export const useSessionStartStore = create<SessionStartState>()((set) => ({
  startingProjectIds: {},
  markSessionStarting: (projectId) =>
    set((state) => ({
      startingProjectIds: { ...state.startingProjectIds, [projectId]: true },
    })),
  clearSessionStarting: (projectId) =>
    set((state) => {
      if (!state.startingProjectIds[projectId]) return state;
      const startingProjectIds = { ...state.startingProjectIds };
      delete startingProjectIds[projectId];
      return { startingProjectIds };
    }),
}));

export const isSessionStarting = (projectId: string | null | undefined) =>
  Boolean(
    projectId && useSessionStartStore.getState().startingProjectIds[projectId]
  );
