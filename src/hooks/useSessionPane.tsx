// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { retainSessionPane } from '@/lib/sessionPaneLifetime';
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  type ReactNode,
} from 'react';

interface SessionPaneScope {
  projectId: string | null;
  previewScopeId: string | null;
  overlaySlotId: string;
}

const SessionPaneContext = createContext<SessionPaneScope | undefined>(
  undefined
);

/** Explicit pane identity. An absent provider preserves single-Session callers. */
export function SessionPaneProvider({
  projectId,
  previewScopeId = projectId,
  retain = true,
  children,
}: {
  projectId: string | null;
  previewScopeId?: string | null;
  /**
   * Keep the runtime alive while mounted. A pane that follows the active
   * Session must not retain: its old id is still held when the next
   * `setActiveProject` evicts, which would always spare the outgoing Session.
   */
  retain?: boolean;
  children: ReactNode;
}) {
  const overlaySlotId = useId();
  useLayoutEffect(
    () => (retain && projectId ? retainSessionPane(projectId) : undefined),
    [retain, projectId]
  );
  return (
    <SessionPaneContext.Provider
      value={{ projectId, previewScopeId, overlaySlotId }}
    >
      {children}
    </SessionPaneContext.Provider>
  );
}

export function useSessionPane() {
  return useContext(SessionPaneContext);
}
