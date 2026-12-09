// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** Main -> renderer: a frame embedded in the main window failed to load.
 * The renderer cannot see this itself: a failed frame shows a cross-origin
 * error page and still fires `load`. */
export const SUBFRAME_LOAD_FAILED_CHANNEL = 'subframe-load-failed' as const;

export interface SubframeLoadFailure {
  url: string;
  errorCode: number;
}

/** net::ERR_ABORTED: the frame was removed or navigated elsewhere first. */
const ERR_ABORTED = -3;

/** The failure to forward from a `did-fail-load` event, if any. */
export function subframeLoadFailureFromEvent(
  errorCode: number,
  url: string,
  isMainFrame: boolean
): SubframeLoadFailure | null {
  if (isMainFrame || errorCode === ERR_ABORTED || !url) return null;
  return { url, errorCode };
}

export function isSubframeLoadFailure(
  value: unknown
): value is SubframeLoadFailure {
  if (!value || typeof value !== 'object') return false;
  const failure = value as Partial<SubframeLoadFailure>;
  return (
    typeof failure.url === 'string' && typeof failure.errorCode === 'number'
  );
}

/** Compare a reported frame URL with an iframe `src` after normalization. */
export function isSameFrameUrl(reported: string, src: string): boolean {
  try {
    return new URL(reported).href === new URL(src).href;
  } catch {
    return reported === src;
  }
}
