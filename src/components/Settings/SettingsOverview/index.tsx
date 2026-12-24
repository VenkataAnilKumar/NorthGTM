// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import logoBlack from '@/assets/logo/logo_black.png';
import logoWhite from '@/assets/logo/logo_white.png';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { UpdateControl } from '@/components/Update/UpdateControl';
import useAppVersion from '@/hooks/use-app-version';
import { useHost } from '@/host';
import { SITE_URL } from '@/lib';
import { NORTHGTM_GITHUB_REPOSITORY_URL } from '@/lib/projectLinks';
import { installedServerUrl } from '@/lib/serverUrl';
import { useAuthStore } from '@/store/authStore';
import { ExternalLink, TagIcon } from 'lucide-react';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import Appearance from '../Appearance';
import General from '../General';
import Privacy from '../Privacy';
import { useSettingsGtmSections } from '../SettingsGtmContext';
import { SettingsRow, SettingsRowGroup } from '../SettingsRowGroup';
import SettingsSectionPage from '../SettingsSectionPage';

export function AboutSettings() {
  const { t } = useTranslation();
  const appearance = useAuthStore((state) => state.appearance);
  const logoSrc = appearance === 'dark' ? logoWhite : logoBlack;
  const host = useHost();
  const version = useAppVersion();
  const versionButton = (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() =>
        window.open(
          NORTHGTM_GITHUB_REPOSITORY_URL,
          '_blank',
          'noopener,noreferrer'
        )
      }
      aria-label={t('setting.version', { defaultValue: 'Version' })}
      title={version}
    >
      <DsIcon
        icon={TagIcon}
        className="text-ds-text-success-default-default"
        aria-hidden
      />
      {version || t('setting.version', { defaultValue: 'Version' })}
    </Button>
  );

  return (
    <SettingsSectionPage>
      <SettingsRowGroup>
        <SettingsRow
          title="NorthGTM"
          description={t('setting.official-website', {
            defaultValue: 'Official NorthGTM website.',
          })}
          action={
            <button
              type="button"
              onClick={() =>
                window.open(SITE_URL, '_blank', 'noopener,noreferrer')
              }
              className="flex cursor-pointer items-center gap-3 bg-transparent transition-opacity duration-200 hover:opacity-60"
            >
              <img src={logoSrc} alt="NorthGTM" className="h-7 w-auto" />
              <DsIcon icon={ExternalLink} aria-hidden />
            </button>
          }
        />
        <SettingsRow
          title={t('setting.version', { defaultValue: 'Version' })}
          description={t('setting.version-description', {
            defaultValue: 'Current version and available updates.',
          })}
          action={<UpdateControl fallback={versionButton} />}
        />
        {installedServerUrl() ? (
          <SettingsRow
            title={t('setting.open-source-licenses')}
            description={t('setting.open-source-licenses-description')}
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={t('setting.open-source-licenses-open')}
                onClick={() => void host?.electronAPI?.openLicenses()}
              >
                {t('setting.open')}
              </Button>
            }
          />
        ) : null}
      </SettingsRowGroup>
    </SettingsSectionPage>
  );
}

export default function SettingsOverview() {
  const gtm = useSettingsGtmSections();
  return (
    <div className="flex w-full flex-col gap-4 py-4 [&>section]:py-0">
      <General />
      {gtm ? <Suspense fallback={null}>{gtm.spaceDefaults()}</Suspense> : null}
      <Appearance />
      <Privacy />
      <AboutSettings />
    </div>
  );
}
