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
import AppShellLayout from '@/components/Layout/AppShellLayout';
import { ContentHeaderFrame } from '@/components/Layout/ContentHeader';
import GtmSidebar, { type GtmView } from '@/features/gtm/components/GtmSidebar';
import GtmWorkspace from '@/features/gtm/components/GtmWorkspace';
import { shellDetailBackTarget } from '@/service/orchestration/shellRoutes';
import { usePageTabStore } from '@/store/pageTabStore';
import { useCallback } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';

/**
 * GTM: Accounts and Review, at `/gtm?view=accounts|review&account=<domain>`.
 * Desktop app only: the web build has no local Brain for `/gtm` (every call
 * answers 503), so the route sends a web visitor to Home instead.
 */
export default function Gtm() {
  return isDesktop() ? <GtmPage /> : <Navigate to="/home" replace />;
}

function GtmPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const sidebarHidden = usePageTabStore(
    (state) => state.workspaceSidebarHidden
  );
  const view: GtmView =
    searchParams.get('view') === 'review' ? 'review' : 'accounts';
  const account = view === 'accounts' ? searchParams.get('account') : null;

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

  return (
    <AppShellLayout
      sidebar={
        <GtmSidebar
          view={view}
          onViewChange={openView}
          // Back returns to where GTM was opened from (Home when unknown).
          onBack={() =>
            navigate(
              shellDetailBackTarget(
                location.state as Record<string, unknown> | null
              ) ?? '/home'
            )
          }
        />
      }
      sidebarHidden={sidebarHidden}
    >
      <main className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        <ContentHeaderFrame>
          <GtmWorkspace
            view={view}
            account={account}
            onOpenAccount={openAccount}
            onOpenReview={() => openView('review')}
          />
        </ContentHeaderFrame>
      </main>
    </AppShellLayout>
  );
}
