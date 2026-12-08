// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.
// ========= Copyright 2025-2026 @ NorthGTM.ai All Rights Reserved. =========

import { isDesktop } from '@/client/platform';
import type { SettingsGtmSections } from '@/components/Settings/SettingsGtmContext';
import { lazy } from 'react';

const GtmSettingsSpace = lazy(() => import('./components/GtmSettingsSpace'));
const GtmUsage = lazy(() => import('./components/GtmUsage'));
const GtmSpaceDefaultsSettings = lazy(
  () => import('./components/GtmSpaceDefaultsSettings')
);

const SECTIONS: SettingsGtmSections = {
  spaceSettings: () => <GtmSettingsSpace />,
  usage: () => <GtmUsage />,
  spaceDefaults: () => <GtmSpaceDefaultsSettings />,
};

/**
 * The GTM sections of Settings. Desktop app only: the web build has no
 * local Brain to keep GTM settings or count usage, so it gets none.
 */
export function gtmSettingsSections(): SettingsGtmSections | null {
  return isDesktop() ? SECTIONS : null;
}
