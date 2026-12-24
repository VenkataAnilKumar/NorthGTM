// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useHost } from '@/host';
import { UPDATE_EVENT_CHANNEL, type UpdateEvent } from '@/shared/update';
import { useDesktopUpdateStore } from '@/store/updateStore';
import { useEffect } from 'react';

/** Follows updates for as long as the app shell shows. */
export function useDesktopUpdater() {
  const ipc = useHost()?.ipcRenderer;

  useEffect(() => {
    if (!ipc) return;
    const onEvent = (_event: unknown, event: UpdateEvent) =>
      useDesktopUpdateStore.getState().receive(event);
    ipc.on(UPDATE_EVENT_CHANNEL, onEvent);
    void ipc.invoke('check-update');
    return () => {
      ipc.off(UPDATE_EVENT_CHANNEL, onEvent);
    };
  }, [ipc]);
}
