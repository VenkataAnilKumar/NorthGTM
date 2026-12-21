// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { DsText } from '@/components/ui/ds-text';
import { Input } from '@/components/ui/input';
import { useHost } from '@/host';
import { useAuthStore } from '@/store/authStore';
import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { gtmErrorMessage, previewDeletion } from '../api';
import {
  deleteGtmRecords,
  linkedSessions,
  type LinkedSession,
} from '../deletion';
import { useReviewerStore } from '../reviewerStore';
import type {
  DeletionBlock,
  DeletionCounts,
  DeletionPreview,
  DeletionTarget,
} from '../types';
import { CountingLine, DeletionCountList } from './DeletionCounts';

const BLOCK_KEYS: Record<DeletionBlock, string> = {
  researching: 'layout.gtm-delete-blocked-researching',
  saving: 'layout.gtm-delete-blocked-saving',
  import_running: 'layout.gtm-delete-blocked-import',
};

interface Counted {
  preview: DeletionPreview;
  sessions: LinkedSession[];
}

interface DeleteRecordsDialogProps {
  /** What to delete; null keeps the dialog closed. */
  target: DeletionTarget | null;
  title: string;
  /** For accounts, the sentence that their import and places go too. */
  accounts?: 'one' | 'many';
  onClose: () => void;
  /** The records are deleted; the caller closes the dialog and moves on. */
  onDeleted: (counts: DeletionCounts) => void;
}

/**
 * Confirms and runs the delete of a run or accounts (D-1 to D-4, D-8,
 * D-10): counts what goes, names the linked Sessions, needs the person's
 * name, and explains a block or a failure in place.
 */
export default function DeleteRecordsDialog({
  target,
  title,
  accounts,
  onClose,
  onDeleted,
}: DeleteRecordsDialogProps) {
  const { t } = useTranslation();
  const ipcRenderer = useHost()?.ipcRenderer;
  const nameId = useId();
  const noteId = `${nameId}-note`;
  const [counted, setCounted] = useState<Counted | null>(null);
  const [countError, setCountError] = useState<string | null>(null);
  const [block, setBlock] = useState<DeletionBlock | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');
  const latest = useRef(0);
  const identity = useRef<{
    email: string | null;
    userId: number | null;
  } | null>(null);
  // The title stays while the dialog animates out.
  const [shownTitle, setShownTitle] = useState(title);
  if (target !== null && title !== shownTitle) setShownTitle(title);

  const count = async (counting: DeletionTarget) => {
    const request = ++latest.current;
    setCounted(null);
    setCountError(null);
    setBlock(null);
    try {
      const preview = await previewDeletion(counting);
      const sessions = preview.blocked
        ? []
        : await linkedSessions(
            'space_id' in counting ? counting.space_id : null,
            preview.session_ids
          );
      if (request !== latest.current) return;
      if (preview.blocked) setBlock(preview.blocked);
      else setCounted({ preview, sessions });
    } catch (caught) {
      if (request === latest.current) setCountError(gtmErrorMessage(caught));
    }
  };

  const targetKey = target ? JSON.stringify(target) : null;
  useEffect(() => {
    if (!target) {
      latest.current += 1;
      return;
    }
    // Sessions are deleted as the account that confirmed.
    const { email, user_id: userId } = useAuthStore.getState();
    identity.current = { email, userId };
    setName(useReviewerStore.getState().rememberedName);
    setFailure(null);
    setDeleting(false);
    void count(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- targetKey names the target
  }, [targetKey]);

  const remove = async () => {
    if (!target || !identity.current) return;
    const deletedBy = name.trim();
    setDeleting(true);
    setFailure(null);
    try {
      const outcome = await deleteGtmRecords(target, deletedBy, {
        identity: identity.current,
        ipcRenderer,
      });
      if (outcome.status === 'deleted') {
        useReviewerStore.getState().rememberName(deletedBy);
        onDeleted(outcome.counts);
      } else if (outcome.status === 'blocked') {
        setBlock(outcome.block);
      } else {
        setFailure(
          t('layout.gtm-delete-session-failed', { name: outcome.name })
        );
      }
    } catch (caught) {
      setFailure(
        t('layout.gtm-delete-failed', { message: gtmErrorMessage(caught) })
      );
    } finally {
      setDeleting(false);
    }
  };

  const counting = !counted && !countError && !block;
  const nameMissing = name.trim() === '';
  const confirm = () => {
    if (block) onClose();
    else if (countError && target) void count(target);
    else if (counted && !nameMissing && !deleting) void remove();
  };

  return (
    <ConfirmModal
      isOpen={target !== null}
      onClose={() => {
        if (!deleting) onClose();
      }}
      onConfirm={confirm}
      closeOnConfirm={false}
      title={shownTitle}
      confirmText={t(
        block
          ? 'layout.close'
          : deleting
            ? 'layout.deleting'
            : countError || failure
              ? 'layout.retry'
              : 'layout.delete'
      )}
      cancelText={t('layout.cancel')}
      hideCancel={block !== null}
      confirmVariant="primary"
      confirmTone="error"
      confirmDisabled={
        !block && !countError && (counting || nameMissing || deleting)
      }
      cancelDisabled={deleting}
    >
      {block ? (
        <DsText as="p" role="base" className="m-0">
          {t(BLOCK_KEYS[block])}
        </DsText>
      ) : (
        <div className="flex flex-col gap-ds-stack-related">
          {counting ? <CountingLine /> : null}
          {countError ? (
            <Alert tone="error">
              <AlertDescription>
                {t('layout.gtm-delete-count-failed', { message: countError })}
              </AlertDescription>
            </Alert>
          ) : null}
          {counted ? (
            <DeletionCountList
              runs={counted.preview.runs}
              drafts={counted.preview.drafts}
              contacts={counted.preview.contacts}
              sessions={counted.sessions}
            />
          ) : null}
          {accounts ? (
            <DsText as="p" role="base" className="m-0">
              {t(
                accounts === 'one'
                  ? 'layout.gtm-delete-account-also'
                  : 'layout.gtm-delete-accounts-also'
              )}
            </DsText>
          ) : null}
          <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-delete-stays')}
          </DsText>
          <div className="flex flex-col gap-ds-4">
            <Input
              id={nameId}
              title={t('layout.gtm-deleting-as')}
              aria-label={t('layout.gtm-deleting-as')}
              aria-describedby={nameMissing ? noteId : undefined}
              required
              disabled={deleting}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('layout.gtm-reviewer-name-placeholder')}
              autoComplete="name"
            />
            {nameMissing ? (
              <DsText
                as="p"
                id={noteId}
                role="meta"
                className="m-0 text-ds-ink-muted-default"
              >
                {t('layout.gtm-delete-needs-name')}
              </DsText>
            ) : null}
          </div>
          {failure ? (
            <Alert tone="error" role="alert">
              <AlertDescription>{failure}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      )}
    </ConfirmModal>
  );
}
