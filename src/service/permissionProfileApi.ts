// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { fetchGet, fetchPut } from '@/api/http';

export type PermissionProfileName =
  'read_only' | 'request_approval' | 'auto_reviewer' | 'full_access';

export interface SpacePermissionProfile {
  space_id: string;
  profile_name: PermissionProfileName;
  sandbox_mode: string;
  approval_mode: string;
  reviewer_mode: string;
  revision: number;
  updated_by: string;
  created_at: number | null;
  updated_at: number | null;
}

const profileCache = new Map<string, SpacePermissionProfile>();
const profileRequests = new Map<string, Promise<SpacePermissionProfile>>();
const profileFailures = new Map<
  string,
  { error: unknown; retryAfter: number }
>();
const PROFILE_FAILURE_BACKOFF_MS = 3_000;

export const getSpacePermissionProfile = (
  spaceId: string,
  options: { refresh?: boolean } = {}
): Promise<SpacePermissionProfile> => {
  // A refresh bypasses a successful value, but never an in-flight request or
  // the short failure backoff. This keeps remounting views from turning one
  // unavailable local Brain into an unbounded request loop.
  const pending = profileRequests.get(spaceId);
  if (pending) return pending;

  if (!options.refresh) {
    const cached = profileCache.get(spaceId);
    if (cached) return Promise.resolve(cached);
  }

  const failure = profileFailures.get(spaceId);
  if (failure && failure.retryAfter > Date.now()) {
    return Promise.reject(failure.error);
  }
  profileFailures.delete(spaceId);

  const request = fetchGet(
    `/spaces/${encodeURIComponent(spaceId)}/permission-profile`
  )
    .then((profile: SpacePermissionProfile) => {
      profileCache.set(spaceId, profile);
      profileFailures.delete(spaceId);
      return profile;
    })
    .catch((error: unknown) => {
      profileFailures.set(spaceId, {
        error,
        retryAfter: Date.now() + PROFILE_FAILURE_BACKOFF_MS,
      });
      throw error;
    })
    .finally(() => profileRequests.delete(spaceId));
  profileRequests.set(spaceId, request);
  return request;
};

export const putSpacePermissionProfile = (
  spaceId: string,
  input: {
    profileName: PermissionProfileName;
    requestId: string;
    updatedBy: string;
    expectedRevision: number;
  }
): Promise<SpacePermissionProfile> =>
  fetchPut(`/spaces/${encodeURIComponent(spaceId)}/permission-profile`, {
    profile_name: input.profileName,
    request_id: input.requestId,
    updated_by: input.updatedBy,
    expected_revision: input.expectedRevision,
  }).then((profile: SpacePermissionProfile) => {
    profileCache.set(spaceId, profile);
    profileFailures.delete(spaceId);
    return profile;
  });

export const __permissionProfileApiTestHooks = {
  reset() {
    profileCache.clear();
    profileRequests.clear();
    profileFailures.clear();
  },
  failureBackoffMs: PROFILE_FAILURE_BACKOFF_MS,
};
