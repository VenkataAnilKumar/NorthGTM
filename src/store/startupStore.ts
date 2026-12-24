// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { recordAppLaunchFailed } from '@/lib/events/appEvents';
import type { StartupStatus } from '@/shared/startup';
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

interface StartupStoreState {
  /** What the app is starting; null until the window hears of it. */
  status: StartupStatus | null;
  isBackendReady: boolean;
  /** Advances for every readiness confirmation, including true → true. */
  backendReadyRevision: number;

  setStatus: (status: StartupStatus) => void;
  setBackendReady: () => void;
  setBackendNotReady: () => void;
}

export const useStartupStore = create<StartupStoreState>()(
  subscribeWithSelector((set, get) => ({
    status: null,
    isBackendReady: false,
    backendReadyRevision: 0,

    setStatus: (status) => {
      if (status.problem && !get().status?.problem)
        recordAppLaunchFailed(status.problem.kind);
      set({ status });
    },
    setBackendReady: () =>
      set((state) => ({
        isBackendReady: true,
        backendReadyRevision: state.backendReadyRevision + 1,
      })),
    setBackendNotReady: () => set({ isBackendReady: false }),
  }))
);

/**
 * Resolve when the single renderer-side backend readiness authority reports
 * that the local Brain can accept durable work.
 *
 * This intentionally has no wall-clock timeout. A slow local startup must not
 * turn into a permanently skipped reconciliation, and callers must not create
 * competing /health polling loops. The post-subscribe state check closes the
 * race where readiness changes between the initial read and subscription.
 */
export const waitForBackendReadiness = (): Promise<void> => {
  if (useStartupStore.getState().isBackendReady) {
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    let settled = false;
    let unsubscribe: () => void = () => undefined;
    const resolveOnce = () => {
      if (settled) return;
      settled = true;
      unsubscribe();
      resolve();
    };

    unsubscribe = useStartupStore.subscribe(
      (state) => state.isBackendReady,
      (isBackendReady) => {
        if (isBackendReady) resolveOnce();
      }
    );

    if (useStartupStore.getState().isBackendReady) {
      resolveOnce();
    }
  });
};
