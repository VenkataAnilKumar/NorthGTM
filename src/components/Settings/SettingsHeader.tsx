// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import ContentHeader, {
  useFocusContentHeading,
} from '@/components/Layout/ContentHeader';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { cn } from '@/lib/utils';
import type { SettingsSectionId } from '@/store/settingsStore';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSettingsHeader } from './SettingsHeaderContext';
import { getSettingsNavigationItem } from './settingsNavigation';

interface SettingsHeaderProps {
  activeSection: SettingsSectionId;
}

/**
 * Settings content-pane header. Same 40px row as the other pages; sections
 * still push their own title/back/actions through `SettingsHeaderContext`.
 */
export default function SettingsHeader({ activeSection }: SettingsHeaderProps) {
  const { t } = useTranslation();
  const { headerOverride, setHeaderActionsElement } = useSettingsHeader();
  const headingRef = useFocusContentHeading(activeSection);
  const item = getSettingsNavigationItem(activeSection);
  const title =
    headerOverride?.title ??
    t(item.labelKey, { defaultValue: item.defaultLabel });
  const backLabel = t('layout.back', { defaultValue: 'Back' });

  return (
    <ContentHeader persistent>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {headerOverride?.onBack ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              buttonContent="icon-only"
              className="shrink-0"
              aria-label={backLabel}
              onClick={headerOverride.onBack}
            >
              <DsIcon icon={ArrowLeft} aria-hidden />
            </Button>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="max-w-52 shrink-0 truncate font-serif !text-ds-text-title font-normal text-ds-ink-default-default outline-none"
            >
              {title}
            </h1>
          </>
        ) : (
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={
              headerOverride?.hideTitle
                ? 'sr-only outline-none'
                : 'min-w-0 shrink-0 truncate px-1 font-serif !text-ds-text-title font-normal text-ds-ink-default-default outline-none'
            }
          >
            {title}
          </h1>
        )}

        <div
          ref={setHeaderActionsElement}
          className={cn(
            'flex min-w-0 items-center gap-2 empty:hidden',
            headerOverride?.hideTitle ? 'flex-1' : 'ml-auto'
          )}
        />
      </div>
    </ContentHeader>
  );
}
