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
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  cancelDealLoad,
  getDealLoad,
  gtmErrorMessage,
  startDealLoad,
} from '../api';
import type { DealLoad } from '../types';
import { useReturnFocus } from '../useReturnFocus';
import { useStepFocus } from '../useStepFocus';
import { LoadResult, loadedBy } from './LoadDealsResult';

/** Why a HubSpot load stopped without an export; null when it didn't fail. */
export function dealLoadFailure(load: DealLoad, t: TFunction): string | null {
  if (load.state !== 'failed') return null;
  switch (load.code) {
    case 'missing_scope':
      return t('layout.gtm-deals-hubspot-scope');
    case 'too_many_deals':
      return t('layout.gtm-deals-hubspot-too-many');
    case 'mixed_currency':
      return t('layout.gtm-deals-hubspot-mixed-currency', {
        count: load.currencies.length,
        currencies: load.currencies.join(', '),
      });
    case 'bad_key':
      return t('layout.gtm-hubspot-error-key');
    default:
      return t('layout.gtm-hubspot-error-other', {
        message: load.message ?? '',
      });
  }
}

interface LoadDealsHubSpotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spaceId: string;
  /** The load this view follows, kept while the dialog is closed. */
  load: DealLoad | null;
  onFollow: (load: DealLoad | null) => void;
  /** Why the last read of a running load failed. */
  followError: string | null;
  /** The Brain no longer knows the load it was running: it restarted. */
  lost: boolean;
  /** Where focus goes on close, such as the new export's row; else the opener. */
  closeFocus?: () => HTMLElement | null;
}

/**
 * Load every deal from the Space's HubSpot, read-only. The load runs in the
 * Brain: closing the dialog doesn't stop it, and reopening shows its
 * progress or result. Cancel stops it and loads nothing.
 */
export default function LoadDealsHubSpotDialog({
  open,
  onOpenChange,
  spaceId,
  load,
  onFollow,
  followError,
  lost,
  closeFocus,
}: LoadDealsHubSpotDialogProps) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const resultRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const loadRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState<'starting' | 'cancelling' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notConnected, setNotConnected] = useState(false);

  // Each opening picks up a load already running.
  useEffect(() => {
    if (!open) return;
    let live = true;
    getDealLoad(spaceId).then(
      (found) => {
        if (live && found?.state === 'running' && !load) onFollow(found);
      },
      () => undefined
    );
    return () => {
      live = false;
    };
    // `load` is read once per opening, not followed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, spaceId]);

  const running = load?.state === 'running';
  const finished = load?.state === 'finished' && load.export !== null;
  // A started or stopped read swaps the buttons; focus follows (the result
  // takes focus below).
  useStepFocus(open, running ? 'reading' : finished ? 'result' : 'start', {
    reading: cancelRef,
    start: loadRef,
  });

  // The result takes focus once, when it appears.
  useEffect(() => {
    if (open && finished) resultRef.current?.focus();
  }, [open, finished]);

  // A cancelled load shows the start again; cancelling lasts until it stops.
  useEffect(() => {
    if (load?.state === 'cancelled') onFollow(null);
    if (!running && busy === 'cancelling') setBusy(null);
  }, [load, running, busy, onFollow]);

  const handleOpenChange = (next: boolean) => {
    if (busy === 'starting') return;
    if (!next) {
      setError(null);
      setNotConnected(false);
      if (!running) onFollow(null);
    }
    onOpenChange(next);
  };

  const start = async () => {
    if (busy) return;
    setBusy('starting');
    setError(null);
    try {
      onFollow(await startDealLoad(spaceId, loadedBy()));
    } catch (caught) {
      if (caught instanceof GtmApiError && caught.code === 'load_running') {
        const found = await getDealLoad(spaceId).catch(() => null);
        if (found) onFollow(found);
      } else if (
        caught instanceof GtmApiError &&
        caught.code === 'hubspot_not_connected'
      ) {
        setNotConnected(true);
      } else {
        setError(
          t('layout.gtm-deals-load-failed', {
            message: gtmErrorMessage(caught),
          })
        );
      }
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (busy) return;
    setBusy('cancelling');
    setError(null);
    try {
      onFollow(await cancelDealLoad(spaceId));
    } catch (caught) {
      setBusy(null);
      setError(gtmErrorMessage(caught));
    }
  };

  const failure =
    (load ? dealLoadFailure(load, t) : null) ??
    (lost ? t('layout.gtm-deals-hubspot-interrupted') : null);
  const shownError = error ?? (running ? followError : failure);
  const errorAlert = shownError ? (
    <Alert tone="error">
      <AlertDescription>{shownError}</AlertDescription>
    </Alert>
  ) : null;

  let body;
  let footer;
  if (notConnected) {
    body = (
      <DsText as="p" role="base" className="m-0">
        {t('layout.gtm-hubspot-not-connected')}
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
  } else if (running) {
    body = (
      <div className="flex flex-col gap-ds-12">
        <DsText as="p" role="base" className="m-0" aria-live="polite">
          {t('layout.gtm-deals-hubspot-reading', { count: load.deals_read })}
        </DsText>
        {errorAlert}
      </div>
    );
    footer = (
      <Button
        ref={cancelRef}
        type="button"
        variant="outline"
        // Not disabled, so focus stays on it while the read stops.
        aria-disabled={busy === 'cancelling'}
        onClick={() => void cancel()}
      >
        {busy === 'cancelling'
          ? t('layout.gtm-hubspot-cancelling')
          : t('layout.cancel')}
      </Button>
    );
  } else if (finished && load.export) {
    body = (
      <div ref={resultRef} tabIndex={-1} className="outline-none">
        <LoadResult exportRecord={load.export} skipped={load.skipped} />
      </div>
    );
    footer = (
      <Button
        type="button"
        variant="primary"
        onClick={() => handleOpenChange(false)}
      >
        {t('layout.gtm-import-done')}
      </Button>
    );
  } else {
    body = (
      <div className="flex flex-col gap-ds-12">
        <DsText as="p" role="base" className="m-0">
          {t('layout.gtm-deals-hubspot-body')}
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
          ref={loadRef}
          type="button"
          variant="primary"
          // Only a start disables it: a stopped read lands here still
          // "cancelling" for one render, and focus moves to it then.
          disabled={busy === 'starting'}
          onClick={() => void start()}
        >
          {t('layout.gtm-deals-load')}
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
          const target = closeFocus?.();
          if (target) {
            event.preventDefault();
            target.focus();
            return;
          }
          returnFocus.onCloseAutoFocus(event);
        }}
      >
        <DialogHeader title={t('layout.gtm-deals-hubspot-title')} />
        <DialogContentSection className="scrollbar-always-visible overflow-y-auto">
          {body}
        </DialogContentSection>
        <DialogFooter>{footer}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
