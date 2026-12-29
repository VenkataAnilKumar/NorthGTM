// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import ContentHeader, {
  CONTENT_HEADER_TITLE_CLASS,
  useFocusContentHeading,
} from '@/components/Layout/ContentHeader';
import { cn } from '@/lib/utils';
import { isLegacySpace } from '@/service/orchestration/spaceLabel';
import { useSceneStore } from '@/store/sceneStore';
import type { Space } from '@/store/spaceStore';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeDomain, researchingCount } from '../accounts';
import { listRuns, pageReviewItems } from '../api';
import { useCampaignReview, useCampaigns } from '../campaigns';
import {
  useAccountRows,
  useOpenedReviewItem,
  usePlaybooks,
  useReviewPage,
  type GtmRunsState,
  type ResearchAccountForm,
  type ReviewPageState,
} from '../hooks';
import { useGtmOnboardingStore } from '../onboarding';
import { useAccountRuns, useImportedAccount } from '../runPages';
import { useSpaceGtmSettings } from '../spaceSettings';
import type { ReviewApproval, ReviewStatus } from '../types';
import AccountDetail from './AccountDetail';
import AccountSessionMenu from './AccountSessionMenu';
import AccountsView from './AccountsView';
import CampaignPage from './CampaignPage';
import CampaignsView from './CampaignsView';
import DealsView from './DealsView';
import GtmHome from './GtmHome';
import GtmOnboarding from './GtmOnboarding';
import type { GtmView } from './GtmSidebar';
import NoSpaceGroup from './NoSpaceGroup';
import PlaybooksView from './PlaybooksView';
import ResearchAccountDialog from './ResearchAccountDialog';
import ReviewView from './ReviewView';

interface GtmWorkspaceProps {
  view: GtmView;
  /** The current Space for GTM; null when no Space is set up yet. */
  space: Space | null;
  /** Domain of the account page being shown, when one is open. */
  account: string | null;
  /** On Playbooks: the playbook page. */
  playbook: string | null;
  /** On a playbook page, its run page; on Review, the run whose item opens. */
  run: string | null;
  /** On Campaigns, the campaign page; on Review, the campaign filter. */
  campaign?: string | null;
  /** On a campaign page or Deals, a schedule to open for editing. */
  schedule?: string | null;
  onScheduleHandled?: () => void;
  /** Review has opened the run's item, or found it gone. */
  onReviewRunHandled?: () => void;
  /** Changes with every navigation, one to the same place included. */
  visit?: string;
  /** Runs, shared with the rest of the GTM page. */
  runs: GtmRunsState;
  /** The pending Review queue, shared with the sidebar count. */
  pendingReview: ReviewPageState;
  onOpenAccount: (domain: string | null) => void;
  onOpenReview: () => void;
  /** Open Review on the item one run wrote. */
  onOpenReviewRun?: (runId: string) => void;
  onOpenPlaybook: (playbook: string | null, run?: string) => void;
  onOpenCampaign?: (campaign: string | null) => void;
  /** Open Review filtered to a campaign, or unfiltered with null. */
  onOpenReviewOf?: (campaign: string | null) => void;
  onOpenDeals?: () => void;
}

const TITLE_KEYS: Record<GtmView, string> = {
  home: 'layout.gtm-home',
  accounts: 'layout.gtm-accounts',
  campaigns: 'layout.gtm-campaigns',
  deals: 'layout.gtm-deals',
  playbooks: 'layout.gtm-playbooks',
  review: 'layout.gtm-review',
};

/**
 * The GTM content pane: header plus the active view, scoped to the current
 * Space. Home, Accounts, the account page and Review show only the Space's
 * work. Runs that belong to no Space are listed in their own group on
 * Accounts and Review, with an action to move them into the Space; their
 * drafts are reviewed and counted once moved.
 */
export default function GtmWorkspace({
  view,
  space,
  account,
  playbook,
  run,
  campaign = null,
  schedule = null,
  onScheduleHandled = () => undefined,
  onReviewRunHandled = () => undefined,
  visit,
  runs,
  pendingReview,
  onOpenAccount,
  onOpenReview,
  onOpenReviewRun = onOpenReview,
  onOpenPlaybook,
  onOpenCampaign = () => undefined,
  onOpenReviewOf = () => undefined,
  onOpenDeals = () => undefined,
}: GtmWorkspaceProps) {
  const { t } = useTranslation();
  // A full scene has its own headline, in place of a page header.
  const onScene = useSceneStore((state) => state.placement === 'full');
  const [status, setStatus] = useState<ReviewStatus>('pending');
  const openedRun = view === 'review' ? run : null;
  const [researchOpen, setResearchOpen] = useState(false);
  // Set when an account page removes its imported account: Accounts then
  // puts focus on Import CSV.
  const [focusImport, setFocusImport] = useState(false);
  // Set by Research again in setup; every other opener starts from defaults.
  const [researchPrefill, setResearchPrefill] =
    useState<ResearchAccountForm | null>(null);
  const openResearch = (prefill: ResearchAccountForm | null = null) => {
    setResearchPrefill(prefill);
    setResearchOpen(true);
  };
  const spaceId = space?.id ?? null;
  // Opening a decided item picks its filter for that visit only. `at` is the
  // visit, known once the address has dropped the run.
  const [openedDecided, setOpenedDecided] = useState<{
    at: string | null;
  } | null>(null);
  const at = `${spaceId ?? ''}:${view}:${visit ?? ''}`;
  if (openedDecided && !openedRun && openedDecided.at !== at) {
    if (openedDecided.at === null) {
      setOpenedDecided({ at });
    } else {
      setOpenedDecided(null);
      setStatus('pending');
    }
  }
  // The Accounts search outlives an open account page; a Space starts empty.
  const [accountQuery, setAccountQuery] = useState('');
  const [querySpace, setQuerySpace] = useState(spaceId);
  if (querySpace !== spaceId) {
    setQuerySpace(spaceId);
    setAccountQuery('');
  }
  // Kept while an account page is open, so going back shows the same rows.
  const accountRows = useAccountRows(spaceId, {
    query: accountQuery,
    enabled: view === 'accounts',
  });
  // Pending items come from the shared queue; the other filters load here.
  const decided = useReviewPage(
    status,
    spaceId,
    view === 'review' && status !== 'pending' && !campaign
  );
  // A campaign's items load for that campaign alone, 100 at a time (C-12).
  const reviewCampaign = view === 'review' ? campaign : null;
  const campaignReview = useCampaignReview(reviewCampaign, status);
  const unfiltered = status === 'pending' ? pendingReview : decided;
  const review = reviewCampaign
    ? {
        items: campaignReview.items,
        loading: campaignReview.loading,
        error: campaignReview.error,
        refresh: campaignReview.refresh,
        moreCount:
          campaignReview.next !== null
            ? Math.min(100, campaignReview.total - campaignReview.items.length)
            : 0,
        showMore: campaignReview.showMore,
        // The sidebar's pending count covers every item, so it reads again.
        approve: async (...args: Parameters<typeof campaignReview.approve>) => {
          const item = await campaignReview.approve(...args);
          await pendingReview.refresh();
          return item;
        },
        reject: async (...args: Parameters<typeof campaignReview.reject>) => {
          const item = await campaignReview.reject(...args);
          void pendingReview.refresh();
          return item;
        },
        saveEdit: campaignReview.saveEdit,
        discardEdit: campaignReview.discardEdit,
      }
    : unfiltered;
  const approve = async (
    id: string,
    reviewer: string,
    revision: number
  ): Promise<ReviewApproval> => {
    const item = await review.approve(id, reviewer, revision);
    await refreshOpened();
    const pendingLeft = await pageReviewItems(spaceId, 'pending', { limit: 1 })
      .then((page) => page.total)
      .catch(() => null);
    return { item, pendingLeft };
  };
  // The one draft a person came for from Home or an account, on top of the
  // list when it's older than the items loaded.
  const {
    item: opened,
    refresh: refreshOpened,
    close: closeOpened,
  } = useOpenedReviewItem(openedRun, spaceId, (item) => {
    if (item) {
      setStatus(item.item.status);
      setOpenedDecided(item.item.status === 'pending' ? null : { at: null });
    }
    onReviewRunHandled();
  });
  useEffect(() => {
    if (view !== 'review') closeOpened();
  }, [view, closeOpened]);
  const openId =
    opened && !reviewCampaign && opened.item.status === status
      ? opened.item.id
      : null;
  const reviewItems =
    opened &&
    openId &&
    !review.loading &&
    !review.items.some((item) => item.item.id === openId)
      ? [opened, ...review.items]
      : review.items;
  const refreshReview = () =>
    Promise.all([review.refresh(), refreshOpened()]).then(() => undefined);
  const campaigns = useCampaigns(
    view === 'campaigns' || view === 'review' ? spaceId : null
  );
  // A Space's campaigns can't be changed when the Space is read-only (C-14).
  const spaceReadOnly =
    space !== null && (isLegacySpace(space) || space.status === 'archived');
  const readOnly = !space || spaceReadOnly;
  // Nothing is deleted in a read-only Space (D-13); No Space can delete.
  const canDelete = !spaceReadOnly;
  // Outlives the account page, so "{{domain}} deleted" is read on Accounts.
  const [deleteAnnouncement, setDeleteAnnouncement] = useState('');
  const [focusCampaignHeading, setFocusCampaignHeading] = useState(false);
  const [focusNewCampaign, setFocusNewCampaign] = useState(false);
  // Outlives the campaign page, so "Campaign deleted." is read on the list.
  const [campaignAnnouncement, setCampaignAnnouncement] = useState('');
  useEffect(() => {
    if (campaign) setCampaignAnnouncement('');
  }, [campaign]);
  const settings = useSpaceGtmSettings(spaceId);
  const { inSpace, noSpace } = useMemo(
    () => ({
      inSpace: spaceId
        ? runs.data.filter((run) => run.space_id === spaceId)
        : runs.data,
      noSpace: spaceId ? runs.data.filter((run) => run.space_id === null) : [],
    }),
    [runs.data, spaceId]
  );
  const researchDefaults = settings.data
    ? { persona: settings.data.icp.persona, angle: settings.data.offer }
    : undefined;
  // Kept mounted while there is a Space so its move announcement is read
  // even after the last account leaves the group.
  const noSpaceGroup = space ? (
    <NoSpaceGroup
      spaceName={space.name.trim() || t('layout.spaces-untitled')}
      onMove={runs.moveToSpace}
    />
  ) : null;
  // GTM setup: decided once, when the runs first load. Anyone who already
  // has GTM work never sees the setup steps.
  const onboarding = useGtmOnboardingStore((state) => state.status);
  const resolveOnboarding = useGtmOnboardingStore((state) => state.resolve);
  const startOnboarding = useGtmOnboardingStore((state) => state.start);
  const skipOnboarding = useGtmOnboardingStore((state) => state.skip);
  const finishOnboarding = useGtmOnboardingStore((state) => state.finish);
  const runsLoaded = !runs.loading && !runs.error;
  const hasRuns = runs.data.length > 0;
  useEffect(() => {
    if (onboarding !== 'new' || !runsLoaded) return;
    // Without a Space the list already holds every run.
    if (hasRuns || !spaceId) {
      resolveOnboarding(hasRuns);
      return;
    }
    // In a Space the list leaves out other Spaces: ask for any run at all.
    let alive = true;
    listRuns(1)
      .then((all) => {
        if (alive) resolveOnboarding(all.length > 0);
      })
      // Undecided for now; the next visit asks again.
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [onboarding, runsLoaded, hasRuns, spaceId, resolveOnboarding]);
  const showOnboarding = view === 'home' && onboarding === 'active';
  const playbooks = usePlaybooks(view === 'home' && !showOnboarding);
  const headingRef = useFocusContentHeading(
    `${view}:${account ?? ''}:${playbook ?? ''}:${openedRun ? '' : (run ?? '')}:${view === 'campaigns' ? (campaign ?? '') : ''}:${showOnboarding ? 'setup' : ''}`
  );
  const accountDomain = account ? normalizeDomain(account) : '';
  // The account page reads its own runs, 100 at a time (L-7); in a Space
  // it leaves out the account's No Space runs.
  const pageDomain = view === 'accounts' ? accountDomain : '';
  const accountRuns = useAccountRuns(spaceId, pageDomain);
  const accountImported = useImportedAccount(spaceId, pageDomain);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {onScene || view === 'home' ? null : (
        <ContentHeader
          persistent
          titleAsChild
          title={
            <h1
              ref={headingRef}
              tabIndex={-1}
              className={cn(CONTENT_HEADER_TITLE_CLASS, 'outline-none')}
            >
              {t(TITLE_KEYS[view])}
            </h1>
          }
        />
      )}
      <div role="status" aria-live="polite" className="sr-only">
        {deleteAnnouncement}
      </div>
      {!onScene && (view === 'review' || (view === 'accounts' && !account)) ? (
        // Scrolls on its own, so a long group leaves the view below room.
        <div className="scrollbar-always-visible max-h-[50%] shrink-0 overflow-y-auto">
          {noSpaceGroup}
        </div>
      ) : null}
      {view === 'home' ? (
        <>
          {showOnboarding ? (
            <GtmOnboarding
              titleRef={headingRef}
              space={space}
              settings={settings}
              runs={inSpace}
              runsReady={!runs.loading}
              onStartResearch={(prefill) => openResearch(prefill ?? null)}
              onSkip={skipOnboarding}
              onFinish={(destination) => {
                finishOnboarding();
                if ('review' in destination) onOpenReview();
                else onOpenAccount(destination.account);
              }}
            />
          ) : (
            <GtmHome
              headingRef={headingRef}
              runs={inSpace}
              runsLoading={runs.loading}
              runsError={runs.error}
              onRetryRuns={() => void runs.refresh()}
              pendingReview={pendingReview.items}
              pendingReviewTotal={pendingReview.total}
              pendingReviewLoading={pendingReview.loading}
              pendingReviewError={pendingReview.error}
              onRetryPendingReview={() => void pendingReview.refresh()}
              onStartResearch={() => openResearch()}
              playbooks={playbooks}
              onOpenReview={onOpenReview}
              onOpenReviewRun={onOpenReviewRun}
              onOpenAccounts={() => onOpenAccount(null)}
              onOpenAccount={onOpenAccount}
              onOpenPlaybook={(id) => onOpenPlaybook(id)}
              onSetUp={startOnboarding}
              hasOtherWork={noSpace.length > 0}
            />
          )}
          <ResearchAccountDialog
            // A new Space starts the form afresh with its defaults.
            key={spaceId ?? ''}
            open={researchOpen}
            onOpenChange={setResearchOpen}
            onSubmit={runs.research}
            defaults={researchDefaults}
            prefill={researchPrefill}
          />
        </>
      ) : view === 'playbooks' ? (
        <PlaybooksView
          spaceId={spaceId}
          readOnly={readOnly}
          canDelete={canDelete}
          runs={runs}
          playbookId={playbook}
          runId={run}
          researchDefaults={researchDefaults}
          onOpenPlaybook={(id) => onOpenPlaybook(id)}
          onOpenRun={(id, runId) => onOpenPlaybook(id, runId)}
          onOpenAccount={(domain) => onOpenAccount(domain)}
          onOpenReview={onOpenReview}
          onOpenDeals={onOpenDeals}
        />
      ) : view === 'deals' ? (
        <DealsView
          spaceId={spaceId}
          readOnly={readOnly}
          runs={runs}
          onOpenRun={(id, runId) => onOpenPlaybook(id, runId)}
          onOpenReview={onOpenReview}
          editScheduleId={schedule}
          onEditScheduleHandled={onScheduleHandled}
        />
      ) : view === 'campaigns' ? (
        <>
          <div role="status" aria-live="polite" className="sr-only">
            {campaignAnnouncement}
          </div>
          {campaign ? (
            <CampaignPage
              key={campaign}
              campaignId={campaign}
              readOnly={readOnly}
              researchDefaults={researchDefaults}
              editScheduleId={schedule}
              onEditScheduleHandled={onScheduleHandled}
              focusHeading={focusCampaignHeading}
              onHeadingFocused={() => setFocusCampaignHeading(false)}
              onBack={() => onOpenCampaign(null)}
              onOpenAccount={(domain) => onOpenAccount(domain)}
              onOpenAccounts={() => onOpenAccount(null)}
              onOpenReview={(id) => onOpenReviewOf(id)}
              onDeleted={() => {
                setCampaignAnnouncement(
                  t('layout.gtm-campaign-announce-deleted')
                );
                setFocusNewCampaign(true);
                onOpenCampaign(null);
              }}
              onChanged={() => void campaigns.refresh()}
            />
          ) : (
            <CampaignsView
              spaceId={spaceId}
              readOnly={readOnly}
              campaigns={campaigns.data}
              loading={campaigns.loading}
              error={campaigns.error}
              onRetry={() => void campaigns.refresh()}
              onCreated={(created) => {
                void campaigns.refresh();
                setFocusCampaignHeading(true);
                onOpenCampaign(created.id);
              }}
              onOpenCampaign={(id) => onOpenCampaign(id)}
              onOpenAccounts={() => onOpenAccount(null)}
              focusNew={focusNewCampaign}
              onNewFocused={() => setFocusNewCampaign(false)}
            />
          )}
        </>
      ) : view === 'review' ? (
        <ReviewView
          // Another Space starts Review again, with nothing of the last one's.
          key={spaceId ?? ''}
          status={status}
          onStatusChange={(next) => {
            setOpenedDecided(null);
            setStatus(next);
          }}
          campaigns={campaigns.data}
          campaign={reviewCampaign}
          onCampaignChange={(id) => {
            setOpenedDecided(null);
            onOpenReviewOf(id);
          }}
          moreCount={review.moreCount}
          onShowMore={review.showMore}
          items={openedRun ? [] : reviewItems}
          loading={review.loading || openedRun !== null}
          error={review.error}
          onRetry={() => void refreshReview()}
          onApprove={approve}
          onReject={async (...args) => {
            await review.reject(...args);
            await refreshOpened();
          }}
          onSaveEdit={async (...args) => {
            await review.saveEdit(...args);
            await refreshOpened();
          }}
          onDiscardEdit={async (...args) => {
            await review.discardEdit(...args);
            await refreshOpened();
          }}
          pendingTotal={pendingReview.total}
          researching={researchingCount(inSpace)}
          openId={openId}
          onSelect={(id) => {
            if (id !== openId) closeOpened();
          }}
          visit={visit}
          onOpenAccounts={() => onOpenAccount(null)}
        />
      ) : account ? (
        <AccountDetail
          domain={accountDomain}
          runs={accountRuns.runs}
          sessionAction={
            <AccountSessionMenu
              domain={accountDomain}
              runs={accountRuns.runs}
            />
          }
          loading={accountRuns.loading}
          error={accountRuns.error}
          onRetry={() => void accountRuns.refresh()}
          moreCount={accountRuns.moreCount}
          onShowMore={() => void accountRuns.showMore()}
          onCancel={runs.cancel}
          onBack={() => onOpenAccount(null)}
          onOpenReview={onOpenReviewRun}
          onResearch={runs.research}
          researchDefaults={researchDefaults}
          imported={accountImported}
          spaceId={spaceId}
          onRemoveAccount={runs.removeAccount}
          onAccountRemoved={() => {
            setFocusImport(true);
            onOpenAccount(null);
          }}
          canDelete={canDelete}
          onDeleted={(announcement, leave) => {
            setDeleteAnnouncement(announcement);
            if (leave) onOpenAccount(null);
          }}
        />
      ) : (
        <AccountsView
          // A new Space starts the Research form afresh with its defaults.
          key={spaceId ?? ''}
          runs={inSpace}
          runsLoaded={!runs.loading}
          rows={accountRows}
          query={accountQuery}
          onQueryChange={setAccountQuery}
          hasSpace={spaceId !== null}
          spaceId={spaceId}
          onAccountsChanged={() => void runs.refresh()}
          researchDefaults={researchDefaults}
          onResearch={runs.research}
          onCancel={runs.cancel}
          onOpenAccount={onOpenAccount}
          onImport={runs.importAccounts}
          onUndoImport={runs.undoImport}
          onRemoveAccount={runs.removeAccount}
          focusImport={focusImport}
          onImportFocused={() => setFocusImport(false)}
          canAddToCampaign={!readOnly}
          onOpenCampaign={(id) => onOpenCampaign(id)}
        />
      )}
    </div>
  );
}
