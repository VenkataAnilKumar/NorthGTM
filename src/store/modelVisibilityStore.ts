// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Only UI preferences live here. API keys and model parameters never enter storage.
type ModelVisibilityState = {
  hiddenByAccount: Record<string, string[]>;
  setHidden: (account: string, modelId: string, hidden: boolean) => void;
};
export const useModelVisibilityStore = create<ModelVisibilityState>()(
  persist(
    (set) => ({
      hiddenByAccount: {},
      setHidden: (account, modelId, hidden) =>
        set((state) => {
          const ids = state.hiddenByAccount[account] ?? [];
          return {
            hiddenByAccount: {
              ...state.hiddenByAccount,
              [account]: hidden
                ? [...new Set([...ids, modelId])]
                : ids.filter((id) => id !== modelId),
            },
          };
        }),
    }),
    { name: 'northgtm-model-visibility-v1' }
  )
);
