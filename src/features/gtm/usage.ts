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
 * `GET /gtm/spaces/{space_id}/usage`: counted on this device from the GTM
 * store. The Brain records no model calls or tokens for GTM runs, so there
 * are none here.
 */
export interface SpaceUsage {
  space_id: string;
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

/** One Space's usage. Validation replies and odd shapes become errors. */
export async function getSpaceUsage(spaceId: string): Promise<SpaceUsage> {
  let data: unknown;
  try {
    data = await fetchGet(`/gtm/spaces/${encodeURIComponent(spaceId)}/usage`);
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

export interface SpaceUsageState {
  /** Usage by Space id; a Space whose request failed is missing. */
  bySpace: Record<string, SpaceUsage>;
  /** Spaces whose usage could not be read, with the reason. */
  errors: Record<string, string>;
  loading: boolean;
  reload: () => Promise<void>;
}

/**
 * Usage for each listed Space, read together. A reply for a list that is no
 * longer shown is ignored. Nothing is fetched while `enabled` is false.
 */
export function useSpaceUsages(
  spaceIds: string[],
  enabled = true
): SpaceUsageState {
  const key = spaceIds.join('|');
  const [state, setState] = useState<Omit<SpaceUsageState, 'reload'>>({
    bySpace: {},
    errors: {},
    loading: enabled && spaceIds.length > 0,
  });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    const ids = key.split('|').filter(Boolean);
    if (!enabled || ids.length === 0) {
      setState({ bySpace: {}, errors: {}, loading: false });
      return;
    }
    setState((prev) => ({ ...prev, loading: true }));
    const results = await Promise.allSettled(ids.map(getSpaceUsage));
    if (request !== latest.current) return;
    const bySpace: Record<string, SpaceUsage> = {};
    const errors: Record<string, string> = {};
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') bySpace[ids[index]] = result.value;
      else errors[ids[index]] = gtmErrorMessage(result.reason);
    });
    setState({ bySpace, errors, loading: false });
  }, [enabled, key]);

  useEffect(() => {
    void reload();
    return () => {
      latest.current += 1;
    };
  }, [reload]);

  return { ...state, reload };
}
