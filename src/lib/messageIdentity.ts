// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** A committed receipt reference does not replace the transport event id. */
export function resolveSourceEventId(data: unknown): string | undefined {
  const frame = asRecord(data);
  // Legacy cloud storage retains only data JSON. Its committed receipt takes
  // precedence over any separately assigned transport identity on playback.
  for (const value of [
    frame.source_event_id,
    asRecord(frame.data).source_event_id,
    frame.event_id,
  ]) {
    if (typeof value === 'string' && value.trim()) return value;
  }
  return undefined;
}

/** Shared identity precedence for the canonical and legacy message readers. */
export function resolveSourceMessageId(
  data: unknown,
  eventId?: unknown
): string | undefined {
  const payload = asRecord(data);
  const messagePayload = { ...payload, ...asRecord(payload.message) };
  const message = asRecord(messagePayload.message);
  for (const value of [
    messagePayload.message_id,
    messagePayload.messageId,
    message.message_id,
    message.messageId,
  ]) {
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number' && Number.isFinite(value))
      return String(value);
  }
  return typeof eventId === 'string' && eventId.trim() ? eventId : undefined;
}
