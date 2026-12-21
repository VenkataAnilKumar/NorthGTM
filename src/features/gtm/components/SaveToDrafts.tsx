// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { isDesktop } from '@/client/platform';
import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tag } from '@/components/ui/tag';
import type { TFunction } from 'i18next';
import { useId, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  addSuppression,
  gtmErrorMessage,
  saveToDrafts,
} from '../api';
import {
  isValidEmail,
  mailboxStepMessage,
  senderLabel,
  useSaveSetup,
} from '../mailbox';
import type { DraftSaveRecord, ReviewItemView } from '../types';
import { useFormatTime, useQualifiedCheckLabel } from './Evidence';

const DAY_MS = 24 * 60 * 60 * 1000;

/** The emails of an item that can be saved, as day and subject. */
function savableEmails(
  view: ReviewItemView
): { day: number | null; subject: string | null }[] {
  if (view.sequence) {
    return view.sequence.emails.map((email) => ({
      day: email.day,
      subject: email.subject,
    }));
  }
  if (view.draft && view.draft.channel === 'email') {
    return [{ day: null, subject: view.draft.subject }];
  }
  return [];
}

/** Whether an approved item can go to a drafts folder at all. */
export function canSaveToDrafts(view: ReviewItemView): boolean {
  return isDesktop() && savableEmails(view).length > 0;
}

function savedSaves(view: ReviewItemView): DraftSaveRecord[] {
  return view.saves.filter((save) => save.status === 'saved');
}

function useFormatDate() {
  const { i18n } = useTranslation();
  return (date: Date) =>
    new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' }).format(
      date
    );
}

function dayList(days: number[], t: TFunction, language: string): string {
  return new Intl.ListFormat(language, { type: 'conjunction' }).format(
    days.map((day) => t('layout.gtm-sequence-day', { day }))
  );
}

/**
 * "Saved to drafts by ..." for an item with saves, and for a sequence the
 * send dates or the days not saved. Null before the first save.
 */
export function DraftSavesLine({ view }: { view: ReviewItemView }) {
  const { t, i18n } = useTranslation();
  const formatTime = useFormatTime();
  const formatDate = useFormatDate();
  const saved = savedSaves(view);
  if (saved.length === 0) return null;
  const last = saved[saved.length - 1];
  const who = { name: last.saved_by, time: formatTime(last.at) };
  let text: string;
  if (!view.sequence) {
    text = t('layout.gtm-saved-to-drafts', who);
  } else {
    const savedDays = [...new Set(saved.map((save) => save.day ?? 0))].sort(
      (a, b) => a - b
    );
    const missing = view.sequence.emails
      .map((email) => email.day)
      .filter((day) => !savedDays.includes(day));
    if (missing.length > 0) {
      text = t('layout.gtm-saved-days-partial', {
        ...who,
        saved: dayList(savedDays, t, i18n.language),
        missing: dayList(missing, t, i18n.language),
      });
    } else {
      const start = dayOneTime(saved);
      const later = view.sequence.emails.filter((email) => email.day > 1);
      text = `${t('layout.gtm-saved-to-drafts', who)} ${t(
        'layout.gtm-send-later-days',
        {
          days: new Intl.ListFormat(i18n.language, {
            type: 'conjunction',
          }).format(
            later.map((email) =>
              t('layout.gtm-send-day-on', {
                day: email.day,
                date: formatDate(new Date(start + (email.day - 1) * DAY_MS)),
              })
            )
          ),
        }
      )}`;
    }
  }
  return (
    <DsText as="p" role="meta" className="m-0 text-ds-ink-muted-default">
      {text}
    </DsText>
  );
}

/** When the latest saved Day 1 went to the drafts folder; later days count
 * from it. */
function dayOneTime(saved: DraftSaveRecord[]): number {
  const dayOne =
    saved.findLast((save) => save.day === 1) ?? saved[saved.length - 1];
  return new Date(dayOne.at).getTime();
}

type Stage = 'again' | 'form';

/**
 * Save to drafts for an approved email or sequence, with Suppress recipient
 * once it is saved. Nothing is sent (ADR 0007).
 */
export function SaveToDraftsActions({
  view,
  reviewer,
  onSaved,
}: {
  view: ReviewItemView;
  reviewer: string;
  onSaved: () => void;
}) {
  const { t, i18n } = useTranslation();
  const formatTime = useFormatTime();
  const formatDate = useFormatDate();
  const checkLabel = useQualifiedCheckLabel();
  const ids = useId();
  const { setup, error: setupError } = useSaveSetup(view.space_id);
  const openButton = useRef<HTMLButtonElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  // Day 1's date: when the dialog opened, or the saved Day 1's for the rest.
  const [today, setToday] = useState(0);
  const [typed, setTyped] = useState('');
  const [toError, setToError] = useState<string | null>(null);
  const [askTo, setAskTo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<DraftSaveRecord[] | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [suppressing, setSuppressing] = useState(false);
  const [suppressed, setSuppressed] = useState(false);
  const [suppressError, setSuppressError] = useState<string | null>(null);

  const emails = savableEmails(view);
  const saved = savedSaves(view);
  const savedDays = new Set(saved.map((save) => save.day));
  const partial =
    view.sequence !== null &&
    saved.length > 0 &&
    emails.some((email) => !savedDays.has(email.day));
  const mailbox = setup?.mailbox.mailbox ?? null;
  const passwordUnreadable =
    setup?.mailbox.password_state === 'missing' ||
    setup?.mailbox.password_state === 'needs_rebind';
  const contactEmail = view.contact_email?.trim() ?? '';
  const contactValid = contactEmail !== '' && isValidEmail(contactEmail);
  const lastSaved = saved[saved.length - 1];
  // The rest of a sequence goes where its first days went (the Brain
  // enforces this).
  const showTo = !partial && (askTo || !contactValid);
  const toAddress = partial ? lastSaved.recipient : contactEmail;
  const isSuppressed = suppressed || view.recipient_suppressed;

  let blocked: string | null = null;
  if (!reviewer) blocked = t('layout.gtm-save-needs-reviewer');
  else if (!view.space_id) blocked = t('layout.gtm-save-no-space');
  else if (setupError)
    blocked = t('layout.gtm-save-setup-error', { message: setupError });
  else if (setup && !mailbox) blocked = t('layout.gtm-save-no-mailbox');
  else if (setup && passwordUnreadable)
    blocked = t('layout.gtm-save-password-unreadable');
  else if (setup && !setup.unsubscribeLine)
    blocked = t('layout.gtm-save-no-unsubscribe');
  const blockedId = `${ids}-blocked`;
  const toId = `${ids}-to`;
  const toNoteId = `${ids}-to-note`;

  const restStart = partial ? dayOneTime(saved) : null;

  const open = () => {
    // Save the rest keeps the dates of the days already saved.
    setToday(restStart ?? Date.now());
    setError(null);
    setAttempt(null);
    setToError(null);
    setStage(saved.length > 0 ? 'again' : 'form');
  };

  const close = (next: boolean) => {
    if (next || saving) return;
    setStage(null);
    setTyped('');
    setAskTo(false);
    // Radix returns focus to the trigger; a save may have re-rendered it.
    requestAnimationFrame(() => openButton.current?.focus());
  };

  const saveError = (caught: unknown): string => {
    if (!(caught instanceof GtmApiError)) {
      return t('layout.gtm-drafts-save-failed', {
        message: gtmErrorMessage(caught),
      });
    }
    // The draft was deleted with its run or account (D-11).
    if (caught.status === 404) return t('layout.gtm-draft-deleted');
    switch (caught.code) {
      case 'password_unavailable':
        return t('layout.gtm-save-password-read-failed');
      case 'in_progress':
        return t('layout.gtm-save-in-progress');
      case 'suppressed':
        return t('layout.gtm-save-suppressed', {
          address: showTo ? typed.trim() : toAddress,
        });
      case 'check_failed': {
        // Approved items keep their checks from approval; the Brain names
        // the check that fails now.
        const failing = caught.failedChecks[0];
        return failing
          ? t('layout.gtm-save-check-failed', {
              check: checkLabel(failing),
              detail: failing.detail ?? '',
            })
          : caught.message;
      }
      case 'mailbox': {
        const reason = mailboxStepMessage(
          caught.step,
          caught.message,
          { host: mailbox?.host ?? '', port: mailbox?.port ?? 0 },
          t
        );
        const thisTime = caught.saves.filter((s) => s.status === 'saved');
        const failed = caught.saves.find((s) => s.status === 'failed');
        if (view.sequence && thisTime.length > 0 && failed?.day) {
          return t('layout.gtm-save-partial', {
            saved: dayList(
              thisTime.map((s) => s.day ?? 0),
              t,
              i18n.language
            ),
            day: failed.day,
            reason,
          });
        }
        return reason;
      }
      default:
        return t('layout.gtm-drafts-save-failed', { message: caught.message });
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const recipient = typed.trim();
    if (showTo && !isValidEmail(recipient)) {
      setToError(t('layout.gtm-email-invalid'));
      document.getElementById(toId)?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await saveToDrafts(view.item.id, {
        saved_by: reviewer,
        ...(showTo ? { recipient } : {}),
        again: saved.length > 0,
      });
      setAttempt(result.saves);
      setAnnouncement(t('layout.gtm-saved-to-drafts-announce'));
      setStage(null);
      setTyped('');
      onSaved();
      requestAnimationFrame(() => openButton.current?.focus());
    } catch (caught) {
      if (
        caught instanceof GtmApiError &&
        (caught.code === 'no_recipient' || caught.code === 'bad_recipient')
      ) {
        setAskTo(true);
        setToError(caught.message);
      } else {
        setError(saveError(caught));
        if (caught instanceof GtmApiError && caught.saves.length > 0) {
          setAttempt(caught.saves);
          onSaved();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const suppress = async () => {
    const recipient = saved[saved.length - 1]?.recipient;
    if (!recipient || !view.space_id) return;
    setSuppressing(false);
    setSuppressError(null);
    try {
      await addSuppression(view.space_id, recipient);
      setSuppressed(true);
    } catch (caught) {
      setSuppressError(
        t('layout.gtm-suppression-failed', {
          message: gtmErrorMessage(caught),
        })
      );
    }
  };

  const recipient = lastSaved?.recipient ?? '';
  const attemptDays = new Set(
    [...saved, ...(attempt ?? [])]
      .filter((save) => save.status === 'saved')
      .map((save) => save.day)
  );

  return (
    <>
      <Button
        ref={openButton}
        type="button"
        variant="secondary"
        size="sm"
        disabled={Boolean(blocked) || !setup}
        aria-describedby={blocked ? blockedId : undefined}
        onClick={open}
      >
        {t('layout.gtm-save-to-drafts')}
      </Button>
      {saved.length > 0 ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isSuppressed || !view.space_id}
          onClick={() => setSuppressing(true)}
        >
          {isSuppressed
            ? t('layout.gtm-suppressed')
            : t('layout.gtm-suppress-recipient')}
        </Button>
      ) : null}
      {blocked ? (
        <DsText
          id={blockedId}
          role="meta"
          className="m-0 basis-full text-ds-ink-muted-default"
        >
          {blocked}
        </DsText>
      ) : null}
      {suppressError ? (
        <Alert tone="error" className="basis-full">
          <AlertDescription>{suppressError}</AlertDescription>
        </Alert>
      ) : null}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>

      <ConfirmModal
        isOpen={suppressing}
        onClose={() => setSuppressing(false)}
        onConfirm={() => void suppress()}
        title={t('layout.gtm-suppress-title', { address: recipient })}
        message={t('layout.gtm-suppress-body')}
        confirmText={t('layout.gtm-suppress-confirm')}
        cancelText={t('layout.cancel')}
      />

      <Dialog open={stage !== null} onOpenChange={close}>
        <DialogContent
          size="md"
          overlayVariant="dimmed"
          onEscapeKeyDown={(event) => saving && event.preventDefault()}
          onPointerDownOutside={(event) => saving && event.preventDefault()}
        >
          <DialogHeader title={t('layout.gtm-save-to-drafts')} />
          {stage === 'again' ? (
            <>
              <DialogContentSection>
                <DsText as="p" role="base" className="m-0">
                  {partial
                    ? t('layout.gtm-save-rest-ask', {
                        name: lastSaved.saved_by,
                        time: formatTime(lastSaved.at),
                      })
                    : t('layout.gtm-save-again-ask', {
                        name: lastSaved.saved_by,
                        time: formatTime(lastSaved.at),
                      })}
                </DsText>
              </DialogContentSection>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => close(false)}
                >
                  {t('layout.cancel')}
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  autoFocus
                  onClick={() => setStage('form')}
                >
                  {partial
                    ? t('layout.gtm-save-rest')
                    : t('layout.gtm-save-again')}
                </Button>
              </DialogFooter>
            </>
          ) : stage === 'form' && mailbox && setup ? (
            <form onSubmit={submit} noValidate>
              <DialogContentSection className="flex flex-col gap-ds-stack-related">
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-ds-12 gap-y-ds-4">
                  <DsText
                    as="dt"
                    role="meta"
                    className="text-ds-ink-muted-default"
                  >
                    {t('layout.gtm-save-from')}
                  </DsText>
                  <DsText as="dd" role="base" className="m-0 break-all">
                    {senderLabel(mailbox)}
                  </DsText>
                  {showTo ? null : (
                    <>
                      <DsText
                        as="dt"
                        role="meta"
                        className="text-ds-ink-muted-default"
                      >
                        {t('layout.gtm-save-to')}
                      </DsText>
                      <DsText as="dd" role="base" className="m-0 break-all">
                        {toAddress}
                      </DsText>
                    </>
                  )}
                  <DsText
                    as="dt"
                    role="meta"
                    className="text-ds-ink-muted-default"
                  >
                    {t('layout.gtm-save-folder')}
                  </DsText>
                  <DsText as="dd" role="base" className="m-0 break-all">
                    {mailbox.drafts_folder ||
                      t('layout.gtm-mailbox-drafts-folder-auto')}
                  </DsText>
                </dl>
                {showTo ? (
                  <div className="flex flex-col gap-ds-4">
                    <Label
                      htmlFor={toId}
                      className="font-bold text-ds-ink-default-default"
                    >
                      {t('layout.gtm-save-to')}
                    </Label>
                    <DsText
                      as="p"
                      role="meta"
                      className="m-0 text-ds-ink-muted-default"
                    >
                      {contactEmail
                        ? t('layout.gtm-save-contact-invalid')
                        : t('layout.gtm-save-contact-missing')}
                    </DsText>
                    <Input
                      id={toId}
                      type="email"
                      autoFocus
                      autoComplete="off"
                      value={typed}
                      disabled={saving}
                      aria-invalid={Boolean(toError)}
                      aria-describedby={toError ? toNoteId : undefined}
                      state={toError ? 'error' : 'default'}
                      onChange={(event) => {
                        setTyped(event.target.value);
                        setToError(null);
                      }}
                    />
                    {toError ? (
                      <DsText
                        as="p"
                        id={toNoteId}
                        role="meta"
                        className={`m-0 ${formFieldNoteTextClassName('error')}`}
                      >
                        {toError}
                      </DsText>
                    ) : null}
                  </div>
                ) : null}
                <ul className="m-0 flex list-none flex-col gap-ds-4 p-0">
                  {emails.map((email) => (
                    <li key={email.day ?? 0} className="flex flex-col gap-ds-2">
                      <div className="flex flex-wrap items-center gap-ds-8">
                        {email.day !== null ? (
                          <DsText role="meta" weight="semibold" className="m-0">
                            {t('layout.gtm-sequence-day', { day: email.day })}
                          </DsText>
                        ) : null}
                        {email.day !== null && (saved.length > 0 || attempt) ? (
                          <Tag
                            tone={
                              attemptDays.has(email.day) ? 'success' : 'neutral'
                            }
                            size="sm"
                          >
                            {attemptDays.has(email.day)
                              ? t('layout.gtm-day-saved')
                              : t('layout.gtm-day-not-saved')}
                          </Tag>
                        ) : null}
                      </div>
                      <DsText as="p" role="base" className="m-0">
                        {email.subject ?? ''}
                      </DsText>
                      {email.day !== null ? (
                        <DsText
                          as="p"
                          role="meta"
                          className="m-0 text-ds-ink-muted-default"
                        >
                          {t('layout.gtm-send-on', {
                            date: formatDate(
                              new Date(today + (email.day - 1) * DAY_MS)
                            ),
                          })}
                        </DsText>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col gap-ds-2">
                  <DsText role="meta" className="m-0 text-ds-ink-muted-default">
                    {t('layout.gtm-save-unsubscribe')}
                  </DsText>
                  <DsText as="p" role="base" className="m-0">
                    {setup.unsubscribeLine}
                  </DsText>
                </div>
                {error ? (
                  <Alert tone="error" role="alert">
                    <AlertDescription>{error}</AlertDescription>
                  </Alert>
                ) : null}
              </DialogContentSection>
              <DialogFooter>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={saving}
                  onClick={() => close(false)}
                >
                  {t('layout.cancel')}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={saving}
                  autoFocus={!showTo}
                >
                  {saving
                    ? t('layout.gtm-saving')
                    : t('layout.gtm-save-submit')}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
