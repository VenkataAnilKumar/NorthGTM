// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useAuthStore } from '@/store/authStore';
import { useProjectStore } from '@/store/projectStore';
import {
  refreshUsage,
  setUsageAccount,
  setUsageModelType,
} from '@/store/usageNoticeStore';
import { useEffect } from 'react';

export function useUsageNotices() {
  const account = useAuthStore((state) =>
    state.token && state.user_id != null ? String(state.user_id) : null
  );
  const defaultModelType = useAuthStore((state) => state.modelType);
  const pinnedModelType = useProjectStore((state) =>
    state.activeProjectId
      ? state.projects[state.activeProjectId]?.metadata?.modelSelection
          ?.modelType
      : undefined
  );
  const modelType = pinnedModelType ?? defaultModelType;
  useEffect(() => {
    setUsageAccount(account);
    setUsageModelType(modelType);
    if (!account || modelType !== 'cloud') return;
    const refresh = () => {
      void refreshUsage();
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [account, modelType]);
}
