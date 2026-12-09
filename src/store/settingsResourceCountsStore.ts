// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

export type SettingsResourceCountKey = 'browser-connections' | 'cookies';

type SettingsResourceCountsState = {
  counts: Record<SettingsResourceCountKey, number | null>;
  setCount: (key: SettingsResourceCountKey, count: number) => void;
};

export const useSettingsResourceCountsStore =
  create<SettingsResourceCountsState>((set) => ({
    counts: {
      'browser-connections': null,
      cookies: null,
    },
    setCount: (key, count) =>
      set((state) => {
        const nextCount = Math.max(0, count);
        if (state.counts[key] === nextCount) return state;
        return {
          counts: {
            ...state.counts,
            [key]: nextCount,
          },
        };
      }),
  }));
