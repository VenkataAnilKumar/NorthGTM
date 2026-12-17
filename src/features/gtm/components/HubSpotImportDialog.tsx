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
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/store/authStore';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  cancelHubSpotImport,
  getHubSpot,
  gtmErrorMessage,
  startHubSpotImport,
} from '../api';
import { importEnding, skippedCompany } from '../hubspot';
import type { HubSpotImport, UndoImportResult } from '../types';
import { useReturnFocus } from '../useReturnFocus';
import { useStepFocus } from '../useStepFocus';

interface HubSpotImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Null without an active Space: the dialog only says to choose one. */
  spaceId: string | null;
  /** The import this view follows, kept while the dialog is closed. */
  record: HubSpotImport | null;
  onRecord: (record: HubSpotImport | null) => void;
  /** Why the last read of a running import failed. */
  followError: string | null;
  onUndo: (importId: string) => Promise<UndoImportResult>;
  fallbackFocus?: () => HTMLElement | null;
}

type Connection = 'loading' | 'connected' | 'not_connected';

/** Who an import is recorded as started by: the profile name, else the account. */
function importStarter(): string {
  const { username, email } = useAuthStore.getState();
  return username?.trim() || email || 'local-user';
}

/**
 * Import every company and its contacts from the Space's HubSpot. The import
 * runs in the Brain: closing the dialog doesn't stop it, and reopening shows
 * its progress or result.
 */
export default function HubSpotImportDialog({
  open,
  onOpenChange,
  spaceId,
  record,
  onRecord,
  followError,
  onUndo,
  fallbackFocus,
}: HubSpotImportDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const resultRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const importRef = useRef<HTMLButtonElement>(null);
  const [connection, setConnection] = useState<Connection>('loading');
  const [busy, setBusy] = useState<
    'starting' | 'cancelling' | 'undoing' | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [undone, setUndone] = useState<UndoImportResult | null>(null);

  // Each opening checks the connection and picks up an import already running.
  useEffect(() => {
    if (!open || !spaceId) return;
    let live = true;
    setConnection('loading');
    getHubSpot(spaceId).then(
      (view) => {
        if (!live) return;
        setConnection(view.connection ? 'connected' : 'not_connected');
        if (view.last_import?.state === 'running' && !record) {
          onRecord(view.last_import);
        }
      },
      (caught) => {
        if (!live) return;
        setConnection('connected');
        setError(gtmErrorMessage(caught));
      }
    );
    return () => {
      live = false;
    };
    // `record` is read once per opening, not followed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, spaceId]);

  const running = record?.state === 'running';
  const ended = record !== null && !running;
  // A started import swaps the buttons; focus follows (the result takes
  // focus below).
  useStepFocus(open, running ? 'reading' : ended ? 'result' : 'start', {
    reading: cancelRef,
    start: importRef,
  });

  // The result takes focus once, when it appears.
  useEffect(() => {
    if (open && ended) resultRef.current?.focus();
  }, [open, ended]);

  // Cancelling lasts until the import stops.
  useEffect(() => {
    if (!running && busy === 'cancelling') setBusy(null);
  }, [running, busy]);

  const reset = () => {
    setError(null);
    setUndone(null);
    if (ended) onRecord(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (busy === 'starting' || busy === 'undoing') return;
    if (!next && ended) reset();
    if (!next) setError(null);
    onOpenChange(next);
  };

  const start = async () => {
    if (!spaceId || busy) return;
    setBusy('starting');
    setError(null);
    try {
      onRecord(await startHubSpotImport(spaceId, importStarter()));
    } catch (caught) {
      if (caught instanceof GtmApiError && caught.code === 'import_running') {
        const view = await getHubSpot(spaceId).catch(() => null);
        if (view?.last_import) onRecord(view.last_import);
      } else if (
        caught instanceof GtmApiError &&
        caught.code === 'not_connected'
      ) {
        setConnection('not_connected');
      } else {
        setError(
          t('layout.gtm-import-failed', { reason: gtmErrorMessage(caught) })
        );
      }
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (!record || busy) return;
    setBusy('cancelling');
    setError(null);
    try {
      onRecord(await cancelHubSpotImport(record.id));
    } catch (caught) {
      setBusy(null);
      setError(gtmErrorMessage(caught));
    }
  };

  const undo = async () => {
    if (!record || busy) return;
    setBusy('undoing');
    setError(null);
    try {
      setUndone(await onUndo(record.id));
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

  const shownError = error ?? (running ? followError : null);
  const errorAlert = shownError ? (
    <Alert tone="error">
      <AlertDescription>{shownError}</AlertDescription>
    </Alert>
  ) : null;

  const closeButton = (
    <Button
      type="button"
      variant="primary"
      onClick={() => handleOpenChange(false)}
    >
      {t('layout.close')}
    </Button>
  );

  let body;
  let footer;
  if (!spaceId) {
    body = (
      <DsText as="p" role="base" className="m-0">
        {t('layout.gtm-import-no-space')}
      </DsText>
    );
    footer = closeButton;
  } else if (running) {
    body = (
      <div className="flex flex-col gap-ds-12">
        <DsText as="p" role="base" className="m-0" aria-live="polite">
          {t('layout.gtm-hubspot-reading', { count: record.companies_read })}
        </DsText>
        {errorAlert}
      </div>
    );
    footer = (
      <Button
        ref={cancelRef}
        type="button"
        variant="outline"
        // Not disabled, so focus stays on it while the import stops.
        aria-disabled={busy === 'cancelling'}
        onClick={() => void cancel()}
      >
        {busy === 'cancelling'
          ? t('layout.gtm-hubspot-cancelling')
          : t('layout.gtm-hubspot-cancel-import')}
      </Button>
    );
  } else if (ended) {
    const ending = importEnding(record, t);
    const summary = undone
      ? [
          t('layout.gtm-import-undone', { count: undone.removed }),
          ...(undone.kept > 0
            ? [t('layout.gtm-import-kept', { count: undone.kept })]
            : []),
          ...(record.existing > 0 && record.contacts > 0
            ? [t('layout.gtm-hubspot-undo-contacts-stay')]
            : []),
        ]
      : [
          t('layout.gtm-import-added', { count: record.added }),
          ...(record.existing > 0
            ? [t('layout.gtm-import-existing', { count: record.existing })]
            : []),
          t('layout.gtm-hubspot-contacts-stored', { count: record.contacts }),
          ...(record.skipped.length > 0
            ? [
                t('layout.gtm-hubspot-skipped', {
                  count: record.skipped.length,
                }),
              ]
            : []),
          ...(ending ? [ending] : []),
          ...(record.over_100 > 0
            ? [t('layout.gtm-hubspot-over-100', { count: record.over_100 })]
            : []),
        ];
    body = (
      <div className="flex flex-col gap-ds-12">
        <div
          ref={resultRef}
          tabIndex={-1}
          role="status"
          className="flex flex-col gap-ds-4 outline-none"
        >
          {summary.map((sentence) => (
            <DsText key={sentence} as="p" role="base" className="m-0">
              {sentence}
            </DsText>
          ))}
        </div>
        {!undone && record.skipped.length > 0 ? (
          <section
            aria-labelledby="gtm-hubspot-skipped-title"
            className="flex flex-col gap-ds-8"
          >
            <DsText
              as="h3"
              id="gtm-hubspot-skipped-title"
              role="base"
              weight="semibold"
              className="m-0"
            >
              {t('layout.gtm-hubspot-skipped-title')}
            </DsText>
            <ul className="m-0 flex list-none flex-col gap-ds-4 p-0">
              {record.skipped.map((company) => (
                <li key={company.hubspot_id}>
                  <DsText role="base" className="m-0 break-all">
                    {skippedCompany(company, t)}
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
        {!undone && record.added > 0 ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy !== null}
            onClick={() => void undo()}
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
  } else if (connection === 'loading') {
    body = (
      <Skeleton
        className="h-ds-control-md w-full"
        aria-label={t('layout.gtm-space-loading')}
      />
    );
    footer = null;
  } else if (connection === 'not_connected') {
    body = (
      <DsText as="p" role="base" className="m-0">
        {t('layout.gtm-hubspot-not-connected')}
      </DsText>
    );
    footer = closeButton;
  } else {
    body = (
      <div className="flex flex-col gap-ds-12">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-hubspot-import-body')}
        </DsText>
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
          ref={importRef}
          type="button"
          variant="primary"
          disabled={busy !== null}
          onClick={() => void start()}
        >
          {busy === 'starting'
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
        onOpenAutoFocus={(event) => {
          returnFocus.onOpenAutoFocus();
          // Reopened on a result: the result takes focus, not the first button.
          if (resultRef.current) {
            event.preventDefault();
            resultRef.current.focus();
          }
        }}
        onCloseAutoFocus={(event) => {
          returnFocus.onCloseAutoFocus(event);
          const fallback = event.defaultPrevented ? null : fallbackFocus?.();
          if (fallback) {
            event.preventDefault();
            fallback.focus();
          }
        }}
      >
        <DialogHeader title={t('layout.gtm-hubspot-import')} />
        {/* The section owns the overflow, so a long skipped list scrolls and
            the footer stays in view at 200% zoom. */}
        <DialogContentSection className="scrollbar-always-visible overflow-y-auto">
          {body}
        </DialogContentSection>
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}
