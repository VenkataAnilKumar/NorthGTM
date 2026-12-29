// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAuthStore } from '@/store/authStore';
import { Inbox } from 'lucide-react';
import { useEffect, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import type { GtmApiError } from '../api';
import { listReviewItems } from '../api';
import { useReviewerStore } from '../reviewerStore';
import type {
  Campaign,
  ReviewApproval,
  ReviewItemView,
  ReviewStatus,
} from '../types';
import { useReviewSelection } from '../useReviewSelection';
import ApprovalScene from './ApprovalScene';
import ReviewDecision, { type NextDraft } from './ReviewDecision';
import ReviewItemPane from './ReviewItemPane';
import ReviewList from './ReviewList';
import {
  useReviewEdit,
  type DiscardEdit,
  type SaveEdit,
} from './useReviewEdit';

/** The campaign filter's value for every item. */
const ALL_CAMPAIGNS = 'all';

export const REVIEW_STATUSES: ReviewStatus[] = [
  'pending',
  'approved',
  'rejected',
];

interface ReviewViewProps {
  status: ReviewStatus;
  onStatusChange: (status: ReviewStatus) => void;
  items: ReviewItemView[];
  loading: boolean;
  error: GtmApiError | null;
  onRetry: () => void;
  /** `revision` is the item's revision as loaded; a newer one is refused. */
  onApprove: (
    id: string,
    reviewer: string,
    revision: number
  ) => Promise<ReviewApproval>;
  onReject: (
    id: string,
    reviewer: string,
    reason: string,
    revision: number
  ) => Promise<unknown>;
  onSaveEdit: SaveEdit;
  onDiscardEdit: DiscardEdit;
  /** Go to Accounts, from the empty state. */
  onOpenAccounts?: () => void;
  /** The Space's campaigns, for the filter and the items' campaign line. */
  campaigns?: Campaign[];
  /** The campaign filter; null shows every item (C-12). */
  campaign?: string | null;
  onCampaignChange?: (campaign: string | null) => void;
  /** Items not loaded yet; 0 when all are. */
  moreCount?: number;
  /** Loads the next items; focus then moves to the first new one. */
  onShowMore?: () => Promise<void>;
  /** Drafts pending in the Space, whatever the filters. */
  pendingTotal?: number;
  /** Accounts being researched in the Space. */
  researching?: number;
  /** The item a person came for from Home or an account. */
  openId?: string | null;
  /** A person chose an item from the list. */
  onSelect?: (id: string) => void;
  /** Changes when a person goes to Review again, which ends an approval. */
  visit?: string;
}

/** The human review queue. Decisions are final and nothing is ever sent. */
export default function ReviewView({
  status,
  onStatusChange,
  items,
  loading,
  error,
  onRetry,
  onApprove,
  onReject,
  onSaveEdit,
  onDiscardEdit,
  onOpenAccounts,
  campaigns = [],
  campaign = null,
  onCampaignChange,
  moreCount = 0,
  onShowMore,
  pendingTotal = items.length,
  researching = 0,
  openId = null,
  onSelect,
  visit = '',
}: ReviewViewProps) {
  const { t } = useTranslation();
  usePrefilledReviewer();

  // The item being decided stays on screen while the list reads again.
  const [deciding, setDeciding] = useState<ReviewItemView | null>(null);
  // Decided items are no longer pending, even if the list couldn't be read.
  const [decidedIds, setDecidedIds] = useState<string[]>([]);
  // The approval on screen, until the next draft or another place.
  const [approved, setApproved] = useState<{
    view: ReviewItemView;
    lastOne: boolean;
  } | null>(null);
  const listKey = `${status}:${campaign ?? ''}`;
  const place = `${listKey}:${visit}`;
  const [shownPlace, setShownPlace] = useState(place);
  if (shownPlace !== place) {
    setShownPlace(place);
    setApproved(null);
  }

  const listed =
    status === 'pending'
      ? items.filter((view) => !decidedIds.includes(view.item.id))
      : items;
  const { selected, select } = useReviewSelection(listed, listKey, openId);
  // An item with unsaved changes stays until the person leaves it, even when
  // the list no longer has it.
  const [editing, setEditing] = useState<ReviewItemView | null>(null);
  const edited =
    editing &&
    (listed.find((view) => view.item.id === editing.item.id) ?? editing);
  const shown = approved?.view ?? deciding ?? edited ?? selected;
  // The reason typed for each item being rejected, kept while others show.
  const [reasons, setReasons] = useState<Record<string, string | null>>({});
  const waiting = pendingTotal - (items.length - listed.length);

  // After a rejection or Next draft, focus goes to the item now shown, or to
  // the empty state.
  const itemHeading = useRef<HTMLHeadingElement>(null);
  const emptyHeading = useRef<HTMLHeadingElement>(null);
  const [focusItem, setFocusItem] = useState(false);
  const [clearingFilter, setClearingFilter] = useState(false);
  useEffect(() => {
    // With the filter still on, the empty state is about to go.
    if (!focusItem || (clearingFilter && campaign)) return;
    (itemHeading.current ?? emptyHeading.current)?.focus();
    setFocusItem(false);
    setClearingFilter(false);
  }, [focusItem, clearingFilter, campaign]);

  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  // Bumped when changes are discarded, so the item starts again without them.
  const [discards, setDiscards] = useState(0);
  const leave = (go: () => void) => {
    if (editing) setLeaving({ go });
    else go();
  };
  const choose = (id: string) => {
    if (!approved && id === shown?.item.id) return;
    leave(() => {
      setApproved(null);
      select(id);
      onSelect?.(id);
    });
  };

  const approve = async (
    view: ReviewItemView,
    name: string,
    revision: number
  ) => {
    setDeciding(view);
    try {
      const { item, pendingLeft } = await onApprove(
        view.item.id,
        name,
        revision
      );
      setDecidedIds((prev) => [...prev, view.item.id]);
      setApproved({ view: { ...view, item }, lastOne: pendingLeft === 0 });
    } finally {
      setDeciding(null);
    }
  };
  const reject = async (
    view: ReviewItemView,
    name: string,
    reason: string,
    revision: number
  ) => {
    setDeciding(view);
    try {
      await onReject(view.item.id, name, reason, revision);
      setDecidedIds((prev) => [...prev, view.item.id]);
      setFocusItem(true);
    } finally {
      setDeciding(null);
    }
  };
  // Shows who saved it and when; the save itself is already recorded.
  const readApproved = async (runId: string) => {
    try {
      const [view] = await listReviewItems(undefined, undefined, [runId]);
      if (view) setApproved((prev) => prev && { ...prev, view });
    } catch {
      return;
    }
  };
  const leaveApproval = () => {
    setApproved(null);
    setFocusItem(true);
    if (campaign && listed.length === 0 && waiting > 0) {
      setClearingFilter(true);
      onCampaignChange?.(null);
    }
  };

  if (approved?.lastOne) {
    return (
      <ApprovalScene
        view={approved.view}
        researching={researching}
        onSaved={() => void readApproved(approved.view.run_id)}
        onBack={leaveApproval}
      />
    );
  }

  const filtered = campaign
    ? (campaigns.find((item) => item.id === campaign) ?? null)
    : null;
  const campaignLine = (id: string | null | undefined) => {
    if (!id) return null;
    const name = campaigns.find((item) => item.id === id)?.name;
    return name
      ? t('layout.gtm-review-campaign', { name })
      : t('layout.gtm-review-campaign-deleted');
  };

  return (
    <div className="@container flex min-h-0 flex-1 flex-col">
      <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto px-ds-24 py-ds-16 @min-[960px]:overflow-hidden">
        <div className="flex shrink-0 flex-wrap items-center gap-ds-12">
          <ToggleGroup
            type="single"
            value={status}
            onValueChange={(value) => {
              if (value) leave(() => onStatusChange(value as ReviewStatus));
            }}
            aria-label={t('layout.gtm-review-filter-label')}
            className="justify-start"
          >
            {REVIEW_STATUSES.map((value) => (
              <ToggleGroupItem
                key={value}
                value={value}
                aria-label={t(`layout.gtm-filter-${value}`)}
              >
                {t(`layout.gtm-filter-${value}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {onCampaignChange && (campaigns.length > 0 || campaign) ? (
            <Select
              value={campaign ?? ALL_CAMPAIGNS}
              onValueChange={(value) => {
                if (!value) return;
                leave(() =>
                  onCampaignChange(value === ALL_CAMPAIGNS ? null : value)
                );
              }}
            >
              <SelectTrigger
                size="xs"
                variant="secondary"
                aria-label={t('layout.gtm-col-campaign')}
                className="w-auto"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_CAMPAIGNS}>
                    {t('layout.gtm-review-all-campaigns')}
                  </SelectItem>
                  {campaigns.map((item) => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : null}
        </div>

        {error ? (
          <Alert tone="error" className="shrink-0">
            <AlertDescription className="flex items-center justify-between gap-ds-12">
              <span>
                {t('layout.gtm-review-error', { message: error.message })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetry}
              >
                {t('layout.gtm-retry')}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {shown ? (
          <div className="flex flex-col gap-ds-24 @min-[960px]:min-h-0 @min-[960px]:flex-1 @min-[960px]:flex-row">
            {listed.length > 0 ? (
              <ReviewList
                items={listed}
                selectedId={approved ? null : shown.item.id}
                tabStopId={selected?.item.id ?? null}
                onSelect={choose}
                moreCount={moreCount}
                onShowMore={onShowMore}
              />
            ) : null}
            <ReviewItem
              key={`${shown.item.id}:${discards}`}
              view={shown}
              onApprove={approve}
              onReject={reject}
              onSaveEdit={onSaveEdit}
              onDiscardEdit={onDiscardEdit}
              onReload={onRetry}
              onSaved={
                approved
                  ? () => void readApproved(approved.view.run_id)
                  : onRetry
              }
              onEditing={setEditing}
              reason={reasons[shown.item.id] ?? null}
              onReasonChange={(reason) =>
                setReasons((prev) => ({ ...prev, [shown.item.id]: reason }))
              }
              campaignLine={campaignLine(shown.campaign_id)}
              headingRef={itemHeading}
              next={approved ? { waiting, onNext: leaveApproval } : null}
            />
          </div>
        ) : loading && !error ? (
          <div
            role="status"
            aria-label={t('layout.gtm-review-loading')}
            className="flex flex-col gap-ds-8"
          >
            <Skeleton className="h-ds-control-md w-full" />
            <Skeleton className="h-ds-control-md w-full" />
          </div>
        ) : error ? null : (
          <>
            <Alert tone="information" role="note" className="shrink-0">
              <AlertDescription>
                {t('layout.gtm-review-description')}
              </AlertDescription>
            </Alert>
            <HomeHubEmptyState
              icon={Inbox}
              headingLevel="h2"
              headingRef={emptyHeading}
              title={
                filtered
                  ? t('layout.gtm-review-empty-campaign', {
                      name: filtered.name,
                    })
                  : t(`layout.gtm-review-empty-${status}`)
              }
              description={t('layout.gtm-review-empty-body')}
              actionLabel={
                status === 'pending'
                  ? t('layout.gtm-review-empty-action')
                  : undefined
              }
              actionVariant="primary"
              onAction={onOpenAccounts}
              announce={false}
            />
          </>
        )}
      </div>
      <ConfirmModal
        isOpen={leaving !== null}
        onClose={() => setLeaving(null)}
        onConfirm={() => {
          setEditing(null);
          setDiscards((prev) => prev + 1);
          leaving?.go();
        }}
        title={t('layout.gtm-cancel-edit-title')}
        message={t('layout.gtm-cancel-edit-body')}
        confirmText={t('layout.gtm-discard')}
        cancelText={t('layout.gtm-keep-editing')}
      />
    </div>
  );
}

/** The item column and the decision column, around one edit. */
function ReviewItem({
  view,
  onApprove,
  onReject,
  onSaveEdit,
  onDiscardEdit,
  onReload,
  onSaved,
  onEditing,
  reason,
  onReasonChange,
  campaignLine,
  headingRef,
  next,
}: {
  view: ReviewItemView;
  onApprove: (
    view: ReviewItemView,
    name: string,
    revision: number
  ) => Promise<unknown>;
  onReject: (
    view: ReviewItemView,
    name: string,
    reason: string,
    revision: number
  ) => Promise<unknown>;
  onSaveEdit: SaveEdit;
  onDiscardEdit: DiscardEdit;
  onReload: () => void;
  onSaved: () => void;
  /** The item while leaving it would lose changes, else null. */
  onEditing: (view: ReviewItemView | null) => void;
  reason: string | null;
  onReasonChange: (reason: string | null) => void;
  campaignLine: string | null;
  headingRef: Ref<HTMLHeadingElement>;
  next: NextDraft | null;
}) {
  const name = useReviewerStore((state) => state.reviewer).trim();
  const formRef = useRef<HTMLDivElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const edit = useReviewEdit({
    view,
    name,
    onSaveEdit,
    onDiscardEdit,
    formRef,
    editButton,
  });
  useEffect(() => {
    if (!edit.dirty) return;
    onEditing(view);
    return () => onEditing(null);
  }, [edit.dirty, view, onEditing]);
  return (
    <>
      <ReviewItemPane
        view={view}
        edit={edit}
        formRef={formRef}
        campaignLine={campaignLine}
        headingRef={headingRef}
      />
      <ReviewDecision
        view={view}
        edit={edit}
        editButton={editButton}
        reason={reason}
        onReasonChange={onReasonChange}
        onApprove={(...args) => onApprove(view, ...args)}
        onReject={(...args) => onReject(view, ...args)}
        onReload={onReload}
        onSaved={onSaved}
        next={next}
      />
    </>
  );
}

/**
 * An empty Reviewing as is filled once per visit: from the local profile's
 * name, else from the name the last decision on this device was recorded with
 * (local auto-login leaves the profile name empty). The person can change or
 * clear it. Only a name is used, never the email.
 */
function usePrefilledReviewer() {
  const setReviewer = useReviewerStore((state) => state.setReviewer);
  const profileName = useAuthStore((state) => state.username)?.trim() ?? '';
  const rememberedName = useReviewerStore((state) => state.rememberedName);
  const name = profileName || rememberedName.trim();
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !name) return;
    prefilled.current = true;
    if (!useReviewerStore.getState().reviewer.trim()) setReviewer(name);
  }, [name, setReviewer]);
}
