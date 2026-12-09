// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  invalidatePendingHumanInteractions,
  isHumanInteractionStillPending,
  type HumanInteractionPayload,
} from './humanInteractionApi';

const RETRY_INITIAL_DELAY_MS = 1_000;
const RETRY_MAX_DELAY_MS = 15_000;

export interface HumanInteractionPendingWatch {
  /** Re-read now, bypassing the short pending-list cache and the backoff. */
  recheck: () => void;
  dispose: () => void;
}

/**
 * Track whether Brain still lists an interaction as pending.
 *
 * Only an answer from Brain is reported as `true` or `false`. A read that
 * fails or times out (for example while every connection to Brain is busy)
 * leaves the outcome unknown: it is reported as `null`, never as "not
 * pending", and retried after 1 s, doubling up to 15 s, until Brain answers.
 */
export function watchHumanInteractionPending(
  interaction: HumanInteractionPayload,
  onResult: (pending: boolean | null) => void
): HumanInteractionPendingWatch {
  let disposed = false;
  let latestCheck = 0;
  let failures = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const check = () => {
    clearTimeout(retry);
    const currentCheck = ++latestCheck;
    isHumanInteractionStillPending(interaction).then(
      (pending) => {
        if (disposed || currentCheck !== latestCheck) return;
        failures = 0;
        onResult(pending);
      },
      (error) => {
        if (disposed || currentCheck !== latestCheck) return;
        console.debug('[HumanInteraction] pending check deferred', error);
        onResult(null);
        const delay = Math.min(
          RETRY_MAX_DELAY_MS,
          RETRY_INITIAL_DELAY_MS * 2 ** failures
        );
        failures += 1;
        retry = setTimeout(check, delay);
      }
    );
  };

  check();
  return {
    recheck: () => {
      invalidatePendingHumanInteractions(interaction.run_id);
      check();
    },
    dispose: () => {
      disposed = true;
      clearTimeout(retry);
    },
  };
}
