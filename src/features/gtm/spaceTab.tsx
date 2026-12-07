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
