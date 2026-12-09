// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { usePageTabStore } from '@/store/pageTabStore';
import type { TerminalProcess } from '@/store/terminalProcessStore';

/** Both Summary and timeline references use the same Session-scoped opener. */
export function openTerminalProcessPreview(
  process: TerminalProcess,
  outputOnly = false
) {
  const store = usePageTabStore.getState();
  if (process.url && !outputOnly && process.status === 'running')
    store.openBrowserPreview(process.url, process.project_id);
  else
    store.openAgentTerminalPreview(
      `process:${process.id}`,
      process.label,
      undefined,
      process.project_id
    );
}
