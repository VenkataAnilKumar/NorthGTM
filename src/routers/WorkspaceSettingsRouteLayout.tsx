// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { HomeSidebarHost } from '@/components/Home/HomeSidebarHost';
import GtmMcpRuntime from '@/features/gtm/components/GtmMcpRuntime';
import GtmRunNotifications from '@/features/gtm/components/GtmRunNotifications';
import GtmScheduleRunner from '@/features/gtm/components/GtmScheduleRunner';
import {
  isHomePagePath,
  isSettingsRoutePath,
  SHELL_BACK_STATE_KEY,
} from '@/service/orchestration/shellRoutes';
import { usePageTabStore } from '@/store/pageTabStore';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

interface WorkspaceSettingsRouteLayoutProps {
  workspace: ReactNode;
}

/**
 * Settings is a full-page surface, but opening it must not destroy transient
 * workspace state. Keep the workspace subtree mounted across the Workspace ↔
 * Home / Settings transition so drafts, forms, and live preview webviews
 * survive while the combined management page is open.
 */
export default function WorkspaceSettingsRouteLayout({
  workspace,
}: WorkspaceSettingsRouteLayoutProps) {
  const location = useLocation();
  const settingsActive = isSettingsRoutePath(location.pathname);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const routeState = location.state as Record<string, unknown> | null;
  const origin = routeState?.[SHELL_BACK_STATE_KEY];
  const workspaceWasOrigin =
    typeof origin === 'string' && (origin === '/' || origin.startsWith('/?'));
  const shouldMountWorkspace = !settingsActive || workspaceWasOrigin;
  const inHomePlace = usePageTabStore((state) => state.shellPlace === 'home');
  // Settings keeps it too, so coming back from there doesn't rebuild it.
  const showsHomeSidebar = isHomePagePath(location.pathname) || inHomePlace;

  // React 18 does not serialize the HTML inert boolean attribute correctly,
  // so reflect it explicitly until the app moves to a React version that does.
  useLayoutEffect(() => {
    workspaceRef.current?.toggleAttribute('inert', settingsActive);
  }, [settingsActive]);

  return (
    <HomeSidebarHost
      enabled={showsHomeSidebar}
      workspaceOnScreen={!settingsActive}
    >
      {/* Mounted with the main shell's pages, so GTM run notices keep
          coming, schedules keep running and MCP calls get the model while
          any of them is open. */}
      <GtmRunNotifications />
      <GtmScheduleRunner />
      <GtmMcpRuntime />
      {shouldMountWorkspace ? (
        <div
          ref={workspaceRef}
          className="h-full min-h-0 w-full"
          hidden={settingsActive}
          aria-hidden={settingsActive || undefined}
        >
          {workspace}
        </div>
      ) : null}
      <Outlet />
    </HomeSidebarHost>
  );
}
