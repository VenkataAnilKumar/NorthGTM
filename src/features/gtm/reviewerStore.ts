// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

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
