// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { normalizeEvent } from '../normalize';
import type { CanonicalProjectEvent } from '../types';

/** Cloud snapshot/delta/WebSocket payloads already use the canonical shape. */
export function normalizeCloudProjectEvent(
  raw: unknown
): CanonicalProjectEvent {
  return normalizeEvent(raw);
}
