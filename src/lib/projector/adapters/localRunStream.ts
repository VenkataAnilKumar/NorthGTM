// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { decodeTransportMessage } from '../decode';
import { normalizeEvent } from '../normalize';
import type { CanonicalProjectEvent } from '../types';

/**
 * Local `/runs/{runId}/stream` envelopes predate the Cloud projector shape:
 * they use `sequence` and intentionally omit `project_id`. Keep that transport
 * difference at the source boundary so every downstream reducer sees the same
 * canonical event contract.
 */
export function normalizeLocalRunEvent(
  raw: unknown,
  projectId: string
): CanonicalProjectEvent {
  if (!projectId) {
    throw new Error('Local Run events require a trusted project id');
  }

  const message = decodeTransportMessage(raw);
  return normalizeEvent({
    ...message,
    project_id: message.project_id ?? projectId,
    run_sequence: message.run_sequence ?? message.sequence,
  });
}
