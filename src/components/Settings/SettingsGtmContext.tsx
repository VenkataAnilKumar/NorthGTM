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
  /** The GTM defaults for new Spaces, in Settings > General. */
  spaceDefaults: () => ReactNode;
}

const SettingsGtmContext = createContext<SettingsGtmSections | null>(null);

export const SettingsGtmProvider = SettingsGtmContext.Provider;

/** Null where GTM is unavailable (the web build has no local Brain). */
export function useSettingsGtmSections(): SettingsGtmSections | null {
  return useContext(SettingsGtmContext);
}
