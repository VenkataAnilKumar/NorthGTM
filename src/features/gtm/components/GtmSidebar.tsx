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
  SidebarNavGroup,
  SidebarScrollArea,
  SidebarSection,
  SidebarSeparator,
  SidebarShell,
} from '@/components/Layout/AppSidebar';
import { DsIcon } from '@/components/ui/ds-icon';
import { Tag } from '@/components/ui/tag';
import {
  Bot,
  Building2,
  ClipboardCheck,
  House,
  type LucideIcon,
} from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import GtmSpaceSwitcher from './GtmSpaceSwitcher';

export type GtmView = 'home' | 'accounts' | 'review';

export const GTM_VIEWS: readonly GtmView[] = ['home', 'accounts', 'review'];

/** `view` from the URL; a missing or unknown value opens Home. */
export function parseGtmView(value: string | null): GtmView {
  return GTM_VIEWS.includes(value as GtmView) ? (value as GtmView) : 'home';
}

interface GtmSidebarProps {
  view: GtmView;
  onViewChange: (view: GtmView) => void;
  /** Drafts waiting for a decision; null until the queue has loaded. */
  pendingReviewCount: number | null;
  /** The Session surface, labelled Agents. */
  onOpenSessions: () => void;
}

/**
 * GTM sidebar: the current Space, Home, Accounts and Review, then Agents,
 * which opens the Session surface.
 */
export default function GtmSidebar({
  view,
  onViewChange,
  pendingReviewCount,
  onOpenSessions,
}: GtmSidebarProps) {
  const { t } = useTranslation();
  const countId = useId();
  const pending = pendingReviewCount ?? 0;
  const items: { id: GtmView; label: string; icon: LucideIcon }[] = [
    { id: 'home', label: t('layout.gtm-home'), icon: House },
    { id: 'accounts', label: t('layout.gtm-accounts'), icon: Building2 },
    { id: 'review', label: t('layout.gtm-review'), icon: ClipboardCheck },
  ];
  const agentsLabel = t('layout.agents');

  return (
    <SidebarShell ariaLabel={t('layout.gtm-title')}>
      <SidebarSection className="px-ds-8">
        <GtmSpaceSwitcher />
      </SidebarSection>
      <SidebarSection grow="fill">
        <SidebarScrollArea
          role="navigation"
          ariaLabel={t('layout.gtm-title')}
          className="pt-ds-8"
        >
          <SidebarNavGroup>
            {items.map((item) => {
              const showCount = item.id === 'review' && pending > 0;
              return (
                <NavTab
                  key={item.id}
                  active={view === item.id}
                  onClick={() => onViewChange(item.id)}
                  leading={<DsIcon icon={item.icon} aria-hidden />}
                  label={item.label}
                  trailing={
                    showCount ? (
                      // The number is read through the description below.
                      <Tag
                        size="xs"
                        variant="primary"
                        emphasis="default"
                        tone="information"
                        text={String(pending)}
                        aria-hidden
                      />
                    ) : undefined
                  }
                  ariaLabel={item.label}
                  ariaDescribedBy={showCount ? countId : undefined}
                  ariaCurrentPage={view === item.id}
                />
              );
            })}
          </SidebarNavGroup>
          {pending > 0 ? (
            // Hidden: read only as the Review tab's description, not again
            // as loose text in the navigation.
            <span id={countId} hidden>
              {t('layout.gtm-review-pending-count', { count: pending })}
            </span>
          ) : null}
          <SidebarSeparator />
          <SidebarNavGroup>
            <NavTab
              active={false}
              onClick={onOpenSessions}
              leading={<DsIcon icon={Bot} aria-hidden />}
              label={agentsLabel}
              ariaLabel={agentsLabel}
            />
          </SidebarNavGroup>
        </SidebarScrollArea>
      </SidebarSection>
    </SidebarShell>
  );
}
