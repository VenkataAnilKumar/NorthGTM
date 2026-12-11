// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 NorthGTM contributors

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogContentSection,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog';
import { DsText } from '@/components/ui/ds-text';
import type { TFunction } from 'i18next';
import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GtmApiError, gtmErrorMessage } from '../api';
import type { ImportResult, SkippedRow, UndoImportResult } from '../types';
import { useReturnFocus } from '../useReturnFocus';

/** The Brain refuses a larger file whole; checked here before sending. */
const MAX_IMPORT_BYTES = 1_000_000;
const MAX_VALUE_SHOWN = 100;

/** File-level refusals the dialog explains, by the Brain's `detail.code`. */
const FILE_ERROR_KEYS: Record<string, string> = {
  too_large: 'layout.gtm-import-too-large',
  too_many_rows: 'layout.gtm-import-too-many-rows',
  no_domain_column: 'layout.gtm-import-no-domain-column',
};

class NotUtf8Error extends Error {}

/** The file's text; a byte-order mark is dropped, anything not UTF-8 throws. */
async function readCsv(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new NotUtf8Error();
  }
}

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

function shortValue(value: string | null): string {
  const text = value ?? '';
  return text.length > MAX_VALUE_SHOWN
    ? `${text.slice(0, MAX_VALUE_SHOWN)}…`
    : text;
}

function skipReason(row: SkippedRow, t: TFunction): string {
  switch (row.reason) {
    case 'empty':
      return t('layout.gtm-import-reason-empty');
    case 'not_domain':
      return t('layout.gtm-import-reason-not-domain', {
        value: shortValue(row.value),
      });
    case 'ip_or_localhost':
      return t('layout.gtm-import-reason-ip', { value: shortValue(row.value) });
    case 'repeat':
      return t('layout.gtm-import-reason-repeat', { row: row.repeats_row });
  }
}

interface ImportAccountsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** False without an active Space: the dialog only says to choose one. */
  hasSpace: boolean;
  onImport: (csv: string) => Promise<ImportResult>;
  onUndo: (importId: string) => Promise<UndoImportResult>;
  /**
   * Where focus goes on close when the button that opened the dialog is gone,
   * as the empty state's Import CSV is once accounts exist.
   */
  fallbackFocus?: () => HTMLElement | null;
}

/** Import a CSV of domains into the active Space, with a way to undo it. */
export default function ImportAccountsDialog({
  open,
  onOpenChange,
  hasSpace,
  onImport,
  onUndo,
  fallbackFocus,
}: ImportAccountsDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'importing' | 'undoing' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [undone, setUndone] = useState<UndoImportResult | null>(null);

  const reset = () => {
    setFile(null);
    setError(null);
    setResult(null);
    setUndone(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (busy) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    setFile(event.target.files?.[0] ?? null);
    setError(null);
    // The same file can be chosen again after it is fixed.
    event.target.value = '';
  };

  const handleImport = async () => {
    if (!file || busy) return;
    setError(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setError(t('layout.gtm-import-too-large'));
      return;
    }
    setBusy('importing');
    try {
      setResult(await onImport(await readCsv(file)));
    } catch (caught) {
      setError(importErrorMessage(caught, t));
    } finally {
      setBusy(null);
    }
  };

  const handleUndo = async () => {
    if (!result || busy) return;
    setError(null);
    setBusy('undoing');
    try {
      setUndone(await onUndo(result.import_id));
    } catch (caught) {
      setError(
        t('layout.gtm-import-undo-failed', {
          message: gtmErrorMessage(caught),
        })
      );
    } finally {
      setBusy(null);
    }
  };

  const errorAlert = error ? (
    <Alert tone="error">
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  ) : null;

  let body;
  let footer;
  if (!hasSpace) {
    body = (
      <DsText as="p" role="base" className="m-0">
        {t('layout.gtm-import-no-space')}
      </DsText>
    );
    footer = (
      <Button
        type="button"
        variant="primary"
        onClick={() => handleOpenChange(false)}
      >
        {t('layout.close')}
      </Button>
    );
  } else if (result) {
    const summary = undone
      ? [
          t('layout.gtm-import-undone', { count: undone.removed }),
          ...(undone.kept > 0
            ? [t('layout.gtm-import-kept', { count: undone.kept })]
            : []),
        ]
      : [
          // A file of headers alone still gets an answer.
          ...(result.added > 0 ||
          (result.existing === 0 && result.skipped.length === 0)
            ? [t('layout.gtm-import-added', { count: result.added })]
            : []),
          ...(result.existing > 0
            ? [t('layout.gtm-import-existing', { count: result.existing })]
            : []),
          ...(result.skipped.length > 0
            ? [
                t('layout.gtm-import-skipped', {
                  count: result.skipped.length,
                }),
              ]
            : []),
        ];
    body = (
      <div className="flex flex-col gap-ds-12">
        <div role="status" className="flex flex-col gap-ds-4">
          {summary.map((sentence) => (
            <DsText key={sentence} as="p" role="base" className="m-0">
              {sentence}
            </DsText>
          ))}
        </div>
        {!undone && result.skipped.length > 0 ? (
          <section
            aria-labelledby="gtm-import-skipped-title"
            className="flex flex-col gap-ds-8"
          >
            <DsText
              as="h3"
              id="gtm-import-skipped-title"
              role="base"
              weight="semibold"
              className="m-0"
            >
              {t('layout.gtm-import-skipped-title')}
            </DsText>
            <ul className="m-0 flex list-none flex-col gap-ds-4 p-0">
              {result.skipped.map((row) => (
                <li key={row.row}>
                  <DsText role="base" className="m-0 break-all">
                    {t('layout.gtm-import-skipped-row', {
                      row: row.row,
                      reason: skipReason(row, t),
                    })}
                  </DsText>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {errorAlert}
      </div>
    );
    footer = (
      <>
        {!undone && result.added > 0 ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void handleUndo()}
          >
            {t('layout.gtm-import-undo')}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="primary"
          disabled={busy !== null}
          onClick={() => handleOpenChange(false)}
        >
          {t('layout.gtm-import-done')}
        </Button>
      </>
    );
  } else {
    body = (
      <div className="flex flex-col gap-ds-16">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-import-body')}
        </DsText>
        <div className="flex flex-wrap items-center gap-ds-8">
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => fileInput.current?.click()}
          >
            {t('layout.gtm-import-choose-file')}
          </Button>
          {file ? (
            <DsText
              role="meta"
              className="m-0 min-w-0 break-all text-ds-ink-muted-default"
            >
              {file.name}
            </DsText>
          ) : null}
          <input
            ref={fileInput}
            type="file"
            accept=".csv"
            hidden
            onChange={chooseFile}
          />
        </div>
        {errorAlert}
      </div>
    );
    footer = (
      <>
        <Button
          type="button"
          variant="ghost"
          disabled={busy !== null}
          onClick={() => handleOpenChange(false)}
        >
          {t('layout.cancel')}
        </Button>
        <Button
          type="button"
          variant="primary"
          disabled={!file || busy !== null}
          onClick={() => void handleImport()}
        >
          {busy === 'importing'
            ? t('layout.gtm-importing')
            : t('layout.gtm-import-submit')}
        </Button>
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        size="sm"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={(event) => {
          returnFocus.onCloseAutoFocus(event);
          const fallback = event.defaultPrevented ? null : fallbackFocus?.();
          if (fallback) {
            event.preventDefault();
            fallback.focus();
          }
        }}
      >
        <DialogHeader title={t('layout.gtm-import-title')} />
        {/* The section owns the overflow, so a long skipped list scrolls and
            the footer stays in view at 200% zoom. */}
        <DialogContentSection className="scrollbar-always-visible overflow-y-auto">
          {body}
        </DialogContentSection>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
