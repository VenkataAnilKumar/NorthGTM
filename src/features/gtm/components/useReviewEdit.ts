// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { useEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { GtmApiError, gtmErrorMessage } from '../api';
import type { EditOutput, ReviewItemView } from '../types';
import { editableOutput, emptyFields } from './EditForm';

/** The Brain refused because the item changed after it was loaded. */
export function isConflict(caught: unknown): boolean {
  return caught instanceof GtmApiError && caught.status === 409;
}

/** The draft was deleted with its run or account (D-11). */
export function isDeleted(caught: unknown): boolean {
  return caught instanceof GtmApiError && caught.status === 404;
}

export type SaveEdit = (
  id: string,
  editor: string,
  revision: number,
  output: EditOutput
) => Promise<unknown>;

export type DiscardEdit = (
  id: string,
  editor: string,
  revision: number
) => Promise<unknown>;

export type ReviewEdit = ReturnType<typeof useReviewEdit>;

/**
 * Editing one item: the form shows in the item column and its buttons in the
 * decision column, so both read it from here.
 */
export function useReviewEdit({
  view,
  name,
  onSaveEdit,
  onDiscardEdit,
  formRef,
  editButton,
}: {
  view: ReviewItemView;
  /** The trimmed name in Reviewing as. */
  name: string;
  onSaveEdit: SaveEdit;
  onDiscardEdit: DiscardEdit;
  /** The open form, and the button that opened it, for focus. */
  formRef: RefObject<HTMLDivElement>;
  editButton: RefObject<HTMLButtonElement>;
}) {
  const { t } = useTranslation();
  const { item } = view;
  // The form's value while open, and what it started from, to tell whether
  // leaving would lose changes.
  const [value, setValue] = useState<EditOutput | null>(null);
  const [startedFrom, setStartedFrom] = useState('');
  const [invalid, setInvalid] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState<'edited' | 'original'>('edited');
  const [announcement, setAnnouncement] = useState('');
  const [returnToEdit, setReturnToEdit] = useState(false);
  useEffect(() => {
    if (returnToEdit && !value) {
      editButton.current?.focus();
      setReturnToEdit(false);
    }
  }, [returnToEdit, value, editButton]);
  const opened = useRef(false);
  useEffect(() => {
    if (!value) {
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
  }, [value, formRef]);
  const idPrefix = `gtm-edit-${item.id}`;
  const focusField = (path: string) =>
    requestAnimationFrame(() =>
      document.getElementById(`${idPrefix}-${path}`)?.focus()
    );
  const hasSubject = view.draft
    ? view.draft.channel === 'email'
    : view.sequence
      ? view.sequence.emails[0]?.channel === 'email'
      : true;

  const failed = (caught: unknown) => {
    if (isConflict(caught)) {
      setConflict(true);
      return;
    }
    if (isDeleted(caught)) {
      setError(t('layout.gtm-draft-deleted'));
      return;
    }
    setError(t('layout.gtm-save-failed', { message: gtmErrorMessage(caught) }));
    const field = caught instanceof GtmApiError ? caught.field : null;
    if (field && document.getElementById(`${idPrefix}-${field}`)) {
      setInvalid([field]);
      focusField(field);
    }
  };

  const start = () => {
    const from = editableOutput(view);
    setValue(from);
    setStartedFrom(JSON.stringify(from));
    setInvalid([]);
    setError(null);
    setConflict(false);
    setAnnouncement('');
  };

  const close = () => {
    setValue(null);
    setInvalid([]);
    setError(null);
    setReturnToEdit(true);
  };

  const save = async () => {
    if (!value) return;
    const empty = emptyFields(value, hasSubject);
    if (empty.length > 0) {
      setInvalid(empty);
      focusField(empty[0]);
      return;
    }
    setSaving(true);
    setError(null);
    setConflict(false);
    try {
      await onSaveEdit(item.id, name, item.revision, value);
      setVersion('edited');
      setAnnouncement(t('layout.gtm-edit-saved'));
      close();
    } catch (caught) {
      failed(caught);
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    setDiscarding(true);
    setError(null);
    setConflict(false);
    try {
      await onDiscardEdit(item.id, name, item.revision);
      setVersion('edited');
      setReturnToEdit(true);
    } catch (caught) {
      failed(caught);
    } finally {
      setDiscarding(false);
    }
  };

  /** Drop what's here and show the item as the Brain has it now. */
  const reset = () => {
    setConflict(false);
    setValue(null);
    setInvalid([]);
  };

  const edited = view.edited_by !== null && view.original !== null;
  return {
    value,
    setValue,
    /** The form holds changes that leaving would lose. */
    dirty: value !== null && JSON.stringify(value) !== startedFrom,
    /** A person edited the item, so its original can be shown too. */
    edited,
    showOriginal: edited && version === 'original' && !value,
    version,
    setVersion,
    invalid,
    idPrefix,
    saving,
    discarding,
    conflict,
    setConflict,
    error,
    announcement,
    start,
    close,
    save,
    discard,
    reset,
  };
}
