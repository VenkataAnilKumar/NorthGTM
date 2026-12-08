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
import {
  prefillSpaceDefaults,
  useGtmSpaceDefaultsStore,
} from './spaceDefaults';
import type { SpaceSettingsForm } from './spaceSettings';

const EMPTY: SpaceSettingsForm = {
  persona: '',
  targetCompanies: '',
  offer: '',
  tone: '',
  exampleEmail: '',
  wordLimit: '90',
  bannedPhrases: '',
  humanOwnedFrom: 'vp',
};
const DEFAULTS = { persona: 'Head of RevOps', offer: 'A two-week pilot' };

describe('GTM defaults for new Spaces', () => {
  beforeEach(() => {
    useGtmSpaceDefaultsStore.setState({ persona: '', offer: '' });
  });

  it('fills the empty persona and offer of a Space never saved', () => {
    expect(prefillSpaceDefaults(EMPTY, 0, DEFAULTS)).toEqual({
      ...EMPTY,
      persona: 'Head of RevOps',
      offer: 'A two-week pilot',
    });
  });

  it('keeps what a field already holds', () => {
    const form = { ...EMPTY, persona: 'CFO' };
    expect(prefillSpaceDefaults(form, 0, DEFAULTS)).toEqual({
      ...form,
      offer: 'A two-week pilot',
    });
  });

  it('leaves a saved Space and empty defaults alone', () => {
    expect(prefillSpaceDefaults(EMPTY, 1, DEFAULTS)).toBe(EMPTY);
    expect(prefillSpaceDefaults(EMPTY, 0, { persona: ' ', offer: '' })).toBe(
      EMPTY
    );
  });

  it('stores trimmed defaults within the Brain limits', () => {
    useGtmSpaceDefaultsStore.getState().setDefaults({
      persona: `  ${'p'.repeat(250)}  `,
      offer: ' Pilot ',
    });
    const state = useGtmSpaceDefaultsStore.getState();
    expect(state.persona).toHaveLength(200);
    expect(state.offer).toBe('Pilot');
    expect(
      JSON.parse(window.localStorage.getItem('northgtm.gtm.space-defaults')!)
        .state.offer
    ).toBe('Pilot');
  });
});
