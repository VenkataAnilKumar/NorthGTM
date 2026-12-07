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

import ContentHeader, {
  CONTENT_HEADER_TITLE_CLASS,
  useFocusContentHeading,
} from '@/components/Layout/ContentHeader';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { cn } from '@/lib/utils';
import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeDomain, runsForAccount } from '../accounts';
import {
  useReviewItems,
  type GtmRunsState,
  type ReviewItemsState,
} from '../hooks';
import type { ReviewStatus } from '../types';
import AccountDetail from './AccountDetail';
import AccountSessionMenu from './AccountSessionMenu';
import AccountsView from './AccountsView';
import GtmHome from './GtmHome';
import type { GtmView } from './GtmSidebar';
import ResearchAccountDialog from './ResearchAccountDialog';
import ReviewView from './ReviewView';

interface GtmWorkspaceProps {
  view: GtmView;
  /** Domain of the account page being shown, when one is open. */
  account: string | null;
  /** Runs, shared with the rest of the GTM page. */
  runs: GtmRunsState;
  /** The pending Review queue, shared with the sidebar count. */
  pendingReview: ReviewItemsState;
  onOpenAccount: (domain: string | null) => void;
  onOpenReview: () => void;
}

const TITLE_KEYS: Record<GtmView, string> = {
  home: 'layout.gtm-home',
  accounts: 'layout.gtm-accounts',
  review: 'layout.gtm-review',
};

/** The GTM content pane: header plus the active view. */
export default function GtmWorkspace({
  view,
  account,
  runs,
  pendingReview,
  onOpenAccount,
  onOpenReview,
}: GtmWorkspaceProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const [researchOpen, setResearchOpen] = useState(false);
  // Pending items come from the shared queue; the other filters load here.
  const decided = useReviewItems(
    status,
    view === 'review' && status !== 'pending'
  );
  const review = status === 'pending' ? pendingReview : decided;
  const headingRef = useFocusContentHeading(`${view}:${account ?? ''}`);
  const accountDomain = account ? normalizeDomain(account) : '';
  const accountRuns = useMemo(
    () => (accountDomain ? runsForAccount(runs.data, accountDomain) : []),
    [runs.data, accountDomain]
  );
  const title = t(TITLE_KEYS[view]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ContentHeader
        persistent
        titleAsChild
        title={
          <h1
            ref={headingRef}
            tabIndex={-1}
            className={cn(CONTENT_HEADER_TITLE_CLASS, 'outline-none')}
          >
            {title}
          </h1>
        }
        actions={
          view === 'home' ? (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setResearchOpen(true)}
            >
              <DsIcon icon={Plus} aria-hidden />
              {t('layout.gtm-research-account')}
            </Button>
          ) : undefined
        }
      />
      {view === 'home' ? (
        <>
          <GtmHome
            runs={runs.data}
            runsLoading={runs.loading}
            runsError={runs.error}
            onRetryRuns={() => void runs.refresh()}
            pendingReview={pendingReview.data}
            pendingReviewLoading={pendingReview.loading}
            pendingReviewError={pendingReview.error}
            onRetryPendingReview={() => void pendingReview.refresh()}
            onStartResearch={() => setResearchOpen(true)}
            onOpenReview={onOpenReview}
            onOpenAccounts={() => onOpenAccount(null)}
            onOpenAccount={onOpenAccount}
          />
          <ResearchAccountDialog
            open={researchOpen}
            onOpenChange={setResearchOpen}
            onSubmit={runs.research}
          />
        </>
      ) : view === 'review' ? (
        <ReviewView
          status={status}
          onStatusChange={setStatus}
          items={review.data}
          loading={review.loading}
          error={review.error}
          onRetry={() => void review.refresh()}
          onApprove={review.approve}
          onReject={review.reject}
        />
      ) : account ? (
        <AccountDetail
          domain={accountDomain}
          runs={accountRuns}
          sessionAction={
            <AccountSessionMenu domain={accountDomain} runs={accountRuns} />
          }
          loading={runs.loading}
          error={runs.error}
          onRetry={() => void runs.refresh()}
          onCancel={runs.cancel}
          onBack={() => onOpenAccount(null)}
          onOpenReview={onOpenReview}
        />
      ) : (
        <AccountsView
          runs={runs.data}
          loading={runs.loading}
          error={runs.error}
          onRetry={() => void runs.refresh()}
          onResearch={runs.research}
          onCancel={runs.cancel}
          onOpenAccount={onOpenAccount}
        />
      )}
    </div>
  );
}
