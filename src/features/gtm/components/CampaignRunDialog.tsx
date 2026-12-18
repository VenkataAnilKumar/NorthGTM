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
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { GtmApiError, gtmErrorMessage, startCampaignRun } from '../api';
import { NoModelConfiguredError, resolveModelSettings } from '../modelSettings';
import { useGtmModel } from '../onboarding';
import { resolveSearchSettings, useSearchConfigured } from '../searchSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  type Campaign,
  type CampaignRun,
} from '../types';
import { useReturnFocus } from '../useReturnFocus';
import {
  CampaignPreviewLines,
  CampaignRunFields,
  hasTitleWords,
  useCampaignPreview,
  type CampaignRunChoices,
} from './CampaignRunFields';

export { PREVIEW_DELAY_MS } from './CampaignRunFields';

/** Run Account outreach or Outbound sequence over a campaign (C-4 to C-6). */
export default function CampaignRunDialog({
  open,
  onOpenChange,
  campaign,
  defaults,
  onStarted,
  onStartedClose,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaign: Campaign;
  /** The Space's persona and offer. */
  defaults?: { persona: string; angle: string };
  onStarted: (run: CampaignRun) => void;
  /** After a start, called once the dialog has closed, in place of returning focus. */
  onStartedClose: () => void;
}) {
  const { t } = useTranslation();
  const returnFocus = useReturnFocus();
  const started = useRef(false);
  const model = useGtmModel();
  const searchConfigured = useSearchConfigured(open);
  const hasRun = campaign.latest_run !== null;
  const [choices, setChoices] = useState<CampaignRunChoices>({
    playbookId: ACCOUNT_OUTREACH_PLAYBOOK_ID,
    persona: '',
    angle: '',
    titleWords: '',
    seniority: 'director',
    scope: 'all',
  });
  const change = (next: Partial<CampaignRunChoices>) =>
    setChoices((prev) => ({ ...prev, ...next }));
  const { scope, titleWords } = choices;
  const { preview, withoutDraft, previewError } = useCampaignPreview(
    open,
    campaign.id,
    titleWords,
    scope
  );
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from the Space's settings; after a run the default
  // is the accounts without a draft from this campaign (C-16).
  useEffect(() => {
    if (!open) return;
    setChoices((prev) => ({
      ...prev,
      scope: hasRun ? 'without_draft' : 'all',
      persona: defaults?.persona ?? '',
      angle: defaults?.angle ?? '',
    }));
    setError(null);
  }, [open, hasRun, defaults?.persona, defaults?.angle]);

  const wordsGiven = hasTitleWords(titleWords);
  const noMatch = wordsGiven && preview !== null && preview.matched === 0;
  const valid =
    choices.persona.trim() !== '' && wordsGiven && preview !== null && !noMatch;

  const close = (next: boolean) => {
    if (starting) return;
    onOpenChange(next);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!valid || starting) return;
    setStarting(true);
    setError(null);
    try {
      const [modelSettings, search] = await Promise.all([
        resolveModelSettings(),
        resolveSearchSettings(),
      ]);
      const run = await startCampaignRun(campaign.id, {
        playbook_id: choices.playbookId,
        persona: choices.persona.trim(),
        angle: choices.angle.trim(),
        title_words: titleWords,
        seniority: choices.seniority,
        scope,
        model: modelSettings,
        ...(search ? { search } : {}),
      });
      started.current = true;
      onOpenChange(false);
      onStarted(run);
    } catch (caught) {
      setError(
        caught instanceof NoModelConfiguredError
          ? t('layout.gtm-research-no-model')
          : caught instanceof GtmApiError &&
              caught.code === 'no_matching_contact'
            ? t('layout.gtm-campaign-run-no-match')
            : t('layout.gtm-campaign-run-failed', {
                message: gtmErrorMessage(caught),
              })
      );
    } finally {
      setStarting(false);
    }
  };

  const meta = 'm-0 text-ds-ink-muted-default';
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        size="lg"
        overlayVariant="dimmed"
        onOpenAutoFocus={returnFocus.onOpenAutoFocus}
        onCloseAutoFocus={(event) => {
          if (!started.current) {
            returnFocus.onCloseAutoFocus(event);
            return;
          }
          started.current = false;
          event.preventDefault();
          onStartedClose();
        }}
      >
        <DialogHeader
          title={t('layout.gtm-campaign-run-title', { name: campaign.name })}
        />
        <DialogContentSection>
          <form
            id="gtm-campaign-run-form"
            onSubmit={submit}
            className="flex flex-col gap-ds-16"
          >
            <CampaignRunFields
              choices={choices}
              onChange={change}
              scopeLabels={
                hasRun
                  ? {
                      all: t('layout.gtm-campaign-scope-all', {
                        count: campaign.accounts,
                      }),
                      without_draft: t(
                        'layout.gtm-campaign-scope-without-draft',
                        { count: withoutDraft }
                      ),
                    }
                  : null
              }
            />
            {wordsGiven && preview ? (
              <CampaignPreviewLines preview={preview} scope={scope}>
                {model.label ? (
                  <DsText as="p" role="base" className="m-0">
                    {t('layout.gtm-campaign-preview-starts', {
                      count: preview.matched,
                      model: model.label,
                      slots: preview.slots,
                    })}
                  </DsText>
                ) : null}
              </CampaignPreviewLines>
            ) : null}
            {previewError ? (
              <Alert tone="error">
                <AlertDescription>{previewError}</AlertDescription>
              </Alert>
            ) : null}
            {!model.loading && !model.provider ? (
              <DsText as="p" role="meta" className={meta}>
                {t('layout.gtm-research-no-model')}
              </DsText>
            ) : null}
            {searchConfigured === false ? (
              <DsText as="p" role="meta" className={meta}>
                {t('layout.gtm-research-no-search')}
              </DsText>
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
            disabled={starting}
          >
            {t('layout.cancel')}
          </Button>
          <Button
            type="submit"
            form="gtm-campaign-run-form"
            variant="primary"
            disabled={!valid || starting}
          >
            {starting
              ? t('layout.gtm-research-starting')
              : t('layout.gtm-campaign-run-start', {
                  count: preview?.matched ?? 0,
                })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
