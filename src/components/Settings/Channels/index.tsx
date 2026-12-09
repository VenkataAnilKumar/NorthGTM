// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { MessageSquare } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SettingsSection from '../SettingsSection';
import SettingsSectionPage from '../SettingsSectionPage';

export default function Channels() {
  const { t } = useTranslation();

  return (
    <SettingsSectionPage>
      <SettingsSection
        title={t('layout.coming-soon')}
        boxClassName="items-center justify-between"
      >
        <div className="flex h-16 w-16 items-center justify-center">
          <DsIcon
            icon={MessageSquare}
            recipe="illustration"
            illustrationSize={32}
            className="text-ds-ink-muted-default"
          />
        </div>
        <span className="mb-2 block text-ds-text-body-large font-bold text-ds-ink-default-default">
          {t('layout.coming-soon')}
        </span>
        <span className="block text-center text-ds-text-base text-ds-ink-muted-default">
          {t('layout.channels-overview-coming-soon-description')}
        </span>
      </SettingsSection>
    </SettingsSectionPage>
  );
}
