// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { runAfterWorkspaceConfigurationSave } from '@/lib/workspaceConfigurationNavigationGuard';
import {
  isSettingsRoutePath,
  shellBackState,
} from '@/service/orchestration/shellRoutes';
import { useSpaceStore } from '@/store/spaceStore';
import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

/**
 * Opens a GTM address from a notice, switching to the notice's Space first:
 * GTM shows the current Space.
 */
export function useOpenInSpace() {
  const navigate = useNavigate();
  const location = useLocation();
  // Read when a notice is clicked, which may be long after it was shown.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  return useCallback(
    (spaceId: string | null, target: string) => {
      void runAfterWorkspaceConfigurationSave(() => {
        const spaces = useSpaceStore.getState();
        if (
          spaceId &&
          spaceId !== spaces.activeSpaceId &&
          spaces.spaces[spaceId]
        ) {
          spaces.setActiveSpace(spaceId);
        }
        const { pathname, search, state } = locationRef.current;
        navigate(target, {
          // As the Agents sidebar's GTM entry: remember where GTM was opened
          // from, keeping the shell's own origin when already in it.
          state: isSettingsRoutePath(pathname)
            ? state
            : shellBackState(`${pathname}${search}`),
        });
      });
    },
    [navigate]
  );
}
