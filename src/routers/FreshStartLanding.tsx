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
import { useEffect } from 'react';
import { Navigate, Outlet, useLocation, type Location } from 'react-router-dom';

/** GTM Home in the desktop app. */
export const GTM_HOME_PATH = '/gtm?view=home';
/** The web build has no GTM, so it starts on the Home page. */
export const WEB_HOME_PATH = '/home';

/**
 * Set in this window's session storage once the app has shown a page, so a
 * reload (for example after a renderer crash) stays where the user was.
 */
export const FRESH_START_DONE_KEY = 'northgtm-fresh-start-done';

function freshStartDone(): boolean {
  try {
    return window.sessionStorage.getItem(FRESH_START_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function markFreshStartDone() {
  try {
    window.sessionStorage.setItem(FRESH_START_DONE_KEY, '1');
  } catch {
    // Without storage, a reload lands on Home again; nothing else breaks.
  }
}

/**
 * Where a fresh start goes instead of the Session surface, or null to stay.
 *
 * Only the window's first location is a fresh start: the router gives it the
 * key `default`, and every later navigation, including a move back to `/`
 * from Sessions, gets its own key. A first location that carries a search
 * (a share link, a Session to open) is kept as it is, and so is a reload of
 * a window that already showed a page.
 */
export function freshStartTarget(
  location: Pick<Location, 'pathname' | 'search' | 'key'>,
  desktop: boolean,
  done = freshStartDone()
): string | null {
  if (done || location.key !== 'default') return null;
  if (location.pathname !== '/' || location.search) return null;
  return homeLandingPath(desktop);
}

/** Home for this build. */
export function homeLandingPath(desktop = isDesktop()): string {
  return desktop ? GTM_HOME_PATH : WEB_HOME_PATH;
}

/** Opens the app on Home; every other route renders as before. */
export default function FreshStartLanding() {
  const location = useLocation();
  const target = freshStartTarget(location, isDesktop());
  // Marked once a page is on screen, never during render.
  useEffect(() => {
    if (!target) markFreshStartDone();
  }, [target]);
  return target ? <Navigate to={target} replace /> : <Outlet />;
}
