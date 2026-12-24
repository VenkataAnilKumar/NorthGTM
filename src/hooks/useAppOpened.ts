// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useHost } from '@/host';
import { proxyFetchTriggers } from '@/service/triggerApi';
import { useStartupStore } from '@/store/startupStore';
import { TriggerType } from '@/types';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

/** What the app does once the person is signed in and sees its pages. */
export function useAppOpened() {
  const { t } = useTranslation();
  const electronAPI = useHost()?.electronAPI;
  const portChange = useStartupStore((state) => state.status?.portChange);
  const from = portChange?.from;
  const to = portChange?.to;

  // The backup taken before an update isn't needed after this.
  useEffect(() => {
    void electronAPI?.startupHomeOpened();
  }, [electronAPI]);

  useEffect(() => {
    if (from === undefined || to === undefined) return;
    let stopped = false;
    proxyFetchTriggers(TriggerType.Webhook, undefined, 1, 1).then(
      ({ total }) => {
        if (stopped || !total) return;
        toast.warning(t('layout.startup-port-changed', { from, to }), {
          id: 'server-port-changed',
          duration: Infinity,
          closeButton: true,
        });
      },
      () => undefined
    );
    return () => {
      stopped = true;
    };
  }, [from, to, t]);
}
