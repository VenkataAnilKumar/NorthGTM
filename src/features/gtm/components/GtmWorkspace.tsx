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
import { cn } from '@/lib/utils';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeDomain, runsForAccount } from '../accounts';
import { useGtmRuns, useReviewItems } from '../hooks';
import type { ReviewStatus } from '../types';
import AccountDetail from './AccountDetail';
import AccountSessionMenu from './AccountSessionMenu';
import AccountsView from './AccountsView';
import type { GtmView } from './GtmSidebar';
import ReviewView from './ReviewView';

interface GtmWorkspaceProps {
  view: GtmView;
  /** Domain of the account page being shown, when one is open. */
  account: string | null;
  onOpenAccount: (domain: string | null) => void;
  onOpenReview: () => void;
}

/** The GTM content pane: header plus the active view. */
export default function GtmWorkspace({
  view,
  account,
  onOpenAccount,
  onOpenReview,
}: GtmWorkspaceProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const runs = useGtmRuns();
  const review = useReviewItems(status, view === 'review');
  const headingRef = useFocusContentHeading(`${view}:${account ?? ''}`);
  const accountDomain = account ? normalizeDomain(account) : '';
  const accountRuns = useMemo(
    () => (accountDomain ? runsForAccount(runs.data, accountDomain) : []),
    [runs.data, accountDomain]
  );
  const title = t(
    view === 'review' ? 'layout.gtm-review' : 'layout.gtm-accounts'
  );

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
      />
      {view === 'review' ? (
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
