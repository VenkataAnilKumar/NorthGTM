// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import type {
  GlobalSearchSource,
  GlobalSearchSourceProps,
} from '@/components/GlobalSearch/globalSearchStore';
import { GLOBAL_SEARCH_TYPE_LIMIT } from '@/components/GlobalSearch/searchModel';
import { getActiveSpaceTriggerLabel } from '@/service/orchestration/spaceLabel';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { searchGtm } from './api';
import { useGtmSpace } from './components/GtmSpaceSwitcher';
import { gtmSearchItems } from './searchItems';

/** Wait after the last key before asking the Brain. */
export const GTM_SEARCH_DELAY_MS = 250;

/**
 * Asks the Brain for the accounts, claims and drafts matching the typed
 * text: in the current Space, or in every Space while none is set up. The
 * previous rows stay while a request is open; a failed request leaves GTM
 * rows out.
 */
function GtmSearchLoader({ query, onItems }: GlobalSearchSourceProps) {
  const { t } = useTranslation();
  const space = useGtmSpace();
  const spaceId = space?.id ?? null;
  const spaceName = space ? getActiveSpaceTriggerLabel(space.name, t) : '';
  const needle = query.trim();

  // Another Space's rows must not stand in while these load.
  useEffect(() => {
    onItems([]);
  }, [onItems, spaceId]);

  useEffect(() => {
    if (!needle) {
      onItems([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchGtm(needle, spaceId, GLOBAL_SEARCH_TYPE_LIMIT)
        .then((results) => {
          if (!cancelled) {
            onItems(gtmSearchItems(results, spaceName || undefined));
          }
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          console.warn('[GlobalSearch] Failed to search GTM work:', error);
          onItems([]);
        });
    }, GTM_SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [needle, onItems, spaceId, spaceName]);

  return null;
}

/** GTM accounts, claims and drafts in global search; desktop app only. */
export const gtmGlobalSearchSource: GlobalSearchSource = {
  id: 'gtm',
  types: ['accounts', 'claims', 'drafts'],
  // The web build has no local Brain to answer `/gtm`.
  available: isDesktop,
  searchesItself: true,
  Loader: GtmSearchLoader,
};
