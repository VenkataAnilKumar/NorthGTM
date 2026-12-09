// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { lazy, type ReactNode } from 'react';

const GtmSpaceSettings = lazy(() => import('./components/GtmSpaceSettings'));

function renderGtmSpaceTab(spaceId: string): ReactNode {
  return <GtmSpaceSettings key={spaceId} spaceId={spaceId} />;
}

/**
 * The Space page's GTM tab, for the pages that show a Space. Desktop app
 * only: the web build has no local Brain to keep GTM settings, so it gets
 * no GTM tab. The Space page's own Suspense boundary covers the lazy load.
 */
export function gtmSpaceTabRenderer():
  ((spaceId: string) => ReactNode) | undefined {
  return isDesktop() ? renderGtmSpaceTab : undefined;
}
