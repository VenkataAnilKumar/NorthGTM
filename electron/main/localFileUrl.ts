// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Extract an OS path from NorthGTM's localfile URL.
 *
 * New URLs use a fixed host and keep the case-sensitive path in a query
 * parameter. The legacy fallback reconstructs URLs where the first macOS path
 * segment was accidentally parsed as a lower-cased hostname.
 */
export function filePathFromLocalFileUrl(url: string): string {
  const parsed = new URL(url);
  if (parsed.protocol !== 'localfile:') {
    throw new Error('Unsupported local file protocol');
  }

  const queryPath = parsed.searchParams.get('path');
  if (parsed.hostname === 'preview' && queryPath) return queryPath;

  const pathname = decodeURIComponent(parsed.pathname);
  // Navigable local HTML uses a fixed host with the absolute filesystem path
  // in the pathname. Unlike `localfile:///Users/...`, this keeps Chromium from
  // treating the first path segment as a lower-cased hostname when resolving a
  // relative link from an injected <base> element.
  if (parsed.hostname === 'preview') return pathname;
  if (parsed.hostname) return `/${parsed.hostname}${pathname}`;
  return pathname;
}
