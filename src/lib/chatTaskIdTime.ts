// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

/** Id prefix encodes task creation time; used to sort recency without extra fields. */
export function taskIdToCreatedMs(id: string): number {
  const n = parseInt(id.split('-')[0] ?? '', 10);
  return Number.isFinite(n) ? n : 0;
}
