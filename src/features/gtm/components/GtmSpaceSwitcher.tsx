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

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { DsIcon } from '@/components/ui/ds-icon';
import { runAfterWorkspaceConfigurationSave } from '@/lib/workspaceConfigurationNavigationGuard';
import { isLegacySpace } from '@/service/orchestration/spaceLabel';
import {
  isUnconfiguredPlaceholderSpace,
  useSpaceStore,
  type Space,
} from '@/store/spaceStore';
import { ChevronsUpDown } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/react/shallow';

/** Spaces GTM work can belong to: active ones the user has set up. */
export function useGtmSpaces(): Space[] {
  const { spaces, projectsBySpaceId } = useSpaceStore(
    useShallow((state) => ({
      spaces: state.spaces,
      projectsBySpaceId: state.projectsBySpaceId,
    }))
  );
  return useMemo(
    () =>
      Object.values(spaces)
        .filter(
          (space) =>
            space.status === 'active' &&
            !isLegacySpace(space) &&
            !isUnconfiguredPlaceholderSpace(space, projectsBySpaceId)
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [spaces, projectsBySpaceId]
  );
}

/**
 * The current Space for GTM: the app's active Space when GTM can use it,
 * otherwise the first Space it can (so GTM work is never left unscoped while
 * a usable Space exists). Null when no Space is set up yet; GTM then shows
 * every run.
 */
export function useGtmSpace(): Space | null {
  const activeSpaceId = useSpaceStore((state) => state.activeSpaceId);
  const spaces = useGtmSpaces();
  return (
    spaces.find((space) => space.id === activeSpaceId) ?? spaces[0] ?? null
  );
}

/** The Space switcher at the top of the GTM sidebar. */
export default function GtmSpaceSwitcher() {
  const { t } = useTranslation();
  const spaces = useGtmSpaces();
  const current = useGtmSpace();
  const setActiveSpace = useSpaceStore((state) => state.setActiveSpace);
  if (spaces.length === 0) return null;
  const name =
    current?.name.trim() ||
    (current ? t('layout.spaces-untitled') : t('layout.gtm-space-choose'));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="md"
          className="w-full justify-between"
          aria-label={t('layout.gtm-space-switcher', { space: name })}
          title={name}
        >
          <span className="min-w-0 truncate">{name}</span>
          <DsIcon icon={ChevronsUpDown} aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-60">
        <DropdownMenuLabel>{t('layout.gtm-space-switch')}</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={current?.id ?? ''}
          onValueChange={(spaceId) => {
            if (spaceId === current?.id) return;
            // Unsaved Space GTM settings ask first, as leaving the section
            // does: switching shows another Space's settings in their place.
            void runAfterWorkspaceConfigurationSave(() =>
              setActiveSpace(spaceId)
            );
          }}
        >
          {spaces.map((space) => (
            <DropdownMenuRadioItem key={space.id} value={space.id}>
              <span className="min-w-0 truncate" title={space.name}>
                {space.name.trim() || t('layout.spaces-untitled')}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
