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

import { describe, expect, it } from 'vitest';
import {
  fromForm,
  isValidWordLimit,
  parseBannedPhrases,
  sameSettings,
  toForm,
} from './spaceSettings';
import type { SpaceSettings } from './types';

const SETTINGS: SpaceSettings = {
  icp: { persona: 'Head of Ops', target_companies: 'Logistics' },
  offer: 'A pilot',
  brand_voice: { tone: 'Plain', example_email: '' },
  send_policy: {
    max_words: 120,
    banned_phrases: ['synergy', 'circle back'],
    human_owned_from: 'vp',
  },
};

describe('space settings form', () => {
  it('round-trips settings through the form', () => {
    expect(fromForm(toForm(SETTINGS))).toEqual(SETTINGS);
  });

  it('accepts only whole word limits from 10 to 500', () => {
    expect(isValidWordLimit('10')).toBe(true);
    expect(isValidWordLimit(' 500 ')).toBe(true);
    expect(isValidWordLimit('9')).toBe(false);
    expect(isValidWordLimit('501')).toBe(false);
    expect(isValidWordLimit('12.5')).toBe(false);
    expect(isValidWordLimit('')).toBe(false);
  });

  it('keeps one trimmed copy of each banned phrase', () => {
    expect(
      parseBannedPhrases('  Synergy \n\nsynergy\ncircle   back\n')
    ).toEqual(['Synergy', 'circle back']);
  });

  it('treats edits that save the same settings as unchanged', () => {
    const form = toForm(SETTINGS);
    expect(
      sameSettings(form, {
        ...form,
        persona: ' Head of Ops ',
        wordLimit: '120 ',
      })
    ).toBe(true);
    expect(sameSettings(form, { ...form, wordLimit: '121' })).toBe(false);
    expect(sameSettings(form, { ...form, wordLimit: 'x' })).toBe(false);
  });
});
