// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import type { SettingsScope, SettingsSectionId } from '@/store/settingsStore';
import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Bot,
  Brain,
  Building2,
  Cable,
  Cookie,
  Globe,
  Plug,
  Puzzle,
  Radio,
  Settings,
  Sparkles,
  WandSparkles,
} from 'lucide-react';

export interface SettingsNavigationItem {
  id: SettingsSectionId;
  labelKey: string;
  defaultLabel: string;
  icon: LucideIcon;
}

export interface SettingsNavigationGroup {
  scope: SettingsScope;
  /** Group heading; a group without one is just its rows. */
  label?: { key: string; defaultValue: string };
  items: SettingsNavigationItem[];
}

export const SETTINGS_NAVIGATION: SettingsNavigationGroup[] = [
  {
    scope: 'global',
    label: { key: 'layout.global-setting', defaultValue: 'Global Settings' },
    items: [
      {
        id: 'models',
        labelKey: 'setting.models',
        defaultLabel: 'Models',
        icon: Sparkles,
      },
      {
        id: 'sub-agents',
        labelKey: 'setting.agent-roles',
        defaultLabel: 'Agent roles',
        icon: Bot,
      },
      {
        id: 'skills',
        labelKey: 'agents.skills',
        defaultLabel: 'Skills',
        icon: WandSparkles,
      },
      {
        id: 'connectors',
        labelKey: 'layout.connectors',
        defaultLabel: 'Connectors',
        icon: Cable,
      },
      {
        id: 'channels',
        labelKey: 'layout.channels',
        defaultLabel: 'Channels',
        icon: Radio,
      },
      {
        id: 'memory',
        labelKey: 'agents.memory',
        defaultLabel: 'Memory',
        icon: Brain,
      },
    ],
  },
  {
    scope: 'gtm',
    label: { key: 'layout.gtm-settings-group', defaultValue: 'GTM' },
    items: [
      {
        id: 'gtm-space',
        labelKey: 'layout.gtm-settings-space',
        defaultLabel: 'Space GTM settings',
        icon: Building2,
      },
      {
        id: 'usage',
        labelKey: 'layout.gtm-settings-usage',
        defaultLabel: 'Usage',
        icon: BarChart3,
      },
      {
        id: 'gtm-mcp',
        labelKey: 'layout.gtm-settings-mcp',
        defaultLabel: 'MCP server',
        icon: Plug,
      },
    ],
  },
  {
    scope: 'device',
    label: { key: 'layout.device', defaultValue: 'Device' },
    items: [
      {
        id: 'browser-connections',
        labelKey: 'layout.browser',
        defaultLabel: 'Browser',
        icon: Globe,
      },
      {
        id: 'browser-plugins',
        labelKey: 'layout.browser-extension',
        defaultLabel: 'Extension',
        icon: Puzzle,
      },
      {
        id: 'cookies',
        labelKey: 'layout.browser-cookie',
        defaultLabel: 'Cookies',
        icon: Cookie,
      },
    ],
  },
  {
    scope: 'settings',
    items: [
      {
        id: 'settings',
        labelKey: 'layout.general',
        defaultLabel: 'General',
        icon: Settings,
      },
    ],
  },
];

export function getSettingsNavigationItem(section: SettingsSectionId) {
  for (const group of SETTINGS_NAVIGATION) {
    const item = group.items.find((candidate) => candidate.id === section);
    if (item) return item;
  }
  return SETTINGS_NAVIGATION[0].items[0];
}
