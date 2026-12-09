// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

type Translate = (key: string, options?: Record<string, unknown>) => string;

/**
 * Why a Run stopped, as recorded by the Brain (`RunTerminalReason`).
 *
 * Only this closed set is localized. The accompanying terminal detail is
 * diagnostic text from the Brain or model and is shown verbatim.
 */
export const RUN_TERMINAL_REASONS = [
  'completed',
  'user_cancelled',
  'deadline_exceeded',
  'approval_expired',
  'brain_restart',
  'runtime_lost',
  'error',
  'budget_exhausted',
] as const;

export type RunTerminalReason = (typeof RUN_TERMINAL_REASONS)[number];

export function runTerminalReason(value: unknown): RunTerminalReason | null {
  return RUN_TERMINAL_REASONS.includes(value as RunTerminalReason)
    ? (value as RunTerminalReason)
    : null;
}

export function runTerminalReasonText(
  reason: RunTerminalReason | null | undefined,
  t: Translate
): string {
  return reason ? t(`chat.run-terminal-reason-${reason}`) : '';
}
