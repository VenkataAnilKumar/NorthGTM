// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Where the last reviewer name is kept on this device. */
export const REVIEWER_NAME_STORAGE_KEY = 'northgtm.gtm.reviewer-name';

/** The earlier key, which kept the field as typed. Read once as a fallback. */
const LEGACY_REVIEWER_STORAGE_KEY = 'northgtm.gtm.reviewer';

function legacyReviewerName(): string {
  try {
    const raw = globalThis.localStorage?.getItem(LEGACY_REVIEWER_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { state?: { reviewer?: unknown } };
    const name = parsed?.state?.reviewer;
    return typeof name === 'string' ? name.trim() : '';
  } catch {
    return '';
  }
}

interface ReviewerState {
  /** The "Reviewing as" field, shared by every Review view this visit. */
  reviewer: string;
  /**
   * The name the last approve or reject on this device was recorded with.
   * Fills an empty field when the local profile has no name.
   */
  rememberedName: string;
  setReviewer: (reviewer: string) => void;
  /** Keep the name a decision was recorded with, for the next visit. */
  rememberName: (name: string) => void;
}

/**
 * The reviewer name. The field itself lives for this visit; the name a
 * decision was recorded with is kept on this device, so a person types it
 * once, not every visit. It is only ever a prefill: the person sees it, can
 * change it, and confirms it by approving or rejecting.
 */
export const useReviewerStore = create<ReviewerState>()(
  persist(
    (set) => ({
      reviewer: '',
      rememberedName: legacyReviewerName(),
      setReviewer: (reviewer) => set({ reviewer }),
      rememberName: (name) => {
        const trimmed = name.trim();
        if (trimmed) set({ rememberedName: trimmed });
      },
    }),
    {
      name: REVIEWER_NAME_STORAGE_KEY,
      partialize: (state) => ({ rememberedName: state.rememberedName }),
    }
  )
);
