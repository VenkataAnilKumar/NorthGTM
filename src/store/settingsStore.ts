// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { create } from 'zustand';

export const SETTINGS_SECTIONS = [
  'models',
  'sub-agents',
  'connectors',
  'skills',
  'channels',
  'memory',
  'gtm-space',
  'usage',
  'gtm-mcp',
  'browser-connections',
  'browser-plugins',
  'cookies',
  'settings',
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number];
export type SettingsScope = 'global' | 'gtm' | 'device' | 'settings';

type SettingsOpenOptions = { modelProvider?: string };

interface SettingsState {
  isOpen: boolean;
  activeSection: SettingsSectionId;
  modelProvider: string | null;
  openSettings: (
    section?: SettingsSectionId,
    options?: SettingsOpenOptions
  ) => void;
  finishSettingsNavigation: () => void;
  closeSettings: () => void;
  setActiveSection: (section: SettingsSectionId) => void;
}

export const useSettingsStore = create<SettingsState>((set) => ({
  isOpen: false,
  activeSection: 'models',
  modelProvider: null,
  openSettings: (section, options) =>
    set((state) => ({
      isOpen: true,
      modelProvider:
        section === 'models' ? (options?.modelProvider ?? null) : null,
      activeSection: section ?? state.activeSection,
    })),
  // The route bridge copies modelProvider into the destination URL.
  finishSettingsNavigation: () => set({ isOpen: false, modelProvider: null }),
  closeSettings: () => set({ isOpen: false, modelProvider: null }),
  setActiveSection: (activeSection) => set({ activeSection }),
}));

/** Open settings from callbacks and non-React modules without route changes. */
export function openSettings(
  section?: SettingsSectionId,
  options?: SettingsOpenOptions
) {
  useSettingsStore.getState().openSettings(section, options);
}
