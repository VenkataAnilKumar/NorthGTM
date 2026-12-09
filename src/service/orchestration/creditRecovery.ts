// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { ErrorReason } from '@/lib/usageErrors';
import { openSettings } from '@/store/settingsStore';

interface RecoverySubscription {
  plan_key?: string | null;
  is_trialing?: boolean | null;
  trial_used?: boolean | null;
  trial_available?: boolean | null;
}

/** Balance blockers a purchase can clear. The daily trial cap resets on its own. */
export const isCreditRecoveryReason = (reason: ErrorReason) =>
  ['credits', 'free-credits', 'trial-total'].includes(reason);

/** Blockers your own model API key gets around, including the daily trial cap. */
export const isOwnKeyRecoveryReason = (reason: ErrorReason) =>
  isCreditRecoveryReason(reason) || reason === 'trial-daily';

/**
 * A zero balance on an account with no plan, trial, or paid history is a
 * starting point rather than a balance that ran out.
 */
export const isAccountWithoutCredits = (
  reason: ErrorReason,
  subscription: RecoverySubscription | null | undefined,
  credits: number | null
) =>
  (reason === 'credits' || reason === 'free-credits') &&
  credits !== null &&
  credits <= 0 &&
  subscription?.plan_key?.toLowerCase() === 'free' &&
  subscription.is_trialing !== true &&
  subscription.trial_used !== true &&
  subscription.trial_available === true;

/** Plans, trials, and billing are all managed on the website's pricing page. */
export function openPricing() {
  // Loaded on use: the usage store reaches this module and must stay light.
  void import('@/lib').then(({ SITE_URL }) => {
    window.location.href = `${SITE_URL}/pricing`;
  });
}

export function openModelSettings() {
  openSettings('models');
}
