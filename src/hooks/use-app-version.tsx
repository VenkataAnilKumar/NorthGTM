// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useHost } from '@/host';
import { useEffect, useState } from 'react';

export default function useAppVersion() {
  const [version, setVersion] = useState('');
  const host = useHost();
  const ipcRenderer = host?.ipcRenderer;

  useEffect(() => {
    ipcRenderer
      ?.invoke('get-app-version')
      .then((v: string) => setVersion(v))
      .catch(() => setVersion('Unknown'));
  }, [ipcRenderer]);

  return version;
}
