// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useEffect, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage } from '../api';
import { useReviewerStore } from '../reviewerStore';
import type { ReviewItemView } from '../types';
import ApprovedActions from './ApprovedActions';
import { outputKindOf } from './ContentViews';
import {
  CheckList,
  ROW_LINE_CLASS,
  useFormatTime,
  useQualifiedCheckLabel,
} from './Evidence';
import { isConflict, isDeleted, type ReviewEdit } from './useReviewEdit';

/** The next draft, offered once one was approved and others still wait. */
export interface NextDraft {
  /** Drafts still pending in the Space. */
  waiting: number;
  onNext: () => void;
}

/** An item's checks, then the decision on it and who makes it. */
export default function ReviewDecision({
  view,
  edit,
  editButton,
  reason,
  onReasonChange,
  onApprove,
  onReject,
  onReload,
  onSaved,
  next = null,
}: {
  view: ReviewItemView;
  edit: ReviewEdit;
  editButton: Ref<HTMLButtonElement>;
  /** The reason typed so far; null while the item isn't being rejected. */
  reason: string | null;
  onReasonChange: (reason: string | null) => void;
  /** `revision` is the item's revision as loaded; a newer one is refused. */
  onApprove: (name: string, revision: number) => Promise<unknown>;
  onReject: (
    name: string,
    reason: string,
    revision: number
  ) => Promise<unknown>;
  /** Load the item again, after a conflict. */
  onReload: () => void;
  /** The approved item was saved to the drafts folder. */
  onSaved: () => void;
  next?: NextDraft | null;
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const { item } = view;
  const name = useReviewerStore((state) => state.reviewer).trim();
  const pending = item.status === 'pending';
  // Focus lands on who approved it, as Approve is gone.
  const decidedLine = useRef<HTMLParagraphElement>(null);
  const justApproved = next !== null;
  useEffect(() => {
    if (justApproved) decidedLine.current?.focus();
  }, [justApproved]);

  return (
    <div className="scrollbar-always-visible flex shrink-0 flex-col gap-ds-16 px-ds-2 @min-[960px]:w-[288px] @min-[960px]:overflow-y-auto">
      {/* A sequence shows each email's checks under that email; an original
          shown beside an edit has none, as only the edit is checked. */}
      {justApproved ||
      edit.showOriginal ||
      outputKindOf(view) === 'sequence' ? null : (
        <div className="flex flex-col gap-ds-8">
          <DsText as="h3" role="body-large" weight="semibold" className="m-0">
            {t('layout.gtm-checks-title')}
          </DsText>
          <CheckList checks={item.checks} />
        </div>
      )}
      {pending ? (
        <Decide
          view={view}
          edit={edit}
          editButton={editButton}
          reason={reason}
          onReasonChange={onReasonChange}
          onApprove={onApprove}
          onReject={onReject}
          onReload={onReload}
        />
      ) : (
        <>
          <p ref={decidedLine} tabIndex={-1} className="m-0 outline-none">
            <DsText as="span" role="body-large" weight="semibold">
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
          </p>
          {item.reason ? (
            <DsText role="base" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-decided-reason', { reason: item.reason })}
            </DsText>
          ) : null}
          {item.status === 'approved' ? (
            <>
              {justApproved ? null : <ReviewingAs />}
              <ApprovedActions view={view} saveAs={name} onSaved={onSaved} />
            </>
          ) : null}
        </>
      )}
      <DsText role="meta" className="m-0 text-ds-ink-muted-default">
        {pending ? <>{t('layout.gtm-decision-final')} </> : null}
        {t('layout.gtm-nothing-sent')}
      </DsText>
      {next ? (
        <div
          className={cn(
            ROW_LINE_CLASS,
            'flex flex-wrap items-center gap-ds-12 pt-ds-12'
          )}
        >
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={next.onNext}
          >
            {t(
              next.waiting > 0
                ? 'layout.gtm-next-draft'
                : 'layout.gtm-back-to-review'
            )}
          </Button>
          {next.waiting > 0 ? (
            <DsText role="meta" className="m-0 text-ds-ink-muted-default">
              {t('layout.gtm-review-pending-count', { count: next.waiting })}
            </DsText>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ReviewingAs() {
  const { t } = useTranslation();
  const reviewer = useReviewerStore((state) => state.reviewer);
  const setReviewer = useReviewerStore((state) => state.setReviewer);
  return (
    <Input
      size="sm"
      title={t('layout.gtm-reviewing-as')}
      aria-label={t('layout.gtm-reviewing-as')}
      required
      value={reviewer}
      onChange={(event) => setReviewer(event.target.value)}
      placeholder={t('layout.gtm-reviewer-name-placeholder')}
      autoComplete="name"
    />
  );
}

/** Approve, Reject and Edit, or the buttons of an open form. */
function Decide({
  view,
  edit,
  editButton,
  reason,
  onReasonChange,
  onApprove,
  onReject,
  onReload,
}: {
  view: ReviewItemView;
  edit: ReviewEdit;
  editButton: Ref<HTMLButtonElement>;
  reason: string | null;
  onReasonChange: (reason: string | null) => void;
  onApprove: (name: string, revision: number) => Promise<unknown>;
  onReject: (
    name: string,
    reason: string,
    revision: number
  ) => Promise<unknown>;
  onReload: () => void;
}) {
  const { t } = useTranslation();
  const checkLabel = useQualifiedCheckLabel();
  const name = useReviewerStore((state) => state.reviewer).trim();
  const { item } = view;
  const rejecting = reason !== null;
  const [deciding, setDeciding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<'cancel' | 'discard' | null>(
    null
  );
  const rejectButton = useRef<HTMLButtonElement>(null);
  const [returnToReject, setReturnToReject] = useState(false);
  useEffect(() => {
    if (returnToReject && !rejecting) {
      rejectButton.current?.focus();
      setReturnToReject(false);
    }
  }, [returnToReject, rejecting]);

  const busy = deciding || edit.discarding;
  const failed = item.checks.filter((check) => !check.passed);
  const checksFail = failed.length > 0;
  const blocked = checksFail
    ? t('layout.gtm-approve-blocked', {
        checks: failed.map((check) => checkLabel(check)).join(', '),
      })
    : name
      ? null
      : t('layout.gtm-approve-needs-reviewer');
  const blockedId = `gtm-approve-blocked-${item.id}`;
  const nameId = `gtm-needs-name-${item.id}`;
  const needsName = name
    ? null
    : t(
        rejecting
          ? 'layout.gtm-approve-needs-reviewer'
          : 'layout.gtm-edit-needs-reviewer'
      );

  const decide = async (action: () => Promise<unknown>) => {
    setDeciding(true);
    setError(null);
    try {
      await action();
      // The name this decision was recorded with fills the field next visit.
      useReviewerStore.getState().rememberName(name);
    } catch (caught) {
      if (isConflict(caught)) edit.setConflict(true);
      else if (isDeleted(caught)) setError(t('layout.gtm-draft-deleted'));
      else
        setError(
          t('layout.gtm-decision-failed', { message: gtmErrorMessage(caught) })
        );
    } finally {
      setDeciding(false);
    }
  };

  return (
    <div className="flex flex-col gap-ds-12">
      <ReviewingAs />
      {reason !== null ? (
        <Textarea
          title={t('layout.gtm-reject-reason')}
          aria-label={t('layout.gtm-reject-reason')}
          required
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
        />
      ) : null}
      {error ? (
        <Alert tone="error">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {edit.conflict ? (
        <Alert tone="error">
          <AlertDescription className="flex flex-col items-start gap-ds-8">
            <span>{t('layout.gtm-edit-conflict')}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                edit.reset();
                onReload();
              }}
            >
              {t('layout.gtm-reload')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}
      {edit.error ? (
        <Alert tone="error">
          <AlertDescription>{edit.error}</AlertDescription>
        </Alert>
      ) : null}
      {blocked && !edit.value && !rejecting ? (
        <DsText
          id={blockedId}
          role="meta"
          className={cn(
            'm-0',
            checksFail
              ? 'text-ds-text-error-default-default'
              : 'text-ds-ink-muted-default'
          )}
        >
          {blocked}
        </DsText>
      ) : null}
      {needsName && !edit.value ? (
        <DsText
          id={nameId}
          role="meta"
          className="m-0 text-ds-ink-muted-default"
        >
          {needsName}
        </DsText>
      ) : null}
      <div className="flex flex-wrap items-center gap-ds-8">
        {edit.value ? (
          <>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={edit.saving}
              onClick={() => void edit.save()}
            >
              {edit.saving ? t('layout.gtm-saving') : t('layout.gtm-save-edit')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={edit.saving}
              onClick={() =>
                edit.dirty ? setConfirming('cancel') : edit.close()
              }
            >
              {t('layout.cancel')}
            </Button>
          </>
        ) : reason !== null ? (
          <>
            <Button
              type="button"
              variant="primary"
              tone="error"
              size="sm"
              disabled={busy || !name || !reason.trim()}
              aria-describedby={name ? undefined : nameId}
              onClick={() =>
                void decide(() => onReject(name, reason.trim(), item.revision))
              }
            >
              {t('layout.gtm-reject-confirm')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => {
                onReasonChange(null);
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
              variant={checksFail ? 'secondary' : 'primary'}
              size="sm"
              disabled={busy || blocked !== null}
              aria-describedby={blocked ? blockedId : undefined}
              onClick={() => void decide(() => onApprove(name, item.revision))}
            >
              {t('layout.gtm-approve')}
            </Button>
            <Button
              ref={rejectButton}
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => onReasonChange('')}
            >
              {t('layout.gtm-reject')}
            </Button>
            {/* With a failing check, editing is the way on. */}
            <Button
              ref={editButton}
              type="button"
              variant={checksFail ? 'primary' : 'secondary'}
              size="sm"
              disabled={busy || !name}
              aria-describedby={name ? undefined : nameId}
              onClick={edit.start}
            >
              {t('layout.gtm-edit')}
            </Button>
            {edit.edited ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy || !name}
                aria-describedby={name ? undefined : nameId}
                onClick={() => setConfirming('discard')}
              >
                {t('layout.gtm-discard-edit')}
              </Button>
            ) : null}
          </>
        )}
      </div>
      <ConfirmModal
        isOpen={confirming === 'cancel'}
        onClose={() => setConfirming(null)}
        onConfirm={edit.close}
        title={t('layout.gtm-cancel-edit-title')}
        message={t('layout.gtm-cancel-edit-body')}
        confirmText={t('layout.gtm-discard')}
        cancelText={t('layout.gtm-keep-editing')}
      />
      <ConfirmModal
        isOpen={confirming === 'discard'}
        onClose={() => setConfirming(null)}
        onConfirm={() => void edit.discard()}
        title={t('layout.gtm-discard-edit-title')}
        message={t('layout.gtm-discard-edit-body')}
        confirmText={t('layout.gtm-discard-edit')}
      />
    </div>
  );
}
