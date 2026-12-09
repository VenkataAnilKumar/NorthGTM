// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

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
