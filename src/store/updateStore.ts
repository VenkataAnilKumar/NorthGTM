// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { UpdateEvent, UpdateOffer } from '@/shared/update';
import { create } from 'zustand';

type DesktopUpdatePhase =
  'idle' | 'available' | 'downloading' | 'downloaded' | 'failed';

interface DesktopUpdateState {
  phase: DesktopUpdatePhase;
  offer: UpdateOffer | null;
  percent: number;
  errorMessage: string | null;
  setDownloading: () => void;
  receive: (event: UpdateEvent) => void;
}

const initialState = {
  phase: 'idle' as DesktopUpdatePhase,
  offer: null,
  percent: 0,
  errorMessage: null,
};

export const useDesktopUpdateStore = create<DesktopUpdateState>((set) => ({
  ...initialState,
  setDownloading: () => set({ phase: 'downloading', percent: 0 }),
  receive: (event) => {
    switch (event.type) {
      case 'offer':
        return set({ phase: 'available', offer: event.offer });
      case 'progress':
        return set({ phase: 'downloading', percent: event.percent });
      case 'downloaded':
        return set({ phase: 'downloaded' });
      case 'failed':
        return set({ phase: 'failed', errorMessage: event.message });
    }
  },
}));

export function resetDesktopUpdateStore() {
  useDesktopUpdateStore.setState(initialState);
}
