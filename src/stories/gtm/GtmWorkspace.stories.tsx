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

/**
 * GTM screens. Every story renders the shipped components from
 * `@/features/gtm` with mocked Brain data; there is no separate concept
 * markup to keep in step with the product.
 */

import ContentHeader, {
  CONTENT_HEADER_TITLE_CLASS,
} from '@/components/Layout/ContentHeader';
import AccountDetail from '@/features/gtm/components/AccountDetail';
import AccountsView from '@/features/gtm/components/AccountsView';
import GtmHome from '@/features/gtm/components/GtmHome';
import GtmSidebar, { type GtmView } from '@/features/gtm/components/GtmSidebar';
import ReviewView from '@/features/gtm/components/ReviewView';
import {
  FAILING_CHECKS,
  sampleReviewView,
  sampleRun,
} from '@/features/gtm/mocks/fixtures';
import type { ReviewStatus } from '@/features/gtm/types';
import '@/i18n';
import {
  applyThemeContractV2,
  createDefaultThemeContractV2,
} from '@/lib/themeTokens';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState, type ReactNode } from 'react';

function applyTheme(mode: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', mode);
  applyThemeContractV2(
    createDefaultThemeContractV2(mode, { themeId: 'northgtm' }),
    document.documentElement
  );
}

type Screen =
  | 'home'
  | 'accounts'
  | 'account'
  | 'account-running'
  | 'account-cancelled'
  | 'review'
  | 'review-blocked';

const noop = () => undefined;
const asyncNoop = async () => undefined;

const RUNS = [
  sampleRun({ created_at: '2026-12-02T09:30:00Z' }),
  sampleRun({
    id: 'run-beta',
    domain: 'beta.example',
    state: 'running',
    result: null,
    created_at: '2026-12-03T08:00:00Z',
  }),
  sampleRun({
    id: 'run-gamma',
    domain: 'gamma.example',
    state: 'failed',
    result: null,
    error: 'The website could not be fetched.',
    created_at: '2026-11-28T14:10:00Z',
  }),
  sampleRun({
    id: 'run-delta',
    domain: 'delta.example',
    state: 'cancelled',
    result: null,
    error: 'Cancelled',
    created_at: '2026-11-27T11:00:00Z',
  }),
];
// The account page lists review decisions with its runs.
const DECISIONS = [
  sampleReviewView(undefined, {
    status: 'approved',
    decided_by: 'Sam Reviewer',
    decided_at: '2026-12-02T11:00:00Z',
  }),
];
const runOf = (domain: string) =>
  RUNS.find((run) => run.request.inputs.company_domain === domain)!;
const ACCOUNT_RUNS: Partial<Record<Screen, typeof RUNS>> = {
  account: [runOf('acme.example')],
  'account-running': [runOf('beta.example')],
  'account-cancelled': [runOf('delta.example')],
};

function Frame({ mode, screen }: { mode: 'light' | 'dark'; screen: Screen }) {
  useEffect(() => applyTheme(mode), [mode]);
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const view: GtmView =
    screen === 'home'
      ? 'home'
      : screen === 'review' || screen === 'review-blocked'
        ? 'review'
        : 'accounts';
  const pendingReview = [
    sampleReviewView(FAILING_CHECKS),
    sampleReviewView(undefined, { id: 'item-2' }),
  ];

  let content: ReactNode;
  if (screen === 'home') {
    content = (
      <GtmHome
        runs={RUNS}
        runsLoading={false}
        runsError={null}
        onRetryRuns={noop}
        pendingReview={pendingReview}
        pendingReviewLoading={false}
        pendingReviewError={null}
        onRetryPendingReview={noop}
        onStartResearch={noop}
        onOpenReview={noop}
        onOpenAccounts={noop}
        onOpenAccount={noop}
      />
    );
  } else if (screen === 'accounts') {
    content = (
      <AccountsView
        runs={RUNS}
        loading={false}
        error={null}
        onRetry={noop}
        onResearch={asyncNoop}
        onCancel={asyncNoop}
        onOpenAccount={noop}
      />
    );
  } else if (ACCOUNT_RUNS[screen]) {
    const runs = ACCOUNT_RUNS[screen];
    content = (
      <AccountDetail
        domain={runs[0].request.inputs.company_domain}
        runs={runs}
        loading={false}
        error={null}
        onRetry={noop}
        onCancel={asyncNoop}
        onBack={noop}
        onOpenReview={noop}
        reviewDecisions={screen === 'account' ? DECISIONS : []}
      />
    );
  } else {
    content = (
      <ReviewView
        status={status}
        onStatusChange={setStatus}
        items={[
          sampleReviewView(
            screen === 'review-blocked' ? FAILING_CHECKS : undefined
          ),
        ]}
        loading={false}
        error={null}
        onRetry={noop}
        onApprove={asyncNoop}
        onReject={asyncNoop}
      />
    );
  }

  return (
    <div className="fixed inset-0 flex bg-ds-neutral-default-default text-ds-ink-default-default">
      <div className="w-64 shrink-0">
        <GtmSidebar
          view={view}
          onViewChange={noop}
          pendingReviewCount={pendingReview.length}
          onOpenSessions={noop}
        />
      </div>
      <main className="flex min-w-0 flex-1 flex-col">
        <ContentHeader
          persistent
          titleAsChild
          title={
            <h1 className={CONTENT_HEADER_TITLE_CLASS}>
              {view === 'home'
                ? 'Home'
                : view === 'review'
                  ? 'Review'
                  : 'Accounts'}
            </h1>
          }
        />
        {content}
      </main>
    </div>
  );
}

const meta: Meta<typeof Frame> = {
  title: 'Features/GTM',
  component: Frame,
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
};
export default meta;
type Story = StoryObj<typeof Frame>;

export const Home: Story = { args: { mode: 'light', screen: 'home' } };
export const HomeDark: Story = { args: { mode: 'dark', screen: 'home' } };
export const Accounts: Story = { args: { mode: 'light', screen: 'accounts' } };
export const AccountPage: Story = {
  args: { mode: 'light', screen: 'account' },
};
export const AccountPageResearching: Story = {
  args: { mode: 'light', screen: 'account-running' },
};
export const AccountPageCancelled: Story = {
  args: { mode: 'light', screen: 'account-cancelled' },
};
export const Review: Story = { args: { mode: 'light', screen: 'review' } };
export const ReviewApproveBlocked: Story = {
  args: { mode: 'light', screen: 'review-blocked' },
};
export const AccountsDark: Story = {
  args: { mode: 'dark', screen: 'accounts' },
};
export const AccountPageDark: Story = {
  args: { mode: 'dark', screen: 'account' },
};
export const ReviewApproveBlockedDark: Story = {
  args: { mode: 'dark', screen: 'review-blocked' },
};
