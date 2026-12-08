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

import { isDesktop } from '@/client/platform';
import type {
  GlobalSearchSource,
  GlobalSearchSourceProps,
} from '@/components/GlobalSearch/globalSearchStore';
import { getActiveSpaceTriggerLabel } from '@/service/orchestration/spaceLabel';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { listReviewItems, listRuns, type GtmScope } from './api';
import { useGtmSpace } from './components/GtmSpaceSwitcher';
import { gtmSearchItems } from './searchItems';

const SEARCH_RUN_LIMIT = 200;

/**
 * Loads the current GTM Space's accounts, claims and drafts while search is
 * open. Scoped like the GTM page: the Space's own work, or every run while
 * no Space is set up. A failed load leaves GTM rows out of search.
 */
function GtmSearchLoader({ onItems }: GlobalSearchSourceProps) {
  const { t } = useTranslation();
  const space = useGtmSpace();
  const spaceId = space?.id ?? null;
  const spaceName = space ? getActiveSpaceTriggerLabel(space.name, t) : '';

  useEffect(() => {
    let cancelled = false;
    // Another Space's rows must not stand in while these load.
    onItems([]);
    const scope: GtmScope | undefined = spaceId
      ? { spaceId, includeNoSpace: false }
      : undefined;
    Promise.all([
      listRuns(SEARCH_RUN_LIMIT, scope),
      listReviewItems(undefined, scope),
    ])
      .then(([runs, reviewItems]) => {
        if (!cancelled) {
          onItems(gtmSearchItems(runs, reviewItems, spaceName || undefined));
        }
      })
      .catch((error: unknown) => {
        console.warn('[GlobalSearch] Failed to load GTM work:', error);
      });
    return () => {
      cancelled = true;
    };
  }, [onItems, spaceId, spaceName]);

  return null;
}

/** GTM accounts, claims and drafts in global search; desktop app only. */
export const gtmGlobalSearchSource: GlobalSearchSource = {
  id: 'gtm',
  types: ['accounts', 'claims', 'drafts'],
  // The web build has no local Brain to answer `/gtm`.
  available: isDesktop,
  Loader: GtmSearchLoader,
};
