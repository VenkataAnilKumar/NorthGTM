// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { OnboardingSteps } from '@/components/InstallStep/OnboardingSteps';
import { AppRail, shouldShowAppRail } from '@/components/Layout/AppRail';
import { Scene } from '@/components/Scene';
import TopBar from '@/components/TopBar';
import { useAppOpened } from '@/hooks/useAppOpened';
import { useDesktopUpdater } from '@/hooks/useDesktopUpdater';
import { useHost } from '@/host';
import { selectProjectWorkspaceRoot } from '@/lib/projectWorkspaceRoot';
import { runAfterWorkspaceConfigurationSave } from '@/lib/workspaceConfigurationNavigationGuard';
import {
  isSettingsPagePath,
  isSettingsRoutePath,
  shellBackState,
} from '@/service/orchestration/shellRoutes';
import { useAuthStore } from '@/store/authStore';
import { useProjectRuntimeStore } from '@/store/projectRuntimeStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useSpaceStore } from '@/store/spaceStore';
import { useEffect } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';

/**
 * Settings used to be a modal, and `openSettings(section)` is still the
 * call every feature uses to jump into a section. Settings is now a page in
 * the app shell, so translate that request into a route change and clear the
 * flag; `activeSection` stays in the store and drives the page.
 */
export function SettingsRouteBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const isOpen = useSettingsStore((state) => state.isOpen);
  const activeSection = useSettingsStore((state) => state.activeSection);
  const modelProvider = useSettingsStore((state) => state.modelProvider);
  const finishSettingsNavigation = useSettingsStore(
    (state) => state.finishSettingsNavigation
  );
  const closeSettings = useSettingsStore((state) => state.closeSettings);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const routeRequest = runAfterWorkspaceConfigurationSave(() => {
      const searchParams = new URLSearchParams({ tab: activeSection });
      if (activeSection === 'models' && modelProvider) {
        searchParams.set('provider', modelProvider);
      }
      const search = `?${searchParams.toString()}`;
      const destination = `/settings${search}`;
      finishSettingsNavigation();
      if (isSettingsPagePath(location.pathname)) {
        if (location.search !== search) {
          navigate(destination, {
            replace: true,
            state: location.state,
          });
        }
        return;
      }
      // Record the origin so the route layout can retain Workspace state while
      // Settings is open. Coming from Home, keep Home's own origin instead.
      navigate(destination, {
        state: isSettingsRoutePath(location.pathname)
          ? location.state
          : shellBackState(`${location.pathname}${location.search}`),
      });
    });
    void routeRequest.then((completed) => {
      // A rejected guarded save keeps the user on the editor. Clear this
      // consumed request so invoking Settings again produces a fresh edge and
      // retries the guard instead of leaving `isOpen` permanently sticky.
      if (!completed && !cancelled) closeSettings();
    });

    return () => {
      cancelled = true;
    };
  }, [
    finishSettingsNavigation,
    closeSettings,
    activeSection,
    modelProvider,
    isOpen,
    location.pathname,
    location.search,
    location.state,
    navigate,
  ]);

  return null;
}

const Layout = () => {
  const host = useHost();
  const location = useLocation();
  const activeProjectId = useProjectRuntimeStore(
    (state) => state.activeProjectId
  );
  const activeProjectSpaceId = useProjectRuntimeStore((state) =>
    state.activeProjectId
      ? state.projects[state.activeProjectId]?.spaceId
      : null
  );
  const {
    isFirstLaunch,
    onboardingCompleted,
    setOnboardingCompleted,
    setIsFirstLaunch,
  } = useAuthStore();
  const activeWorkspaceRoot = useSpaceStore((state) =>
    selectProjectWorkspaceRoot(state, activeProjectId, activeProjectSpaceId)
  );

  useDesktopUpdater();
  useAppOpened();

  useEffect(() => {
    if (!host?.ipcRenderer?.invoke) return;
    void host.ipcRenderer
      .invoke(
        'set-local-file-preview-roots',
        activeWorkspaceRoot ? [activeWorkspaceRoot] : []
      )
      .catch((error: unknown) => {
        console.warn(
          '[Layout] Failed to register the active workspace preview root:',
          error
        );
      });
  }, [activeWorkspaceRoot, host]);

  const showOnboarding = isFirstLaunch && !onboardingCompleted;
  const showTopBar =
    location.pathname === '/' || isSettingsRoutePath(location.pathname);
  const showRail =
    showTopBar && shouldShowAppRail(location.pathname, showOnboarding);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-ds-neutral-strong-default">
      <Scene />
      <div
        className={
          showOnboarding ? 'pointer-events-none select-none' : undefined
        }
      >
        {showTopBar ? <TopBar searchEnabled={!showOnboarding} /> : null}
      </div>
      <SettingsRouteBridge />
      <div className="relative flex h-full min-h-0 flex-1 flex-row overflow-hidden">
        {/* Rendered once here, so it doesn't remount as pages change. */}
        {showRail ? <AppRail /> : null}
        <div className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden">
          {showOnboarding ? (
            <div className="absolute inset-0 px-1 pt-10 pb-1">
              <div className="h-full overflow-hidden rounded-ds-panel bg-ds-neutral-default-default p-1">
                <OnboardingSteps
                  onComplete={() => {
                    setOnboardingCompleted(true);
                    setIsFirstLaunch(false);
                  }}
                />
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </div>
      </div>
    </div>
  );
};

export default Layout;
