// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { checkBackendHealth } from '@/api/http';
import { useHost, type StartupElectronAPI } from '@/host';
import type { StartupPartState, StartupStatus } from '@/shared/startup';
import { useAuthStore } from '@/store/authStore';
import { setConnectionConfig } from '@/store/connectionStore';
import { getSkillsStore } from '@/store/skillsStore';
import { useStartupStore } from '@/store/startupStore';
import { useEffect } from 'react';

const BRAIN_CHECK_MS = 2000;

/** Keeps the window's start-up state in step with the parts being started. */
export function useStartup() {
  const electronAPI = useHost()?.electronAPI;
  const userId = useAuthStore((state) => state.user_id);
  const isBackendReady = useStartupStore((state) => state.isBackendReady);

  useEffect(
    () => (electronAPI ? followApp(electronAPI) : watchBrain()),
    [electronAPI]
  );

  useEffect(() => {
    if (!isBackendReady || userId == null) return;
    getSkillsStore()
      .syncFromDisk()
      .catch((error: unknown) =>
        console.warn('[useStartup] Failed to sync skills:', error)
      );
  }, [isBackendReady, userId]);
}

function followApp(electronAPI: StartupElectronAPI) {
  const store = useStartupStore.getState();
  let stopped = false;
  let heard = false;
  let brain: StartupPartState | undefined;

  const show = (status: StartupStatus) => {
    const before = brain;
    brain = status.parts.find((part) => part.id === 'brain')?.state;
    if (brain !== 'ready') {
      store.setBackendNotReady();
    } else if (before !== 'ready' && status.brainUrl) {
      setConnectionConfig({ brainEndpoint: status.brainUrl });
      store.setBackendReady();
    }
    // Last, so the app opens with the Brain's address known.
    store.setStatus(status);
  };

  const unsubscribe = electronAPI.onStartupStatus((status) => {
    heard = true;
    show(status);
  });
  void electronAPI.getStartupStatus().then((status) => {
    if (!stopped && !heard) show(status);
  });
  return () => {
    stopped = true;
    unsubscribe();
  };
}

/** In a browser, the Brain is started by hand. */
function watchBrain() {
  const store = useStartupStore.getState();
  const status: StartupStatus = {
    phase: 'starting',
    parts: [{ id: 'brain', state: 'starting' }],
    startedAt: Date.now(),
    firstLaunch: false,
    updatingTo: null,
    serverUrl: null,
    brainUrl: null,
    portChange: null,
    problem: null,
  };
  let timer: ReturnType<typeof setTimeout>;
  let stopped = false;

  const check = async () => {
    const ready = await checkBackendHealth();
    if (stopped) return;
    if (!ready) {
      timer = setTimeout(check, BRAIN_CHECK_MS);
      return;
    }
    store.setBackendReady();
    store.setStatus({
      ...status,
      phase: 'ready',
      parts: [{ id: 'brain', state: 'ready' }],
    });
  };
  store.setStatus(status);
  void check();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
