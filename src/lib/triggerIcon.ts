// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { TriggerType } from '@/types';
import {
  Clock8,
  Slack,
  WebhookIcon,
  Zap,
  ZapOff,
  type LucideIcon,
} from 'lucide-react';

/**
 * The generic Automation glyph. Use where the trigger type is unknown or the
 * surface covers every automation (nav rail, empty states, provenance badges).
 * A clock would be wrong there: only Schedule automations are time-based.
 */
export const AUTOMATION_ICON: LucideIcon = Zap;

/**
 * Shown when the automation listener is not connected. Colour alone is not a
 * sufficient status signal, so the disconnected state gets its own glyph.
 */
export const AUTOMATION_OFF_ICON: LucideIcon = ZapOff;

/** Icon for one automation, chosen by the event that starts it. */
export function iconForTriggerType(
  triggerType: TriggerType | string | null | undefined
): LucideIcon {
  switch (triggerType) {
    case TriggerType.Schedule:
      return Clock8;
    case TriggerType.Webhook:
      return WebhookIcon;
    case TriggerType.Slack:
      return Slack;
    default:
      return AUTOMATION_ICON;
  }
}
