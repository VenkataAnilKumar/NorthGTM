// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { CloudModel } from '@/store/cloudModelStore';

const PLAN_RANK: Record<string, number> = {
  free: 0,
  plus: 1,
  pro: 2,
  team: 3,
  enterprise: 4,
};

export function isCloudModelAvailable(
  model: Pick<CloudModel, 'min_plan_key'>,
  planKey?: string | null
): boolean {
  return cloudModelAvailabilityStatus(model, planKey) === 'available';
}

export function cloudModelAvailabilityStatus(
  model: Pick<CloudModel, 'min_plan_key'>,
  planKey?: string | null
): 'available' | 'upgrade' | 'unknown' {
  const requiredPlan = model.min_plan_key?.trim().toLowerCase();
  if (!requiredPlan || requiredPlan === 'free') return 'available';

  const currentPlan = planKey?.trim().toLowerCase();
  if (!currentPlan) return 'unknown';
  if (currentPlan === requiredPlan) return 'available';

  const requiredRank = PLAN_RANK[requiredPlan];
  const currentRank = PLAN_RANK[currentPlan];
  if (requiredRank === undefined || currentRank === undefined) return 'unknown';
  return currentRank >= requiredRank ? 'available' : 'upgrade';
}
