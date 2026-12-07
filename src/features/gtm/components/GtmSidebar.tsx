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

import {
  NavTab,
  SidebarBackHeader,
  SidebarNavGroup,
  SidebarScrollArea,
  SidebarSection,
  SidebarShell,
} from '@/components/Layout/AppSidebar';
import { DsIcon } from '@/components/ui/ds-icon';
import { Building2, ClipboardCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import GtmSpaceSwitcher from './GtmSpaceSwitcher';

export type GtmView = 'accounts' | 'review';

interface GtmSidebarProps {
  view: GtmView;
  onViewChange: (view: GtmView) => void;
  onBack: () => void;
}

/** GTM sidebar: the current Space, and the Accounts and Review views. */
export default function GtmSidebar({
  view,
  onViewChange,
  onBack,
}: GtmSidebarProps) {
  const { t } = useTranslation();
  const items: { id: GtmView; label: string; icon: typeof Building2 }[] = [
    { id: 'accounts', label: t('layout.gtm-accounts'), icon: Building2 },
    { id: 'review', label: t('layout.gtm-review'), icon: ClipboardCheck },
  ];
  return (
    <SidebarShell ariaLabel={t('layout.gtm-title')} className="pt-0">
      <SidebarBackHeader onBack={onBack} />
      <SidebarSection className="px-ds-8 pt-ds-4">
        <GtmSpaceSwitcher />
      </SidebarSection>
      <SidebarSection grow="fill">
        <SidebarScrollArea
          role="navigation"
          ariaLabel={t('layout.gtm-title')}
          className="pt-ds-4"
        >
          <SidebarNavGroup>
            {items.map((item) => (
              <NavTab
                key={item.id}
                active={view === item.id}
                onClick={() => onViewChange(item.id)}
                leading={<DsIcon icon={item.icon} />}
                label={item.label}
                ariaLabel={item.label}
                ariaCurrentPage={view === item.id}
              />
            ))}
          </SidebarNavGroup>
        </SidebarScrollArea>
      </SidebarSection>
    </SidebarShell>
  );
}
