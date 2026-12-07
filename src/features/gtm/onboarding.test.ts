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

import { beforeEach, describe, expect, it } from 'vitest';
import { sampleRun } from './mocks/fixtures';
import {
  GTM_MODEL_PROVIDERS,
  onboardingProgress,
  spaceBasicsSet,
  useGtmOnboardingStore,
} from './onboarding';
import type { SpaceSettingsRecord } from './types';

function settings(
  overrides: Partial<SpaceSettingsRecord> = {}
): SpaceSettingsRecord {
  return {
    space_id: 'space_a',
    revision: 1,
    updated_at: '2026-12-01T00:00:00Z',
    icp: { persona: 'Head of Sales', target_companies: '' },
    offer: '',
    brand_voice: { tone: '', example_email: '' },
    send_policy: { max_words: 120, banned_phrases: [], human_owned_from: 'vp' },
    ...overrides,
  };
}

beforeEach(() => {
  localStorage.clear();
  useGtmOnboardingStore.setState({ status: 'new' });
});

describe('useGtmOnboardingStore', () => {
  it('starts setup for a new user with no GTM work', () => {
    useGtmOnboardingStore.getState().resolve(false);
    expect(useGtmOnboardingStore.getState().status).toBe('active');
  });

  it('never shows setup to someone who already has GTM work', () => {
    useGtmOnboardingStore.getState().resolve(true);
    expect(useGtmOnboardingStore.getState().status).toBe('done');
  });

  it('decides once: later runs do not end or restart setup', () => {
    const store = useGtmOnboardingStore.getState();
    store.resolve(false);
    store.resolve(true);
    expect(useGtmOnboardingStore.getState().status).toBe('active');
    store.skip();
    store.resolve(false);
    expect(useGtmOnboardingStore.getState().status).toBe('skipped');
  });

  it('skips, resumes and finishes, and keeps the status on this device', () => {
    const store = useGtmOnboardingStore.getState();
    store.skip();
    expect(useGtmOnboardingStore.getState().status).toBe('skipped');
    store.start();
    expect(useGtmOnboardingStore.getState().status).toBe('active');
    store.finish();
    expect(useGtmOnboardingStore.getState().status).toBe('done');
    const saved = JSON.parse(
      localStorage.getItem('northgtm.gtm.onboarding') ?? '{}'
    );
    expect(saved.state).toEqual({ status: 'done' });
  });
});

describe('spaceBasicsSet', () => {
  it('needs a saved revision with who to write to', () => {
    expect(spaceBasicsSet(null)).toBe(false);
    expect(spaceBasicsSet(settings({ revision: 0 }))).toBe(false);
    expect(
      spaceBasicsSet(
        settings({ icp: { persona: '  ', target_companies: 'x' } })
      )
    ).toBe(false);
    expect(spaceBasicsSet(settings())).toBe(true);
  });
});

describe('onboardingProgress', () => {
  it('starts at the model step', () => {
    const progress = onboardingProgress({
      hasModel: false,
      settings: settings(),
      runs: [],
    });
    expect(progress.current).toBe(1);
    expect(progress.spaceDone).toBe(true);
    expect(progress.run).toBeNull();
  });

  it('moves to the Space step once a model is set up', () => {
    expect(
      onboardingProgress({ hasModel: true, settings: null, runs: [] }).current
    ).toBe(2);
  });

  it('follows the newest run on the research step', () => {
    const older = sampleRun({
      domain: 'old.example',
      created_at: '2026-12-01T00:00:00Z',
    });
    const newer = sampleRun({
      domain: 'new.example',
      state: 'running',
      result: null,
      created_at: '2026-12-02T00:00:00Z',
    });
    const progress = onboardingProgress({
      hasModel: true,
      settings: settings(),
      runs: [older, newer],
    });
    expect(progress.current).toBe(3);
    expect(progress.run?.id).toBe(newer.id);
    expect(progress.researchDone).toBe(false);
    expect(
      onboardingProgress({
        hasModel: true,
        settings: settings(),
        runs: [older],
      }).researchDone
    ).toBe(true);
  });
});

describe('GTM_MODEL_PROVIDERS', () => {
  it('offers local models and own-key providers, not subscriptions', () => {
    const ids = GTM_MODEL_PROVIDERS.map((provider) => provider.id);
    expect(ids).toContain('ollama');
    expect(
      GTM_MODEL_PROVIDERS.some(
        (provider) => provider.authMode === 'oauth_subscription'
      )
    ).toBe(false);
  });
});
