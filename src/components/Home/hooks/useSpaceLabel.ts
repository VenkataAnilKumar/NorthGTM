// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useSpaceStore } from '@/store/spaceStore';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export function useSpaceLabel(spaceId?: string | null) {
  const { t } = useTranslation();
  const spacesById = useSpaceStore((state) => state.spaces);

  return useMemo(() => {
    if (!spaceId) {
      return t('layout.spaces-untitled');
    }
    const space = spacesById[spaceId];
    return space?.name?.trim() || t('layout.spaces-untitled');
  }, [spaceId, spacesById, t]);
}
