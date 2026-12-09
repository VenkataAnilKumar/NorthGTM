// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { reportUsageIncident } from '@/store/usageNoticeStore';

export function showCreditsToast() {
  reportUsageIncident({ reason: 'credits' });
}
