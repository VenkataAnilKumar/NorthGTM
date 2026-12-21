// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

// Schedule firings in flight per Space, so a Space delete (D-5) waits for
// them and no firing reaches the Brain after its GTM data is gone.
const held = new Set<string>();
const inFlight = new Map<string, Set<Promise<unknown>>>();

/** Post a firing for a Space; null, posting nothing, while it is being deleted. */
export function postFiring<T>(
  spaceId: string,
  post: () => Promise<T>
): Promise<T> | null {
  if (held.has(spaceId)) return null;
  const request = post();
  const requests = inFlight.get(spaceId) ?? new Set();
  requests.add(request);
  inFlight.set(spaceId, requests);
  const done = () => {
    requests.delete(request);
    if (requests.size === 0) inFlight.delete(spaceId);
  };
  request.then(done, done);
  return request;
}

/**
 * Stop new firings for a Space and wait for those already posted. Returns
 * the release that lets firings start again.
 */
export async function holdFirings(spaceId: string): Promise<() => void> {
  held.add(spaceId);
  await Promise.allSettled([...(inFlight.get(spaceId) ?? [])]);
  return () => {
    held.delete(spaceId);
  };
}
