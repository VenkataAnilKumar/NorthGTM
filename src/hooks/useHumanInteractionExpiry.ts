// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { interactionExpiryMs } from '@/lib/approvalPresentation';
import type { HumanInteractionPayload } from '@/service/humanInteractionApi';
import { useEffect, useState } from 'react';

/** Local deadline only removes authority; it never asserts a durable expiry outcome. */
export function useHumanInteractionExpiry(
  interaction?: HumanInteractionPayload
): boolean {
  const deadline = interactionExpiryMs(interaction);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline === null) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining > 0)
        timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
      setNow(Date.now());
    };
    schedule();
    window.addEventListener('focus', schedule);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', schedule);
    };
  }, [deadline]);
  return deadline !== null && deadline <= now;
}
