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

import { useConfiguredModels } from '@/hooks/useConfiguredModels';
import {
  modelProviders,
  providerDefinition,
  type ConfiguredProvider,
} from '@/lib/configuredModels';
import { ensureScratchSpaceWorkspaceBinding } from '@/service/orchestration/scratchSpaceWorkspace';
import { useAuthStore } from '@/store/authStore';
import { useSpaceStore } from '@/store/spaceStore';
import type { Provider } from '@/types';
import { useCallback, useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { pickProvider } from './modelSettings';
import type { RunRecord, SpaceSettingsRecord } from './types';

/**
 * Where this device is in GTM setup:
 * - `new`: not decided yet; resolved once the runs first load.
 * - `active`: the setup steps show on Home.
 * - `skipped`: put off with **Skip for now**; Home's empty state offers it
 *   again (**Set up this Space**).
 * - `done`: finished, or the user already had GTM work.
 */
export type GtmOnboardingStatus = 'new' | 'active' | 'skipped' | 'done';

interface OnboardingState {
  status: GtmOnboardingStatus;
  /** Decide a `new` status from the runs: any GTM work means done. */
  resolve: (hasRuns: boolean) => void;
  start: () => void;
  skip: () => void;
  finish: () => void;
}

/**
 * GTM setup progress, kept on this device only (never on the server). The
 * steps themselves are not stored: each one is read from what is set up
 * (a model, the Space's GTM settings, a run), so setup resumes where it left
 * off after a restart or a visit to Settings.
 */
export const useGtmOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      status: 'new',
      resolve: (hasRuns) => {
        if (get().status === 'new')
          set({ status: hasRuns ? 'done' : 'active' });
      },
      start: () => set({ status: 'active' }),
      skip: () => set({ status: 'skipped' }),
      finish: () => set({ status: 'done' }),
    }),
    {
      name: 'northgtm.gtm.onboarding',
      partialize: (state) => ({ status: state.status }),
    }
  )
);

export type OnboardingStep = 1 | 2 | 3;
export const ONBOARDING_STEP_COUNT = 3;

export interface OnboardingProgress {
  modelDone: boolean;
  spaceDone: boolean;
  /** The newest run: the first account's research once it has started. */
  run: RunRecord | null;
  researchDone: boolean;
  /** The first step not done yet; 3 once every step is done. */
  current: OnboardingStep;
}

/** A Space's GTM basics are set once it is saved with who to write to. */
export function spaceBasicsSet(settings: SpaceSettingsRecord | null): boolean {
  return Boolean(
    settings && settings.revision > 0 && settings.icp.persona.trim()
  );
}

/** Each step's state, read from what is already set up. */
export function onboardingProgress({
  hasModel,
  settings,
  runs,
}: {
  hasModel: boolean;
  settings: SpaceSettingsRecord | null;
  runs: RunRecord[];
}): OnboardingProgress {
  const run =
    [...runs].sort((a, b) => b.created_at.localeCompare(a.created_at))[0] ??
    null;
  const spaceDone = spaceBasicsSet(settings);
  return {
    modelDone: hasModel,
    spaceDone,
    run,
    researchDone: run?.state === 'completed',
    current: !hasModel ? 1 : !spaceDone ? 2 : 3,
  };
}

/** Providers a GTM run can use: own-key cloud providers and local models. */
export const GTM_MODEL_PROVIDERS: Provider[] = modelProviders.filter(
  (provider) => provider.authMode !== 'oauth_subscription'
);

export interface GtmModelStatus {
  loading: boolean;
  /** The configured models couldn't be loaded. */
  error: boolean;
  /** The model a run would use, if any. */
  provider: ConfiguredProvider | undefined;
  /** Models are saved, but none passed its check. */
  invalidOnly: boolean;
  /** Provider name and model, for display. */
  label: string;
  refresh: () => Promise<void>;
}

/** The model GTM runs on, from Settings → Models, kept up to date. */
export function useGtmModel(): GtmModelStatus {
  const { records, loading, error, refresh } = useConfiguredModels();
  return useMemo(() => {
    const provider = pickProvider(records);
    return {
      loading,
      error,
      provider,
      invalidOnly: !provider && records.length > 0,
      label: provider
        ? [providerDefinition(provider.provider_name).name, provider.model_type]
            .filter(Boolean)
            .join(' · ')
        : '',
      refresh,
    };
  }, [records, loading, error, refresh]);
}

/**
 * Create a named, empty Space and make it the current one, without leaving
 * GTM. Its workspace folder is bound as for any blank Space.
 */
export function useCreateGtmSpace() {
  const email = useAuthStore((state) => state.email);
  const userId = useAuthStore((state) => state.user_id);
  const createSpaceOnServer = useSpaceStore(
    (state) => state.createSpaceOnServer
  );
  return useCallback(
    async (name: string): Promise<string> => {
      const spaceId = await createSpaceOnServer({
        name: name.trim(),
        sourceType: 'blank',
        setActive: true,
        metadata: { createdFrom: 'gtm_onboarding' },
      });
      // A missing folder binding doesn't stop GTM work; Sessions bind later.
      await ensureScratchSpaceWorkspaceBinding({
        email,
        userId,
        space: useSpaceStore.getState().getSpaceById(spaceId),
      }).catch(() => null);
      return spaceId;
    },
    [createSpaceOnServer, email, userId]
  );
}
