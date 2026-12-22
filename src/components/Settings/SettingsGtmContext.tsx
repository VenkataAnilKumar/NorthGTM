// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { createContext, useContext, type ReactNode } from 'react';

/**
 * The GTM parts of Settings. The GTM feature renders them; the Settings
 * page passes them in, so Settings itself never imports the feature.
 */
export interface SettingsGtmSections {
  /** Settings > GTM > Space GTM settings. */
  spaceSettings: () => ReactNode;
  /** Settings > GTM > Usage. */
  usage: () => ReactNode;
  /** Settings > GTM > MCP server. */
  mcp: () => ReactNode;
  /** The GTM defaults for new Spaces, in Settings > General. */
  spaceDefaults: () => ReactNode;
}

const SettingsGtmContext = createContext<SettingsGtmSections | null>(null);

export const SettingsGtmProvider = SettingsGtmContext.Provider;

/** Null where GTM is unavailable (the web build has no local Brain). */
export function useSettingsGtmSections(): SettingsGtmSections | null {
  return useContext(SettingsGtmContext);
}
