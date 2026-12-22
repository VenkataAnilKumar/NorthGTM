// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import type { SettingsGtmSections } from '@/components/Settings/SettingsGtmContext';
import { lazy } from 'react';

const GtmSettingsSpace = lazy(() => import('./components/GtmSettingsSpace'));
const GtmUsage = lazy(() => import('./components/GtmUsage'));
const GtmMcpSettings = lazy(() => import('./components/GtmMcpSettings'));
const GtmSpaceDefaultsSettings = lazy(
  () => import('./components/GtmSpaceDefaultsSettings')
);

const SECTIONS: SettingsGtmSections = {
  spaceSettings: () => <GtmSettingsSpace />,
  usage: () => <GtmUsage />,
  mcp: () => <GtmMcpSettings />,
  spaceDefaults: () => <GtmSpaceDefaultsSettings />,
};

/**
 * The GTM sections of Settings. Desktop app only: the web build has no
 * local Brain to keep GTM settings or count usage, so it gets none.
 */
export function gtmSettingsSections(): SettingsGtmSections | null {
  return isDesktop() ? SECTIONS : null;
}
