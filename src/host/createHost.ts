// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors
// Create host from environment. Single place that reads window.

import type { AppHost } from './types';

export function createHost(): AppHost {
  if (typeof window === 'undefined') {
    return { electronAPI: null, ipcRenderer: null };
  }
  return {
    electronAPI: window.electronAPI ?? null,
    ipcRenderer: window.ipcRenderer ?? null,
  };
}
