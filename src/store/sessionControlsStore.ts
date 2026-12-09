// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

const PINNED_PROJECTS_KEY = 'northgtm-pinned-projects';
const UNREAD_PROJECTS_KEY = 'northgtm-unread-sessions';
const SEEN_OUTCOMES_KEY = 'northgtm-seen-session-outcomes';

export type SessionControlAction = 'rename' | 'end' | 'delete';

export interface SessionControlRequest {
  sequence: number;
  action: SessionControlAction;
  projectId: string;
}

function readStoredIds(key: string): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

const readPinnedProjectIds = () => readStoredIds(PINNED_PROJECTS_KEY);

function readSeenOutcomes(): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(SEEN_OUTCOMES_KEY) ?? '{}'
    );
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string'
      )
    );
  } catch {
    return {};
  }
}

interface SessionControlsState {
  pinnedProjectIds: string[];
  /** Sessions marked unread on this device. Opening one reads it. */
  unreadProjectIds: string[];
  setSessionUnread: (projectId: string, unread: boolean) => void;
  /** Each Session's last result read on this device, by outcome key. */
  seenOutcomes: Record<string, string>;
  setSessionOutcomeSeen: (projectId: string, outcomeKey: string) => void;
  request: SessionControlRequest | null;
  refreshPinned: () => void;
  togglePinned: (projectId: string) => void;
  requestAction: (action: SessionControlAction, projectId: string) => void;
}

/** Shared presentation commands; SpaceSidebar remains the confirmation owner. */
export const useSessionControlsStore = create<SessionControlsState>(
  (set, get) => ({
    pinnedProjectIds: readPinnedProjectIds(),
    unreadProjectIds: readStoredIds(UNREAD_PROJECTS_KEY),
    setSessionUnread: (projectId, unread) => {
      const current = get().unreadProjectIds;
      if (current.includes(projectId) === unread) return;
      const unreadProjectIds = unread
        ? [...current, projectId]
        : current.filter((id) => id !== projectId);
      try {
        localStorage.setItem(
          UNREAD_PROJECTS_KEY,
          JSON.stringify(unreadProjectIds)
        );
      } catch {
        // The choice still holds until the app closes.
      }
      set({ unreadProjectIds });
    },
    seenOutcomes: readSeenOutcomes(),
    setSessionOutcomeSeen: (projectId, outcomeKey) => {
      if (get().seenOutcomes[projectId] === outcomeKey) return;
      const seenOutcomes = { ...get().seenOutcomes, [projectId]: outcomeKey };
      try {
        localStorage.setItem(SEEN_OUTCOMES_KEY, JSON.stringify(seenOutcomes));
      } catch {
        // The mark still holds until the app closes.
      }
      set({ seenOutcomes });
    },
    request: null,
    refreshPinned: () => set({ pinnedProjectIds: readPinnedProjectIds() }),
    togglePinned: (projectId) => {
      const next = new Set(get().pinnedProjectIds);
      if (next.has(projectId)) next.delete(projectId);
      else next.add(projectId);
      const pinnedProjectIds = [...next];
      try {
        localStorage.setItem(
          PINNED_PROJECTS_KEY,
          JSON.stringify(pinnedProjectIds)
        );
      } catch {
        // Keep the visible Session state usable when storage is unavailable.
      }
      set({ pinnedProjectIds });
    },
    requestAction: (action, projectId) =>
      set((state) => ({
        request: {
          sequence: (state.request?.sequence ?? 0) + 1,
          action,
          projectId,
        },
      })),
  })
);

// A Session in its own window reads results there; keep this window in step.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === SEEN_OUTCOMES_KEY) {
      useSessionControlsStore.setState({ seenOutcomes: readSeenOutcomes() });
    }
  });
}
