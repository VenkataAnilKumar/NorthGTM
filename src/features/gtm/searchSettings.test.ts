// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { describe, expect, it } from 'vitest';
import { pickSearchSettings } from './searchSettings';

const config = (config_name: string, config_value: string) => ({
  config_name,
  config_value,
});

describe('pickSearchSettings', () => {
  it('uses SearXNG when its address is set, even with Google filled in', () => {
    expect(
      pickSearchSettings([
        config('SEARXNG_URL', ' http://localhost:8080 '),
        config('GOOGLE_API_KEY', 'key'),
        config('SEARCH_ENGINE_ID', 'engine'),
      ])
    ).toEqual({ provider: 'searxng', url: 'http://localhost:8080' });
  });

  it('uses Google only when both of its fields are filled', () => {
    expect(
      pickSearchSettings([
        config('GOOGLE_API_KEY', 'key'),
        config('SEARCH_ENGINE_ID', 'engine'),
      ])
    ).toEqual({ provider: 'google', api_key: 'key', engine_id: 'engine' });
    expect(pickSearchSettings([config('GOOGLE_API_KEY', 'key')])).toBeNull();
  });

  it('has no provider when nothing is set', () => {
    expect(pickSearchSettings([config('SEARXNG_URL', '  ')])).toBeNull();
    // Querit is a Session search provider, not a GTM one.
    expect(pickSearchSettings([config('QUERIT_ENABLED', 'true')])).toBeNull();
  });
});
