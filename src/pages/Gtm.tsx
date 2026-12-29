// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { useAppCommand } from '@/components/Layout/AppCommandProvider';
import AppShellLayout from '@/components/Layout/AppShellLayout';
import { ContentHeaderFrame } from '@/components/Layout/ContentHeader';
import GtmSidebar, {
  parseGtmView,
  type GtmView,
} from '@/features/gtm/components/GtmSidebar';
import { useGtmSpace } from '@/features/gtm/components/GtmSpaceSwitcher';
import GtmWorkspace from '@/features/gtm/components/GtmWorkspace';
import { useGtmRuns, useReviewPage } from '@/features/gtm/hooks';
import { useGtmOnboardingStore } from '@/features/gtm/onboarding';
import { APP_COMMAND } from '@/shared/appCommands';
import { usePageTabStore } from '@/store/pageTabStore';
import { useSceneStore } from '@/store/sceneStore';
import { useCallback, useEffect, useRef } from 'react';
import { Navigate, useLocation, useSearchParams } from 'react-router-dom';

/**
 * GTM: Home, Accounts, Campaigns, Deals, Playbooks and Review, at
 * `/gtm?view=home|accounts|campaigns|deals|playbooks|review&account=<domain>`
 * (Accounts), `&campaign=<id>` (a campaign page, or Review's campaign
 * filter), `&schedule=<trigger id>` (a campaign page or Deals, to edit that
 * schedule), `&playbook=<id>&run=<run id>` (Playbooks) or `&run=<run id>`
 * (Review, to open that run's item); a missing or unknown `view` opens Home. Desktop app only: the web build has no local Brain for
 * `/gtm` (every call answers 503), so the route sends a web visitor to the
 * Home page instead.
 */
export default function Gtm() {
  return isDesktop() ? <GtmPage /> : <Navigate to="/home" replace />;
}

function GtmPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const executeAppCommand = useAppCommand();
  const sidebarHidden = usePageTabStore(
    (state) => state.workspaceSidebarHidden
  );
  const view = parseGtmView(searchParams.get('view'));
  const account = view === 'accounts' ? searchParams.get('account') : null;
  const playbook = view === 'playbooks' ? searchParams.get('playbook') : null;
  const run = playbook || view === 'review' ? searchParams.get('run') : null;
  const campaign =
    view === 'campaigns' || view === 'review'
      ? searchParams.get('campaign')
      : null;
  const schedule =
    view === 'campaigns' || view === 'deals'
      ? searchParams.get('schedule')
      : null;
  // Shared by every view: Home lists both, and the sidebar shows the
  // pending count wherever GTM is open. Both follow the current Space: runs
  // hold the Space's and No Space's (for the No Space group), while the
  // pending queue, Home and the count hold the Space's own drafts only;
  // No Space drafts count once their runs are moved into the Space.
  const space = useGtmSpace();
  const spaceId = space?.id ?? null;
  const runs = useGtmRuns(spaceId);
  const pendingReview = useReviewPage('pending', spaceId);
  // The queue loads on mount and then polls; opening Home or Review fetches
  // it again so a draft decided elsewhere is not still offered.
  const { refresh: refreshPendingReview } = pendingReview;
  const shownView = useRef(view);
  useEffect(() => {
    if (shownView.current === view) return;
    shownView.current = view;
    if (view !== 'accounts') void refreshPendingReview();
  }, [view, refreshPendingReview]);

  const openView = useCallback(
    (next: GtmView) =>
      setSearchParams({ view: next }, { state: location.state }),
    [setSearchParams, location.state]
  );
  const openAccount = useCallback(
    (domain: string | null) =>
      setSearchParams(
        domain ? { view: 'accounts', account: domain } : { view: 'accounts' },
        { state: location.state }
      ),
    [setSearchParams, location.state]
  );

  const openCampaign = useCallback(
    (id: string | null) =>
      setSearchParams(
        id ? { view: 'campaigns', campaign: id } : { view: 'campaigns' },
        { state: location.state }
      ),
    [setSearchParams, location.state]
  );
  const openReviewOf = useCallback(
    (id: string | null) =>
      setSearchParams(
        id ? { view: 'review', campaign: id } : { view: 'review' },
        { state: location.state }
      ),
    [setSearchParams, location.state]
  );

  const openPlaybook = useCallback(
    (id: string | null, runId?: string) =>
      setSearchParams(
        id
          ? {
              view: 'playbooks',
              playbook: id,
              ...(runId ? { run: runId } : {}),
            }
          : { view: 'playbooks' },
        { state: location.state }
      ),
    [setSearchParams, location.state]
  );

  const openReviewRun = useCallback(
    (id: string) =>
      setSearchParams({ view: 'review', run: id }, { state: location.state }),
    [setSearchParams, location.state]
  );

  // A schedule's dialog, and Review on one run's item, open once; the
  // address then drops it.
  const drop = useCallback(
    (name: 'schedule' | 'run') =>
      setSearchParams(
        (params) => {
          const next = new URLSearchParams(params);
          next.delete(name);
          return next;
        },
        { replace: true, state: location.state }
      ),
    [setSearchParams, location.state]
  );

  // The Brain's count of every pending draft, not only those loaded.
  const pendingReviewCount =
    pendingReview.loading && pendingReview.items.length === 0
      ? null
      : pendingReview.total;

  // Home's headline and the approval scene are on the scene, in place of a
  // page header.
  const settingUp = useGtmOnboardingStore((state) => state.status) === 'active';
  const fullScene = useSceneStore((state) => state.placement === 'full');
  const onScene = fullScene || (view === 'home' && !settingUp);

  return (
    <AppShellLayout
      onScene={onScene}
      sidebar={
        <GtmSidebar
          view={view}
          onViewChange={openView}
          pendingReviewCount={pendingReviewCount}
          // The Session surface (Agents), keeping an open Session or New
          // session. Not Home: the app rail's Home leads back here.
          onOpenSessions={() => executeAppCommand(APP_COMMAND.navigateSessions)}
        />
      }
      sidebarHidden={sidebarHidden}
    >
      <main className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        <ContentHeaderFrame hidden={onScene}>
          <GtmWorkspace
            view={view}
            space={space}
            account={account}
            playbook={playbook}
            run={run}
            campaign={campaign}
            schedule={schedule}
            onScheduleHandled={() => drop('schedule')}
            onReviewRunHandled={() => drop('run')}
            visit={location.key}
            runs={runs}
            pendingReview={pendingReview}
            onOpenAccount={openAccount}
            onOpenReview={() => openView('review')}
            onOpenReviewRun={openReviewRun}
            onOpenPlaybook={openPlaybook}
            onOpenCampaign={openCampaign}
            onOpenReviewOf={openReviewOf}
            onOpenDeals={() => openView('deals')}
          />
        </ContentHeaderFrame>
      </main>
    </AppShellLayout>
  );
}
