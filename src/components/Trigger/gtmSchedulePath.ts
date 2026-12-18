// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import type { GtmScheduleSpec, Trigger } from '@/types';

/** A trigger's GTM schedule; null for a Session automation. */
export function gtmScheduleSpec(trigger: Trigger): GtmScheduleSpec | null {
  const gtm = trigger.config?.gtm;
  return gtm && typeof gtm === 'object' ? (gtm as GtmScheduleSpec) : null;
}

/** The GTM page a GTM schedule belongs to; `edit` opens its dialog there. */
export function gtmSchedulePath(
  trigger: Trigger,
  spec: GtmScheduleSpec,
  edit: boolean
): string {
  const search = new URLSearchParams(
    spec.kind === 'campaign_run'
      ? { view: 'campaigns', campaign: spec.campaign_id }
      : { view: 'deals' }
  );
  if (edit) search.set('schedule', String(trigger.id));
  return `/gtm?${search.toString()}`;
}
