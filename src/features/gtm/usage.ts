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

import { fetchGet } from '@/api/http';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GtmApiError, gtmErrorMessage } from './api';

/** Runs in a Space by state, as the Brain's GTM store counts them. */
export interface RunCounts {
  running: number;
  completed: number;
  failed: number;
  cancelled: number;
  total: number;
}

/** Review items (one draft each) in a Space by status. */
export interface DraftCounts {
  pending: number;
  approved: number;
  rejected: number;
  total: number;
}

/**
 * `GET /gtm/spaces/{space_id}/usage`, or `GET /gtm/usage/no-space` for the
 * runs in No Space (`space_id` null): counted on this device from the GTM
 * store. The Brain records no model calls or tokens for GTM runs, so there
 * are none here.
 */
export interface SpaceUsage {
  space_id: string | null;
  accounts: number;
  runs: RunCounts;
  drafts: DraftCounts;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUsage(data: unknown): data is SpaceUsage {
  return (
    isRecord(data) &&
    typeof data.accounts === 'number' &&
    isRecord(data.runs) &&
    isRecord(data.drafts)
  );
}

async function readUsage(path: string): Promise<SpaceUsage> {
  let data: unknown;
  try {
    data = await fetchGet(path);
  } catch (error) {
    throw new GtmApiError('request', gtmErrorMessage(error));
  }
  if (isRecord(data) && typeof data.code === 'number' && data.code !== 0) {
    throw new GtmApiError(
      'validation',
      gtmErrorMessage({ response: { data } })
    );
  }
  if (!isUsage(data)) {
    throw new GtmApiError('shape', 'The Brain returned an unexpected reply.');
  }
  return data;
}

/** One Space's usage. Validation replies and odd shapes become errors. */
export function getSpaceUsage(spaceId: string): Promise<SpaceUsage> {
  return readUsage(`/gtm/spaces/${encodeURIComponent(spaceId)}/usage`);
}

/** Usage of the runs that have no Space (No Space). */
export function getNoSpaceUsage(): Promise<SpaceUsage> {
  return readUsage('/gtm/usage/no-space');
}

export interface SpaceUsageState {
  /** Usage by Space id; a Space whose request failed is missing. */
  bySpace: Record<string, SpaceUsage>;
  /** Spaces whose usage could not be read, with the reason. */
  errors: Record<string, string>;
  /** No Space usage; null until read, or when it could not be read. */
  noSpace: SpaceUsage | null;
  /** Why No Space usage could not be read. */
  noSpaceError: string | null;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Usage for each listed Space and for No Space, read together. A reply for a
 * list that is no longer shown is ignored. Nothing is fetched while
 * `enabled` is false.
 */
export function useSpaceUsages(
  spaceIds: string[],
  enabled = true
): SpaceUsageState {
  const key = spaceIds.join('|');
  const [state, setState] = useState<Omit<SpaceUsageState, 'reload'>>({
    bySpace: {},
    errors: {},
    noSpace: null,
    noSpaceError: null,
    loading: enabled,
  });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    const ids = key.split('|').filter(Boolean);
    if (!enabled) {
      setState({
        bySpace: {},
        errors: {},
        noSpace: null,
        noSpaceError: null,
        loading: false,
      });
      return;
    }
    setState((prev) => ({ ...prev, loading: true }));
    const [results, noSpace] = await Promise.all([
      Promise.allSettled(ids.map(getSpaceUsage)),
      getNoSpaceUsage().then(
        (usage) => ({ usage, error: null }),
        (error: unknown) => ({ usage: null, error: gtmErrorMessage(error) })
      ),
    ]);
    if (request !== latest.current) return;
    const bySpace: Record<string, SpaceUsage> = {};
    const errors: Record<string, string> = {};
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') bySpace[ids[index]] = result.value;
      else errors[ids[index]] = gtmErrorMessage(result.reason);
    });
    setState({
      bySpace,
      errors,
      noSpace: noSpace.usage,
      noSpaceError: noSpace.error,
      loading: false,
    });
  }, [enabled, key]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  return { ...state, reload };
}
