// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { SessionWindowTarget } from '@/lib/sessionWindows';
import { create } from 'zustand';

export interface OpenInMainRequest extends SessionWindowTarget {
  sequence: number;
}

// The main window's view of which Sessions are open in their own window or
// tab. A Session lives in one place: while its window is open, the main window
// does not show it.
type SessionWindowsState = {
  openProjectIds: string[];
  /** Latest request to show a Session in the main window; the sidebar runs it. */
  openInMainRequest: OpenInMainRequest | null;
  markOpen: (projectId: string) => void;
  markClosed: (projectId: string) => void;
  setOpen: (projectIds: string[]) => void;
  requestOpenInMain: (target: SessionWindowTarget) => void;
};

export const useSessionWindowsStore = create<SessionWindowsState>((set) => ({
  openProjectIds: [],
  openInMainRequest: null,
  markOpen: (projectId) =>
    set((state) =>
      state.openProjectIds.includes(projectId)
        ? state
        : { openProjectIds: [...state.openProjectIds, projectId] }
    ),
  markClosed: (projectId) =>
    set((state) =>
      state.openProjectIds.includes(projectId)
        ? {
            openProjectIds: state.openProjectIds.filter(
              (id) => id !== projectId
            ),
          }
        : state
    ),
  setOpen: (projectIds) => set({ openProjectIds: [...new Set(projectIds)] }),
  requestOpenInMain: (target) =>
    set((state) => ({
      openProjectIds: state.openProjectIds.filter(
        (id) => id !== target.projectId
      ),
      openInMainRequest: {
        ...target,
        sequence: (state.openInMainRequest?.sequence ?? 0) + 1,
      },
    })),
}));
