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

import { SettingsHeaderActions } from '@/components/Settings/SettingsHeaderContext';
import SettingsSectionPage from '@/components/Settings/SettingsSectionPage';
import { DsText } from '@/components/ui/ds-text';
import { useTranslation } from 'react-i18next';
import GtmSpaceSettings from './GtmSpaceSettings';
import GtmSpaceSwitcher, { useGtmSpace } from './GtmSpaceSwitcher';

/**
 * Settings > Space GTM settings: the Space GTM tab for the current GTM
 * Space, with the Space switcher in the header to edit another Space.
 */
export default function GtmSettingsSpace() {
  const { t } = useTranslation();
  const space = useGtmSpace();

  if (!space) {
    return (
      <SettingsSectionPage className="py-ds-24">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-settings-space-none')}
        </DsText>
      </SettingsSectionPage>
    );
  }

  return (
    <SettingsSectionPage className="py-ds-24">
      <SettingsHeaderActions>
        <div>
          <GtmSpaceSwitcher />
        </div>
      </SettingsHeaderActions>
      <GtmSpaceSettings key={space.id} spaceId={space.id} />
    </SettingsSectionPage>
  );
}
