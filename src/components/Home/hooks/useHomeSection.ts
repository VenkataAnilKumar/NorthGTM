// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useCallback } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

export const HOME_SECTIONS = ['spaces'] as const;

export type HomeSection = (typeof HOME_SECTIONS)[number];

export function isHomeSection(value: string | null): value is HomeSection {
  return value !== null && HOME_SECTIONS.includes(value as HomeSection);
}

/**
 * The URL is the source of truth for the active home section, so the sidebar
 * rail and the content pane stay in sync without mirrored state.
 */
export function useHomeSection(): {
  section: HomeSection;
  setSection: (section: string) => void;
} {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const sectionFromUrl = searchParams.get('section');
  const section: HomeSection = isHomeSection(sectionFromUrl)
    ? sectionFromUrl
    : 'spaces';

  const setSection = useCallback(
    (next: string) => {
      if (!isHomeSection(next)) return;
      navigate(`?section=${next}`, {
        replace: true,
        state: location.state,
      });
    },
    [location.state, navigate]
  );

  return { section, setSection };
}
