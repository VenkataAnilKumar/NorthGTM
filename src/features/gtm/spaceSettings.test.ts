// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
  unsubscribe_line: "Reply 'stop' and I won't write again.",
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
