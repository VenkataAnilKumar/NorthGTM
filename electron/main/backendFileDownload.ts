// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export const DOWNLOAD_BACKEND_FILE_CHANNEL = 'download-backend-file';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1']);
const FILE_STREAM_PATH = /^(?:\/api\/v1)?\/files\/stream(?:\/[^/]+)?$/;

/**
 * Return `url` when it reads a file from the app's own local backend.
 *
 * The renderer asks the main process to save files that are too large to
 * load into memory. Only the file route of the backend this app started is
 * accepted, so the channel cannot be used to download an arbitrary URL.
 */
export function backendFileDownloadUrl(
  url: unknown,
  backendPort: number
): string | null {
  if (typeof url !== 'string') return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (
    parsed.protocol !== 'http:' ||
    !LOOPBACK_HOSTS.has(parsed.hostname) ||
    parsed.port !== String(backendPort) ||
    parsed.username ||
    parsed.password ||
    !FILE_STREAM_PATH.test(parsed.pathname)
  ) {
    return null;
  }
  return parsed.toString();
}
