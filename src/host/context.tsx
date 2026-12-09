// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors
// Host context: inject desktop or web capabilities. Components use useHost(),
// never direct global Electron APIs.

import React, { createContext, useContext, useMemo } from 'react';
import type { AppHost } from './types';

const HostContext = createContext<AppHost | null>(null);

export function HostProvider({
  host,
  children,
}: {
  host: AppHost;
  children: React.ReactNode;
}) {
  const value = useMemo(() => host, [host]);
  return <HostContext.Provider value={value}>{children}</HostContext.Provider>;
}

export function useHost(): AppHost | null {
  return useContext(HostContext);
}
