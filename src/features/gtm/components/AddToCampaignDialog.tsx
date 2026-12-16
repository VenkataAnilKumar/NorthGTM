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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  addCampaignAccounts,
  createCampaign,
  GtmApiError,
  gtmErrorMessage,
  listCampaigns,
  type CampaignAccountsChoice,
} from '../api';
import { MAX_CAMPAIGN_ACCOUNTS } from '../campaigns';
import type { Campaign } from '../types';
import { useReturnFocus } from '../useReturnFocus';
import { CAMPAIGN_NAME_LIMIT } from './CampaignNameDialog';

/** The picker's first option: a campaign made with the name typed below. */
const NEW_CAMPAIGN = 'new';

export interface AddedToCampaign {
  campaign: Campaign;
  added: number;
  already: number;
}

/** Adds the ticked accounts, or every account in the Space, to a campaign. */
export default function AddToCampaignDialog({
  open,
  onOpenChange,
  spaceId,
  accounts,
  count,
  onAdded,
  onCloseFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  spaceId: string;
  accounts: CampaignAccountsChoice;
  /** How many accounts are being added, for the title. */
  count: number;
  onAdded: (result: AddedToCampaign) => void;
  /**
   * Where focus goes when the dialog closes; null keeps the default, the
   * element that opened it.
   */
  onCloseFocus?: () => HTMLElement | null;
}) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [choice, setChoice] = useState(NEW_CAMPAIGN);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [full, setFull] = useState<{
    choice: string;
    name: string;
    current: number;
    adding: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setChoice(NEW_CAMPAIGN);
    setName('');
    setNameError(null);
    setFull(null);
    setError(null);
    let alive = true;
    listCampaigns(spaceId)
      .then((list) => {
        if (alive) {
          setCampaigns([...list].sort((a, b) => a.name.localeCompare(b.name)));
        }
      })
      .catch((caught: unknown) => {
        if (alive) setError(gtmErrorMessage(caught));
      });
    return () => {
      alive = false;
    };
  }, [open, spaceId]);

  const isNew = choice === NEW_CAMPAIGN;
  // Add stays off while the chosen campaign is the one that was full.
  const blocked = full !== null && full.choice === choice;

  const close = (next: boolean) => {
    if (busy) return;
    onOpenChange(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || blocked) return;
    const trimmed = name.trim();
    if (isNew && !trimmed) {
      setNameError(t('layout.gtm-campaign-name-empty'));
      return;
    }
    const target = campaigns.find((item) => item.id === choice);
    setBusy(true);
    setError(null);
    setNameError(null);
    try {
      let result: AddedToCampaign;
      if (isNew) {
        result = await createCampaign(spaceId, trimmed, accounts);
      } else if (target) {
        const counts = await addCampaignAccounts(target.id, accounts);
        result = { campaign: target, ...counts };
      } else {
        return;
      }
      onOpenChange(false);
      onAdded(result);
    } catch (caught) {
      if (caught instanceof GtmApiError && caught.code === 'name_taken') {
        setNameError(t('layout.gtm-campaign-name-taken', { name: trimmed }));
      } else if (
        caught instanceof GtmApiError &&
        caught.code === 'campaign_full' &&
        caught.full
      ) {
        setFull({
          choice,
          name: isNew ? trimmed : (target?.name ?? ''),
          ...caught.full,
        });
      } else {
        setError(gtmErrorMessage(caught));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        size="md"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={(event) => {
          const target = onCloseFocus?.() ?? null;
          if (target) {
            event.preventDefault();
            target.focus();
          } else {
            returnFocus.onCloseAutoFocus(event);
          }
        }}
      >
        <DialogHeader title={t('layout.gtm-campaign-add-title', { count })} />
        <DialogContentSection>
          <form
            id="gtm-add-to-campaign-form"
            onSubmit={submit}
            className="flex flex-col gap-ds-16"
          >
            <div className="flex flex-col gap-ds-4">
              <span
                id="gtm-add-campaign-label"
                className="text-ds-text-meta font-bold text-ds-ink-default-default"
              >
                {t('layout.gtm-col-campaign')}
              </span>
              <Select
                value={choice}
                onValueChange={(value) => {
                  if (value) setChoice(value);
                }}
              >
                <SelectTrigger
                  variant="secondary"
                  aria-labelledby="gtm-add-campaign-label"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value={NEW_CAMPAIGN}>
                      {t('layout.gtm-campaign-new')}
                    </SelectItem>
                    {campaigns.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {isNew ? (
              <Input
                title={t('layout.gtm-campaign-name')}
                aria-label={t('layout.gtm-campaign-name')}
                required
                maxLength={CAMPAIGN_NAME_LIMIT}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setNameError(null);
                  // A new name is a new campaign to check.
                  if (full?.choice === NEW_CAMPAIGN) setFull(null);
                }}
                state={nameError ? 'error' : 'default'}
                note={nameError ?? undefined}
                aria-invalid={nameError ? true : undefined}
                autoComplete="off"
              />
            ) : null}
            {blocked ? (
              <Alert tone="error">
                <AlertDescription>
                  {t('layout.gtm-campaign-full', {
                    limit: MAX_CAMPAIGN_ACCOUNTS,
                    name: full.name,
                    current: full.current,
                    count: full.adding,
                    total: full.current + full.adding,
                  })}
                </AlertDescription>
              </Alert>
            ) : null}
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
            form="gtm-add-to-campaign-form"
            variant="primary"
            disabled={busy || blocked}
          >
            {busy
              ? t('layout.gtm-campaign-adding')
              : t('layout.gtm-campaign-add')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
