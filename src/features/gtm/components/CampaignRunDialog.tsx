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
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  GtmApiError,
  gtmErrorMessage,
  previewCampaignRun,
  startCampaignRun,
} from '../api';
import { isAccountPlaybook } from '../hooks';
import { NoModelConfiguredError, resolveModelSettings } from '../modelSettings';
import { useGtmModel } from '../onboarding';
import { resolveSearchSettings, useSearchConfigured } from '../searchSettings';
import {
  ACCOUNT_OUTREACH_PLAYBOOK_ID,
  ACCOUNT_PLAYBOOK_IDS,
  type AccountPlaybookId,
  type Campaign,
  type CampaignPreview,
  type CampaignRun,
  type CampaignScope,
  type Seniority,
} from '../types';
import { useReturnFocus } from '../useReturnFocus';

const SENIORITIES: Seniority[] = [
  'individual',
  'manager',
  'director',
  'vp',
  'c_level',
];

/** The preview is asked for this long after the title words change. */
export const PREVIEW_DELAY_MS = 300;

/** Words between commas; empty entries are ignored (C-5). */
function hasTitleWords(text: string): boolean {
  return text.split(',').some((word) => word.trim() !== '');
}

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
  const [playbookId, setPlaybookId] = useState<AccountPlaybookId>(
    ACCOUNT_OUTREACH_PLAYBOOK_ID
  );
  const [scope, setScope] = useState<CampaignScope>('all');
  const [persona, setPersona] = useState('');
  const [angle, setAngle] = useState('');
  const [titleWords, setTitleWords] = useState('');
  const [seniority, setSeniority] = useState<Seniority>('director');
  // The latest preview and the words and scope it was asked for.
  const [answer, setAnswer] = useState<{
    key: string;
    preview: CampaignPreview;
  } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Each opening starts from the Space's settings; after a run the default
  // is the accounts without a draft from this campaign (C-16).
  useEffect(() => {
    if (!open) return;
    setScope(hasRun ? 'without_draft' : 'all');
    setPersona(defaults?.persona ?? '');
    setAngle(defaults?.angle ?? '');
    setAnswer(null);
    setPreviewError(null);
    setError(null);
  }, [open, hasRun, defaults?.persona, defaults?.angle]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const timer = setTimeout(() => {
      previewCampaignRun(campaign.id, titleWords, scope)
        .then((next) => {
          if (!alive) return;
          setAnswer({ key: `${scope}|${titleWords}`, preview: next });
          setPreviewError(null);
        })
        .catch((caught: unknown) => {
          if (alive) setPreviewError(gtmErrorMessage(caught));
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [open, campaign.id, titleWords, scope]);

  // Counts shown and checked only once they are for what is typed now.
  const preview =
    answer?.key === `${scope}|${titleWords}` ? answer.preview : null;
  const wordsGiven = hasTitleWords(titleWords);
  const noMatch = wordsGiven && preview !== null && preview.matched === 0;
  const valid =
    persona.trim() !== '' && wordsGiven && preview !== null && !noMatch;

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
        playbook_id: playbookId,
        persona: persona.trim(),
        angle: angle.trim(),
        title_words: titleWords,
        seniority,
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

  const fieldLabel = 'text-ds-text-meta font-bold text-ds-ink-default-default';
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
            <div className="flex flex-col gap-ds-4">
              <span id="gtm-campaign-playbook-label" className={fieldLabel}>
                {t('layout.gtm-field-playbook')}
              </span>
              <Select
                value={playbookId}
                onValueChange={(value) => {
                  if (isAccountPlaybook(value)) setPlaybookId(value);
                }}
              >
                <SelectTrigger
                  variant="secondary"
                  aria-labelledby="gtm-campaign-playbook-label"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {ACCOUNT_PLAYBOOK_IDS.map((id) => (
                      <SelectItem key={id} value={id}>
                        {t(`layout.gtm-playbook-option-${id}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            {hasRun ? (
              <div className="flex flex-col gap-ds-4">
                <span id="gtm-campaign-scope-label" className={fieldLabel}>
                  {t('layout.gtm-campaign-scope')}
                </span>
                <Select
                  value={scope}
                  onValueChange={(value) => {
                    if (value === 'all' || value === 'without_draft') {
                      setScope(value);
                    }
                  }}
                >
                  <SelectTrigger
                    variant="secondary"
                    aria-labelledby="gtm-campaign-scope-label"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="all">
                        {t('layout.gtm-campaign-scope-all', {
                          count: campaign.accounts,
                        })}
                      </SelectItem>
                      <SelectItem value="without_draft">
                        {t('layout.gtm-campaign-scope-without-draft', {
                          count: answer?.preview.without_draft ?? 0,
                        })}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <Input
              title={t('layout.gtm-field-persona')}
              aria-label={t('layout.gtm-field-persona')}
              required
              value={persona}
              onChange={(event) => setPersona(event.target.value)}
              placeholder={t('layout.gtm-field-persona-placeholder')}
            />
            <Input
              title={t('layout.gtm-field-angle')}
              aria-label={t('layout.gtm-field-angle')}
              optional
              value={angle}
              onChange={(event) => setAngle(event.target.value)}
              placeholder={t('layout.gtm-field-angle-placeholder')}
            />
            <Input
              title={t('layout.gtm-campaign-title-words')}
              aria-label={t('layout.gtm-campaign-title-words')}
              required
              value={titleWords}
              onChange={(event) => setTitleWords(event.target.value)}
              note={t('layout.gtm-campaign-title-words-hint')}
              autoComplete="off"
            />
            <div className="flex flex-col gap-ds-4">
              <span id="gtm-campaign-seniority-label" className={fieldLabel}>
                {t('layout.gtm-field-seniority')}
              </span>
              <Select
                value={seniority}
                onValueChange={(value) => {
                  if (SENIORITIES.includes(value as Seniority)) {
                    setSeniority(value as Seniority);
                  }
                }}
              >
                <SelectTrigger
                  variant="secondary"
                  aria-labelledby="gtm-campaign-seniority-label"
                  aria-describedby="gtm-campaign-seniority-hint"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {SENIORITIES.map((level) => (
                      <SelectItem key={level} value={level}>
                        {t(`layout.gtm-seniority-${level}`)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <DsText
                id="gtm-campaign-seniority-hint"
                role="meta"
                className={meta}
              >
                {t('layout.gtm-campaign-seniority-hint')}
              </DsText>
            </div>
            {wordsGiven && preview ? (
              <div role="status" className="flex flex-col gap-ds-4">
                {noMatch ? (
                  <DsText as="p" role="base" className="m-0">
                    {t('layout.gtm-campaign-run-no-match')}
                  </DsText>
                ) : (
                  <>
                    <DsText as="p" role="base" className="m-0">
                      {t('layout.gtm-campaign-preview-matched', {
                        count: preview.total,
                        matched: preview.matched,
                      })}
                    </DsText>
                    {preview.unmatched > 0 ? (
                      <DsText as="p" role="base" className="m-0">
                        {t('layout.gtm-campaign-preview-unmatched', {
                          count: preview.unmatched,
                        })}
                      </DsText>
                    ) : null}
                    {scope === 'all' && preview.researched_before > 0 ? (
                      <DsText as="p" role="base" className="m-0">
                        {t('layout.gtm-campaign-preview-researched', {
                          count: preview.researched_before,
                        })}
                      </DsText>
                    ) : null}
                    {model.label ? (
                      <DsText as="p" role="base" className="m-0">
                        {t('layout.gtm-campaign-preview-starts', {
                          count: preview.matched,
                          model: model.label,
                          slots: preview.slots,
                        })}
                      </DsText>
                    ) : null}
                  </>
                )}
              </div>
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
