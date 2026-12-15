// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import ConfirmModal from '@/components/ui/alertDialog';
import { Button } from '@/components/ui/button';
import { DsIcon } from '@/components/ui/ds-icon';
import { DsText } from '@/components/ui/ds-text';
import { formFieldNoteTextClassName } from '@/components/ui/formFieldSurface';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { TFunction } from 'i18next';
import { Upload, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  addSuppression,
  gtmErrorMessage,
  importSuppressions,
  listSuppressions,
  removeSuppression,
} from '../api';
import { MAX_CSV_BYTES, NotUtf8Error, readCsv, skipReason } from '../csvFile';
import type { SuppressionPage, SuppressionsImported } from '../types';
import { useFormatTime } from './Evidence';

/** File-level refusals, by the Brain's `detail.code`. */
const FILE_ERROR_KEYS: Record<string, string> = {
  too_large: 'layout.gtm-import-too-large',
  too_many_rows: 'layout.gtm-suppression-too-many-rows',
  no_email_column: 'layout.gtm-suppression-no-email-column',
};

function importErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof NotUtf8Error) return t('layout.gtm-import-not-utf8');
  const code =
    error instanceof GtmApiError
      ? (error.code ?? (error.status === 413 ? 'too_large' : null))
      : null;
  if (code && Object.hasOwn(FILE_ERROR_KEYS, code)) {
    return t(FILE_ERROR_KEYS[code]);
  }
  return t('layout.gtm-import-failed', { reason: gtmErrorMessage(error) });
}

/**
 * Focus `element` once no confirm dialog is left on screen: the dialog
 * returns focus to where it opened from as it finishes closing, which is
 * the removed row's button.
 */
function focusAfterDialogs(element: HTMLElement | null, frames = 60) {
  if (!element) return;
  if (document.querySelector('[role="alertdialog"]') && frames > 0) {
    requestAnimationFrame(() => focusAfterDialogs(element, frames - 1));
    return;
  }
  element.focus();
}

/**
 * Space settings > Suppression list: addresses and domains drafts can't be
 * approved for or saved to (M-10). Shows the newest 100 entries and the
 * total; Find searches the whole list.
 */
export default function GtmSuppressionList({
  spaceId,
  readOnly,
  headingLevel,
}: {
  spaceId: string;
  readOnly: boolean;
  headingLevel: 'h2' | 'h4';
}) {
  const { t } = useTranslation();
  const formatTime = useFormatTime();
  const ids = useId();
  const headingId = `${ids}-heading`;
  const entryId = `${ids}-entry`;
  const entryNoteId = `${ids}-entry-note`;
  const fileInput = useRef<HTMLInputElement>(null);
  const entryInput = useRef<HTMLInputElement>(null);
  const removeButtons = useRef(new Map<string, HTMLButtonElement>());
  const [page, setPage] = useState<SuppressionPage | null>(null);
  const [query, setQuery] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [entry, setEntry] = useState('');
  const [entryError, setEntryError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [imported, setImported] = useState<SuppressionsImported | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const focusAfterLoad = useRef<string | null>(null);
  const latestLoad = useRef(0);

  const load = useCallback(
    async (text: string) => {
      // Only the newest request shows: an older, slower one is dropped.
      const request = ++latestLoad.current;
      try {
        const result = await listSuppressions(spaceId, text.trim());
        if (request !== latestLoad.current) return;
        setPage(result);
        setLoadError(null);
      } catch (caught) {
        if (request !== latestLoad.current) return;
        setLoadError(gtmErrorMessage(caught));
      }
    },
    [spaceId]
  );

  // Find runs as the person types, after a short pause.
  useEffect(() => {
    const timer = window.setTimeout(() => void load(query), 250);
    return () => window.clearTimeout(timer);
  }, [load, query]);

  useEffect(() => {
    // Wait until the buttons are enabled again: a disabled one can't focus.
    const target = focusAfterLoad.current;
    if (target === null || !page || busy) return;
    focusAfterLoad.current = null;
    const next = target ? removeButtons.current.get(target) : undefined;
    focusAfterDialogs(next ?? entryInput.current);
  }, [page, busy]);

  const updated = (rechecked: number) =>
    setStatus(t('layout.gtm-suppression-updated', { count: rechecked }));

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || readOnly) return;
    if (!entry.trim()) {
      setEntryError(t('layout.gtm-suppression-invalid'));
      entryInput.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await addSuppression(spaceId, entry.trim());
      if (result.added === 0) {
        setEntryError(t('layout.gtm-suppression-already'));
      } else {
        setEntry('');
        updated(result.rechecked);
        await load(query);
      }
    } catch (caught) {
      if (caught instanceof GtmApiError && caught.code === 'not_address') {
        setEntryError(t('layout.gtm-suppression-invalid'));
        entryInput.current?.focus();
      } else {
        setError(
          t('layout.gtm-suppression-failed', {
            message: gtmErrorMessage(caught),
          })
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    // The same file can be chosen again after it is fixed.
    event.target.value = '';
    if (!file || busy) return;
    setError(null);
    setImported(null);
    if (file.size > MAX_CSV_BYTES) {
      setError(t('layout.gtm-import-too-large'));
      return;
    }
    setBusy(true);
    try {
      const result = await importSuppressions(spaceId, await readCsv(file));
      setImported(result);
      updated(result.rechecked);
      await load(query);
    } catch (caught) {
      setError(importErrorMessage(caught, t));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (target: string) => {
    setConfirming(null);
    setBusy(true);
    setError(null);
    const entries = page?.entries ?? [];
    const index = entries.findIndex((row) => row.entry === target);
    const next = entries[index + 1]?.entry ?? entries[index - 1]?.entry ?? '';
    try {
      const result = await removeSuppression(spaceId, target);
      updated(result.rechecked);
      focusAfterLoad.current = next;
      await load(query);
    } catch (caught) {
      setError(
        t('layout.gtm-suppression-failed', {
          message: gtmErrorMessage(caught),
        })
      );
    } finally {
      setBusy(false);
    }
  };

  const entries = page?.entries ?? [];

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-ds-stack-related"
    >
      <DsText
        as={headingLevel}
        id={headingId}
        role="title"
        weight="semibold"
        className="m-0"
      >
        {t('layout.gtm-suppression')}
      </DsText>
      <DsText role="base" className="m-0 text-ds-ink-muted-default">
        {t('layout.gtm-suppression-description')}
      </DsText>

      {readOnly ? null : (
        <form
          onSubmit={add}
          noValidate
          className="flex flex-col gap-ds-4"
          aria-label={t('layout.gtm-suppression-add-form')}
        >
          <Label
            htmlFor={entryId}
            className="font-bold text-ds-ink-default-default"
          >
            {t('layout.gtm-suppression-entry')}
          </Label>
          <div className="flex flex-wrap items-center gap-ds-control-gap">
            <Input
              ref={entryInput}
              id={entryId}
              className="min-w-0 flex-1"
              value={entry}
              autoComplete="off"
              placeholder={t('layout.gtm-suppression-entry-placeholder')}
              aria-invalid={Boolean(entryError)}
              aria-describedby={entryError ? entryNoteId : undefined}
              state={entryError ? 'error' : 'default'}
              onChange={(event) => {
                setEntry(event.target.value);
                setEntryError(null);
              }}
            />
            <Button type="submit" variant="secondary" disabled={busy}>
              {t('layout.gtm-suppression-add')}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              <DsIcon icon={Upload} aria-hidden />
              {t('layout.gtm-import-csv')}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              tabIndex={-1}
              aria-hidden
              onChange={(event) => void chooseFile(event)}
            />
          </div>
          {entryError ? (
            <DsText
              as="p"
              id={entryNoteId}
              role="meta"
              className={`m-0 ${formFieldNoteTextClassName('error')}`}
            >
              {entryError}
            </DsText>
          ) : null}
        </form>
      )}

      {error ? (
        <Alert tone="error" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {imported ? (
        <div className="flex flex-col gap-ds-4">
          <DsText as="p" role="base" className="m-0">
            {t('layout.gtm-suppression-imported', {
              added: imported.added,
              existing: imported.existing,
              skipped: imported.skipped.length,
            })}
          </DsText>
          {imported.skipped.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-ds-2 p-0">
              {imported.skipped.map((row) => (
                <DsText
                  as="li"
                  key={row.row}
                  role="meta"
                  className="text-ds-ink-muted-default"
                >
                  {t('layout.gtm-import-skipped-row', {
                    row: row.row,
                    reason: skipReason(row, t),
                  })}
                </DsText>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div aria-live="polite">
        {status ? (
          <DsText as="p" role="meta" className="m-0 text-ds-ink-muted-default">
            {status}
          </DsText>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-ds-control-gap">
        <Input
          type="search"
          className="max-w-xs"
          aria-label={t('layout.gtm-suppression-find')}
          placeholder={t('layout.gtm-suppression-find')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {page ? (
          <DsText role="meta" className="m-0 text-ds-ink-muted-default">
            {t('layout.gtm-suppression-count', { count: page.total })}
          </DsText>
        ) : null}
      </div>

      {loadError ? (
        <Alert tone="error">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-ds-12">
            <span>
              {t('layout.gtm-suppression-load-error', { message: loadError })}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void load(query)}
            >
              {t('layout.gtm-retry')}
            </Button>
          </AlertDescription>
        </Alert>
      ) : page && entries.length === 0 ? (
        <DsText as="p" role="base" className="m-0 text-ds-ink-muted-default">
          {query.trim()
            ? t('layout.gtm-suppression-no-match')
            : t('layout.gtm-suppression-empty')}
        </DsText>
      ) : entries.length > 0 ? (
        <Table aria-labelledby={headingId}>
          <TableHeader>
            <TableRow>
              <TableHead>{t('layout.gtm-suppression-col-entry')}</TableHead>
              <TableHead>{t('layout.gtm-suppression-col-added')}</TableHead>
              {readOnly ? null : (
                <TableHead>
                  <span className="sr-only">
                    {t('layout.gtm-suppression-col-actions')}
                  </span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((row) => (
              <TableRow key={row.entry}>
                <TableCell className="break-all">{row.entry}</TableCell>
                <TableCell>{formatTime(row.added_at)}</TableCell>
                {readOnly ? null : (
                  <TableCell className="text-right">
                    <Button
                      ref={(node) => {
                        if (node) removeButtons.current.set(row.entry, node);
                        else removeButtons.current.delete(row.entry);
                      }}
                      type="button"
                      variant="ghost"
                      size="xs"
                      buttonContent="icon-only"
                      disabled={busy}
                      aria-label={t('layout.gtm-suppression-remove', {
                        entry: row.entry,
                      })}
                      onClick={() => setConfirming(row.entry)}
                    >
                      <DsIcon icon={X} recipe="main-compact" aria-hidden />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}

      <ConfirmModal
        isOpen={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirming && void remove(confirming)}
        title={t('layout.gtm-suppression-remove-title', {
          entry: confirming ?? '',
        })}
        confirmText={t('layout.gtm-suppression-remove-confirm')}
        cancelText={t('layout.cancel')}
        confirmTone="error"
      />
    </section>
  );
}
