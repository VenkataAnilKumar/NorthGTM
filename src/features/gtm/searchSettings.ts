// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { proxyFetchGet } from '@/api/http';
import {
  configValue,
  GOOGLE_API_KEY,
  SEARCH_ENGINE_ID,
  SEARXNG_URL,
  type StoredSearchConfig,
} from '@/lib/searchConfig';
import { useEffect, useState } from 'react';
import type { SearchSettings } from './types';

/**
 * The search provider GTM runs use: SearXNG when its address is set, else
 * Google Programmable Search when both its fields are, else none.
 */
export function pickSearchSettings(
  configs: StoredSearchConfig[]
): SearchSettings | null {
  const url = configValue(configs, SEARXNG_URL);
  if (url) return { provider: 'searxng', url };
  const apiKey = configValue(configs, GOOGLE_API_KEY);
  const engineId = configValue(configs, SEARCH_ENGINE_ID);
  if (apiKey && engineId) {
    return { provider: 'google', api_key: apiKey, engine_id: engineId };
  }
  return null;
}

/** The platform server's `search` config group, as Settings → Connectors saves it. */
async function fetchSearchConfigs(): Promise<StoredSearchConfig[]> {
  const response: unknown = await proxyFetchGet('/api/v1/configs');
  return Array.isArray(response)
    ? response.filter(
        (config: StoredSearchConfig & { config_group?: string }) =>
          config.config_group?.toLowerCase() === 'search'
      )
    : [];
}

/** The search provider for a run starting now; null when none is set. */
export async function resolveSearchSettings(): Promise<SearchSettings | null> {
  return pickSearchSettings(await fetchSearchConfigs());
}

/**
 * Whether a search provider is set, read each time `active` turns true;
 * null until known, and when it can't be read.
 */
export function useSearchConfigured(active: boolean): boolean | null {
  const [configured, setConfigured] = useState<boolean | null>(null);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    setConfigured(null);
    resolveSearchSettings()
      .then((settings) => {
        if (alive) setConfigured(settings !== null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [active]);
  return configured;
}
