// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

export const WINDOW_CLOSE_REQUEST_CHANNEL = 'before-close' as const;
export const WINDOW_CLOSE_RESPONSE_CHANNEL = 'window-close-response' as const;

export const CLOSE_INTENTS = [
  'close-window',
  'quit-app',
  'restart-to-update',
] as const;

export type CloseIntent = (typeof CLOSE_INTENTS)[number];

export const CLOSE_EXECUTION_CLASSES = [
  'canonical-durable',
  'legacy-stream',
  'mixed',
  'unknown',
] as const;

export type CloseExecutionClass = (typeof CLOSE_EXECUTION_CLASSES)[number];

export interface WindowCloseRequest {
  intent: CloseIntent;
}

export interface WindowCloseResponse extends WindowCloseRequest {
  action: 'acknowledge' | 'confirm' | 'cancel';
}

export function isCloseIntent(value: unknown): value is CloseIntent {
  return (
    typeof value === 'string' &&
    (CLOSE_INTENTS as readonly string[]).includes(value)
  );
}

export function isWindowCloseRequest(
  value: unknown
): value is WindowCloseRequest {
  if (!value || typeof value !== 'object') return false;
  return isCloseIntent((value as Partial<WindowCloseRequest>).intent);
}

export function isWindowCloseResponse(
  value: unknown
): value is WindowCloseResponse {
  if (!value || typeof value !== 'object') return false;
  const response = value as Partial<WindowCloseResponse>;
  return (
    isCloseIntent(response.intent) &&
    (response.action === 'acknowledge' ||
      response.action === 'confirm' ||
      response.action === 'cancel')
  );
}
