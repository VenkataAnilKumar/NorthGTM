// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { getAccountEnvironmentKey } from '@/lib/authEnvironment';

/** Keep a confirmed deletion pending until Brain accepts its unbind. */
export async function scheduleWorkspaceUnbind(
  spaceId: string,
  owner: { email: string; userId: number | null; accountKey: string }
): Promise<void> {
  const [
    { unbindWorkspaceFromBrain },
    { useInstallationStore },
    { getAuthStore },
  ] = await Promise.all([
    import('@/service/workspaceApi'),
    import('@/store/installationStore'),
    import('@/store/authStore'),
  ]);
  let stopped = false;
  let inFlight: AbortController | undefined;
  let retryRequested = false;
  let unsubscribe = () => {};

  const attempt = async () => {
    if (stopped) return;
    if (getAccountEnvironmentKey(getAuthStore()) !== owner.accountKey) {
      stopped = true;
      unsubscribe();
      inFlight?.abort();
      return;
    }
    if (!useInstallationStore.getState().isBackendReady) return;
    if (inFlight) {
      retryRequested = true;
      return;
    }
    const controller = new AbortController();
    inFlight = controller;
    const timeout = setTimeout(() => controller.abort(), 30_000);
    try {
      await unbindWorkspaceFromBrain(spaceId, owner.email, owner.userId, {
        signal: controller.signal,
        expectedAccountKey: owner.accountKey,
      });
      stopped = true;
      unsubscribe();
    } catch (error) {
      if (!stopped) {
        console.warn(
          `[spaceStore] Failed to unbind deleted Space ${spaceId} from Brain; will retry when the backend is ready again:`,
          error
        );
      }
    } finally {
      clearTimeout(timeout);
      inFlight = undefined;
      if (retryRequested) {
        retryRequested = false;
        void attempt();
      }
    }
  };

  // Subscribe before checking readiness so recovery cannot fall between the
  // initial attempt and registration. A failure retains this subscription;
  // success (or a different owner) releases it. No polling or tight retry loop.
  unsubscribe = useInstallationStore.subscribe((state, previous) => {
    if (!state.isBackendReady) {
      inFlight?.abort();
    } else if (
      !previous.isBackendReady ||
      state.backendReadyRevision !== previous.backendReadyRevision
    ) {
      // A backend restart may report ready without an earlier not-ready event.
      void attempt();
    }
  });
  void attempt();
}
