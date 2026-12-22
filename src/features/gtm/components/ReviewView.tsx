// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import HomeHubEmptyState from '@/components/Home/components/HomeHubEmptyState';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tag } from '@/components/ui/tag';
import { Textarea } from '@/components/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAuthStore } from '@/store/authStore';
import { Inbox } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { GtmApiError, gtmErrorMessage } from '../api';
import { useReviewerStore } from '../reviewerStore';
import type {
  Campaign,
  EditOutput,
  ReviewItemView,
  ReviewStatus,
} from '../types';
import ApprovedActions from './ApprovedActions';
import { OutputView, outputKindOf } from './ContentViews';
import DigestView from './DigestView';
import EditForm, { editableOutput, emptyFields } from './EditForm';
import {
  BriefView,
  CheckList,
  useFormatTime,
  useQualifiedCheckLabel,
} from './Evidence';
import { StartedByAgentLine } from './RunActivity';

/** Unfiltered, Review lists the newest this many items of a status. */
export const REVIEW_LIST_LIMIT = 200;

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
  ) => Promise<unknown>;
  onReject: (
    id: string,
    reviewer: string,
    reason: string,
    revision: number
  ) => Promise<unknown>;
  onSaveEdit: (
    id: string,
    editor: string,
    revision: number,
    output: EditOutput
  ) => Promise<unknown>;
  onDiscardEdit: (
    id: string,
    editor: string,
    revision: number
  ) => Promise<unknown>;
  /** Go to Accounts, from the empty state. */
  onOpenAccounts?: () => void;
  /** The Space's campaigns, for the filter and the cards' campaign line. */
  campaigns?: Campaign[];
  /** The campaign filter; null shows every item (C-12). */
  campaign?: string | null;
  onCampaignChange?: (campaign: string | null) => void;
  /** Items not loaded yet; 0 when all are. */
  moreCount?: number;
  /** Loads the next items; focus then moves to the first new one. */
  onShowMore?: () => Promise<void>;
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
}: ReviewViewProps) {
  const { t } = useTranslation();
  const campaignNames = new Map(campaigns.map((item) => [item.id, item.name]));
  const filtered = campaign
    ? (campaigns.find((item) => item.id === campaign) ?? null)
    : null;
  const reviewer = useReviewerStore((state) => state.reviewer);
  const setReviewer = useReviewerStore((state) => state.setReviewer);
  const reviewerName = reviewer.trim();
  // An empty field is filled once per visit: from the local profile's name,
  // else from the name the last decision on this device was recorded with
  // (local auto-login leaves the profile name empty). The person can change
  // or clear it. Only a name is used, never the email.
  const profileName = useAuthStore((state) => state.username)?.trim() ?? '';
  const rememberedName = useReviewerStore((state) => state.rememberedName);
  const prefillName = profileName || rememberedName.trim();
  const prefilled = useRef(false);
  useEffect(() => {
    if (prefilled.current || !prefillName) return;
    prefilled.current = true;
    if (!useReviewerStore.getState().reviewer.trim()) setReviewer(prefillName);
  }, [prefillName, setReviewer]);

  // Focus after a decision: when the decided card leaves the list, its
  // neighbour's heading (next, else previous) or the empty-state heading
  // takes focus, so keyboard and screen reader users keep their place.
  const cardHeadings = useRef(new Map<string, HTMLHeadingElement>());
  const emptyHeading = useRef<HTMLHeadingElement>(null);
  const [decided, setDecided] = useState<{ id: string; index: number } | null>(
    null
  );
  const onDecided = useCallback(
    (id: string, index: number) => setDecided({ id, index }),
    []
  );
  useEffect(() => {
    if (!decided) return;
    // Still listed (the queue has not refreshed yet): keep waiting.
    if (items.some((view) => view.item.id === decided.id)) return;
    const target = items[decided.index] ?? items[decided.index - 1];
    const heading = target
      ? cardHeadings.current.get(target.item.id)
      : emptyHeading.current;
    heading?.focus();
    setDecided(null);
  }, [decided, items]);
  // A new filter starts a new list; an earlier decision no longer applies.
  useEffect(() => setDecided(null), [status, campaign]);

  // Show more moves focus to the first item it added, as its button may go.
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  useEffect(() => {
    if (focusIndex === null) return;
    const view = items[focusIndex];
    if (view) cardHeadings.current.get(view.item.id)?.focus();
    setFocusIndex(null);
  }, [focusIndex, items]);
  const showMore = async () => {
    if (!onShowMore) return;
    const before = items.length;
    await onShowMore();
    setFocusIndex(before);
  };

  return (
    <div className="scrollbar-always-visible flex min-h-0 flex-1 flex-col gap-ds-16 overflow-y-auto p-ds-16">
      <Alert tone="information" role="note">
        <AlertDescription>
          {t('layout.gtm-review-description')}
        </AlertDescription>
      </Alert>
      <div className="flex flex-col gap-ds-4">
        {/* A name needs a short field, not the pane's width. The hint below
            keeps the full width: only the field is bounded. */}
        <div className="max-w-sm">
          <Input
            title={t('layout.gtm-reviewing-as')}
            aria-label={t('layout.gtm-reviewing-as')}
            aria-describedby="gtm-reviewing-as-hint"
            required
            value={reviewer}
            onChange={(event) => setReviewer(event.target.value)}
            placeholder={t('layout.gtm-reviewer-name-placeholder')}
            autoComplete="name"
          />
        </div>
        <DsText
          id="gtm-reviewing-as-hint"
          role="meta"
          className="m-0 text-ds-ink-muted-default"
        >
          {t('layout.gtm-reviewing-as-hint')}
        </DsText>
      </div>
      <div className="flex flex-wrap items-center gap-ds-12">
        <ToggleGroup
          type="single"
          value={status}
          onValueChange={(value) => {
            if (value) onStatusChange(value as ReviewStatus);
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
              onCampaignChange(value === ALL_CAMPAIGNS ? null : value);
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
        <Alert tone="error">
          <AlertDescription className="flex items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-review-error', { message: error.message })}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {loading && items.length === 0 && !error ? (
        <div
          role="status"
          aria-label={t('layout.gtm-review-loading')}
          className="flex flex-col gap-ds-8"
        >
          <Skeleton className="h-ds-control-md w-full" />
          <Skeleton className="h-ds-control-md w-full" />
        </div>
      ) : items.length === 0 && !error ? (
        <HomeHubEmptyState
          icon={Inbox}
          headingLevel="h2"
          headingRef={emptyHeading}
          title={
            filtered
              ? t('layout.gtm-review-empty-campaign', { name: filtered.name })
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
      ) : (
        <ul
          aria-label={t('layout.gtm-review')}
          className="m-0 flex list-none flex-col gap-ds-16 p-0"
        >
          {items.map((view, index) => (
            <li key={view.item.id}>
              <ReviewCard
                view={view}
                reviewer={reviewerName}
                onApprove={onApprove}
                onReject={onReject}
                onSaveEdit={onSaveEdit}
                onDiscardEdit={onDiscardEdit}
                onReload={onRetry}
                campaignLine={
                  view.campaign_id
                    ? campaignNames.has(view.campaign_id)
                      ? t('layout.gtm-review-campaign', {
                          name: campaignNames.get(view.campaign_id),
                        })
                      : t('layout.gtm-review-campaign-deleted')
                    : null
                }
                index={index}
                onDecided={onDecided}
                headingRef={(node) => {
                  if (node) cardHeadings.current.set(view.item.id, node);
                  else cardHeadings.current.delete(view.item.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {moreCount > 0 && onShowMore ? (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => void showMore()}
        >
          {t('layout.gtm-review-show-more', {
            count: Math.min(100, moreCount),
          })}
        </Button>
      ) : null}
    </div>
  );
}

function ReviewCard({
  view,
  reviewer: name,
  onApprove,
  onReject,
  onSaveEdit,
  onDiscardEdit,
  onReload,
  campaignLine,
  index,
  onDecided,
  headingRef,
}: {
  view: ReviewItemView;
  /** Trimmed name from "Reviewing as"; empty until it is set. */
  reviewer: string;
  onApprove: ReviewViewProps['onApprove'];
  onReject: ReviewViewProps['onReject'];
  onSaveEdit: ReviewViewProps['onSaveEdit'];
  onDiscardEdit: ReviewViewProps['onDiscardEdit'];
  /** Load the queue again, after a conflict. */
  onReload: () => void;
  /** "Campaign: {{name}}", or that its campaign was deleted. */
  campaignLine: string | null;
  /** Position in the list when the decision was made. */
  index: number;
  /** Called once a decision is recorded, to move focus on. */
  onDecided: (id: string, index: number) => void;
  headingRef: (node: HTMLHeadingElement | null) => void;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const checkLabel = useQualifiedCheckLabel();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rejectButton = useRef<HTMLButtonElement>(null);
  const [returnToReject, setReturnToReject] = useState(false);
  useEffect(() => {
    if (returnToReject && !rejecting) {
      rejectButton.current?.focus();
      setReturnToReject(false);
    }
  }, [returnToReject, rejecting]);

  // Editing (Phase 4.5): the form's value while open, and what it started
  // from, to tell whether Cancel would lose changes.
  const [editing, setEditing] = useState<EditOutput | null>(null);
  const [editStart, setEditStart] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<'cancel' | 'discard' | null>(
    null
  );
  const [version, setVersion] = useState<'edited' | 'original'>('edited');
  const [announcement, setAnnouncement] = useState('');
  const editButton = useRef<HTMLButtonElement>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const [returnToEdit, setReturnToEdit] = useState(false);
  useEffect(() => {
    if (returnToEdit && !editing) {
      editButton.current?.focus();
      setReturnToEdit(false);
    }
  }, [returnToEdit, editing]);
  const opened = useRef(false);
  useEffect(() => {
    if (!editing) {
      opened.current = false;
      return;
    }
    if (opened.current) return;
    opened.current = true;
    // The first text field; a battlecard starts with remove buttons.
    const form = formRef.current;
    (
      form?.querySelector<HTMLElement>('input, textarea') ??
      form?.querySelector<HTMLElement>('button')
    )?.focus();
  }, [editing]);
  const idPrefix = `gtm-edit-${view.item.id}`;
  const focusField = (path: string) =>
    requestAnimationFrame(() =>
      document.getElementById(`${idPrefix}-${path}`)?.focus()
    );

  const { item, draft, brief } = view;
  const pending = item.status === 'pending';
  const edited = view.edited_by !== null && view.original !== null;
  const showOriginal = edited && version === 'original' && !editing;
  const hasSubject = view.draft
    ? view.draft.channel === 'email'
    : view.sequence
      ? view.sequence.emails[0]?.channel === 'email'
      : true;
  const editBlockedId = `gtm-edit-blocked-${item.id}`;
  const failed = item.checks.filter((check) => !check.passed);
  const approveBlockedReason =
    failed.length > 0
      ? t('layout.gtm-approve-blocked', {
          checks: failed.map((check) => checkLabel(check)).join(', '),
        })
      : !name
        ? t('layout.gtm-approve-needs-reviewer')
        : null;
  const blockedId = `gtm-approve-blocked-${item.id}`;
  const rejectBlockedReason = t('layout.gtm-approve-needs-reviewer');

  const decide = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      // The name this decision was recorded with fills the field next visit.
      useReviewerStore.getState().rememberName(name);
      // `index` is the position when the button was pressed: the list may
      // already have refreshed without this card.
      onDecided(item.id, index);
    } catch (caught) {
      if (isConflict(caught)) setConflict(true);
      else if (isDeleted(caught)) setError(t('layout.gtm-draft-deleted'));
      else
        setError(
          t('layout.gtm-decision-failed', {
            message: gtmErrorMessage(caught),
          })
        );
    } finally {
      setBusy(false);
    }
  };

  const editFailed = (caught: unknown) => {
    if (isConflict(caught)) {
      setConflict(true);
      return;
    }
    if (isDeleted(caught)) {
      setEditError(t('layout.gtm-draft-deleted'));
      return;
    }
    setEditError(
      t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) })
    );
    const field = caught instanceof GtmApiError ? caught.field : null;
    if (field && document.getElementById(`${idPrefix}-${field}`)) {
      setInvalid([field]);
      focusField(field);
    }
  };

  const startEditing = () => {
    const value = editableOutput(view);
    setEditing(value);
    setEditStart(JSON.stringify(value));
    setInvalid([]);
    setEditError(null);
    setConflict(false);
    setAnnouncement('');
  };

  const closeForm = () => {
    setEditing(null);
    setInvalid([]);
    setEditError(null);
    setReturnToEdit(true);
  };

  const save = async () => {
    if (!editing) return;
    const empty = emptyFields(editing, hasSubject);
    if (empty.length > 0) {
      setInvalid(empty);
      focusField(empty[0]);
      return;
    }
    setSaving(true);
    setEditError(null);
    setConflict(false);
    try {
      await onSaveEdit(item.id, name, item.revision, editing);
      setVersion('edited');
      setAnnouncement(t('layout.gtm-edit-saved'));
      closeForm();
    } catch (caught) {
      editFailed(caught);
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    setBusy(true);
    setEditError(null);
    setConflict(false);
    try {
      await onDiscardEdit(item.id, name, item.revision);
      setVersion('edited');
      setReturnToEdit(true);
    } catch (caught) {
      editFailed(caught);
    } finally {
      setBusy(false);
    }
  };

  const kind = outputKindOf(view);
  const shown = showOriginal && view.original ? view.original : view;
  const output =
    view.sequence ?? view.battlecard ?? view.launch_kit ?? draft ?? null;
  // A digest's figures stay as made; an edit changes only its summary.
  const digest = shown.digest ?? view.digest ?? null;
  const title =
    view.digest?.export.name ??
    brief?.account_id ??
    output?.account_id ??
    item.subject_id;

  return (
    <Card
      data-status={item.status}
      className="flex flex-col gap-ds-16 p-ds-card-inset"
    >
      <div className="flex flex-wrap items-center gap-ds-12">
        {/* Focus lands here after the card above it is decided. */}
        <h3 ref={headingRef} tabIndex={-1} className="m-0 outline-none">
          <DsText as="span" role="title" weight="semibold">
            {title}
          </DsText>
        </h3>
        <Tag
          size="xs"
          variant="outline"
          emphasis="default"
          tone="neutral"
          text={t(`layout.gtm-kind-${kind}`)}
        />
        {edited ? (
          <Tag
            size="xs"
            variant="outline"
            emphasis="default"
            tone="neutral"
            text={t('layout.gtm-edited')}
          />
        ) : null}
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {formatTime(view.created_at)}
        </DsText>
        {campaignLine ? (
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {campaignLine}
          </DsText>
        ) : null}
        <StartedByAgentLine startedByAgent={view.started_by_agent} />
      </div>
      {edited ? (
        <DsText role="meta" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-edited-by', {
            name: view.edited_by ?? '',
            time: formatTime(view.edited_at),
          })}
        </DsText>
      ) : null}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      {edited && !editing ? (
        <ToggleGroup
          type="single"
          value={version}
          onValueChange={(value) => {
            if (value) setVersion(value as 'edited' | 'original');
          }}
          aria-label={t('layout.gtm-version')}
          className="justify-start"
        >
          <ToggleGroupItem value="edited">
            {t('layout.gtm-version-edited')}
          </ToggleGroupItem>
          <ToggleGroupItem value="original">
            {t('layout.gtm-version-original')}
          </ToggleGroupItem>
        </ToggleGroup>
      ) : null}

      {editing ? (
        <div ref={formRef}>
          <EditForm
            view={view}
            value={editing}
            onChange={setEditing}
            invalid={invalid}
            idPrefix={idPrefix}
          />
        </div>
      ) : digest ? (
        <DigestView runId={view.run_id} digest={digest} placement="review" />
      ) : output ? (
        <OutputView
          output={shown}
          brief={brief}
          checks={showOriginal ? [] : item.checks}
        />
      ) : (
        <DsText role="base" className="m-0 text-ds-ink-muted-default">
          {t('layout.gtm-review-no-draft')}
        </DsText>
      )}

      {/* A sequence shows each email's checks under that email; an original
          shown beside an edit has none, as only the edit is checked. */}
      {kind !== 'sequence' && !showOriginal ? (
        <div className="flex flex-col gap-ds-8">
          <DsText as="h4" role="base" weight="semibold" className="m-0">
            {t('layout.gtm-checks-title')}
          </DsText>
          <CheckList checks={item.checks} />
        </div>
      ) : null}

      {brief ? (
        <details className="flex flex-col gap-ds-12">
          <summary className="cursor-pointer text-ds-text-base font-semibold text-ds-ink-default-default">
            {t('layout.gtm-review-evidence')}
          </summary>
          <div className="pt-ds-12">
            <BriefView brief={brief} />
          </div>
        </details>
      ) : null}

      {pending ? (
        <div className="flex flex-col gap-ds-12">
          {name ? (
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-decision-recorded-as', { name })}
            </DsText>
          ) : null}
          {rejecting ? (
            <Textarea
              title={t('layout.gtm-reject-reason')}
              aria-label={t('layout.gtm-reject-reason')}
              required
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          ) : null}
          {error ? (
            <Alert tone="error">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          {conflict ? (
            <Alert tone="error">
              <AlertDescription className="flex items-center justify-between gap-ds-12">
                <span>{t('layout.gtm-edit-conflict')}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setConflict(false);
                    setEditing(null);
                    setInvalid([]);
                    onReload();
                  }}
                >
                  {t('layout.gtm-reload')}
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}
          {editError ? (
            <Alert tone="error">
              <AlertDescription>{editError}</AlertDescription>
            </Alert>
          ) : null}
          <div className="flex flex-wrap items-center gap-ds-8">
            {editing ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={saving}
                  onClick={() => void save()}
                >
                  {saving ? t('layout.gtm-saving') : t('layout.gtm-save-edit')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => {
                    if (JSON.stringify(editing) === editStart) closeForm();
                    else setConfirming('cancel');
                  }}
                >
                  {t('layout.cancel')}
                </Button>
              </>
            ) : rejecting ? (
              <>
                <Button
                  type="button"
                  variant="primary"
                  tone="error"
                  size="sm"
                  disabled={busy || !name || !reason.trim()}
                  aria-describedby={!name ? blockedId : undefined}
                  onClick={() =>
                    void decide(() =>
                      onReject(item.id, name, reason.trim(), item.revision)
                    )
                  }
                >
                  {t('layout.gtm-reject-confirm')}
                </Button>
                {!name ? blockedReason(blockedId, rejectBlockedReason) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setRejecting(false);
                    setReason('');
                    setReturnToReject(true);
                  }}
                >
                  {t('layout.cancel')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={busy || approveBlockedReason !== null}
                  aria-describedby={
                    approveBlockedReason ? blockedId : undefined
                  }
                  onClick={() =>
                    void decide(() => onApprove(item.id, name, item.revision))
                  }
                >
                  {t('layout.gtm-approve')}
                </Button>
                {/* The reason sits right after Approve, in reading order. */}
                {approveBlockedReason
                  ? blockedReason(blockedId, approveBlockedReason)
                  : null}
                <Button
                  ref={rejectButton}
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => setRejecting(true)}
                >
                  {t('layout.gtm-reject')}
                </Button>
                <Button
                  ref={editButton}
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={busy || !name}
                  aria-describedby={!name ? editBlockedId : undefined}
                  onClick={startEditing}
                >
                  {t('layout.gtm-edit')}
                </Button>
                {edited ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busy || !name}
                    aria-describedby={!name ? editBlockedId : undefined}
                    onClick={() => setConfirming('discard')}
                  >
                    {t('layout.gtm-discard-edit')}
                  </Button>
                ) : null}
                {!name
                  ? blockedReason(
                      editBlockedId,
                      t('layout.gtm-edit-needs-reviewer')
                    )
                  : null}
              </>
            )}
          </div>
          <ConfirmModal
            isOpen={confirming === 'cancel'}
            onClose={() => setConfirming(null)}
            onConfirm={closeForm}
            title={t('layout.gtm-cancel-edit-title')}
            message={t('layout.gtm-cancel-edit-body')}
            confirmText={t('layout.gtm-discard')}
            cancelText={t('layout.gtm-keep-editing')}
          />
          <ConfirmModal
            isOpen={confirming === 'discard'}
            onClose={() => setConfirming(null)}
            onConfirm={() => void discard()}
            title={t('layout.gtm-discard-edit-title')}
            message={t('layout.gtm-discard-edit-body')}
            confirmText={t('layout.gtm-discard-edit')}
          />
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-decision-final')}
          </DsText>
        </div>
      ) : (
        <div className="flex flex-col gap-ds-4">
          <DsText role="base" weight="semibold" className="m-0">
            {t(
              item.status === 'approved'
                ? 'layout.gtm-decided-approved'
                : 'layout.gtm-decided-rejected',
              {
                name: item.decided_by ?? '',
                time: formatTime(item.decided_at),
              }
            )}
          </DsText>
          {item.reason ? (
            <DsText role="base" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-decided-reason', { reason: item.reason })}
            </DsText>
          ) : null}
          {item.status === 'approved' ? (
            <ApprovedActions view={view} saveAs={name} onSaved={onReload} />
          ) : null}
        </div>
      )}
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-nothing-sent')}
      </DsText>
    </Card>
  );
}

/** Why a decision button is disabled, linked to it with aria-describedby. */
function blockedReason(id: string, text: string) {
  return (
    <DsText id={id} role="meta" className="m-0 text-ds-ink-muted-default">
      {text}
    </DsText>
  );
}

/** The Brain refused because the item changed after it was loaded. */
function isConflict(caught: unknown): boolean {
  return caught instanceof GtmApiError && caught.status === 409;
}

/** The draft was deleted with its run or account (D-11). */
function isDeleted(caught: unknown): boolean {
  return caught instanceof GtmApiError && caught.status === 404;
}
