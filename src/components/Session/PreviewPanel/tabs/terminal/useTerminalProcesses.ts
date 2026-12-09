// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import {
  subscribeTerminalProcesses,
  useTerminalProcessStore,
  type TerminalProcess,
} from '@/store/terminalProcessStore';
import { useEffect } from 'react';
const EMPTY: TerminalProcess[] = [];
export function useTerminalProcesses(projectId: string | null) {
  const processes = useTerminalProcessStore((state) =>
    projectId ? (state.projects[projectId] ?? EMPTY) : EMPTY
  );
  useEffect(
    () => (projectId ? subscribeTerminalProcesses(projectId) : undefined),
    [projectId]
  );
  return processes;
}
