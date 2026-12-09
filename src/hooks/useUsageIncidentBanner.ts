// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { UsageLimitBannerProps } from '@/components/ChatBox/BottomBox/UsageLimitBanner';
import {
  isCreditRecoveryReason,
  isOwnKeyRecoveryReason,
} from '@/service/orchestration/creditRecovery';
import {
  activeUsageIncident,
  contactSupport,
  isUsageToastOpen,
  liveUsageNoticeCopy,
  refreshUsage,
  useUsageNoticeStore,
} from '@/store/usageNoticeStore';
import { useTranslation } from 'react-i18next';

/**
 * The same recovery actions remain available in existing and new Sessions.
 * While the toast announces the incident, the composer stays quiet so the
 * user sees one notice; dismissing the toast leaves this one in place.
 */
export function useUsageIncidentBanner(
  modelType: string
): UsageLimitBannerProps | null {
  const { t } = useTranslation();
  const usage = useUsageNoticeStore();
  const incident = activeUsageIncident(usage);
  if (modelType !== 'cloud' || !incident || isUsageToastOpen(usage))
    return null;
  const serviceUnavailable = incident.reason === 'service';
  const { message, description } = liveUsageNoticeCopy(incident.reason, usage);
  return {
    message,
    description,
    actionLabel: t(
      serviceUnavailable
        ? 'chat.notice-contact-support'
        : usage.refreshing
          ? 'chat.notice-refreshing'
          : 'chat.notice-refresh'
    ),
    severity: 'danger',
    refreshing: usage.refreshing,
    refreshError: usage.refreshError ? t(usage.refreshError) : undefined,
    onAction: serviceUnavailable ? contactSupport : () => void refreshUsage(),
    onRefresh: serviceUnavailable ? () => void refreshUsage() : undefined,
    creditRecovery: isOwnKeyRecoveryReason(incident.reason),
    upgrade: isCreditRecoveryReason(incident.reason),
  };
}
