// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { DsIcon } from '@/components/ui/ds-icon';
import { Puzzle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SettingsSection from '../SettingsSection';
import SettingsSectionPage from '../SettingsSectionPage';

export default function Extension() {
  const { t } = useTranslation();

  return (
    <SettingsSectionPage>
      <SettingsSection
        title={t('layout.coming-soon')}
        boxClassName="min-h-[200px] items-center justify-center py-16"
      >
        <DsIcon
          icon={Puzzle}
          recipe="illustration"
          illustrationSize={48}
          className="mb-4 text-ds-ink-muted-default opacity-50"
        />
        <div className="text-center text-ds-text-base font-bold text-ds-ink-muted-default">
          {t('layout.coming-soon')}
        </div>
        <span className="mt-2 block text-center text-ds-text-base text-ds-ink-muted-default">
          {t('layout.browser-plugins-description')}
        </span>
      </SettingsSection>
    </SettingsSectionPage>
  );
}
