// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

// Mounted panes keep their history-hydrated runtime when focus moves away.
const readers = new Map<string, number>();

export function retainSessionPane(projectId: string) {
  readers.set(projectId, (readers.get(projectId) ?? 0) + 1);
  return () => {
    const remaining = (readers.get(projectId) ?? 1) - 1;
    if (remaining) readers.set(projectId, remaining);
    else readers.delete(projectId);
  };
}

export function hasSessionPane(projectId: string) {
  return readers.has(projectId);
}
