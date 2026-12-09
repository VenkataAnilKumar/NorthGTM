// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** Lowercased file extension from a name or path, or '' when there is none. */
export function getFileExtension(value?: string): string {
  if (!value) return '';
  const normalized = value.split(/[?#]/)[0];
  const lastSegment = normalized.split(/[\\/]/).pop() || normalized;
  if (!lastSegment.includes('.')) return '';
  return lastSegment.split('.').pop()?.toLowerCase() || '';
}

/** Remove the link-only sandbox scheme before passing a local path to Electron. */
export function normalizeFileInfoPath(path: string): string {
  return path.replace(/^sandbox:(?=(?:[A-Za-z]:)?[\\/])/i, '');
}

/**
 * Build a minimal {@link FileInfo} from a file path (and optional display name),
 * inferring `type` from the extension and `isRemote` from an http(s) prefix.
 * Used to open the inline preview from chat-message file references where only
 * a path/name is available.
 */
export function fileInfoFromPath(path: string, name?: string): FileInfo {
  const normalizedPath = normalizeFileInfoPath(path);
  const cleanName =
    name || normalizedPath.split(/[\\/]/).pop() || normalizedPath;
  return {
    name: cleanName,
    path: normalizedPath,
    type: getFileExtension(cleanName) || getFileExtension(normalizedPath),
    isRemote: /^https?:\/\//i.test(normalizedPath),
  };
}
