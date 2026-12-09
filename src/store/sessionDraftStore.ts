// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

/** Unsent composer content of one Session. */
export interface SessionDraft {
  text: string;
  /** Review feedback handed to this draft and not yet sent. */
  reviewHandoffIds: string[];
}

type SessionDraftState = {
  /** Keyed by `sessionDraftKey`; held in memory only while the app runs. */
  drafts: Record<string, SessionDraft>;
};

export const EMPTY_SESSION_DRAFT: Readonly<SessionDraft> = Object.freeze({
  text: '',
  reviewHandoffIds: [],
});

export const useSessionDraftStore = create<SessionDraftState>()(() => ({
  drafts: {},
}));

export function sessionDraftKey(accountKey: string, projectId: string): string {
  return JSON.stringify([accountKey, projectId]);
}

export function resetSessionDrafts(): void {
  useSessionDraftStore.setState({ drafts: {} });
}
