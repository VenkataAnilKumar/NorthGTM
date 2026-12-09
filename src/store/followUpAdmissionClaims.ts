// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Composer admissions in flight, by Project id.
 *
 * Switching Sessions remounts the composer while an earlier submit may still
 * be admitting, and the restored draft still shows its text. The claim must
 * outlive that mount, or the new composer could submit the same text again.
 */
export const followUpAdmissionClaims = new Map<string, symbol>();

/** Project ids whose new task after an interrupted Run is still admitting.
 * Shared for the same reason as `followUpAdmissionClaims`. */
export const interruptedAdmissionClaims = new Set<string>();

const releaseListeners = new Set<() => void>();

/** Call `listener` whenever a claim is released. Returns an unsubscribe. */
export function onFollowUpAdmissionReleased(listener: () => void): () => void {
  releaseListeners.add(listener);
  return () => {
    releaseListeners.delete(listener);
  };
}

/** Wake every composer whose queued work yielded to a released claim. */
export function notifyFollowUpAdmissionReleased(): void {
  releaseListeners.forEach((listener) => listener());
}

/** Forget all claims (tests). */
export function resetFollowUpAdmissionClaims(): void {
  followUpAdmissionClaims.clear();
  interruptedAdmissionClaims.clear();
}
