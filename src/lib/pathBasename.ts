// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/**
 * Last segment of a POSIX or Windows path, e.g. a Space folder's name.
 * Returns the trimmed path itself when it has no named segment, and '' when
 * there is no path.
 */
export function pathBasename(path?: string | null): string {
  const value = path?.trim();
  if (!value) return '';
  const parts = value.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || value;
}
