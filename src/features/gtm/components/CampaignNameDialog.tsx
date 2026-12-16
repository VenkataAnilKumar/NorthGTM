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
import { Input } from '@/components/ui/input';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GtmApiError, gtmErrorMessage } from '../api';
import { useReturnFocus } from '../useReturnFocus';

/** Longest campaign name (C-1). */
export const CAMPAIGN_NAME_LIMIT = 100;

/**
 * New campaign, or Rename with the current name filled in. `onSubmit`
 * rejects with a 409 `name_taken` when another campaign in the Space has
 * the name, ignoring case.
 */
export default function CampaignNameDialog({
  open,
  onOpenChange,
  initialName = '',
  rename = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialName?: string;
  rename?: boolean;
  onSubmit: (name: string) => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setName(initialName);
    setFieldError(null);
    setError(null);
  }, [open, initialName]);

  const close = (next: boolean) => {
    if (busy) return;
    onOpenChange(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setFieldError(t('layout.gtm-campaign-name-empty'));
      return;
    }
    setBusy(true);
    setFieldError(null);
    setError(null);
    try {
      await onSubmit(trimmed);
      onOpenChange(false);
    } catch (caught) {
      if (caught instanceof GtmApiError && caught.code === 'name_taken') {
        setFieldError(t('layout.gtm-campaign-name-taken', { name: trimmed }));
      } else {
        setError(gtmErrorMessage(caught));
      }
    } finally {
      setBusy(false);
    }
  };

  const title = rename
    ? t('layout.gtm-campaign-rename')
    : t('layout.gtm-campaign-new');
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent size="sm" overlayVariant="dimmed" {...returnFocus}>
        <DialogHeader title={title} />
        <DialogContentSection>
          <form
            id="gtm-campaign-name-form"
            onSubmit={submit}
            className="flex flex-col gap-ds-16"
          >
            <Input
              title={t('layout.gtm-campaign-name')}
              aria-label={t('layout.gtm-campaign-name')}
              required
              maxLength={CAMPAIGN_NAME_LIMIT}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setFieldError(null);
              }}
              state={fieldError ? 'error' : 'default'}
              note={fieldError ?? undefined}
              aria-invalid={fieldError ? true : undefined}
              autoComplete="off"
            />
            {error ? (
              <Alert tone="error">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </form>
        </DialogContentSection>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => close(false)}
            disabled={busy}
          >
            {t('layout.cancel')}
          </Button>
          <Button
            type="submit"
            form="gtm-campaign-name-form"
            variant="primary"
            disabled={busy}
          >
            {rename
              ? busy
                ? t('layout.gtm-campaign-saving')
                : t('layout.gtm-campaign-save')
              : busy
                ? t('layout.gtm-campaign-creating')
                : t('layout.gtm-campaign-create')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
