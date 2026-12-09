// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Button } from '@/components/ui/button';
import {
  openModelSettings,
  openPricing,
} from '@/service/orchestration/creditRecovery';
import { useTranslation } from 'react-i18next';

export interface CreditRecoveryActionsProps {
  refreshing?: boolean;
  onRefresh: () => void;
  /** False for a blocker that lifts on its own, such as the daily trial cap. */
  upgrade?: boolean;
}

/**
 * Ways out of an empty balance, shared by the toast, the composer notice, and
 * the in-task notice. Refresh stays available for a purchase made in the browser.
 */
export function CreditRecoveryActions({
  refreshing,
  onRefresh,
  upgrade = true,
}: CreditRecoveryActionsProps) {
  const { t } = useTranslation();
  return (
    <>
      {upgrade && (
        <Button size="sm" variant="primary" onClick={openPricing}>
          {t('chat.notice-upgrade-plan')}
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        disabled={refreshing}
        onClick={onRefresh}
      >
        {t(refreshing ? 'chat.notice-refreshing' : 'chat.notice-refresh')}
      </Button>
      <Button size="sm" variant="text" onClick={openModelSettings}>
        {t('chat.notice-use-own-api-key')}
      </Button>
    </>
  );
}

/** Toast description with the same actions as the inline notices. */
export function CreditRecoveryToastBody({
  description,
  refreshError,
  ...actions
}: CreditRecoveryActionsProps & {
  description: string;
  /** Already translated, as the composer notice shows it. */
  refreshError?: string;
}) {
  return (
    <div className="flex flex-col gap-ds-8">
      <span>{description}</span>
      {refreshError && <span>{refreshError}</span>}
      <div className="flex flex-wrap items-center gap-ds-control-gap">
        <CreditRecoveryActions {...actions} />
      </div>
    </div>
  );
}
